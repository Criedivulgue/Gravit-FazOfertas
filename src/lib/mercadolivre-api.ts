import { adminDb } from '@/lib/firebase/admin-sdk';
import { ensureProxyDispatcher } from '@/lib/network/proxy';
import {
  findOfferCategoryDefinition,
  normalizeOfferCategoryLabel,
  type OfferCategoryDefinition,
} from '@/lib/offers/categories';
import type { ExternalOffer } from '@/types';

const ML_CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutos
const DEFAULT_HOME_QUERIES = [
  'oferta do dia',
  'ofertas mais vendidos',
  'eletronicos promocao',
  'casa e cozinha oferta',
];

interface MlCacheEntry {
  items: ExternalOffer[];
  expiresAt: number;
}

interface MlOAuthToken {
  accessToken: string;
  expiresAt: number;
}

const mlSearchCache = new Map<string, MlCacheEntry>();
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

async function getMercadoLivreBearerToken(): Promise<string | null> {
  const staticToken = process.env.MERCADOLIVRE_ACCESS_TOKEN?.trim();
  if (staticToken) {
    return staticToken;
  }

  const clientId = process.env.MERCADOLIVRE_CLIENT_ID?.trim();
  const clientSecret = process.env.MERCADOLIVRE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return null;
  }

  if (cachedOAuthToken && Date.now() < cachedOAuthToken.expiresAt) {
    return cachedOAuthToken.accessToken;
  }

  try {
    ensureProxyDispatcher();
    const res = await fetch('https://api.mercadolibre.com/oauth/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: clientId,
        client_secret: clientSecret,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      console.warn('[mercadolivre-api] Falha OAuth token:', res.status);
      return null;
    }

    const payload = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
    };

    if (!payload.access_token) {
      return null;
    }

    const ttlMs = Math.max(60, (payload.expires_in ?? 21600) - 60) * 1000;
    cachedOAuthToken = {
      accessToken: payload.access_token,
      expiresAt: Date.now() + ttlMs,
    };

    return payload.access_token;
  } catch (error) {
    console.warn('[mercadolivre-api] Erro ao renovar token OAuth:', error);
    return null;
  }
}

interface RawMlSearchResult {
  id: string;
  title: string;
  price: number;
  original_price?: number | null;
  thumbnail?: string;
  permalink: string;
  condition?: string;
  shipping?: { free_shipping?: boolean };
  installments?: {
    quantity?: number;
    amount?: number;
  };
  pictures?: Array<{ secure_url?: string; url?: string }>;
}

function normalizeMlResult(item: RawMlSearchResult): ExternalOffer | null {
  const permalink = buildAffiliatePermalink(item.permalink);
  if (!permalink || !item.title || !Number.isFinite(item.price)) {
    return null;
  }

  const rawPicture =
    item.pictures?.[0]?.secure_url ||
    item.pictures?.[0]?.url ||
    item.thumbnail ||
    '';
  const imageUrl = upgradeMlImageUrl(rawPicture);
  if (!imageUrl) {
    return null;
  }

  const originalPrice =
    typeof item.original_price === 'number' && item.original_price > item.price
      ? Number(item.original_price.toFixed(2))
      : null;

  const discountPercentage =
    originalPrice && originalPrice > item.price
      ? Math.round(((originalPrice - item.price) / originalPrice) * 100)
      : null;

  const installmentsQty = item.installments?.quantity;
  const installmentsAmt = item.installments?.amount;
  const installmentsText =
    installmentsQty && installmentsQty > 1 && installmentsAmt
      ? `${installmentsQty}x de R$ ${installmentsAmt.toFixed(2).replace('.', ',')}`
      : undefined;

  return {
    id: `ml-${item.id}`,
    source: 'mercadolivre',
    title: item.title,
    price: Number(item.price.toFixed(2)),
    originalPrice,
    discountPercentage,
    freeShipping: Boolean(item.shipping?.free_shipping),
    imageUrl,
    permalink,
    condition: item.condition || 'new',
    installmentsText,
  };
}

