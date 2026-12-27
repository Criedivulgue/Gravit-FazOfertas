'use server';

import { revalidatePath } from 'next/cache';
import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';
import { verifySuperAdminToken } from '@/lib/auth/super-admin';
import { computeAiQuotaState } from '@/lib/billing/ai-credits';
import { adminAuth, adminDb } from '@/lib/firebase/admin-sdk';
import {
  buildAffiliatePermalink,
  upgradeMlImageUrl,
} from '@/lib/mercadolivre-api';
import {
  GRACE_PERIOD_MS,
  SUBSCRIPTION_PRICE_BRL,
} from '@/lib/offers/constants';
import { normalizeOfferCategoryLabel } from '@/lib/offers/categories';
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
  aiCredits: number;
  aiDailyUsed: number;
  createdAtMs: number;
}

export interface AdminPaymentRow {
  id: string;
  paymentId: string;
  userId: string;
  userEmail?: string;
  userName?: string;
  purchaseType: 'subscription' | 'ai_credits';
  creditsGranted?: number;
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

export interface AdminCuratedMlOffer {
  id: string;
  title: string;
  category?: string;
  price: number;
  originalPrice: number | null;
  imageUrl: string;
  permalink: string;
  freeShipping: boolean;
  installmentsText?: string;
  createdAtMs: number;
}

export interface AdminMlClickRow {
  id: string;
  offerId: string;
  title: string;
  isCurated: boolean;
  mattWord: string;
  createdAtMs: number;
}

export interface AdminDashboardResult {
  ok: true;
  kpis: AdminDashboardKpis;
  promoBannerEnabled: boolean;
  mlClicks: {
    total: number;
    today: number;
    last7Days: number;
    month: number;
    recent: AdminMlClickRow[];
  };
  users: AdminUserRow[];
  payments: AdminPaymentRow[];
  messages: SerializedAdminMessage[];
  curatedMlOffers: AdminCuratedMlOffer[];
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

    const [usersSnap, paymentsSnap, activeOffersSnap, messagesSnap, mlOffersSnap, mlClicksSnap, mlClickLogsSnap, bannerSnap] =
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
        adminDb
          .collection('curated_ml_offers')
          .orderBy('createdAt', 'desc')
          .limit(50)
          .get(),
        adminDb.collection('analytics').doc('mlClicks').get(),
        adminDb
          .collection('mlClickLogs')
          .orderBy('createdAt', 'desc')
          .limit(15)
          .get(),
        adminDb.collection('config').doc('siteBanner').get(),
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
      const aiQuota = computeAiQuotaState(data, nowMs);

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
        aiCredits: aiQuota.paidCredits,
        aiDailyUsed: aiQuota.dailyUsed,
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

      const purchaseType =
        String(data.purchaseType ?? 'subscription') === 'ai_credits'
          ? 'ai_credits'
          : 'subscription';

