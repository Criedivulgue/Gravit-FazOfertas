import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase/admin-sdk';
import { ensureProxyDispatcher } from '@/lib/network/proxy';
import {
  findOfferCategoryDefinition,
  normalizeOfferCategoryLabel,
  type OfferCategoryDefinition,
} from '@/lib/offers/categories';
import { getAppBaseUrl } from '@/lib/utils';
import type { ExternalOffer } from '@/types';

const ML_CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutos
const DEFAULT_HOME_HIGHLIGHT_CATEGORIES = [
  'MLB1051', // Celulares e Telefones
  'MLB1574', // Casa, Móveis e Decoração
  'MLB263532', // Ferramentas
  'MLB1246', // Beleza e Cuidado Pessoal
  'MLB1430', // Calçados, Roupas e Bolsas
  'MLB1144', // Games
] as const;

const DEFAULT_HOME_QUERIES = [
  'oferta do dia',
  'eletrodomesticos cozinha',
  'ferramentas furadeira',
  'smartphone fone bluetooth',
] as const;

const ML_OAUTH_DOC_PATH = 'integrations/mercadolivre';

export interface MercadoLivrePageResult {
  items: ExternalOffer[];
  hasMore: boolean;
  nextOffset: number;
}

interface MlListCacheEntry {
  result: MercadoLivrePageResult;
  expiresAt: number;
}

interface MlProductCacheEntry {
  item: ExternalOffer;
  expiresAt: number;
}

interface MlOAuthToken {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
}

interface MlTokenResponsePayload {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  user_id?: number;
  scope?: string;
}

const mlListCache = new Map<string, MlListCacheEntry>();
const mlProductCache = new Map<string, MlProductCacheEntry>();
let cachedOAuthToken: MlOAuthToken | null = null;
let mlFetchQueue: Promise<unknown> = Promise.resolve();

