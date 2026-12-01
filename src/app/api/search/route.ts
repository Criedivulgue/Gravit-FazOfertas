import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { expandSemanticSearch } from '@/lib/ai/genkit';
import { resolveGeographicCity } from '@/lib/city-resolution';
import { getActiveFeedOffers } from '@/lib/offers/queries';
import type { SerializedOffer } from '@/types';

const SearchRequestSchema = z.object({
  query: z.string().trim().max(160).default(''),
  citySlug: z.string().trim().max(100).optional().default(''),
});

// Rate limit simples em memória para proteger tokens de IA (30 req/min por IP)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function checkAiRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 30) {
    return false;
  }
  entry.count++;
  return true;
}

const LOCAL_SYNONYMS: Record<string, string[]> = {
  jantar: ['pizza', 'hamburguer', 'burger', 'lanche', 'restaurante', 'comida', 'sushi', 'massa'],
  almoco: ['prato', 'marmita', 'restaurante', 'executivo', 'churrasco', 'comida'],
  barato: ['promocao', 'desconto', 'oferta', 'combo', 'queima'],
  presente: ['perfume', 'flor', 'joia', 'roupa', 'kit', 'chocolate', 'relogio', 'bolsa'],
  celular: ['smartphone', 'iphone', 'samsung', 'xiaomi', 'capinha', 'carregador', 'eletronicos'],
  mercado: ['arroz', 'cafe', 'bebida', 'cerveja', 'hortifruti', 'acougue', 'padaria'],
  beleza: ['cabelo', 'salao', 'manicure', 'estetica', 'maquiagem', 'barbearia'],
  pet: ['racao', 'cachorro', 'gato', 'banho', 'tosa', 'petshop'],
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
    .filter((token) => token.length >= 2);
}

function scoreOffer(
  offer: SerializedOffer,
  tokens: string[],
  expandedKeywords: string[],
  expandedCategories: string[]
): number {
  const title = normalizeText(offer.title);
  const desc = normalizeText(offer.description);
  const category = normalizeText(offer.category);
  const tags = offer.tags.map((t) => normalizeText(t));
  const city = normalizeText(offer.city);

  let score = 0;

  for (const token of tokens) {
    if (title.includes(token)) score += 10;
    if (tags.some((t) => t.includes(token))) score += 7;
    if (category.includes(token)) score += 6;
    if (desc.includes(token)) score += 4;
    if (city.includes(token)) score += 3;

    const synonyms = LOCAL_SYNONYMS[token];
    if (synonyms) {
      for (const syn of synonyms) {
        if (title.includes(syn) || desc.includes(syn) || tags.some((t) => t.includes(syn))) {
          score += 3;
        }
      }
    }
  }

  for (const kw of expandedKeywords) {
    const normKw = normalizeText(kw);
    if (!normKw) continue;
    if (title.includes(normKw)) score += 6;
    if (tags.some((t) => t.includes(normKw))) score += 5;
    if (desc.includes(normKw)) score += 3;
  }

  for (const cat of expandedCategories) {
    if (category === normalizeText(cat)) {
      score += 8;
    }
  }

  return score;
}

function hasNaturalLanguageIntent(query: string, tokens: string[]): boolean {
  if (tokens.length >= 3) return true;
  const normalized = normalizeText(query);
  return /(algo|para|hoje|presente|barato|jantar|almoco|preciso|quero|ideia|dia das|dia dos)/.test(
    normalized
  );
}

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.json().catch(() => ({}));
    const parsed = SearchRequestSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Parâmetros de busca inválidos.' },
        { status: 400 }
      );
    }

    const { query, citySlug } = parsed.data;
    const resolvedCity = citySlug ? resolveGeographicCity(citySlug).city : null;
    const canonicalCitySlug = resolvedCity?.canonicalSlug ?? (citySlug || undefined);

    // Estágio 1: Busca instantânea em ofertas ativas válidas (custo zero de IA)
    const activeOffers = await getActiveFeedOffers({
      citySlug: canonicalCitySlug,
      limit: 120,
    });

    if (!query) {
      return NextResponse.json({
        offers: activeOffers.slice(0, 40),
        usedAI: false,
        aiExplanation: null,
        city: resolvedCity,
      });
    }

    const queryTokens = tokenize(query);
    const localScored = activeOffers
      .map((offer) => ({
        offer,
        score: scoreOffer(offer, queryTokens, [], []),
      }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score || b.offer.createdAtMs - a.offer.createdAtMs);

    const shouldInvokeAI =
      activeOffers.length > 0 &&
      (localScored.length < 3 || hasNaturalLanguageIntent(query, queryTokens));

    if (!shouldInvokeAI) {
      return NextResponse.json({
        offers: localScored.map((item) => item.offer).slice(0, 40),
        usedAI: false,
        aiExplanation: null,
        city: resolvedCity,
      });
    }

    // Estágio 2: Expansão Semântica com Gemini (respeitando rate-limit simples)
    const clientIp =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
    if (!checkAiRateLimit(clientIp)) {
      return NextResponse.json({
        offers: localScored.map((item) => item.offer).slice(0, 40),
        usedAI: false,
        aiExplanation: null,
        city: resolvedCity,
      });
    }

    const cityLabel = resolvedCity
      ? `${resolvedCity.city} - ${resolvedCity.uf}`
      : undefined;
    const expansion = await expandSemanticSearch(query, cityLabel);

    if (!expansion) {
      return NextResponse.json({
        offers: localScored.map((item) => item.offer).slice(0, 40),
        usedAI: false,
        aiExplanation: null,
        city: resolvedCity,
      });
    }

    const aiRanked = activeOffers
      .map((offer) => ({
        offer,
        score: scoreOffer(
          offer,
          queryTokens,
          expansion.keywords,
          expansion.categories
        ),
      }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score || b.offer.createdAtMs - a.offer.createdAtMs);

    // Se nenhuma oferta deu match mesmo após expansão semântica, recomenda as mais recentes da cidade
    const finalOffers =
      aiRanked.length > 0
        ? aiRanked.map((item) => item.offer).slice(0, 40)
        : activeOffers.slice(0, 10);

    return NextResponse.json({
      offers: finalOffers,
      usedAI: true,
      aiExplanation: expansion.explanation,
      city: resolvedCity,
    });
  } catch (error) {
    console.error('[api/search] Erro:', error);
    return NextResponse.json(
      { error: 'Não foi possível concluir a busca.' },
      { status: 500 }
    );
  }
}