      return {
        id: docSnap.id,
        paymentId: String(data.paymentId ?? docSnap.id),
        userId,
        userEmail: ownerInfo?.email,
        userName: ownerInfo?.name,
        purchaseType,
        creditsGranted:
          typeof data.creditsGranted === 'number'
            ? data.creditsGranted
            : undefined,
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

    const curatedMlOffers: AdminCuratedMlOffer[] = mlOffersSnap.docs.map(
      (docSnap) => {
        const data = docSnap.data() as Record<string, unknown>;
        return {
          id: docSnap.id,
          title: String(data.title ?? ''),
          ...(typeof data.category === 'string' && data.category.trim()
            ? { category: normalizeOfferCategoryLabel(data.category) }
            : {}),
          price: Number(data.price ?? 0),
          originalPrice:
            typeof data.originalPrice === 'number' && data.originalPrice > 0
              ? data.originalPrice
              : null,
          imageUrl: String(data.imageUrl ?? ''),
          permalink: String(data.permalink ?? ''),
          freeShipping: Boolean(data.freeShipping),
          installmentsText:
            typeof data.installmentsText === 'string' && data.installmentsText
              ? data.installmentsText
              : undefined,
          createdAtMs: timestampToMs(data.createdAt),
        };
      }
    );

    const todayKey = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(nowMs));
    const monthPrefix = todayKey.slice(0, 7); // YYYY-MM
    const last7Keys = new Set<string>();
    for (let i = 0; i < 7; i++) {
      last7Keys.add(
        new Intl.DateTimeFormat('en-CA', {
          timeZone: 'America/Sao_Paulo',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(new Date(nowMs - i * 24 * 60 * 60 * 1000))
      );
    }

    const mlClicksData = (mlClicksSnap.data() as Record<string, unknown> | undefined) ?? {};
    const dailyMap: Record<string, number> = {};
    const nestedDaily = (mlClicksData.daily as Record<string, unknown> | undefined) ?? {};
    for (const [k, v] of Object.entries(nestedDaily)) {
      dailyMap[k] = (dailyMap[k] ?? 0) + Number(v ?? 0);
    }
    for (const [k, v] of Object.entries(mlClicksData)) {
      if (k.startsWith('daily.')) {
        const dayKey = k.slice(6);
        dailyMap[dayKey] = (dailyMap[dayKey] ?? 0) + Number(v ?? 0);
      }
    }
    let last7Days = 0;
    let monthClicks = 0;
    for (const [dayKey, count] of Object.entries(dailyMap)) {
      if (!Number.isFinite(count) || count <= 0) continue;
      if (last7Keys.has(dayKey)) last7Days += count;
      if (dayKey.startsWith(monthPrefix)) monthClicks += count;
    }
    const recentMlClicks: AdminMlClickRow[] = mlClickLogsSnap.docs.map((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      return {
        id: docSnap.id,
        offerId: String(d.offerId ?? ''),
        title: String(d.title ?? 'Oferta ML'),
        isCurated: Boolean(d.isCurated),
        mattWord: String(d.mattWord ?? 'padrao'),
        createdAtMs: timestampToMs(d.createdAt),
      };
    });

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
      promoBannerEnabled: Boolean(bannerSnap.data()?.enabled),
      mlClicks: {
        total: Number(mlClicksData.totalClicks ?? 0),
        today: Number(dailyMap[todayKey] ?? 0),
        last7Days,
        month: monthClicks,
        recent: recentMlClicks,
      },
      users,
      payments,
      messages,
      curatedMlOffers,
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

const CuratedMlOfferSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Informe o título do produto.')
    .max(140, 'O título deve ter no máximo 140 caracteres.'),
  permalink: z.string().trim().url('Informe uma URL válida do Mercado Livre.'),
  imageUrl: z.string().trim().url('Informe a URL da foto do produto.'),
  price: z.coerce.number().positive('O preço deve ser maior que zero.'),
  originalPrice: z.coerce.number().nonnegative().optional(),
  category: z.string().trim().max(50).optional(),
  installmentsText: z.string().trim().max(60).optional(),
  freeShipping: z.boolean().default(true),
});

export async function createCuratedMlOffer(
  idToken: string,
  input: z.infer<typeof CuratedMlOfferSchema>
): Promise<{ ok: true; offer: AdminCuratedMlOffer } | AdminActionError> {
  const adminToken = await verifySuperAdminToken(idToken);
  if (!adminToken) {
    return {
      ok: false,
      error: 'Acesso restrito ao Super Administrador.',
    };
  }

  const parsed = CuratedMlOfferSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Dados inválidos.',
    };
  }

  const data = parsed.data;
  const affiliatePermalink = buildAffiliatePermalink(data.permalink);
  if (!affiliatePermalink) {
    return {
      ok: false,
      error:
        'Use um link oficial do Mercado Livre (mercadolivre.com.br ou meli.la).',
    };
  }

  if (data.originalPrice && data.originalPrice <= data.price) {
    return {
      ok: false,
      error: 'O preço anterior deve ser maior que o preço atual.',
    };
  }

  const upgradedImage = upgradeMlImageUrl(data.imageUrl);
  const normalizedCategory = data.category
    ? normalizeOfferCategoryLabel(data.category)
    : undefined;