function enqueueMlFetch<T>(task: () => Promise<T>): Promise<T> {
  const next = mlFetchQueue.then(task, task);
  mlFetchQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function normalizeCacheKey(query: string): string {
  return query
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function upgradeMlImageUrl(rawUrl: string): string {
  if (!rawUrl) return '';
  return rawUrl
    .replace(/^http:\/\//i, 'https://')
    .replace(/-I\.(jpg|jpeg|webp|png)$/i, '-O.$1')
    .replace(/-I\./i, '-O.');
}

export function buildAffiliatePermalink(rawPermalink: string): string {
  try {
    const url = new URL(rawPermalink.trim());
    const host = url.hostname.toLowerCase();
    const isOfficialMl =
      host === 'meli.la' ||
      host.endsWith('mercadolivre.com.br') ||
      host.endsWith('mercadolivre.com') ||
      host.endsWith('mercadolibre.com');

    if (!isOfficialMl) {
      return '';
    }

    url.protocol = 'https:';

    // Links já encurtados / sociais do Linkbuilder mantêm seu rastreio original intacto
    const isShortOrSocial =
      host === 'meli.la' ||
      url.pathname.startsWith('/sec/') ||
      url.pathname.startsWith('/social/');

    const affiliateTag = process.env.NEXT_PUBLIC_ML_AFFILIATE_TAG?.trim();
    if (!isShortOrSocial && affiliateTag) {
      if (affiliateTag.includes('=')) {
        const params = new URLSearchParams(affiliateTag);
        params.forEach((value, key) => {
          if (key && value) {
            url.searchParams.set(key.trim(), value.trim());
          }
        });
      } else {
        url.searchParams.set('matt_tool', affiliateTag);
      }
    }

    return url.toString();
  } catch {
    return '';
  }
}

export function buildCatalogProductPermalink(productId: string): string {
  const cleanId = productId.trim().toUpperCase();
  if (!/^MLB\d+$/i.test(cleanId)) return '';
  return buildAffiliatePermalink(`https://www.mercadolivre.com.br/p/${cleanId}`);
}

async function exchangeMercadoLivreToken(
  bodyParams: URLSearchParams
): Promise<{ ok: true; payload: MlTokenResponsePayload } | { ok: false; status: number; detail: string }> {
  ensureProxyDispatcher();
  const res = await fetch('https://api.mercadolibre.com/oauth/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: bodyParams,
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    return { ok: false, status: res.status, detail: detail.slice(0, 300) };
  }

  const payload = (await res.json()) as MlTokenResponsePayload;
  if (!payload.access_token) {
    return { ok: false, status: 500, detail: 'Token ausente na resposta OAuth.' };
  }

  return { ok: true, payload };
}

async function persistOAuthState(payload: MlTokenResponsePayload): Promise<void> {
  if (!payload.access_token) return;
  const ttlMs = Math.max(60, (payload.expires_in ?? 21600) - 120) * 1000;
  const expiresAt = Date.now() + ttlMs;

  cachedOAuthToken = {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token || cachedOAuthToken?.refreshToken,
    expiresAt,
  };

  try {
    await adminDb.doc(ML_OAUTH_DOC_PATH).set(
      {
        accessToken: payload.access_token,
        ...(payload.refresh_token ? { refreshToken: payload.refresh_token } : {}),
        ...(payload.user_id ? { userId: payload.user_id } : {}),
        ...(payload.scope ? { scope: payload.scope } : {}),
        expiresAtMs: expiresAt,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // Em build estático sem credenciais ADC, mantém apenas em memória
  }
}

export async function exchangeMercadoLivreAuthorizationCode(
  code: string
): Promise<{ ok: true; userId?: number } | { ok: false; error: string }> {
  const clientId = process.env.MERCADOLIVRE_CLIENT_ID?.trim();
  const clientSecret = process.env.MERCADOLIVRE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return {
      ok: false,
      error: 'Credenciais MERCADOLIVRE_CLIENT_ID/SECRET não configuradas.',
    };
  }

  const redirectUri = `${getAppBaseUrl()}/api/mercadolivre/callback`;
  const result = await exchangeMercadoLivreToken(
    new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: clientId,
      client_secret: clientSecret,
      code: code.trim(),
      redirect_uri: redirectUri,
    })
  );

  if (!result.ok) {
    console.warn('[mercadolivre-api] Falha ao trocar code OAuth:', result.status, result.detail);
    return {
      ok: false,
      error: `Falha na autenticação OAuth (${result.status}). Tente autorizar novamente.`,
    };
  }

  await persistOAuthState(result.payload);
  return { ok: true, userId: result.payload.user_id };
}

async function getMercadoLivreBearerToken(): Promise<string | null> {
  const staticToken = process.env.MERCADOLIVRE_ACCESS_TOKEN?.trim();
  if (staticToken) {
    return staticToken;
  }

  if (cachedOAuthToken && Date.now() < cachedOAuthToken.expiresAt) {
    return cachedOAuthToken.accessToken;
  }

  const clientId = process.env.MERCADOLIVRE_CLIENT_ID?.trim();
  const clientSecret = process.env.MERCADOLIVRE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return null;
  }

  // 1. Tenta carregar token salvo no Firestore para aproveitar token válido ou refresh_token mais recente
  let storedRefreshToken =
    cachedOAuthToken?.refreshToken ||
    process.env.MERCADOLIVRE_REFRESH_TOKEN?.trim();

  try {
    const docSnap = await adminDb.doc(ML_OAUTH_DOC_PATH).get();
    if (docSnap.exists) {
      const data = docSnap.data() as {
        accessToken?: string;
        refreshToken?: string;
        expiresAtMs?: number;
      };
      if (
        data.accessToken &&
        typeof data.expiresAtMs === 'number' &&
        Date.now() < data.expiresAtMs
      ) {
        cachedOAuthToken = {
          accessToken: data.accessToken,
          refreshToken: data.refreshToken || storedRefreshToken,
          expiresAt: data.expiresAtMs,
        };
        return data.accessToken;
      }
      if (data.refreshToken) {
        storedRefreshToken = data.refreshToken;
      }
    }
  } catch {
    // Segue para renovação direta em memória
  }

  try {
    if (storedRefreshToken) {
      const refreshed = await exchangeMercadoLivreToken(
        new URLSearchParams({
          grant_type: 'refresh_token',
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: storedRefreshToken,
        })
      );

      if (refreshed.ok && refreshed.payload.access_token) {
        await persistOAuthState(refreshed.payload);
        return refreshed.payload.access_token;
      }
    }

    const appToken = await exchangeMercadoLivreToken(
      new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: clientId,
        client_secret: clientSecret,
      })
    );

    if (!appToken.ok || !appToken.payload.access_token) {
      if (!appToken.ok) {
        console.warn('[mercadolivre-api] Falha OAuth token:', appToken.status);
      }
      return null;
    }

    await persistOAuthState(appToken.payload);
    return appToken.payload.access_token;
  } catch (error) {
    console.warn('[mercadolivre-api] Erro ao renovar token OAuth:', error);
    return null;
  }
}

