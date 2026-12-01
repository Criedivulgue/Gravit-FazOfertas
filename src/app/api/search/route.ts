import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { searchHybridOffers } from '@/app/actions/hybrid-search';

const SearchRequestSchema = z.object({
  query: z.string().trim().max(160).default(''),
  citySlug: z.string().trim().max(100).optional().default(''),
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

    const result = await searchHybridOffers({
      query: parsed.data.query,
      citySlug: parsed.data.citySlug,
    });

    return NextResponse.json({
      offers: result.internalOffers,
      internalOffers: result.internalOffers,
      externalOffers: result.externalOffers,
      usedAI: result.usedAi,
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
