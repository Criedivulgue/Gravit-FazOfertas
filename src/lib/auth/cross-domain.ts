export const SSO_COOKIE_NAME = 'fazofertas_auth_token';

const ROOT_DOMAIN = (
  process.env.NEXT_PUBLIC_ROOT_DOMAIN || 'fazofertas.com'
).toLowerCase();

const SYSTEM_SUBDOMAINS = new Set(['www', 'app', 'api', 'admin']);

export function getRootDomain(): string {
  return ROOT_DOMAIN;
}

export function isProductionCitySubdomain(): boolean {
  if (typeof window === 'undefined') return false;
  const hostname = window.location.hostname.toLowerCase();
  if (!hostname.endsWith(`.${ROOT_DOMAIN}`)) {
    return false;
  }
  const sub = hostname.slice(0, -(ROOT_DOMAIN.length + 1));
  return Boolean(sub && !sub.includes('.') && !SYSTEM_SUBDOMAINS.has(sub));
}

export function getRootCookieDomain(): string {
  if (typeof window === 'undefined') return '';
  const hostname = window.location.hostname.toLowerCase();
  if (hostname === ROOT_DOMAIN || hostname.endsWith(`.${ROOT_DOMAIN}`)) {
    return `; domain=.${ROOT_DOMAIN}`;
  }
  return '';
}

export function setCrossDomainAuthCookie(token: string): void {
  if (typeof document === 'undefined' || !token) return;
  const domain = getRootCookieDomain();
  const maxAge = 60 * 60 * 24 * 7; // 7 dias
  const isSecure =
    typeof window !== 'undefined' && window.location.protocol === 'https:'
      ? '; Secure'
      : '';
  document.cookie = `${SSO_COOKIE_NAME}=${encodeURIComponent(token)}; path=/${domain}; max-age=${maxAge}; SameSite=Lax${isSecure}`;
}

export function clearCrossDomainAuthCookie(): void {
  if (typeof document === 'undefined') return;
  const domain = getRootCookieDomain();
  const isSecure =
    typeof window !== 'undefined' && window.location.protocol === 'https:'
      ? '; Secure'
      : '';
  document.cookie = `${SSO_COOKIE_NAME}=; path=/${domain}; max-age=0; SameSite=Lax${isSecure}`;
  document.cookie = `${SSO_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax${isSecure}`;
}

export function getCentralAuthUrl(
  targetPath: '/login' | '/account',
  searchParams?: { toString(): string } | string | null
): string {
  const rawQuery =
    typeof searchParams === 'string'
      ? searchParams
      : searchParams?.toString() || '';
  const params = new URLSearchParams(rawQuery);
  const query = params.toString();
  const relative = `${targetPath}${query ? `?${query}` : ''}`;

  if (isProductionCitySubdomain()) {
    return `https://${ROOT_DOMAIN}${relative}`;
  }
  return relative;
}

export function isSafeReturnToUrl(candidate: string | null | undefined): boolean {
  if (!candidate) return false;
  if (candidate.startsWith('/') && !candidate.startsWith('//')) {
    return true;
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    return host === ROOT_DOMAIN || host.endsWith(`.${ROOT_DOMAIN}`);
  } catch {
    return false;
  }
}

export function isInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /Instagram|FBAN|FBAV|WhatsApp|TikTok|Line\/|Musical\.ly|Snapchat/i.test(
    ua
  );
}