interface RawCatalogPicture {
  url?: string;
  secure_url?: string;
}

interface RawCatalogProduct {
  id: string;
  name?: string;
  title?: string;
  parent_id?: string | null;
  pictures?: RawCatalogPicture[];
  pickers?: Array<{
    products?: Array<{ thumbnail?: string }>;
  }>;
  buy_box_winner?: {
    price?: number;
    original_price?: number | null;
    permalink?: string;
    shipping?: { free_shipping?: boolean };
  } | null;
}

function normalizeCatalogProduct(
  raw: RawCatalogProduct,
  options?: { categoryLabel?: string; isBestSeller?: boolean }
): ExternalOffer | null {
  const title = (raw.name || raw.title || '').trim();
  const rawPic =
    raw.pictures?.[0]?.secure_url ||
    raw.pictures?.[0]?.url ||
    raw.pickers?.[0]?.products?.[0]?.thumbnail ||
    '';
  const imageUrl = upgradeMlImageUrl(rawPic);
  const permalink = raw.buy_box_winner?.permalink
    ? buildAffiliatePermalink(raw.buy_box_winner.permalink)
    : buildCatalogProductPermalink(raw.id);

  if (!title || !imageUrl || !permalink) {
    return null;
  }

  const rawPrice = raw.buy_box_winner?.price;
  const price =
    typeof rawPrice === 'number' && Number.isFinite(rawPrice) && rawPrice > 0
      ? Number(rawPrice.toFixed(2))
      : null;

  const rawOriginal = raw.buy_box_winner?.original_price;
  const originalPrice =
    price &&
    typeof rawOriginal === 'number' &&
    Number.isFinite(rawOriginal) &&
    rawOriginal > price
      ? Number(rawOriginal.toFixed(2))
      : null;

  const discountPercentage =
    price && originalPrice && originalPrice > price
      ? Math.round(((originalPrice - price) / originalPrice) * 100)
      : null;

  return {
    id: `ml-${raw.id}`,
    source: 'mercadolivre',
    title,
    ...(options?.categoryLabel ? { category: options.categoryLabel } : {}),
    price,
    originalPrice,
    discountPercentage,
    freeShipping: Boolean(raw.buy_box_winner?.shipping?.free_shipping),
    imageUrl,
    permalink,
    condition: 'new',
    ...(options?.isBestSeller ? { isBestSeller: true } : {}),
  };
}

function buildMlHeaders(token: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': 'FazOfertas/1.0 (+https://fazofertas.com)',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function fetchProductById(
  productId: string,
  token: string | null,
  options?: { categoryLabel?: string; isBestSeller?: boolean }
): Promise<ExternalOffer | null> {
  const cacheKey = `${productId}::${options?.categoryLabel ?? ''}::${Boolean(options?.isBestSeller)}`;
  const cached = mlProductCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.item;
  }

  try {
    ensureProxyDispatcher();
    const res = await fetch(`https://api.mercadolibre.com/products/${productId}`, {
      headers: buildMlHeaders(token),
      signal: AbortSignal.timeout(7000),
      next: { revalidate: 1200 },
    });
    if (!res.ok) return null;

    const data = (await res.json()) as RawCatalogProduct;
    const normalized = normalizeCatalogProduct(data, options);
    if (normalized) {
      mlProductCache.set(cacheKey, {
        item: normalized,
        expiresAt: Date.now() + ML_CACHE_TTL_MS,
      });
    }
    return normalized;
  } catch {
    return null;
  }
}

