import { Timestamp } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase/admin-sdk';
import {
  AI_CREDITS_PACK_AMOUNT,
  AI_DAILY_FREE_LIMIT,
  SUBSCRIPTION_PRICE_BRL,
} from '@/lib/offers/constants';
import type { SerializedAiQuota } from '@/lib/offers/serialize';

/**
 * Retorna a chave do dia atual (YYYY-MM-DD) no fuso oficial do Brasil (Brasília).
 */
export function getBrazilDateKey(nowMs = Date.now()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(nowMs));
}

export function computeAiQuotaState(
  rawUserData: Record<string, unknown> | undefined,
  nowMs = Date.now()
): SerializedAiQuota {
  const dateKey = getBrazilDateKey(nowMs);
  const rawUsage = rawUserData?.aiDailyUsage as
    | { date?: unknown; count?: unknown }
    | undefined;

  const isSameDay = typeof rawUsage?.date === 'string' && rawUsage.date === dateKey;
  const rawCount = isSameDay ? Number(rawUsage?.count ?? 0) : 0;
  const dailyUsed = Number.isFinite(rawCount) ? Math.max(0, Math.floor(rawCount)) : 0;
  const dailyRemaining = Math.max(0, AI_DAILY_FREE_LIMIT - dailyUsed);

  const rawPaid = Number(rawUserData?.aiCredits ?? 0);
  const paidCredits = Number.isFinite(rawPaid) ? Math.max(0, Math.floor(rawPaid)) : 0;

  return {
    dailyLimit: AI_DAILY_FREE_LIMIT,
    dailyUsed,
    dailyRemaining,
    paidCredits,
    totalAvailable: dailyRemaining + paidCredits,
    dateKey,
  };
}

export async function getUserAiQuota(uid: string): Promise<SerializedAiQuota> {
  const snap = await adminDb.collection('users').doc(uid).get();
  const data = snap.exists ? (snap.data() as Record<string, unknown>) : undefined;
  return computeAiQuotaState(data);
}

export interface ConsumeAiQuotaResult {
  allowed: boolean;
  source: 'daily_free' | 'paid_credits' | 'exhausted';
  quota: SerializedAiQuota;
}

/**
 * Consome 1 uso de busca com IA de forma atômica:
 * primeiro usa a cota diária gratuita (3/dia); depois consome os créditos comprados.
 */
export async function consumeAiSearchQuota(
  uid: string
): Promise<ConsumeAiQuotaResult> {
  const userRef = adminDb.collection('users').doc(uid);
  const nowMs = Date.now();
  const dateKey = getBrazilDateKey(nowMs);
  const nowTs = Timestamp.fromMillis(nowMs);

  return adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    const data = snap.exists ? (snap.data() as Record<string, unknown>) : undefined;
    const currentQuota = computeAiQuotaState(data, nowMs);

    if (currentQuota.dailyRemaining > 0) {
      const nextUsed = currentQuota.dailyUsed + 1;
      const nextUsage = { date: dateKey, count: nextUsed };

      if (snap.exists) {
        tx.update(userRef, {
          aiDailyUsage: nextUsage,
          updatedAt: nowTs,
        });
      } else {
        tx.set(userRef, {
          uid,
          displayName: 'Usuário FazOfertas',
          email: '',
          subscription: {
            status: 'none',
            planPrice: SUBSCRIPTION_PRICE_BRL,
          },
          aiCredits: 0,
          aiDailyUsage: nextUsage,
          createdAt: nowTs,
          updatedAt: nowTs,
        });
      }

      const nextDailyRemaining = Math.max(0, AI_DAILY_FREE_LIMIT - nextUsed);
      return {
        allowed: true,
        source: 'daily_free' as const,
        quota: {
          ...currentQuota,
          dailyUsed: nextUsed,
          dailyRemaining: nextDailyRemaining,
          totalAvailable: nextDailyRemaining + currentQuota.paidCredits,
        },
      };
    }

    if (currentQuota.paidCredits > 0) {
      const nextPaid = currentQuota.paidCredits - 1;
      tx.update(userRef, {
        aiCredits: nextPaid,
        updatedAt: nowTs,
      });

      return {
        allowed: true,
        source: 'paid_credits' as const,
        quota: {
          ...currentQuota,
          paidCredits: nextPaid,
          totalAvailable: nextPaid,
        },
      };
    }

    return {
      allowed: false,
      source: 'exhausted' as const,
      quota: currentQuota,
    };
  });
}

/**
 * Credita +100 buscas com IA (R$ 30,00) com idempotência em payments/{paymentId}.
 */
export async function grantAiCreditsFromPayment(params: {
  userId: string;
  paymentId: string;
  amount: number;
  status: string;
  paymentMethod?: string;
}): Promise<{ alreadyProcessed: boolean; newBalance: number }> {
  const paymentRef = adminDb.collection('payments').doc(params.paymentId);
  const userRef = adminDb.collection('users').doc(params.userId);
  const nowMs = Date.now();
  const nowTs = Timestamp.fromMillis(nowMs);

  return adminDb.runTransaction(async (tx) => {
    const existingPayment = await tx.get(paymentRef);
    const userSnap = await tx.get(userRef);
    const userData = (userSnap.data() ?? {}) as Record<string, unknown>;
    const currentCredits = Math.max(
      0,
      Math.floor(Number(userData.aiCredits ?? 0) || 0)
    );

    if (existingPayment.exists) {
      return { alreadyProcessed: true, newBalance: currentCredits };
    }

    const newBalance = currentCredits + AI_CREDITS_PACK_AMOUNT;

    tx.set(paymentRef, {
      paymentId: params.paymentId,
      userId: params.userId,
      purchaseType: 'ai_credits',
      creditsGranted: AI_CREDITS_PACK_AMOUNT,
      amount: params.amount,
      currency: 'BRL',
      status: params.status,
      paymentMethod: params.paymentMethod ?? 'mercadopago',
      createdAt: nowTs,
    });

    if (userSnap.exists) {
      tx.update(userRef, {
        aiCredits: newBalance,
        lastAiCreditsPaymentId: params.paymentId,
        updatedAt: nowTs,
      });
    } else {
      tx.set(userRef, {
        uid: params.userId,
        displayName: 'Usuário FazOfertas',
        email: '',
        subscription: {
          status: 'none',
          planPrice: SUBSCRIPTION_PRICE_BRL,
        },
        aiCredits: newBalance,
        lastAiCreditsPaymentId: params.paymentId,
        createdAt: nowTs,
        updatedAt: nowTs,
      });
    }

    return { alreadyProcessed: false, newBalance };
  });
}
