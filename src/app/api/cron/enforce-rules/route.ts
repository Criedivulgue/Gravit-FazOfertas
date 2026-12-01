import { NextRequest, NextResponse } from 'next/server';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase/admin-sdk';
import { blockUserOffersByBilling } from '@/lib/billing/subscription';
import { GRACE_PERIOD_MS } from '@/lib/offers/constants';
import { timestampToMs } from '@/lib/offers/serialize';

function isAuthorizedCron(request: NextRequest): boolean {
  const expectedSecret = process.env.CRON_SECRET;
  if (!expectedSecret) {
    return false;
  }

  const authHeader = request.headers.get('authorization');
  const bearerToken = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : null;
  const headerSecret = request.headers.get('x-cron-secret');

  return bearerToken === expectedSecret || headerSecret === expectedSecret;
}

async function runEnforcement() {
  const nowMs = Date.now();
  const nowTs = Timestamp.fromMillis(nowMs);

  let expiredOffers = 0;
  let movedToGracePeriod = 0;
  let blockedUsers = 0;
  let pausedOffers = 0;

  // 1. Expiração automática de ofertas após 40 dias
  const expiredOffersSnap = await adminDb
    .collection('offers')
    .where('status', '==', 'active')
    .where('expiresAt', '<=', nowTs)
    .limit(400)
    .get();

  if (!expiredOffersSnap.empty) {
    const batch = adminDb.batch();
    for (const docSnap of expiredOffersSnap.docs) {
      batch.update(docSnap.ref, {
        status: 'expired',
        isOwnerBlocked: false,
      });
      expiredOffers++;
    }
    await batch.commit();
  }

  // 2. Assinaturas ativas vencidas -> grace_period (até 10 dias) ou blocked (> 10 dias)
  const overdueActiveUsersSnap = await adminDb
    .collection('users')
    .where('subscription.status', '==', 'active')
    .where('subscription.currentPeriodEnd', '<=', nowTs)
    .limit(200)
    .get();

  for (const userDoc of overdueActiveUsersSnap.docs) {
    const sub = (userDoc.data().subscription ?? {}) as Record<string, unknown>;
    const periodEndMs = timestampToMs(sub.currentPeriodEnd);
    const graceEndMs =
      timestampToMs(sub.gracePeriodEndsAt) || periodEndMs + GRACE_PERIOD_MS;

    if (nowMs <= graceEndMs) {
      await userDoc.ref.update({
        'subscription.status': 'grace_period',
        updatedAt: FieldValue.serverTimestamp(),
      });
      movedToGracePeriod++;
    } else {
      await userDoc.ref.update({
        'subscription.status': 'blocked',
        updatedAt: FieldValue.serverTimestamp(),
      });
      blockedUsers++;
      pausedOffers += await blockUserOffersByBilling(userDoc.id);
    }
  }

  // 3. Assinaturas em carência que ultrapassaram os 10 dias -> blocked + ocultar ofertas
  const expiredGraceUsersSnap = await adminDb
    .collection('users')
    .where('subscription.status', '==', 'grace_period')
    .where('subscription.gracePeriodEndsAt', '<=', nowTs)
    .limit(200)
    .get();

  for (const userDoc of expiredGraceUsersSnap.docs) {
    await userDoc.ref.update({
      'subscription.status': 'blocked',
      updatedAt: FieldValue.serverTimestamp(),
    });
    blockedUsers++;
    pausedOffers += await blockUserOffersByBilling(userDoc.id);
  }

  return {
    ok: true,
    executedAt: new Date(nowMs).toISOString(),
    expiredOffers,
    movedToGracePeriod,
    blockedUsers,
    pausedOffers,
  };
}

export async function GET(request: NextRequest) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  try {
    const summary = await runEnforcement();
    return NextResponse.json(summary);
  } catch (error) {
    console.error('[cron/enforce-rules] Erro:', error);
    return NextResponse.json(
      { error: 'Falha ao executar rotina de regras.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  return GET(request);
}
