'use server';

import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';
import { isSuperAdminDecodedToken } from '@/lib/auth/super-admin';
import { adminAuth, adminDb } from '@/lib/firebase/admin-sdk';
import { evaluateAndSyncUserSubscription } from '@/lib/billing/subscription';
import { resolveGeographicCity } from '@/lib/city-resolution';
import {
  serializeAdminMessageDoc,
  type SerializedUserProfile,
  serializeOfferDoc,
} from '@/lib/offers/serialize';
import { normalizeBrazilWhatsapp } from '@/lib/utils';
import type { SerializedAdminMessage, SerializedOffer } from '@/types';

const UpdateProfileSchema = z.object({
  displayName: z.string().trim().min(2, 'Nome muito curto.').max(60),
  whatsapp: z.string().trim().max(20).optional().default(''),
  citySlug: z.string().trim().optional().default(''),
  deliveryMode: z
    .enum(['frete_gratis', 'pegar_na_loja', 'a_combinar'])
    .default('a_combinar'),
  returnPolicy: z
    .enum(['sete_dias', 'na_loja', 'a_combinar', 'nao_aplica'])
    .default('a_combinar'),
});

export interface AccountStateResult {
  ok: true;
  profile: SerializedUserProfile;
  offers: SerializedOffer[];
  activeCount: number;
  messages: SerializedAdminMessage[];
}

export interface ActionErrorResult {
  ok: false;
  error: string;
}

export async function syncAccountState(
  idToken: string
): Promise<AccountStateResult | ActionErrorResult> {
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const profile = await evaluateAndSyncUserSubscription({
      uid: decoded.uid,
      email: decoded.email,
      displayName: decoded.name,
      photoURL: decoded.picture,
    });

    const [offersSnap, globalMsgsSnap, directMsgsSnap] = await Promise.all([
      adminDb
        .collection('offers')
        .where('ownerId', '==', decoded.uid)
        .orderBy('createdAt', 'desc')
        .get(),
      adminDb
        .collection('adminMessages')
        .where('targetType', '==', 'all')
        .orderBy('createdAt', 'desc')
        .limit(20)
        .get(),
      adminDb
        .collection('adminMessages')
        .where('targetUserId', '==', decoded.uid)
        .orderBy('createdAt', 'desc')
        .limit(20)
        .get(),
    ]);

    const nowMs = Date.now();
    const expiredRefs: FirebaseFirestore.DocumentReference[] = [];
    const offers: SerializedOffer[] = [];
    let activeCount = 0;

    for (const docSnap of offersSnap.docs) {
      const data = docSnap.data() as Record<string, unknown>;
      const serialized = serializeOfferDoc(docSnap.id, data);

      if (data.status === 'active' && serialized.expiresAtMs <= nowMs) {
        expiredRefs.push(docSnap.ref);
      }

      if (serialized.status === 'active' && serialized.expiresAtMs > nowMs) {
        activeCount++;
      }

      offers.push(serialized);
    }

    // Lazy expiration: atualiza no banco as ofertas que acabaram de passar de 40 dias
    if (expiredRefs.length > 0) {
      const batch = adminDb.batch();
      for (const ref of expiredRefs) {
        batch.update(ref, { status: 'expired', isOwnerBlocked: false });
      }
      await batch.commit();
    }

    const messageMap = new Map<string, SerializedAdminMessage>();
    for (const docSnap of [...directMsgsSnap.docs, ...globalMsgsSnap.docs]) {
      if (!messageMap.has(docSnap.id)) {
        messageMap.set(
          docSnap.id,
          serializeAdminMessageDoc(
            docSnap.id,
            docSnap.data() as Record<string, unknown>,
            decoded.uid
          )
        );
      }
    }
    const messages = Array.from(messageMap.values()).sort(
      (a, b) => b.createdAtMs - a.createdAtMs
    );

    return {
      ok: true,
      profile: {
        ...profile,
        isSuperAdmin: isSuperAdminDecodedToken(decoded),
      },
      offers,
      activeCount,
      messages,
    };
  } catch (error) {
    console.error('[actions/account] syncAccountState erro:', error);
    return {
      ok: false,
      error: 'Não foi possível carregar os dados da sua conta.',
    };
  }
}

export async function updateUserProfile(
  idToken: string,
  input: z.infer<typeof UpdateProfileSchema>
): Promise<{ ok: true } | ActionErrorResult> {
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const parsed = UpdateProfileSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? 'Dados de perfil inválidos.',
      };
    }

    const rawWhatsapp = parsed.data.whatsapp.trim();
    const whatsappDigits = rawWhatsapp
      ? normalizeBrazilWhatsapp(rawWhatsapp)
      : '';
    if (
      whatsappDigits &&
      (whatsappDigits.length < 12 || whatsappDigits.length > 13)
    ) {
      return {
        ok: false,
        error: 'Informe um número de WhatsApp válido com DDD (ex: 81999999999).',
      };
    }

    let cityUpdate: Record<string, string> = {};

    if (parsed.data.citySlug) {
      const resolved = resolveGeographicCity(parsed.data.citySlug);
      if (resolved.city) {
        cityUpdate = {
          city: resolved.city.city,
          state: resolved.city.uf,
          citySlug: resolved.city.canonicalSlug,
        };
      }
    }

    await adminDb
      .collection('users')
      .doc(decoded.uid)
      .set(
        {
          uid: decoded.uid,
          displayName: parsed.data.displayName,
          ...(whatsappDigits ? { whatsapp: whatsappDigits } : {}),
          ...cityUpdate,
          deliveryMode: parsed.data.deliveryMode,
          returnPolicy: parsed.data.returnPolicy,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

    return { ok: true };
  } catch (error) {
    console.error('[actions/account] updateUserProfile erro:', error);
    return {
      ok: false,
      error: 'Não foi possível atualizar seu perfil.',
    };
  }
}

