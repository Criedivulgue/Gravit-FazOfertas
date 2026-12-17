import { NextRequest, NextResponse } from 'next/server';
import { fetchMercadoLivreOffersPage } from '@/lib/mercadolivre-api';

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get('q') ?? '';
  const categoryId = request.nextUrl.searchParams.get('categoryId') ?? '';
  const limitParam = Number(request.nextUrl.searchParams.get('limit') ?? '12');
  const offsetParam = Number(request.nextUrl.searchParams.get('offset') ?? '0');
  const limit = Number.isFinite(limitParam) ? limitParam : 12;
  const offset = Number.isFinite(offsetParam) ? offsetParam : 0;

  const page = await fetchMercadoLivreOffersPage({
    query,
    categoryId: categoryId || undefined,
    limit,
    offset,
  });

  return NextResponse.json({
    source: 'mercadolivre',
    query: query.trim() || null,
    categoryId: categoryId.trim() || null,
    count: page.items.length,
    hasMore: page.hasMore,
    nextOffset: page.nextOffset,
    items: page.items,
  });
}
