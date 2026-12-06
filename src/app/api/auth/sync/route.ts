import { NextRequest, NextResponse } from 'next/server';
import { SSO_COOKIE_NAME } from '@/lib/auth/cross-domain';
import { adminAuth } from '@/lib/firebase/admin-sdk';

/**
 * Sincronização Cross-Subdomain SSO (.fazofertas.com).
 * Valida o ID Token armazenado no cookie compartilhado e emite um Custom Token
 * para autenticar o usuário automaticamente ao navegar entre o domínio raiz e subdomínios.
 */
export async function POST(req: NextRequest) {
  try {
    const cookieToken = req.cookies.get(SSO_COOKIE_NAME)?.value;
    if (!cookieToken) {
      return NextResponse.json({ authenticated: false }, { status: 200 });
    }

    const decoded = await adminAuth.verifyIdToken(cookieToken);
    if (!decoded?.uid) {
      return NextResponse.json({ authenticated: false }, { status: 200 });
    }

    const customToken = await adminAuth.createCustomToken(decoded.uid);
    return NextResponse.json({
      authenticated: true,
      customToken,
      uid: decoded.uid,
      email: decoded.email ?? null,
    });
  } catch {
    return NextResponse.json({ authenticated: false }, { status: 200 });
  }
}
