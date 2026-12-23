import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase/admin-sdk';
import { computeAiQuotaState } from '@/lib/billing/ai-credits';
import {
  BILLING_PERIOD_MS,
  GRACE_PERIOD_MS,
  isValidDeliveryMode,
  isValidReturnPolicy,
  SUBSCRIPTION_PRICE_BRL,
} from '@/lib/offers/constants';
import {
  type SerializedSubscription,
  type SerializedUserProfile,
  timestampToMs,
} from '@/lib/offers/serialize';
import type { SubscriptionStatus } from '@/types';

const DAY_MS = 24 * 60 * 60 * 1000;

function computeSubscriptionState(
  rawSub: Record<string, unknown> | undefined,
  nowMs: number
): SerializedSubscription {
  const storedStatus =
    (rawSub?.status as SubscriptionStatus | undefined) ?? 'none';
  const currentPeriodEndMs = timestampToMs(rawSub?.currentPeriodEnd);
  const storedGraceEndMs = timestampToMs(rawSub?.gracePeriodEndsAt);
  const gracePeriodEndsAtMs =
    storedGraceEndMs > 0
      ? storedGraceEndMs
      : currentPeriodEndMs > 0
        ? currentPeriodEndMs + GRACE_PERIOD_MS
        : 0;
  const lastPaidAtMs = timestampToMs(rawSub?.lastPaidAt);

  let effectiveStatus: SubscriptionStatus = storedStatus;

  if (
    (storedStatus === 'active' || storedStatus === 'grace_period') &&
    currentPeriodEndMs > 0
  ) {
    if (nowMs <= currentPeriodEndMs) {
      effectiveStatus = 'active';
    } else if (nowMs <= gracePeriodEndsAtMs) {
      effectiveStatus = 'grace_period';
    } else {
      effectiveStatus = 'blocked';
    }
  }

  const daysOverdue =
    currentPeriodEndMs > 0 && nowMs > currentPeriodEndMs
      ? Math.max(1, Math.floor((nowMs - currentPeriodEndMs) / DAY_MS))
      : 0;

  const graceDaysRemaining =
    effectiveStatus === 'grace_period' && gracePeriodEndsAtMs > nowMs
      ? Math.max(1, Math.ceil((gracePeriodEndsAtMs - nowMs) / DAY_MS))
      : 0;

  const activeDaysRemaining =
    effectiveStatus === 'active' && currentPeriodEndMs > nowMs
      ? Math.max(1, Math.ceil((currentPeriodEndMs - nowMs) / DAY_MS))
      : 0;

  return {
    status: effectiveStatus,
    planPrice: SUBSCRIPTION_PRICE_BRL,
    lastPaymentId:
      typeof rawSub?.lastPaymentId === 'string'
        ? rawSub.lastPaymentId
        : undefined,
    lastPaidAtMs: lastPaidAtMs || undefined,
    currentPeriodEndMs: currentPeriodEndMs || undefined,
    gracePeriodEndsAtMs: gracePeriodEndsAtMs || undefined,
    daysOverdue,
    graceDaysRemaining,
    activeDaysRemaining,
  };
}

/**
 * Atualiza em batch todas as ofertas ativas do usuário para bloqueadas por inadimplência.
 */
export async function blockUserOffersByBilling(uid: string): Promise<number> {
  const snapshot = await adminDb
    .collection('offers')
    .where('ownerId', '==', uid)
    .where('status', '==', 'active')
    .get();

  if (snapshot.empty) {
    return 0;
  }

  const nowMs = Date.now();
  const batch = adminDb.batch();
  let updated = 0;

  for (const docSnap of snapshot.docs) {
    const expiresAtMs = timestampToMs(docSnap.data().expiresAt);
    if (expiresAtMs > 0 && expiresAtMs <= nowMs) {
      batch.update(docSnap.ref, {
        status: 'expired',
        isOwnerBlocked: false,
      });
    } else {
      batch.update(docSnap.ref, {
        status: 'paused_by_billing',
        isOwnerBlocked: true,
      });
    }
    updated++;
  }

  await batch.commit();
  return updated;
}

/**
 * Reativa em batch todas as ofertas pausadas por cobrança que ainda não expiraram.
 */
export async function reactivateUserOffers(uid: string): Promise<number> {
  const snapshot = await adminDb
    .collection('offers')
    .where('ownerId', '==', uid)
    .where('status', '==', 'paused_by_billing')
    .get();

  if (snapshot.empty) {
    return 0;
  }

  const nowMs = Date.now();
  const batch = adminDb.batch();
  let reactivated = 0;

  for (const docSnap of snapshot.docs) {
    const expiresAtMs = timestampToMs(docSnap.data().expiresAt);
    if (expiresAtMs > nowMs) {
      batch.update(docSnap.ref, {
        status: 'active',
        isOwnerBlocked: false,
      });
      reactivated++;
    } else {
      batch.update(docSnap.ref, {
        status: 'expired',
        isOwnerBlocked: false,
      });
    }
  }

  await batch.commit();
  return reactivated;
}

/**
 * Garante que o documento users/{uid} exista e aplica lazy enforcement da regra de 10 dias.
 */