async function fetchCategoryHighlights(
  mlCategoryId: string,
  token: string | null,
  limit: number,
  categoryLabel?: string
): Promise<ExternalOffer[]> {
  try {
    ensureProxyDispatcher();
    const res = await fetch(
      `https://api.mercadolibre.com/highlights/MLB/category/${encodeURIComponent(
        mlCategoryId
      )}`,
      {
        headers: buildMlHeaders(token),
        signal: AbortSignal.timeout(7000),
        next: { revalidate: 1200 },
      }
    );

    if (!res.ok) {
      console.warn(
        `[mercadolivre-api] Highlights ${mlCategoryId} retornou ${res.status}`
      );
      return [];
    }

    const payload = (await res.json()) as {
      content?: Array<{ id?: string; type?: string }>;
    };

    const productIds = (payload.content ?? [])
      .filter((entry) => entry.type === 'PRODUCT' && typeof entry.id === 'string')
      .map((entry) => entry.id as string)
      .slice(0, Math.min(18, Math.max(limit * 2, limit)));

    if (productIds.length === 0) return [];

    const resolved = await Promise.all(
      productIds.map((id) =>
        fetchProductById(id, token, { categoryLabel, isBestSeller: true })
      )
    );

    return resolved
      .filter((item): item is ExternalOffer => item !== null)
      .slice(0, limit);
  } catch {
    return [];
  }
}

async function fetchCatalogProductsSearch(params: {
  query: string;
  limit: number;
  offset: number;
  token: string | null;
  categoryLabel?: string;
}): Promise<MercadoLivrePageResult> {
  const { query, limit, offset, token, categoryLabel } = params;
  const fetchSize = Math.min(50, Math.max(limit * 2, 16));

  try {
    ensureProxyDispatcher();
    const url = new URL('https://api.mercadolibre.com/products/search');
    url.searchParams.set('status', 'active');
    url.searchParams.set('site_id', 'MLB');
    url.searchParams.set('q', query);
    url.searchParams.set('limit', String(fetchSize));
    url.searchParams.set('offset', String(offset));

    const res = await fetch(url.toString(), {
      headers: buildMlHeaders(token),
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 1200 },
    });

    if (!res.ok) {
      console.warn(
        `[mercadolivre-api] Status ${res.status} ao buscar catálogo "${query}"`
      );
      return { items: [], hasMore: false, nextOffset: offset };
    }

    const data = (await res.json()) as {
      paging?: { total?: number; offset?: number; limit?: number };
      results?: RawCatalogProduct[];
    };

    const rawResults = data.results ?? [];
    const seenFamily = new Set<string>();
    const items: ExternalOffer[] = [];
    let consumed = 0;

    for (const raw of rawResults) {
      consumed++;
      const dedupeKey =
        raw.parent_id ||
        normalizeCacheKey(raw.name || raw.title || raw.id)
          .split(/\s+/)
          .slice(0, 4)
          .join(' ');

      if (dedupeKey && seenFamily.has(dedupeKey)) {
        continue;
      }

      const normalized = normalizeCatalogProduct(raw, { categoryLabel });
      if (!normalized) continue;

      if (dedupeKey) {
        seenFamily.add(dedupeKey);
      }
      items.push(normalized);

      if (items.length >= limit) {
        break;
      }
    }

    const total = data.paging?.total ?? 0;
    const nextOffset = offset + consumed;
    const hasMore = rawResults.length > 0 && nextOffset < total;

    return { items, hasMore, nextOffset };
  } catch (error) {
    console.warn('[mercadolivre-api] Falha de rede ao consultar catálogo ML:', error);
    return { items: [], hasMore: false, nextOffset: offset };
  }
}

