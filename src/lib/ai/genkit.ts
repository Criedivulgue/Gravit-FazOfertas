import { createHash } from 'node:crypto';
import { genkit, z } from 'genkit';
import { googleAI } from '@genkit-ai/google-genai';
import { Timestamp } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase/admin-sdk';
import { OFFER_CATEGORIES } from '@/lib/offers/constants';

const HybridSearchExpansionSchema = z.object({
  searchTerms: z
    .array(z.string())
    .describe(
      'Exatamente 2 termos curtos e objetivos para buscar produtos reais no Mercado Livre Brasil.'
    ),
  intentTags: z
    .array(z.string())
    .describe(
      'Até 8 palavras-chave semânticas curtas (preferencialmente sem acentos) para encontrar ofertas locais equivalentes no Firestore.'
    ),
  categories: z
    .array(z.string())
    .describe('Até 3 categorias do FazOfertas compatíveis com a intenção.'),
  assistantTip: z
    .string()
    .describe(
      '1 frase curta e amigável explicando os resultados exibidos em português.'
    ),
});

export type HybridSearchExpansion = z.infer<typeof HybridSearchExpansionSchema>;

interface CacheEntry {
  value: HybridSearchExpansion;
  expiresAt: number;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const FIRESTORE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;
const semanticCache = new Map<string, CacheEntry>();

function buildSearchCacheDocId(normalizedKey: string): string {
  return createHash('sha256').update(normalizedKey).digest('hex').slice(0, 40);
}

function getCached(key: string): HybridSearchExpansion | null {
  const entry = semanticCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    semanticCache.delete(key);
    return null;
  }
  return entry.value;
}

function setCached(key: string, value: HybridSearchExpansion): void {
  if (semanticCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = semanticCache.keys().next().value;
    if (firstKey) semanticCache.delete(firstKey);
  }
  semanticCache.set(key, {
    value,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

let aiInstance: ReturnType<typeof genkit> | null = null;

function getGenkitClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'PENDENTE') {
    return null;
  }
  if (!aiInstance) {
    aiInstance = genkit({
      plugins: [googleAI({ apiKey })],
    });
  }
  return aiInstance;
}

export async function expandHybridSearchIntent(
  query: string,
  cityLabel?: string
): Promise<HybridSearchExpansion | null> {
  const normalizedKey = `${query.trim().toLowerCase()}::${(cityLabel || '').toLowerCase()}`;
  const cached = getCached(normalizedKey);
  if (cached) {
    return cached;
  }

  const cacheDocId = buildSearchCacheDocId(normalizedKey);
  try {
    const fsSnap = await adminDb.collection('searchCache').doc(cacheDocId).get();
    if (fsSnap.exists) {
      const fsData = fsSnap.data() as {
        value?: HybridSearchExpansion;
        expiresAtMs?: number;
      };
      if (
        fsData?.value &&
        typeof fsData.expiresAtMs === 'number' &&
        fsData.expiresAtMs > Date.now()
      ) {
        setCached(normalizedKey, fsData.value);
        return fsData.value;
      }
    }
  } catch {
    // Fallback silencioso para não interromper a busca caso o cache falhe
  }

  const ai = getGenkitClient();
  if (!ai) {
    return null;
  }

  try {
    const categoriesText = OFFER_CATEGORIES.join(', ');
    const cityContext = cityLabel ? ` na cidade ${cityLabel}` : ' no Brasil';
    const modelName = process.env.GEMINI_MODEL?.trim() || 'gemini-3.8-flash';

    const { output } = await ai.generate({
      model: googleAI.model(modelName),
      output: { schema: HybridSearchExpansionSchema },
      prompt: [
        `Você é o motor de busca híbrida do FazOfertas (ofertas locais${cityContext} + achados do Mercado Livre).`,
        `Busca do usuário: "${query}"`,
        `Categorias disponíveis: ${categoriesText}.`,
        'Converta a intenção do usuário em:',
        '1) searchTerms: 2 termos comerciais curtos ideais para buscar no Mercado Livre (ex: "cafeteira eletrica", "prensa francesa");',
        '2) intentTags: até 8 palavras-chave para localizar ofertas locais parecidas no Firestore;',
        '3) categories: até 3 categorias da lista acima;',
        '4) assistantTip: 1 frase curta e útil explicando os achados.',
      ].join('\n'),
    });

    if (!output) {
      return null;
    }

    setCached(normalizedKey, output);
    void adminDb
      .collection('searchCache')
      .doc(cacheDocId)
      .set({
        query: query.trim().toLowerCase(),
        cityLabel: cityLabel || '',
        value: output,
        expiresAtMs: Date.now() + FIRESTORE_CACHE_TTL_MS,
        updatedAt: Timestamp.now(),
      })
      .catch(() => undefined);

    return output;
  } catch (error) {
    console.warn('[ai/genkit] Falha na expansão semântica Gemini:', error);
    return null;
  }
}
