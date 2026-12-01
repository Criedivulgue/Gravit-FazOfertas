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
  const subdomain = extractSubdomain(hostHeader);

  if (!subdomain) {
    return NextResponse.next();
  }

  const resolution = resolveGeographicCity(subdomain);

  // Redirecionamento canônico (ex: belem-pa.fazofertas.com -> belem.fazofertas.com)
  if (resolution.shouldRedirect && resolution.canonicalSlug && hostHeader) {
    const firstHost = hostHeader.split(',')[0]?.trim() ?? '';
    const hasPort = firstHost.includes(':');
    const portPart = hasPort ? `:${firstHost.split(':')[1]}` : '';
    const hostnameOnly = firstHost.split(':')[0] ?? '';

    const suffix = hostnameOnly.endsWith('.localhost')
      ? '.localhost'
      : `.${ROOT_DOMAIN}`;

    const targetUrl = request.nextUrl.clone();
    targetUrl.host = `${resolution.canonicalSlug}${suffix}${portPart}`;
    return NextResponse.redirect(targetUrl, 308);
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