async function getCuratedOffers(
  limit: number,
  query = '',
  categoryDef?: OfferCategoryDefinition
): Promise<ExternalOffer[]> {
  try {
    const snap = await adminDb
      .collection('curated_ml_offers')
      .limit(50)
      .get();

    if (snap.empty) {
      return [];
    }

    const queryTokens = normalizeCacheKey(query)
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length > 2);

    const hasExplicitFilter = Boolean(categoryDef || queryTokens.length > 0);
    const scored: Array<{
      item: ExternalOffer;
      score: number;
      createdAtMs: number;
    }> = [];

    for (const docSnap of snap.docs) {
      const data = docSnap.data() as Record<string, unknown>;
      const permalink = buildAffiliatePermalink(String(data.permalink ?? ''));
      const imageUrl = upgradeMlImageUrl(String(data.imageUrl ?? ''));
      const price = Number(data.price ?? 0);
      if (!permalink || !imageUrl || price <= 0) continue;

      const originalPrice =
        typeof data.originalPrice === 'number' && data.originalPrice > price
          ? data.originalPrice
          : null;

      const title = String(data.title ?? 'Oferta Mercado Livre');
      const normTitle = normalizeCacheKey(title);
      const rawCategory =
        typeof data.category === 'string' && data.category.trim()
          ? data.category.trim()
          : undefined;
      const itemCategoryDef = rawCategory
        ? findOfferCategoryDefinition(rawCategory)
        : undefined;
      const itemCategoryLabel = rawCategory
        ? normalizeOfferCategoryLabel(rawCategory)
        : undefined;

      let score = 0;
      if (categoryDef) {
        if (itemCategoryDef?.id === categoryDef.id) {
          score += 50;
        }
        for (const kw of categoryDef.keywords) {
          if (normTitle.includes(kw)) {
            score += 10;
          }
        }
      }

      for (const token of queryTokens) {
        if (normTitle.includes(token)) score += 10;
        if (
          itemCategoryLabel &&
          normalizeCacheKey(itemCategoryLabel).includes(token)
        ) {
          score += 10;
        }
      }

      if (hasExplicitFilter && score === 0) {
        continue;
      }

      const createdAtMs =
        typeof (data.createdAt as { toMillis?: () => number } | undefined)
          ?.toMillis === 'function'
          ? (data.createdAt as { toMillis: () => number }).toMillis()
          : 0;

      scored.push({
        score,
        createdAtMs,
        item: {
          id: `ml-${docSnap.id}`,
          source: 'mercadolivre',
          title,
          ...(itemCategoryLabel ? { category: itemCategoryLabel } : {}),
          price,
          originalPrice,
          discountPercentage:
            originalPrice && originalPrice > price
              ? Math.round(((originalPrice - price) / originalPrice) * 100)
              : null,
          freeShipping: Boolean(data.freeShipping),
          imageUrl,
          permalink,
          condition: String(data.condition ?? 'new'),
          installmentsText:
            typeof data.installmentsText === 'string' && data.installmentsText
              ? data.installmentsText
              : undefined,
          isCurated: true,
        },
      });
    }

    scored.sort((a, b) => b.score - a.score || b.createdAtMs - a.createdAtMs);
    return scored.slice(0, limit).map((entry) => entry.item);
  } catch {
    return [];
  }
}

function mergeUniqueOffers(
  primary: ExternalOffer[],
  secondary: ExternalOffer[],
  limit: number
): ExternalOffer[] {
  const seen = new Set<string>();
  const merged: ExternalOffer[] = [];

  for (const item of [...primary, ...secondary]) {
    const key = item.id;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
    if (merged.length >= limit) break;
  }

  return merged;
}

