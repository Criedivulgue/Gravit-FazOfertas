import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '@/lib/firebase/admin-sdk';

function getAllowedAdminEmails(): Set<string> {
  const raw = process.env.SUPER_ADMIN_EMAILS || 'fazofertas@gmail.com';
  return new Set(
    raw
      .split(',')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function isSuperAdminDecodedToken(decoded: DecodedIdToken): boolean {
  if (decoded.superadmin === true || decoded.role === 'superadmin') {
    return true;
  }

  const email = decoded.email?.trim().toLowerCase();
  if (!email) {
    return false;
  }

  const allowedEmails = getAllowedAdminEmails();
  if (!allowedEmails.has(email)) {
    return false;
  }

  // Exige e-mail verificado (ou login via Google) para evitar spoofing por cadastro sem verificação
  return (
    decoded.email_verified === true ||
    decoded.firebase?.sign_in_provider === 'google.com'
  );
}

export async function verifySuperAdminToken(
  idToken: string
): Promise<DecodedIdToken | null> {
  if (!idToken) return null;
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    if (!isSuperAdminDecodedToken(decoded)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}
