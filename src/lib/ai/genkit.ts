import { genkit, z } from 'genkit';
import { googleAI } from '@genkit-ai/google-genai';
import { OFFER_CATEGORIES } from '@/lib/offers/constants';

const SemanticExpansionSchema = z.object({
  keywords: z
    .array(z.string())
    .describe('Palavras-chave, produtos, pratos ou sinônimos relevantes em português (sem acentos preferencialmente).'),
  categories: z
    .array(z.string())
    .describe('Categorias do FazOfertas que mais combinam com a intenção da busca.'),
  explanation: z
    .string()
    .describe('Frase curta de no máximo 1 linha explicando por que essas ofertas combinam com a busca do usuário.'),
});

export type SemanticExpansion = z.infer<typeof SemanticExpansionSchema>;

interface CacheEntry {
  value: SemanticExpansion;
  expiresAt: number;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;
const semanticCache = new Map<string, CacheEntry>();

function getCached(key: string): SemanticExpansion | null {
  const entry = semanticCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    semanticCache.delete(key);
    return null;
  }
  return entry.value;
}

function setCached(key: string, value: SemanticExpansion): void {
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
  if (!process.env.GEMINI_API_KEY) {
    return null;
  }
  if (!aiInstance) {
    aiInstance = genkit({
      plugins: [googleAI({ apiKey: process.env.GEMINI_API_KEY })],
    });
  }
  return aiInstance;
}

export async function expandSemanticSearch(
  query: string,
  cityLabel?: string
): Promise<SemanticExpansion | null> {
  const normalizedKey = `${query.trim().toLowerCase()}::${(cityLabel || '').toLowerCase()}`;
  const cached = getCached(normalizedKey);
  if (cached) {
    return cached;
  }

  const ai = getGenkitClient();
  if (!ai) {
    return null;
  }

  try {
    const categoriesText = OFFER_CATEGORIES.join(', ');
    const cityContext = cityLabel ? ` na cidade ${cityLabel}` : ' no Brasil';

    const { output } = await ai.generate({
      model: googleAI.model('gemini-2.5-flash'),
      output: { schema: SemanticExpansionSchema },
      prompt: [
        `Você é o motor de busca semântica do aplicativo FazOfertas (ofertas locais${cityContext}).`,
        `Busca do usuário: "${query}"`,
        `Categorias disponíveis: ${categoriesText}.`,
        'Gere até 10 palavras-chave/sinônimos curtos relacionados ao que o usuário realmente precisa comprar ou aproveitar agora, selecione até 3 categorias compatíveis da lista acima e escreva uma explicação objetiva de 1 linha em português.',
      ].join('\n'),
    });

    if (!output) {
      return null;
    }

    setCached(normalizedKey, output);
    return output;
  } catch (error) {
    console.warn('[ai/genkit] Falha na expansão semântica Gemini:', error);
    return null;
  }
}
