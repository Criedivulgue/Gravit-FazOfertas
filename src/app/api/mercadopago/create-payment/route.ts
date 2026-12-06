import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { adminAuth } from '@/lib/firebase/admin-sdk';
import { grantAiCreditsFromPayment } from '@/lib/billing/ai-credits';
import { activateSubscriptionFromPayment } from '@/lib/billing/subscription';
import {
  getMercadoPagoClient,
  Payment,
  Preference,
} from '@/lib/mercadopago/client';
import {
  AI_CREDITS_PACK_AMOUNT,
  AI_CREDITS_PACK_PRICE_BRL,
  SUBSCRIPTION_PRICE_BRL,
} from '@/lib/offers/constants';

const CreatePaymentBodySchema = z.object({
  mode: z.enum(['preference', 'brick']).default('preference'),
  purchaseType: z.enum(['subscription', 'ai_credits']).default('subscription'),
  formData: z.record(z.unknown()).optional(),
});

function resolveOrigin(request: NextRequest): string {
  const forwardedProto =
    request.headers.get('x-forwarded-proto') || 'https';
  const forwardedHost =
    request.headers.get('x-forwarded-host') || request.headers.get('host');

  if (forwardedHost) {
    const cleanHost = forwardedHost.split(',')[0]?.trim();
    if (cleanHost) {
      return `${forwardedProto}://${cleanHost}`;
    }
  }

  return (
    process.env.NEXT_PUBLIC_APP_URL || 'https://fazofertas.com'
  ).replace(/\/+$/, '');
}

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    const idToken = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : null;

    if (!idToken) {
      return NextResponse.json(
        { error: 'Token de autenticação ausente.' },
        { status: 401 }
      );
    }

    const decoded = await adminAuth.verifyIdToken(idToken);
    const uid = decoded.uid;

    const rawBody = await request.json().catch(() => ({}));
    const parsed = CreatePaymentBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Parâmetros de pagamento inválidos.' },
        { status: 400 }
      );
    }

    const purchaseType = parsed.data.purchaseType;
    const isAiCredits = purchaseType === 'ai_credits';
    const unitPrice = isAiCredits
      ? AI_CREDITS_PACK_PRICE_BRL
      : SUBSCRIPTION_PRICE_BRL;
    const itemTitle = isAiCredits
      ? `Pacote ${AI_CREDITS_PACK_AMOUNT} Buscas com IA FazOfertas`
      : 'Assinatura Mensal FazOfertas (30 dias)';
    const itemDescription = isAiCredits
      ? `Adicione +${AI_CREDITS_PACK_AMOUNT} buscas inteligentes com IA para usar além do limite diário gratuito.`
      : 'Publique até 10 ofertas simultâneas com alcance na sua cidade por 40 dias.';
    const externalReference = isAiCredits ? `ai_credits:${uid}` : uid;

    const origin = resolveOrigin(request);
    const notificationUrl = `${origin}/api/webhook/mercadopago`;
    const client = getMercadoPagoClient();

    // Modo 1: Payment Brick (PIX / Cartão transparente direto na página /account)
    if (parsed.data.mode === 'brick' && parsed.data.formData) {
      const formData = parsed.data.formData;
      const payerInput =
        (formData.payer as Record<string, unknown> | undefined) ?? {};

      const paymentClient = new Payment(client);
      const idempotencyKey = `fo-${purchaseType}-${uid}-${Date.now()}`;

      const paymentResponse = await paymentClient.create({
        body: {
          transaction_amount: unitPrice,
          description: itemTitle,
          payment_method_id:
            typeof formData.payment_method_id === 'string'
              ? formData.payment_method_id
              : undefined,
          token:
            typeof formData.token === 'string' ? formData.token : undefined,
          installments:
            typeof formData.installments === 'number'
              ? formData.installments
              : 1,
          issuer_id:
            typeof formData.issuer_id === 'number' ||
            typeof formData.issuer_id === 'string'
              ? Number(formData.issuer_id)
              : undefined,
          external_reference: externalReference,
          metadata: {
            purchase_type: purchaseType,
            uid,
          },
          notification_url: notificationUrl,
          payer: {
            email:
              typeof payerInput.email === 'string'
                ? payerInput.email
                : decoded.email || 'cliente@fazofertas.com',
            identification:
              payerInput.identification &&
              typeof payerInput.identification === 'object'
                ? {
                    type: String(
                      (payerInput.identification as Record<string, unknown>)
                        .type ?? 'CPF'
                    ),
                    number: String(
                      (payerInput.identification as Record<string, unknown>)
                        .number ?? ''
                    ),
                  }
                : undefined,
          },
        },
        requestOptions: { idempotencyKey },
      });

      const paymentId = String(paymentResponse.id ?? '');
      const status = String(paymentResponse.status ?? 'pending');

      if (status === 'approved' && paymentId) {
        const paymentMethod = String(
          paymentResponse.payment_method_id ?? 'mercadopago'
        );
        if (isAiCredits) {
          await grantAiCreditsFromPayment({
            userId: uid,
            paymentId,
            amount: unitPrice,
            status,
            paymentMethod,
          });
        } else {
          await activateSubscriptionFromPayment({
            userId: uid,
            paymentId,
            amount: unitPrice,
            status,
            paymentMethod,
          });
        }
      }

      const txData = paymentResponse.point_of_interaction?.transaction_data;

      return NextResponse.json({
        mode: 'brick',
        purchaseType,
        paymentId,
        status,
        statusDetail: paymentResponse.status_detail ?? null,
        qrCode: txData?.qr_code ?? null,
        qrCodeBase64: txData?.qr_code_base64 ?? null,
        ticketUrl: txData?.ticket_url ?? null,
      });
    }

    // Modo 2: Checkout Pro (Preference) — abre fluxo oficial MercadoPago (PIX + Cartão)
    const preferenceClient = new Preference(client);
    const preference = await preferenceClient.create({
      body: {
        items: [
          {
            id: isAiCredits ? 'fazofertas-ia-100' : 'fazofertas-mensal-30',
            title: itemTitle,
            description: itemDescription,
            quantity: 1,
            unit_price: unitPrice,
            currency_id: 'BRL',
          },
        ],
        payer: decoded.email ? { email: decoded.email } : undefined,
        external_reference: externalReference,
        metadata: {
          purchase_type: purchaseType,
          uid,
        },
        notification_url: notificationUrl,
        back_urls: {
          success: `${origin}/account?payment=success&type=${purchaseType}`,
          pending: `${origin}/account?payment=pending&type=${purchaseType}`,
          failure: `${origin}/account?payment=failure&type=${purchaseType}`,
        },
        auto_return: 'approved',
        statement_descriptor: 'FAZOFERTAS',
      },
    });

    return NextResponse.json({
      mode: 'preference',
      preferenceId: preference.id,
      initPoint: preference.init_point,
      sandboxInitPoint: preference.sandbox_init_point,
    });
  } catch (error) {
    console.error('[mercadopago/create-payment] Erro:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Erro ao iniciar pagamento no MercadoPago.',
      },
      { status: 500 }
    );
  }
}