export async function fetchMercadoLivreOffersPage(params?: {
  query?: string;
  categoryId?: string;
  limit?: number;
  offset?: number;
}): Promise<MercadoLivrePageResult> {
  const limit = Math.min(24, Math.max(1, params?.limit ?? 12));
  const offset = Math.max(0, Math.floor(params?.offset ?? 0));
  const rawQuery = (params?.query ?? '').trim();
  const categoryDef = findOfferCategoryDefinition(params?.categoryId);

  if (categoryDef && !categoryDef.supportsMlCatalog && !rawQuery) {
    return { items: [], hasMore: false, nextOffset: 0 };
  }

  const windowSlot = Math.floor(Date.now() / ML_CACHE_TTL_MS);
  const effectiveQuery =
    rawQuery ||
    categoryDef?.mlQuery ||
    DEFAULT_HOME_QUERIES[windowSlot % DEFAULT_HOME_QUERIES.length] ||
    'oferta do dia';

  const cacheKey = `${normalizeCacheKey(effectiveQuery)}::${categoryDef?.id ?? ''}::${limit}::${offset}`;
  const cached = mlListCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.result;
  }

  return enqueueMlFetch(async () => {
    const rechecked = mlListCache.get(cacheKey);
    if (rechecked && Date.now() < rechecked.expiresAt) {
      return rechecked.result;
    }

    const token = await getMercadoLivreBearerToken();
    const curated =
      offset === 0
        ? await getCuratedOffers(limit, rawQuery, categoryDef)
        : [];
    const remainingSlots = Math.max(0, limit - curated.length);

    let apiItems: ExternalOffer[] = [];
    let hasMore = false;
    let nextOffset = offset;

    if (token && (remainingSlots > 0 || offset > 0)) {
      const targetApiLimit = offset === 0 ? remainingSlots : limit;

      // Na Home ou em chip de categoria na página 1, prioriza Mais Vendidos (highlights)
      if (offset === 0 && !rawQuery) {
        if (categoryDef?.mlCategoryId) {
          apiItems = await fetchCategoryHighlights(
            categoryDef.mlCategoryId,
            token,
            targetApiLimit,
            categoryDef.label
          );
        } else {
          // Mistura os destaques de múltiplas categorias para Home variada
          const perCatLimit = Math.max(
            2,
            Math.ceil(targetApiLimit / DEFAULT_HOME_HIGHLIGHT_CATEGORIES.length)
          );
          const buckets = await Promise.all(
            DEFAULT_HOME_HIGHLIGHT_CATEGORIES.map((catId) =>
              fetchCategoryHighlights(catId, token, perCatLimit)
            )
          );

          const interleaved: ExternalOffer[] = [];
          for (let i = 0; i < perCatLimit; i++) {
            for (const bucket of buckets) {
              if (bucket[i]) {
                interleaved.push(bucket[i]);
              }
            }
          }
          apiItems = interleaved.slice(0, targetApiLimit);
        }

        // Completa via busca de catálogo se highlights retornar poucos itens
        if (apiItems.length < targetApiLimit) {
          const searchFallback = await fetchCatalogProductsSearch({
            query: effectiveQuery,
            limit: targetApiLimit - apiItems.length,
            offset: 0,
            token,
            categoryLabel: categoryDef?.label,
          });
          apiItems = mergeUniqueOffers(
            apiItems,
            searchFallback.items,
            targetApiLimit
          );
          nextOffset = Math.max(1, searchFallback.nextOffset);
          hasMore = searchFallback.hasMore || apiItems.length >= targetApiLimit;
        } else {
          hasMore = true;
          nextOffset = 1;
        }
      } else {
        const catalogOffset = !rawQuery && offset > 0 ? offset - 1 : offset;
        const searchResult = await fetchCatalogProductsSearch({
          query: effectiveQuery,
          limit: targetApiLimit,
          offset: catalogOffset,
          token,
          categoryLabel: categoryDef?.label,
        });
        apiItems = searchResult.items;
        hasMore = searchResult.hasMore;
        nextOffset = !rawQuery ? searchResult.nextOffset + 1 : searchResult.nextOffset;
      }
    }

    const items = mergeUniqueOffers(curated, apiItems, limit);
    const result: MercadoLivrePageResult = {
      items,
      hasMore: hasMore && items.length > 0,
      nextOffset,
    };

    if (items.length > 0) {
      mlListCache.set(cacheKey, {
        result,
        expiresAt: Date.now() + ML_CACHE_TTL_MS,
      });
    }

    return result;
  });
}

export async function fetchMercadoLivreOffers(params?: {
  query?: string;
  categoryId?: string;
  limit?: number;
  offset?: number;
}): Promise<ExternalOffer[]> {
  const page = await fetchMercadoLivreOffersPage(params);
  return page.items;
}
