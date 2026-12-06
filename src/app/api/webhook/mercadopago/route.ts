import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { grantAiCreditsFromPayment } from '@/lib/billing/ai-credits';
import { activateSubscriptionFromPayment } from '@/lib/billing/subscription';
import { getMercadoPagoClient, Payment } from '@/lib/mercadopago/client';
import {
  AI_CREDITS_PACK_PRICE_BRL,
  SUBSCRIPTION_PRICE_BRL,
} from '@/lib/offers/constants';

function verifyMercadoPagoSignature(params: {
  xSignature: string | null;
  xRequestId: string | null;
  dataId: string;
  secret: string;
}): boolean {
  if (!params.xSignature || !params.xRequestId || !params.dataId) {
    return false;
  }

  let ts = '';
  let v1 = '';

  for (const part of params.xSignature.split(',')) {
    const [key, value] = part.split('=').map((item) => item.trim());
    if (key === 'ts') ts = value ?? '';
    if (key === 'v1') v1 = value ?? '';
  }

  if (!ts || !v1) {
    return false;
  }

  const manifest = `id:${params.dataId};request-id:${params.xRequestId};ts:${ts};`;
  const expected = crypto
    .createHmac('sha256', params.secret)
    .update(manifest)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'hex');
  const actualBuf = Buffer.from(v1, 'hex');

  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export async function POST(request: NextRequest) {
  try {
    const webhookSecret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
    if (!webhookSecret) {
      console.error(
        '[webhook/mercadopago] MERCADOPAGO_WEBHOOK_SECRET não configurado.'
      );
      return NextResponse.json(
        { error: 'Webhook secret não configurado.' },
        { status: 500 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;

    const queryDataId =
      request.nextUrl.searchParams.get('data.id') ||
      request.nextUrl.searchParams.get('id');
    const bodyData = (body.data as Record<string, unknown> | undefined) ?? {};
    const rawDataId = queryDataId || String(bodyData.id ?? body.id ?? '');
    const dataId = rawDataId.toLowerCase();

    const topic =
      request.nextUrl.searchParams.get('type') ||
      request.nextUrl.searchParams.get('topic') ||
      String(body.type ?? body.action ?? '');

    if (!dataId) {
      return NextResponse.json({ received: true, ignored: 'missing_id' });
    }

    // Validação obrigatória HMAC-SHA256
    const isSignatureValid = verifyMercadoPagoSignature({
      xSignature: request.headers.get('x-signature'),
      xRequestId: request.headers.get('x-request-id'),
      dataId,
      secret: webhookSecret,
    });

    if (!isSignatureValid) {
      console.warn('[webhook/mercadopago] Assinatura x-signature inválida.');
      return NextResponse.json(
        { error: 'Assinatura inválida.' },
        { status: 401 }
      );
    }

    // Só processamos eventos de pagamento
    if (topic && !topic.includes('payment')) {
      return NextResponse.json({ received: true, ignored: topic });
    }

    const client = getMercadoPagoClient();
    const paymentClient = new Payment(client);
    const payment = await paymentClient.get({ id: rawDataId });

    const status = String(payment.status ?? '');
    const rawExternalRef = String(payment.external_reference ?? '').trim();
    const metadata = payment.metadata as Record<string, unknown> | undefined;
    const isAiCredits =
      rawExternalRef.startsWith('ai_credits:') ||
      String(metadata?.purchase_type ?? '') === 'ai_credits';
    const userId = rawExternalRef.startsWith('ai_credits:')
      ? rawExternalRef.slice('ai_credits:'.length).trim()
      : rawExternalRef;
    const paidAmount = Number(payment.transaction_amount ?? 0);
    const minExpectedAmount = isAiCredits
      ? AI_CREDITS_PACK_PRICE_BRL
      : SUBSCRIPTION_PRICE_BRL;

    if (status !== 'approved' || !userId || paidAmount < minExpectedAmount) {
      return NextResponse.json({
        received: true,
        status,
        processed: false,
      });
    }

    const paymentIdStr = String(payment.id ?? rawDataId);
    const paymentMethod = String(payment.payment_method_id ?? 'mercadopago');

    if (isAiCredits) {
      const creditResult = await grantAiCreditsFromPayment({
        userId,
        paymentId: paymentIdStr,
        amount: paidAmount,
        status,
        paymentMethod,
      });

      return NextResponse.json({
        received: true,
        purchaseType: 'ai_credits',
        processed: !creditResult.alreadyProcessed,
        alreadyProcessed: creditResult.alreadyProcessed,
        newBalance: creditResult.newBalance,
      });
    }

    const result = await activateSubscriptionFromPayment({
      userId,
      paymentId: paymentIdStr,
      amount: paidAmount,
      status,
      paymentMethod,
    });

    return NextResponse.json({
      received: true,
      purchaseType: 'subscription',
      processed: !result.alreadyProcessed,
      alreadyProcessed: result.alreadyProcessed,
      reactivatedOffers: result.reactivatedOffers,
    });
  } catch (error) {
    console.error('[webhook/mercadopago] Erro:', error);
    return NextResponse.json(
      { error: 'Falha ao processar webhook MercadoPago.' },
      { status: 500 }
    );
  }
}
