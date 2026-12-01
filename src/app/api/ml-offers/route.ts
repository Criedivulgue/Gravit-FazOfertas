import { NextRequest, NextResponse } from 'next/server';
import { fetchMercadoLivreOffers } from '@/lib/mercadolivre-api';

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get('q') ?? '';
  const limitParam = Number(request.nextUrl.searchParams.get('limit') ?? '12');
  const limit = Number.isFinite(limitParam) ? limitParam : 12;

  const items = await fetchMercadoLivreOffers({ query, limit });

  return NextResponse.json({
    source: 'mercadolivre',
    query: query.trim() || null,
    count: items.length,
    items,
  });
}
