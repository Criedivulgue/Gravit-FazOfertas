'use server';

import { expandHybridSearchIntent } from '@/lib/ai/genkit';
import {
  consumeAiSearchQuota,
  getUserAiQuota,
} from '@/lib/billing/ai-credits';
import { resolveGeographicCity } from '@/lib/city-resolution';
import { adminAuth } from '@/lib/firebase/admin-sdk';
import { fetchMercadoLivreOffersPage } from '@/lib/mercadolivre-api';
import {
  findOfferCategoryDefinition,
  findSearchChipById,
} from '@/lib/offers/categories';
import { getActiveFeedOffers } from '@/lib/offers/queries';
import type { SerializedAiQuota } from '@/lib/offers/serialize';
import type { ExternalOffer, SerializedOffer } from '@/types';

export type HybridSearchAiStatus =
  | 'disabled'
  | 'used'
  | 'login_required'
  | 'quota_exhausted'
  | 'unavailable';

export interface HybridSearchResult {
  internalOffers: SerializedOffer[];
  externalOffers: ExternalOffer[];
  externalHasMore: boolean;
  externalNextOffset: number;
  externalQueryUsed: string;
  assistantTip?: string;
  usedAi: boolean;
  aiStatus: HybridSearchAiStatus;
  aiQuota?: SerializedAiQuota | null;
}

const LOCAL_SYNONYMS: Record<string, string[]> = {
  jantar: ['pizza', 'hamburguer', 'burger', 'lanche', 'restaurante', 'comida', 'sushi'],
  almoco: ['prato', 'marmita', 'restaurante', 'executivo', 'churrasco'],
  barato: ['promocao', 'desconto', 'oferta', 'combo'],
  presente: ['perfume', 'flor', 'roupa', 'kit', 'chocolate', 'relogio', 'bolsa'],
  cafe: ['cafeteira', 'capsula', 'expresso', 'xicara', 'padaria'],
  celular: ['smartphone', 'iphone', 'samsung', 'xiaomi', 'capinha', 'carregador'],
  pet: ['racao', 'cachorro', 'gato', 'banho', 'petshop'],
};

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function tokenize(value: string): string[] {
  return normalizeText(value)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 2);
}

function scoreInternalOffer(params: {
  offer: SerializedOffer;
  normalizedQuery: string;
  tokens: string[];
  targetCitySlug?: string;
  intentTags: string[];
  categories: string[];
}): number {
  const { offer, normalizedQuery, tokens, targetCitySlug, intentTags, categories } =
    params;

  const title = normalizeText(offer.title);
  const desc = normalizeText(offer.description);
  const category = normalizeText(offer.category);
  const tags = offer.tags.map((t) => normalizeText(t));

  let score = 0;

  if (targetCitySlug && offer.citySlug === targetCitySlug) {
    score += 100;
  }

  if (
    normalizedQuery &&
    (title.includes(normalizedQuery) || desc.includes(normalizedQuery))
  ) {
    score += 60;
  }

  for (const token of tokens) {
    if (
      title.includes(token) ||
      desc.includes(token) ||
      category.includes(token) ||
      tags.some((t) => t.includes(token))
    ) {
      score += 20;
    }

    const synonyms = LOCAL_SYNONYMS[token];
    if (synonyms) {
      for (const syn of synonyms) {
        if (
          title.includes(syn) ||
          desc.includes(syn) ||
          tags.some((t) => t.includes(syn))
        ) {
          score += 10;
        }
      }
    }
  }

  for (const tag of intentTags) {
    const normTag = normalizeText(tag);
    if (!normTag) continue;
    if (
      title.includes(normTag) ||
      desc.includes(normTag) ||
      tags.some((t) => t.includes(normTag))
    ) {
      score += 15;
    }
  }

  for (const cat of categories) {
    if (category === normalizeText(cat)) {
      score += 15;
    }
  }

  return score;
}

export async function getAiQuotaForUserAction(
  idToken: string
): Promise<SerializedAiQuota | null> {
  if (!idToken) return null;
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    return getUserAiQuota(decoded.uid);
  } catch {
    return null;
  }
}

