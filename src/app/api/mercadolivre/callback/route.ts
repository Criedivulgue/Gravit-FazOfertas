import { NextRequest, NextResponse } from 'next/server';
import { exchangeMercadoLivreAuthorizationCode } from '@/lib/mercadolivre-api';

function buildHtmlResponse(params: {
  title: string;
  message: string;
  isError?: boolean;
}) {
  const { title, message, isError = false } = params;
  const accent = isError ? '#EF4444' : '#10B981';

  return new NextResponse(
    `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title} | FazOfertas</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #0F241C;
      color: #F4F4F5;
      font-family: system-ui, -apple-system, sans-serif;
      padding: 20px;
    }
    .card {
      max-width: 440px;
      width: 100%;
      background: #142F25;
      border: 1px solid #264D3E;
      border-radius: 20px;
      padding: 28px 24px;
      text-align: center;
    }
    .badge {
      display: inline-block;
      padding: 6px 12px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
      background: ${accent}22;
      color: ${accent};
      margin-bottom: 14px;
    }
    h1 { font-size: 20px; margin: 0 0 10px; }
    p { font-size: 14px; line-height: 1.5; color: #D4D4D8; margin: 0 0 20px; }
    a {
      display: inline-block;
      background: #FFE600;
      color: #18181B;
      text-decoration: none;
      font-weight: 700;
      font-size: 14px;
      padding: 11px 20px;
      border-radius: 12px;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">Integração Mercado Livre</div>
    <h1>${title}</h1>
    <p>${message}</p>
    <a href="/admin">Voltar para o FazOfertas</a>
  </div>
</body>
</html>`,
    {
      status: isError ? 400 : 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    }
  );
}

export async function GET(request: NextRequest) {
  const errorParam = request.nextUrl.searchParams.get('error');
  const code = request.nextUrl.searchParams.get('code');

  if (errorParam) {
    return buildHtmlResponse({
      title: 'Autorização cancelada',
      message: `O Mercado Livre retornou o erro: ${errorParam}.`,
      isError: true,
    });
  }

  if (!code) {
    return buildHtmlResponse({
      title: 'Código OAuth ausente',
      message: 'Nenhum parâmetro ?code= foi recebido do Mercado Livre.',
      isError: true,
    });
  }

  const exchanged = await exchangeMercadoLivreAuthorizationCode(code);
  if (!exchanged.ok) {
    return buildHtmlResponse({
      title: 'Falha ao conectar conta',
      message: exchanged.error,
      isError: true,
    });
  }

  return buildHtmlResponse({
    title: 'Mercado Livre conectado!',
    message: `Aplicativo FazOfertasMD autorizado com sucesso${
      exchanged.userId ? ` para a conta ${exchanged.userId}` : ''
    }. A renovação de token agora é automática.`,
  });
}
