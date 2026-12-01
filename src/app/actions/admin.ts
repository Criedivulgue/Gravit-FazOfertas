'use server';

import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';
import { verifySuperAdminToken } from '@/lib/auth/super-admin';
import { adminDb } from '@/lib/firebase/admin-sdk';
import {
  GRACE_PERIOD_MS,
  SUBSCRIPTION_PRICE_BRL,
} from '@/lib/offers/constants';
import {
  serializeAdminMessageDoc,
  timestampToMs,
} from '@/lib/offers/serialize';
import type {
  SerializedAdminMessage,
  SubscriptionStatus,
} from '@/types';

export interface AdminUserRow {
  uid: string;
  displayName: string;
  email: string;
  city?: string;
  state?: string;
  whatsapp?: string;
  subscriptionStatus: SubscriptionStatus;
  currentPeriodEndMs?: number;
  lastPaidAtMs?: number;
  activeOffersCount: number;
  createdAtMs: number;
}

export interface AdminPaymentRow {
  id: string;
  paymentId: string;
  userId: string;
  userEmail?: string;
  userName?: string;
  amount: number;
  status: string;
  paymentMethod: string;
  createdAtMs: number;
}

export interface AdminDashboardKpis {
  totalRevenueBRL: number;
  monthRevenueBRL: number;
  estimatedMrrBRL: number;
  totalUsers: number;
  activeCount: number;
  graceCount: number;
  blockedCount: number;
  noneCount: number;
  totalActiveOffers: number;
}

export interface AdminDashboardResult {
  ok: true;
  kpis: AdminDashboardKpis;
  users: AdminUserRow[];
  payments: AdminPaymentRow[];
  messages: SerializedAdminMessage[];
}

export interface AdminActionError {
  ok: false;
  error: string;
}

const SendMessageSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Informe um título para a mensagem.')
    .max(100, 'O título deve ter no máximo 100 caracteres.'),
  body: z
    .string()
    .trim()
    .min(3, 'Escreva o conteúdo da mensagem.')
    .max(1000, 'A mensagem deve ter no máximo 1000 caracteres.'),
  type: z.enum(['info', 'warning', 'billing']).default('info'),
  targetType: z.enum(['all', 'user']).default('all'),
  targetUserId: z.string().trim().optional(),
});

function resolveEffectiveStatus(
  rawSub: Record<string, unknown> | undefined,
  nowMs: number
): SubscriptionStatus {
  const stored = (rawSub?.status as SubscriptionStatus | undefined) ?? 'none';
  const periodEndMs = timestampToMs(rawSub?.currentPeriodEnd);
  const graceEndMs =
    timestampToMs(rawSub?.gracePeriodEndsAt) ||
    (periodEndMs > 0 ? periodEndMs + GRACE_PERIOD_MS : 0);

  if ((stored === 'active' || stored === 'grace_period') && periodEndMs > 0) {
    if (nowMs <= periodEndMs) return 'active';
    if (nowMs <= graceEndMs) return 'grace_period';
    return 'blocked';
  }

  return stored;
}

