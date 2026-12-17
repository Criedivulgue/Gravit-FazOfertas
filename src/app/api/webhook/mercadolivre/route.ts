import { NextRequest, NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({ ok: true, service: 'mercadolivre-webhook' });
}

export async function POST(request: NextRequest) {
  // Consome o corpo da notificação de forma segura e responde 200 dentro do timeout do ML
  await request.json().catch(() => null);
  return NextResponse.json({ received: true });
}