async function getFallbackCuratedOffers(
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
    const scored: Array<{ item: ExternalOffer; score: number; createdAtMs: number }> = [];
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
        },
      });
    }

    scored.sort((a, b) => b.score - a.score || b.createdAtMs - a.createdAtMs);
    return scored.slice(0, limit).map((entry) => entry.item);
  } catch {
    return [];
  }
}

export async function fetchMercadoLivreOffers(params?: {
  query?: string;
  categoryId?: string;
  limit?: number;
}): Promise<ExternalOffer[]> {
  const limit = Math.min(24, Math.max(1, params?.limit ?? 12));
  const rawQuery = (params?.query ?? '').trim();
  const categoryDef = findOfferCategoryDefinition(params?.categoryId);

  if (categoryDef && !categoryDef.supportsMlCatalog && !rawQuery) {
    return [];
  }

  // Quando não houver termo de busca, usa a query da categoria ou rotaciona queries padrão
  const windowSlot = Math.floor(Date.now() / ML_CACHE_TTL_MS);
  const effectiveQuery =
    rawQuery ||
    categoryDef?.mlQuery ||
    DEFAULT_HOME_QUERIES[windowSlot % DEFAULT_HOME_QUERIES.length] ||
    'oferta do dia';

  const mlCategoryId = categoryDef?.mlCategoryId;
  const cacheKey = `${normalizeCacheKey(effectiveQuery)}::${mlCategoryId ?? categoryDef?.id ?? ''}::${limit}`;
  const cached = mlSearchCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.items;
  }

  return enqueueMlFetch(async () => {
    // Recheca cache após aguardar fila sequencial
    const rechecked = mlSearchCache.get(cacheKey);
    if (rechecked && Date.now() < rechecked.expiresAt) {
      return rechecked.items;
    }

    ensureProxyDispatcher();
    const token = await getMercadoLivreBearerToken();

    try {
      const searchParams = new URLSearchParams({
        limit: String(limit),
        sort: 'relevance',
      });
      if (mlCategoryId) {
        searchParams.set('category', mlCategoryId);
        if (rawQuery) {
          searchParams.set('q', rawQuery);
        }
      } else {
        searchParams.set('q', effectiveQuery);
      }

      const searchUrl = `https://api.mercadolibre.com/sites/MLB/search?${searchParams.toString()}`;

      const headers: Record<string, string> = {
        Accept: 'application/json',
        'User-Agent': 'FazOfertas/1.0 (+https://fazofertas.com)',
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const res = await fetch(searchUrl, {
        headers,
        signal: AbortSignal.timeout(8000),
        next: { revalidate: 1200 },
      });

      if (!res.ok) {
        console.warn(
          `[mercadolivre-api] Status ${res.status} ao buscar "${effectiveQuery}"`
        );
        if (rechecked?.items.length) {
          return rechecked.items;
        }
        return getFallbackCuratedOffers(limit, rawQuery, categoryDef);
      }

      const data = (await res.json()) as { results?: RawMlSearchResult[] };
      const normalized = (data.results ?? [])
        .map((item) => {
          const mapped = normalizeMlResult(item);
          if (!mapped) return null;
          return categoryDef
            ? { ...mapped, category: categoryDef.label }
            : mapped;
        })
        .filter((item): item is ExternalOffer => item !== null)
        .slice(0, limit);

      if (normalized.length > 0) {
        mlSearchCache.set(cacheKey, {
          items: normalized,
          expiresAt: Date.now() + ML_CACHE_TTL_MS,
        });
        return normalized;
      }

      if (rechecked?.items.length) {
        return rechecked.items;
      }
      return getFallbackCuratedOffers(limit, rawQuery, categoryDef);
    } catch (error) {
      console.warn('[mercadolivre-api] Falha de rede ao consultar ML:', error);
      if (rechecked?.items.length) {
        return rechecked.items;
      }
      return getFallbackCuratedOffers(limit, rawQuery, categoryDef);
    }
  });
}