export async function markAdminMessageAsRead(
  idToken: string,
  messageId: string
): Promise<{ ok: true } | ActionErrorResult> {
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const msgRef = adminDb.collection('adminMessages').doc(messageId);
    const snap = await msgRef.get();

    if (!snap.exists) {
      return { ok: false, error: 'Mensagem não encontrada.' };
    }

    const data = snap.data() as Record<string, unknown>;
    if (data.targetType !== 'all' && data.targetUserId !== decoded.uid) {
      return { ok: false, error: 'Sem permissão para esta mensagem.' };
    }

    await msgRef.update({
      readBy: FieldValue.arrayUnion(decoded.uid),
    });

    return { ok: true };
  } catch (error) {
    console.error('[actions/account] markAdminMessageAsRead erro:', error);
    return { ok: false, error: 'Falha ao marcar mensagem como lida.' };
  }
}

const RESERVED_AFFILIATE_SLUGS = new Set([
  'admin',
  'account',
  'login',
  'api',
  'cidade',
  'oferta',
  'como-funciona',
  'a',
  'loja',
  'sitemap',
  'robots',
]);

const AffiliateSettingsSchema = z.object({
  affiliateSlug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'O nome da sua loja deve ter pelo menos 3 caracteres.')
    .max(30, 'O nome da sua loja deve ter no máximo 30 caracteres.')
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      'Use apenas letras minúsculas, números e hífen (ex: lojadojoao).'
    ),
  affiliateMattWord: z
    .string()
    .trim()
    .min(3, 'Informe sua etiqueta matt_word do Mercado Livre.')
    .max(60),
  affiliateMattTool: z
    .string()
    .trim()
    .regex(/^\d{4,20}$/, 'O código matt_tool deve conter apenas números.'),
});

export async function updateAffiliateSettings(
  idToken: string,
  input: z.infer<typeof AffiliateSettingsSchema>
): Promise<{ ok: true } | ActionErrorResult> {
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const userSnap = await adminDb.collection('users').doc(decoded.uid).get();
    const userData = userSnap.data() as
      | { role?: string; subscription?: { status?: string } }
      | undefined;
    const subStatus = userData?.subscription?.status;
    const isAdmin =
      userData?.role === 'super_admin' ||
      decoded.email?.toLowerCase() === 'fazofertas@gmail.com';
    if (!isAdmin && subStatus !== 'active' && subStatus !== 'grace_period') {
      return {
        ok: false,
        error:
          'Ative seus 30 dias grátis ou sua assinatura para liberar sua vitrine de afiliado.',
      };
    }

    const parsed = AffiliateSettingsSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? 'Dados de afiliado inválidos.',
      };
    }

    const { affiliateSlug, affiliateMattWord, affiliateMattTool } = parsed.data;
    if (RESERVED_AFFILIATE_SLUGS.has(affiliateSlug)) {
      return {
        ok: false,
        error: 'Este nome é reservado pelo sistema. Escolha outro.',
      };
    }

    const existingSnap = await adminDb
      .collection('users')
      .where('affiliateSlug', '==', affiliateSlug)
      .limit(2)
      .get();

    const takenByOther = existingSnap.docs.some((d) => d.id !== decoded.uid);
    if (takenByOther) {
      return {
        ok: false,
        error: 'Este link de loja já está em uso. Escolha outro nome.',
      };
    }

    await adminDb
      .collection('users')
      .doc(decoded.uid)
      .set(
        {
          uid: decoded.uid,
          affiliateSlug,
          affiliateMattWord,
          affiliateMattTool,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

    return { ok: true };
  } catch (error) {
    console.error('[actions/account] updateAffiliateSettings erro:', error);
    return {
      ok: false,
      error: 'Não foi possível salvar suas configurações de afiliado.',
    };
  }
}

export async function checkEmailHasGoogleOnly(
  rawEmail: string
): Promise<boolean> {
  const email = rawEmail.trim().toLowerCase();
  if (!email || !email.includes('@')) return false;

  try {
    const userRecord = await adminAuth.getUserByEmail(email);
    const providers = userRecord.providerData.map((p) => p.providerId);
    return (
      providers.includes('google.com') && !providers.includes('password')
    );
  } catch {
    return false;
  }
}

export async function activateFreeTrial(
  idToken: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const userRef = adminDb.collection('users').doc(decoded.uid);
    const snap = await userRef.get();
    const data = snap.data() as
      | {
          subscription?: {
            status?: string;
            trialUsed?: boolean;
            currentPeriodEnd?: unknown;
          };
        }
      | undefined;

    const sub = data?.subscription;
    if (sub?.status && sub.status !== 'none') {
      return {
        ok: false,
        error: 'Sua conta já possui ou já teve uma assinatura ativa.',
      };
    }
    if (sub?.trialUsed || sub?.currentPeriodEnd) {
      return {
        ok: false,
        error: 'O período promocional de 30 dias grátis já foi utilizado nesta conta.',
      };
    }

    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const periodEnd = new Date(Date.now() + thirtyDaysMs);

    await userRef.set(
      {
        subscription: {
          status: 'active',
          currentPeriodEnd: periodEnd,
          trialUsed: true,
        },
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return { ok: true };
  } catch (error) {
    console.error('[actions/account] activateFreeTrial erro:', error);
    return {
      ok: false,
      error: 'Não foi possível ativar os 30 dias grátis agora.',
    };
  }
}