export async function searchHybridOffers(params: {
  query?: string;
  citySlug?: string;
  categoryId?: string;
  useAi?: boolean;
  idToken?: string;
}): Promise<HybridSearchResult> {
  const query = (params.query ?? '').trim();
  const rawCitySlug = (params.citySlug ?? '').trim();
  const activeChip = findSearchChipById(params.categoryId);
  const categoryDef =
    findOfferCategoryDefinition(params.categoryId) ??
    (activeChip?.kind === 'category'
      ? findOfferCategoryDefinition(activeChip.categoryLabel)
      : undefined);
  const isDiscoveryChip = activeChip?.kind === 'discovery';
  const wantsAi = Boolean(params.useAi);
  const resolvedCity = rawCitySlug
    ? resolveGeographicCity(rawCitySlug).city
    : null;
  const targetCitySlug =
    resolvedCity?.canonicalSlug ?? (rawCitySlug || undefined);

  // Estágio 1: Busca instantânea nas ofertas nativas da casa (Firestore)
  const activeInternal = await getActiveFeedOffers({
    citySlug: targetCitySlug,
    limit: 80,
  });

  const categoryScopedInternal = categoryDef
    ? activeInternal.filter(
        (offer) =>
          findOfferCategoryDefinition(offer.category)?.id === categoryDef.id
      )
    : isDiscoveryChip && activeChip?.id === 'relampago'
      ? [...activeInternal].sort((a, b) => {
          const aHasDiscount =
            a.originalPrice && a.originalPrice > a.price ? 1 : 0;
          const bHasDiscount =
            b.originalPrice && b.originalPrice > b.price ? 1 : 0;
          return bHasDiscount - aHasDiscount || b.createdAtMs - a.createdAtMs;
        })
      : activeInternal;

  if (!query) {
    const mlQueryForChip =
      isDiscoveryChip && activeChip.id !== 'em-alta' ? activeChip.mlQuery : '';
    const externalPage = await fetchMercadoLivreOffersPage({
      query: mlQueryForChip,
      categoryId: categoryDef?.id,
      limit: 12,
      offset: 0,
    });

    return {
      internalOffers: categoryScopedInternal.slice(0, 40),
      externalOffers: externalPage.items,
      externalHasMore: externalPage.hasMore,
      externalNextOffset: externalPage.nextOffset,
      externalQueryUsed: mlQueryForChip,
      usedAi: false,
      aiStatus: 'disabled',
    };
  }

  const normalizedQuery = normalizeText(query);
  const tokens = tokenize(query);

  const stage1Matches = categoryScopedInternal
    .map((offer) => ({
      offer,
      score: scoreInternalOffer({
        offer,
        normalizedQuery,
        tokens,
        targetCitySlug,
        intentTags: [],
        categories: [],
      }),
    }))
    .filter((item) => item.score > (targetCitySlug ? 100 : 0))
    .sort(
      (a, b) => b.score - a.score || b.offer.createdAtMs - a.offer.createdAtMs
    );

  // Estágio 2 (IA Gemini): somente quando o usuário solicitar busca com IA e estiver autenticado com cota disponível
  let usedAi = false;
  let aiStatus: HybridSearchAiStatus = 'disabled';
  let aiQuota: SerializedAiQuota | null = null;
  let assistantTip: string | undefined;
  let mlQuery = query;
  let finalInternalOffers = stage1Matches.map((item) => item.offer);

  if (wantsAi) {
    let uid: string | null = null;
    if (params.idToken) {
      try {
        const decoded = await adminAuth.verifyIdToken(params.idToken);
        uid = decoded.uid;
      } catch {
        uid = null;
      }
    }

    if (!uid) {
      aiStatus = 'login_required';
    } else {
      const quotaResult = await consumeAiSearchQuota(uid);
      aiQuota = quotaResult.quota;

      if (!quotaResult.allowed) {
        aiStatus = 'quota_exhausted';
      } else {
        const cityLabel = resolvedCity
          ? `${resolvedCity.city} - ${resolvedCity.uf}`
          : undefined;
        const expansion = await expandHybridSearchIntent(query, cityLabel);

        if (expansion) {
          usedAi = true;
          aiStatus = 'used';
          assistantTip = expansion.assistantTip;
          mlQuery = expansion.searchTerms[0] || query;

          const stage2Matches = categoryScopedInternal
            .map((offer) => ({
              offer,
              score: scoreInternalOffer({
                offer,
                normalizedQuery,
                tokens,
                targetCitySlug,
                intentTags: expansion.intentTags,
                categories: expansion.categories,
              }),
            }))
            .filter((item) => item.score > (targetCitySlug ? 100 : 0))
            .sort(
              (a, b) =>
                b.score - a.score || b.offer.createdAtMs - a.offer.createdAtMs
            );

          finalInternalOffers = stage2Matches.map((item) => item.offer);
        } else {
          aiStatus = 'unavailable';
        }
      }
    }
  }

  // Estágio 3: Busca externa no Mercado Livre (com cache de 20 min)
  const externalPage = await fetchMercadoLivreOffersPage({
    query: mlQuery,
    categoryId: categoryDef?.id,
    limit: 12,
    offset: 0,
  });

  return {
    internalOffers: finalInternalOffers.slice(0, 40),
    externalOffers: externalPage.items,
    externalHasMore: externalPage.hasMore,
    externalNextOffset: externalPage.nextOffset,
    externalQueryUsed: mlQuery,
    assistantTip,
    usedAi,
    aiStatus,
    aiQuota,
  };
}
