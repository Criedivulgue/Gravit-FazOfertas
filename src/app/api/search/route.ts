import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { searchHybridOffers } from '@/app/actions/hybrid-search';

const SearchRequestSchema = z.object({
  query: z.string().trim().max(160).default(''),
  citySlug: z.string().trim().max(100).optional().default(''),
  categoryId: z.string().trim().max(60).optional().default(''),
  useAi: z.boolean().optional().default(false),
});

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

    const authHeader = request.headers.get('authorization');
    const idToken = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : undefined;

    const result = await searchHybridOffers({
      query: parsed.data.query,
      citySlug: parsed.data.citySlug,
      categoryId: parsed.data.categoryId || undefined,
      useAi: parsed.data.useAi,
      idToken,
    });

    return NextResponse.json({
      offers: result.internalOffers,
      internalOffers: result.internalOffers,
      externalOffers: result.externalOffers,
      externalHasMore: result.externalHasMore,
      externalNextOffset: result.externalNextOffset,
      externalQueryUsed: result.externalQueryUsed,
      usedAi: result.usedAi,
      usedAI: result.usedAi,
      aiStatus: result.aiStatus,
      aiQuota: result.aiQuota ?? null,
      assistantTip: result.assistantTip ?? null,
      aiExplanation: result.assistantTip ?? null,
    });
  } catch (error) {
    console.error('[api/search] Erro:', error);
    return NextResponse.json(
      { error: 'Não foi possível concluir a busca.' },
      { status: 500 }
    );
  }
}