export async function getAdminDashboardData(
  idToken: string
): Promise<AdminDashboardResult | AdminActionError> {
  const adminToken = await verifySuperAdminToken(idToken);
  if (!adminToken) {
    return {
      ok: false,
      error: 'Acesso restrito ao Super Administrador.',
    };
  }

  try {
    const nowMs = Date.now();
    const currentDate = new Date(nowMs);
    const monthStartMs = new Date(
      currentDate.getFullYear(),
      currentDate.getMonth(),
      1
    ).getTime();

    const [usersSnap, paymentsSnap, activeOffersSnap, messagesSnap] =
      await Promise.all([
        adminDb.collection('users').limit(500).get(),
        adminDb
          .collection('payments')
          .orderBy('createdAt', 'desc')
          .limit(200)
          .get(),
        adminDb
          .collection('offers')
          .where('status', '==', 'active')
          .get(),
        adminDb
          .collection('adminMessages')
          .orderBy('createdAt', 'desc')
          .limit(100)
          .get(),
      ]);

    const activeOffersByOwner = new Map<string, number>();
    let totalActiveOffers = 0;

    for (const offerDoc of activeOffersSnap.docs) {
      const data = offerDoc.data() as Record<string, unknown>;
      const expiresAtMs = timestampToMs(data.expiresAt);
      if (expiresAtMs > nowMs) {
        const ownerId = String(data.ownerId ?? '');
        activeOffersByOwner.set(
          ownerId,
          (activeOffersByOwner.get(ownerId) ?? 0) + 1
        );
        totalActiveOffers++;
      }
    }

    const userLookup = new Map<string, { email: string; name: string }>();
    let activeCount = 0;
    let graceCount = 0;
    let blockedCount = 0;
    let noneCount = 0;

    const users: AdminUserRow[] = usersSnap.docs.map((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      const sub = data.subscription as Record<string, unknown> | undefined;
      const status = resolveEffectiveStatus(sub, nowMs);

      if (status === 'active') activeCount++;
      else if (status === 'grace_period') graceCount++;
      else if (status === 'blocked') blockedCount++;
      else noneCount++;

      const displayName = String(data.displayName || 'Anunciante');
      const email = String(data.email || '');
      userLookup.set(docSnap.id, { email, name: displayName });

      return {
        uid: docSnap.id,
        displayName,
        email,
        city: typeof data.city === 'string' ? data.city : undefined,
        state: typeof data.state === 'string' ? data.state : undefined,
        whatsapp:
          typeof data.whatsapp === 'string' ? data.whatsapp : undefined,
        subscriptionStatus: status,
        currentPeriodEndMs: timestampToMs(sub?.currentPeriodEnd) || undefined,
        lastPaidAtMs: timestampToMs(sub?.lastPaidAt) || undefined,
        activeOffersCount: activeOffersByOwner.get(docSnap.id) ?? 0,
        createdAtMs: timestampToMs(data.createdAt),
      };
    });

    users.sort((a, b) => b.createdAtMs - a.createdAtMs);

    let totalRevenueBRL = 0;
    let monthRevenueBRL = 0;

    const payments: AdminPaymentRow[] = paymentsSnap.docs.map((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      const amount = Number(data.amount ?? 0);
      const status = String(data.status ?? '');
      const createdAtMs = timestampToMs(data.createdAt);
      const userId = String(data.userId ?? '');
      const ownerInfo = userLookup.get(userId);

      if (status === 'approved') {
        totalRevenueBRL += amount;
        if (createdAtMs >= monthStartMs) {
          monthRevenueBRL += amount;
        }
      }

      return {
        id: docSnap.id,
        paymentId: String(data.paymentId ?? docSnap.id),
        userId,
        userEmail: ownerInfo?.email,
        userName: ownerInfo?.name,
        amount,
        status,
        paymentMethod: String(data.paymentMethod ?? 'mercadopago'),
        createdAtMs,
      };
    });

    const messages = messagesSnap.docs.map((docSnap) =>
      serializeAdminMessageDoc(
        docSnap.id,
        docSnap.data() as Record<string, unknown>
      )
    );

    return {
      ok: true,
      kpis: {
        totalRevenueBRL,
        monthRevenueBRL,
        estimatedMrrBRL: activeCount * SUBSCRIPTION_PRICE_BRL,
        totalUsers: users.length,
        activeCount,
        graceCount,
        blockedCount,
        noneCount,
        totalActiveOffers,
      },
      users,
      payments,
      messages,
    };
  } catch (error) {
    console.error('[actions/admin] getAdminDashboardData erro:', error);
    return {
      ok: false,
      error: 'Falha ao carregar painel administrativo.',
    };
  }
}

export async function sendAdminMessage(
  idToken: string,
  input: z.infer<typeof SendMessageSchema>
): Promise<
  { ok: true; message: SerializedAdminMessage } | AdminActionError
> {
  const adminToken = await verifySuperAdminToken(idToken);
  if (!adminToken) {
    return {
      ok: false,
      error: 'Acesso restrito ao Super Administrador.',
    };
  }

  const parsed = SendMessageSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Dados inválidos.',
    };
  }

  const data = parsed.data;
  if (data.targetType === 'user' && !data.targetUserId) {
    return {
      ok: false,
      error: 'Selecione o usuário destinatário.',
    };
  }

  try {
    let targetUserEmail: string | undefined;
    let targetUserName: string | undefined;

    if (data.targetType === 'user' && data.targetUserId) {
      const targetSnap = await adminDb
        .collection('users')
        .doc(data.targetUserId)
        .get();
      if (!targetSnap.exists) {
        return { ok: false, error: 'Usuário destinatário não encontrado.' };
      }
      const targetData = targetSnap.data() as Record<string, unknown>;
      targetUserEmail = String(targetData.email ?? '');
      targetUserName = String(targetData.displayName ?? 'Anunciante');
    }

    const docRef = adminDb.collection('adminMessages').doc();
    const record = {
      title: data.title,
      body: data.body,
      type: data.type,
      targetType: data.targetType,
      ...(data.targetType === 'user' && data.targetUserId
        ? {
            targetUserId: data.targetUserId,
            targetUserEmail: targetUserEmail ?? '',
            targetUserName: targetUserName ?? '',
          }
        : {}),
      senderUid: adminToken.uid,
      senderEmail: adminToken.email || 'fazofertas@gmail.com',
      readBy: [] as string[],
      createdAt: FieldValue.serverTimestamp(),
    };

    await docRef.set(record);

    return {
      ok: true,
      message: {
        id: docRef.id,
        title: data.title,
        body: data.body,
        type: data.type,
        targetType: data.targetType,
        targetUserId: data.targetUserId,
        targetUserEmail,
        targetUserName,
        senderEmail: record.senderEmail,
        isRead: false,
        readCount: 0,
        createdAtMs: Date.now(),
      },
    };
  } catch (error) {
    console.error('[actions/admin] sendAdminMessage erro:', error);
    return {
      ok: false,
      error: 'Não foi possível enviar a mensagem.',
    };
  }
}