export async function evaluateAndSyncUserSubscription(params: {
  uid: string;
  email?: string;
  displayName?: string;
  photoURL?: string;
}): Promise<SerializedUserProfile> {
  const userRef = adminDb.collection('users').doc(params.uid);
  const snap = await userRef.get();
  const nowMs = Date.now();

  if (!snap.exists) {
    const initialProfile = {
      uid: params.uid,
      displayName: params.displayName || 'Anunciante',
      email: params.email || '',
      ...(params.photoURL ? { photoURL: params.photoURL } : {}),
      subscription: {
        status: 'none' as const,
        planPrice: SUBSCRIPTION_PRICE_BRL,
      },
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    await userRef.set(initialProfile);

    return {
      uid: params.uid,
      displayName: initialProfile.displayName,
      email: initialProfile.email,
      photoURL: params.photoURL,
      subscription: {
        status: 'none',
        planPrice: SUBSCRIPTION_PRICE_BRL,
        daysOverdue: 0,
        graceDaysRemaining: 0,
        activeDaysRemaining: 0,
      },
      aiQuota: computeAiQuotaState(undefined, nowMs),
    };
  }

  const data = snap.data() as Record<string, unknown>;
  const rawSub = data.subscription as Record<string, unknown> | undefined;
  const storedStatus = (rawSub?.status as SubscriptionStatus) ?? 'none';
  const evaluated = computeSubscriptionState(rawSub, nowMs);

  // Lazy enforcement: sincroniza transição active -> grace_period -> blocked
  if (evaluated.status !== storedStatus) {
    await userRef.update({
      'subscription.status': evaluated.status,
      updatedAt: FieldValue.serverTimestamp(),
    });

    if (evaluated.status === 'blocked') {
      await blockUserOffersByBilling(params.uid);
    }
  }

  return {
    uid: params.uid,
    displayName: String(data.displayName || params.displayName || 'Anunciante'),
    email: String(data.email || params.email || ''),
    photoURL:
      typeof data.photoURL === 'string' && data.photoURL
        ? data.photoURL
        : params.photoURL,
    whatsapp: typeof data.whatsapp === 'string' ? data.whatsapp : undefined,
    city: typeof data.city === 'string' ? data.city : undefined,
    state: typeof data.state === 'string' ? data.state : undefined,
    citySlug: typeof data.citySlug === 'string' ? data.citySlug : undefined,
    deliveryMode: isValidDeliveryMode(data.deliveryMode)
      ? data.deliveryMode
      : undefined,
    returnPolicy: isValidReturnPolicy(data.returnPolicy)
      ? data.returnPolicy
      : undefined,
    affiliateSlug:
      typeof data.affiliateSlug === 'string' && data.affiliateSlug
        ? data.affiliateSlug
        : undefined,
    affiliateMattWord:
      typeof data.affiliateMattWord === 'string' && data.affiliateMattWord
        ? data.affiliateMattWord
        : undefined,
    affiliateMattTool:
      typeof data.affiliateMattTool === 'string' && data.affiliateMattTool
        ? data.affiliateMattTool
        : undefined,
    subscription: evaluated,
    aiQuota: computeAiQuotaState(data, nowMs),
  };
}

/**
 * Ativa ou renova a assinatura de R$ 30,00 com idempotência em payments/{paymentId}
 * e reativa ofertas pausadas por inadimplência que ainda estejam dentro dos 40 dias.
 */
export async function activateSubscriptionFromPayment(params: {
  userId: string;
  paymentId: string;
  amount: number;
  status: string;
  paymentMethod?: string;
}): Promise<{ alreadyProcessed: boolean; reactivatedOffers: number }> {
  const paymentRef = adminDb.collection('payments').doc(params.paymentId);
  const userRef = adminDb.collection('users').doc(params.userId);
  const nowMs = Date.now();

  const alreadyProcessed = await adminDb.runTransaction(async (tx) => {
    const existingPayment = await tx.get(paymentRef);
    if (existingPayment.exists) {
      return true;
    }

    const userSnap = await tx.get(userRef);
    const userData = (userSnap.data() ?? {}) as Record<string, unknown>;
    const currentSub = (userData.subscription ?? {}) as Record<string, unknown>;
    const currentEndMs = timestampToMs(currentSub.currentPeriodEnd);

    const baseDateMs = currentEndMs > nowMs ? currentEndMs : nowMs;
    const newPeriodEndMs = baseDateMs + BILLING_PERIOD_MS;
    const newGraceEndMs = newPeriodEndMs + GRACE_PERIOD_MS;

    const nowTs = Timestamp.fromMillis(nowMs);
    const periodEndTs = Timestamp.fromMillis(newPeriodEndMs);
    const graceEndTs = Timestamp.fromMillis(newGraceEndMs);

    tx.set(paymentRef, {
      paymentId: params.paymentId,
      userId: params.userId,
      purchaseType: 'subscription',
      amount: params.amount,
      currency: 'BRL',
      status: params.status,
      paymentMethod: params.paymentMethod ?? 'mercadopago',
      periodEndGranted: periodEndTs,
      createdAt: nowTs,
    });

    if (userSnap.exists) {
      tx.update(userRef, {
        'subscription.status': 'active',
        'subscription.planPrice': SUBSCRIPTION_PRICE_BRL,
        'subscription.lastPaymentId': params.paymentId,
        'subscription.lastPaidAt': nowTs,
        'subscription.currentPeriodEnd': periodEndTs,
        'subscription.gracePeriodEndsAt': graceEndTs,
        updatedAt: nowTs,
      });
    } else {
      tx.set(userRef, {
        uid: params.userId,
        displayName: 'Anunciante',
        email: '',
        subscription: {
          status: 'active',
          planPrice: SUBSCRIPTION_PRICE_BRL,
          lastPaymentId: params.paymentId,
          lastPaidAt: nowTs,
          currentPeriodEnd: periodEndTs,
          gracePeriodEndsAt: graceEndTs,
        },
        createdAt: nowTs,
        updatedAt: nowTs,
      });
    }

    return false;
  });

  if (alreadyProcessed) {
    return { alreadyProcessed: true, reactivatedOffers: 0 };
  }

  const reactivatedOffers = await reactivateUserOffers(params.userId);
  return { alreadyProcessed: false, reactivatedOffers };
}