  try {
    const docRef = adminDb.collection('curated_ml_offers').doc();
    const record = {
      title: data.title,
      ...(normalizedCategory ? { category: normalizedCategory } : {}),
      permalink: affiliatePermalink,
      imageUrl: upgradedImage,
      price: Number(data.price.toFixed(2)),
      ...(data.originalPrice && data.originalPrice > data.price
        ? { originalPrice: Number(data.originalPrice.toFixed(2)) }
        : {}),
      ...(data.installmentsText
        ? { installmentsText: data.installmentsText }
        : {}),
      freeShipping: data.freeShipping,
      condition: 'new',
      createdBy: adminToken.email || 'fazofertas@gmail.com',
      createdAt: FieldValue.serverTimestamp(),
    };

    await docRef.set(record);
    revalidatePath('/', 'layout');

    return {
      ok: true,
      offer: {
        id: docRef.id,
        title: record.title,
        ...(normalizedCategory ? { category: normalizedCategory } : {}),
        permalink: record.permalink,
        imageUrl: record.imageUrl,
        price: record.price,
        originalPrice:
          data.originalPrice && data.originalPrice > data.price
            ? Number(data.originalPrice.toFixed(2))
            : null,
        freeShipping: record.freeShipping,
        installmentsText: data.installmentsText || undefined,
        createdAtMs: Date.now(),
      },
    };
  } catch (error) {
    console.error('[actions/admin] createCuratedMlOffer erro:', error);
    return {
      ok: false,
      error: 'Erro ao cadastrar oferta do Mercado Livre.',
    };
  }
}

export async function deleteCuratedMlOffer(
  idToken: string,
  offerId: string
): Promise<{ ok: true } | AdminActionError> {
  const adminToken = await verifySuperAdminToken(idToken);
  if (!adminToken) {
    return {
      ok: false,
      error: 'Acesso restrito ao Super Administrador.',
    };
  }

  try {
    await adminDb.collection('curated_ml_offers').doc(offerId).delete();
    revalidatePath('/', 'layout');
    return { ok: true };
  } catch (error) {
    console.error('[actions/admin] deleteCuratedMlOffer erro:', error);
    return {
      ok: false,
      error: 'Não foi possível excluir a oferta.',
    };
  }
}

export async function togglePromoBanner(
  idToken: string,
  enabled: boolean
): Promise<{ ok: true; enabled: boolean } | AdminActionError> {
  const adminToken = await verifySuperAdminToken(idToken);
  if (!adminToken) {
    return {
      ok: false,
      error: 'Acesso restrito ao Super Administrador.',
    };
  }

  try {
    await adminDb
      .collection('config')
      .doc('siteBanner')
      .set(
        {
          enabled,
          updatedBy: adminToken.email || 'fazofertas@gmail.com',
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

    revalidatePath('/');
    return { ok: true, enabled };
  } catch (error) {
    console.error('[actions/admin] togglePromoBanner erro:', error);
    return {
      ok: false,
      error: 'Não foi possível atualizar a tarja.',
    };
  }
}

export async function deleteUserByAdmin(
  idToken: string,
  targetUid: string
): Promise<{ ok: true } | AdminActionError> {
  const adminToken = await verifySuperAdminToken(idToken);
  if (!adminToken) {
    return {
      ok: false,
      error: 'Acesso restrito ao Super Administrador.',
    };
  }

  if (!targetUid || targetUid === adminToken.uid) {
    return {
      ok: false,
      error: 'Não é possível excluir a própria conta de Super Administrador.',
    };
  }

  try {
    const offersSnap = await adminDb
      .collection('offers')
      .where('ownerUid', '==', targetUid)
      .get();
    if (!offersSnap.empty) {
      const batch = adminDb.batch();
      for (const doc of offersSnap.docs) {
        batch.delete(doc.ref);
      }
      await batch.commit();
    }

    await adminDb.collection('users').doc(targetUid).delete();
    await adminAuth.deleteUser(targetUid).catch(() => {});

    return { ok: true };
  } catch (error) {
    console.error('[actions/admin] deleteUserByAdmin erro:', error);
    return {
      ok: false,
      error: 'Não foi possível excluir o usuário.',
    };
  }
}
