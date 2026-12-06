import { NextRequest, NextResponse } from 'next/server';
import { normalizeToSlug, resolveGeographicCity } from '@/lib/city-resolution';

const ROOT_DOMAIN = (
  process.env.NEXT_PUBLIC_ROOT_DOMAIN || 'fazofertas.com'
).toLowerCase();

const IGNORED_PLATFORM_SUFFIXES = [
  '.hosted.app',
  '.web.app',
  '.firebaseapp.com',
  '.run.app',
];

const BYPASSED_SUBDOMAINS = new Set(['www', 'app', 'api', 'admin']);

// Rotas globais que continuam acessíveis normalmente mesmo dentro de um subdomínio
const PASSTHROUGH_PATHS = ['/account', '/login', '/como-funciona', '/cidade'];

function extractSubdomain(rawHost: string | null): string | null {
  if (!rawHost) return null;

  // Em proxies (Firebase App Hosting / Cloud Run), x-forwarded-host pode vir separado por vírgula
  const firstHost = rawHost.split(',')[0]?.trim().toLowerCase() ?? '';
  const hostname = firstHost.split(':')[0] ?? '';

  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === ROOT_DOMAIN ||
    hostname === `www.${ROOT_DOMAIN}`
  ) {
    return null;
  }

  if (IGNORED_PLATFORM_SUFFIXES.some((suffix) => hostname.endsWith(suffix))) {
    return null;
  }

  if (hostname.endsWith(`.${ROOT_DOMAIN}`)) {
    const sub = hostname.slice(0, -(ROOT_DOMAIN.length + 1));
    if (!sub || sub.includes('.') || BYPASSED_SUBDOMAINS.has(sub)) {
      return null;
    }
    return sub;
  }

  if (hostname.endsWith('.localhost')) {
    const sub = hostname.slice(0, -'.localhost'.length);
    if (!sub || sub.includes('.') || BYPASSED_SUBDOMAINS.has(sub)) {
      return null;
    }
    return sub;
  }

  return null;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Ignorar internals do Next.js, rotas de API, arquivos PWA e assets estáticos
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname === '/sw.js' ||
    pathname === '/manifest.webmanifest' ||
    pathname === '/robots.txt' ||
    pathname === '/sitemap.xml' ||
    pathname === '/favicon.ico' ||
    pathname.startsWith('/icons/') ||
    /\.[a-z0-9]+$/i.test(pathname)
  ) {
    return NextResponse.next();
  }

  const hostHeader =
    request.headers.get('x-forwarded-host') || request.headers.get('host');
  const firstHost = (hostHeader?.split(',')[0]?.trim().toLowerCase() ?? '');
  const hostnameOnly = firstHost.split(':')[0] ?? '';
  const subdomain = extractSubdomain(hostHeader);

  // Fluxo estilo FazFeira quando o domínio próprio (fazofertas.com) estiver ativo:
  // Link pode começar em https://fazofertas.com/cidade/sao-paulo (bom para WhatsApp/links)
  // e redireciona no navegador para https://sao-paulo.fazofertas.com (URL limpa da cidade).
  const isCustomRootHost =
    hostnameOnly === ROOT_DOMAIN || hostnameOnly === `www.${ROOT_DOMAIN}`;
  const isRscOrPrefetch =
    request.headers.has('rsc') ||
    request.headers.has('next-router-prefetch') ||
    request.headers.get('purpose') === 'prefetch';

  if (
    isCustomRootHost &&
    !isRscOrPrefetch &&
    (request.method === 'GET' || request.method === 'HEAD') &&
    pathname.startsWith('/cidade/')
  ) {
    const slug = pathname.slice('/cidade/'.length).split('/')[0]?.trim() ?? '';
    if (slug) {
      const resolution = resolveGeographicCity(slug);
      if (resolution.city?.canonicalSlug) {
        const targetUrl = request.nextUrl.clone();
        targetUrl.hostname = `${resolution.city.canonicalSlug}.${ROOT_DOMAIN}`;
        targetUrl.pathname = '/';
        return NextResponse.redirect(targetUrl, 308);
      }
    }
  }

  if (!subdomain) {
    return NextResponse.next();
  }

  const resolution = resolveGeographicCity(subdomain);

  // Redirecionamento canônico (ex: belem-pa.fazofertas.com -> belem.fazofertas.com)
  if (resolution.shouldRedirect && resolution.canonicalSlug && hostHeader) {
    const hasPort = firstHost.includes(':');
    const portPart = hasPort ? `:${firstHost.split(':')[1]}` : '';

    const suffix = hostnameOnly.endsWith('.localhost')
      ? '.localhost'
      : `.${ROOT_DOMAIN}`;

    const targetUrl = request.nextUrl.clone();
    targetUrl.host = `${resolution.canonicalSlug}${suffix}${portPart}`;
    return NextResponse.redirect(targetUrl, 308);
  }

  // Em subdomínios de produção (*.fazofertas.com), /login e /account redirecionam para o
  // domínio raiz autorizado no Firebase Auth, evitando auth/unauthorized-domain.
  if (
    hostnameOnly.endsWith(`.${ROOT_DOMAIN}`) &&
    (pathname === '/login' || pathname.startsWith('/account'))
  ) {
    const targetUrl = new URL(`https://${ROOT_DOMAIN}${pathname}`);
    request.nextUrl.searchParams.forEach((value, key) => {
      targetUrl.searchParams.set(key, value);
    });
    if (pathname === '/login' && !targetUrl.searchParams.get('returnTo')) {
      const canonicalSub =
        resolution.canonicalSlug ?? normalizeToSlug(subdomain);
      targetUrl.searchParams.set(
        'returnTo',
        `https://${canonicalSub}.${ROOT_DOMAIN}/`
      );
    }
    return NextResponse.redirect(targetUrl, 307);
  }

  // Permitir rotas funcionais globais sem reescrever para /cidade/
  if (PASSTHROUGH_PATHS.some((prefix) => pathname.startsWith(prefix))) {
    return NextResponse.next();
  }

  // Reescrita silenciosa da raiz do subdomínio para /cidade/[citySlug]
  if (pathname === '/') {
    const targetSlug =
      resolution.canonicalSlug ?? normalizeToSlug(subdomain);
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = `/cidade/${targetSlug}`;
    return NextResponse.rewrite(rewriteUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|icons/).*)',
  ],
};
