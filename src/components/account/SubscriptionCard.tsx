'use client';

import { useEffect, useState } from 'react';
import { initMercadoPago, Payment } from '@mercadopago/sdk-react';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Loader2,
  Lock,
  QrCode,
  RefreshCw,
} from 'lucide-react';
import type { SerializedSubscription } from '@/lib/offers/serialize';

interface SubscriptionCardProps {
  subscription: SerializedSubscription;
  userEmail: string;
  getIdToken: () => Promise<string | null>;
  onPaymentCompleted: () => Promise<void>;
}

interface PixData {
  qrCode?: string | null;
  qrCodeBase64?: string | null;
  ticketUrl?: string | null;
}

function formatDatePtBR(ms?: number): string {
  if (!ms) return '--/--/----';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(ms));
}

export function SubscriptionCard({
  subscription,
  userEmail,
  getIdToken,
  onPaymentCompleted,
}: SubscriptionCardProps) {
  const rawMpPublicKey = process.env.NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY || '';
  const mpPublicKey = rawMpPublicKey === 'PENDENTE' ? '' : rawMpPublicKey;
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutTab, setCheckoutTab] = useState<'brick' | 'pro'>(
    mpPublicKey ? 'brick' : 'pro'
  );
  const [loadingPro, setLoadingPro] = useState(false);
  const [pixData, setPixData] = useState<PixData | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (checkoutOpen && checkoutTab === 'brick' && mpPublicKey) {
      initMercadoPago(mpPublicKey, { locale: 'pt-BR' });
    }
  }, [checkoutOpen, checkoutTab, mpPublicKey]);

  async function handleCheckoutPro() {
    setError(null);
    setFeedback(null);
    setLoadingPro(true);
    try {
      const token = await getIdToken();
      if (!token) {
        setError('Sessão expirada. Faça login novamente.');
        return;
      }

      const res = await fetch('/api/mercadopago/create-payment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ mode: 'preference' }),
      });

      const data = (await res.json()) as {
        initPoint?: string;
        sandboxInitPoint?: string;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error || 'Falha ao criar link de pagamento.');
        return;
      }

      const targetUrl = data.initPoint || data.sandboxInitPoint;
      if (!targetUrl) {
        setError('Link de checkout não retornado pelo MercadoPago.');
        return;
      }

      window.location.href = targetUrl;
    } catch {
      setError('Erro de comunicação ao abrir Checkout Pro do MercadoPago.');
    } finally {
      setLoadingPro(false);
    }
  }

  const { status, currentPeriodEndMs, daysOverdue, graceDaysRemaining } =
    subscription;

  return (
    <section className="rounded-2xl border border-[#DBDBDB] bg-white p-5 shadow-sm dark:border-[#262626] dark:bg-zinc-950">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Assinatura Mensal • R$ 30,00/mês
          </span>
          <h2 className="mt-1 text-lg font-bold text-zinc-900 dark:text-zinc-50">
            Status da Conta
          </h2>
        </div>

        {status === 'active' ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Ativo
          </span>
        ) : status === 'grace_period' ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5" />
            Em Carência
          </span>
        ) : status === 'blocked' ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 dark:bg-red-950/50 dark:text-red-300">
            <Lock className="h-3.5 w-3.5" />
            Bloqueada
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            Inativa
          </span>
        )}
      </div>

      {/* Mensagem contextual conforme status */}
      <div className="mt-3 rounded-xl bg-[#FAFAFA] p-3 text-xs leading-relaxed text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
        {status === 'active' ? (
          <p>
            Plano ativo e válido até{' '}
            <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
              {formatDatePtBR(currentPeriodEndMs)}
            </strong>
            . Você pode manter até 10 ofertas simultâneas no ar por 40 dias cada.
          </p>
        ) : status === 'grace_period' ? (
          <p className="text-amber-800 dark:text-amber-200">
            <strong>
              Atraso de {daysOverdue} {daysOverdue === 1 ? 'dia' : 'dias'} —
              regularize em até {graceDaysRemaining}{' '}
              {graceDaysRemaining === 1 ? 'dia' : 'dias'} antes do bloqueio.
            </strong>{' '}
            Suas ofertas continuam no ar durante a carência de 10 dias.
          </p>
        ) : status === 'blocked' ? (
          <p className="text-red-700 dark:text-red-300">
            <strong>
              Sua assinatura atrasou mais de 10 dias. Pague R$ 30,00 para
              reativar suas ofertas imediatamente.
            </strong>
          </p>
        ) : (
          <p>
            Ative sua assinatura mensal de <strong>R$ 30,00</strong> via PIX ou
            Cartão para publicar até 10 ofertas na sua cidade.
          </p>
        )}
      </div>

      {error ? (
        <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      ) : null}

      {feedback ? (
        <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          {feedback}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setCheckoutOpen((prev) => !prev);
            setError(null);
            setPixData(null);
          }}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-ig-gradient px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
        >
          <CreditCard className="h-4 w-4" />
          Pagar / Renovar Mensalidade (R$ 30,00)
        </button>
      </div>

      {checkoutOpen ? (
        <div className="mt-4 rounded-2xl border border-[#DBDBDB] bg-[#FAFAFA] p-4 dark:border-[#262626] dark:bg-zinc-900">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {mpPublicKey ? (
                <button
                  type="button"
                  onClick={() => setCheckoutTab('brick')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    checkoutTab === 'brick'
                      ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                      : 'bg-white text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                  }`}
                >
                  PIX / Cartão na tela
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setCheckoutTab('pro')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  checkoutTab === 'pro'
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                    : 'bg-white text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                }`}
              >
                Checkout MercadoPago
              </button>
            </div>
          </div>

          {checkoutTab === 'pro' || !mpPublicKey ? (
            <div className="space-y-3 text-center">
              <p className="text-xs text-zinc-600 dark:text-zinc-300">
                Você será redirecionado para o ambiente seguro do MercadoPago
                (PIX, Cartão de Crédito/Débito ou Saldo).
              </p>
              <button
                type="button"
                disabled={loadingPro}
                onClick={() => {
                  void handleCheckoutPro();
                }}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#009EE3] px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
              >
                {loadingPro ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ExternalLink className="h-4 w-4" />
                )}
                Abrir MercadoPago (R$ 30,00)
              </button>
            </div>
          ) : pixData ? (
            <div className="space-y-3 text-center">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <QrCode className="h-4 w-4" />
                PIX gerado! Pague para liberar automaticamente
              </div>
              {pixData.qrCodeBase64 ? (
                <img
                  src={`data:image/png;base64,${pixData.qrCodeBase64}`}
                  alt="QR Code PIX"
                  className="mx-auto h-44 w-44 rounded-xl border border-[#DBDBDB] bg-white p-2"
                />
              ) : null}
              {pixData.qrCode ? (
                <div className="space-y-2">
                  <textarea
                    readOnly
                    rows={3}
                    value={pixData.qrCode}
                    className="w-full rounded-xl border border-[#DBDBDB] bg-white p-2 text-[11px] font-mono dark:border-[#262626] dark:bg-zinc-950"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(pixData.qrCode || '');
                      setFeedback('Código PIX Copia e Cola copiado!');
                    }}
                    className="w-full rounded-xl border border-[#DBDBDB] bg-white px-3 py-2 text-xs font-semibold hover:bg-zinc-50 dark:border-[#262626] dark:bg-zinc-950"
                  >
                    Copiar código PIX
                  </button>
                </div>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  void onPaymentCompleted();
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E1306C] hover:underline"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Já paguei — atualizar status
              </button>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl bg-white p-2">
              <Payment
                initialization={{
                  amount: 30,
                  payer: { email: userEmail },
                }}
                customization={{
                  paymentMethods: {
                    creditCard: 'all',
                    debitCard: 'all',
                    bankTransfer: 'all',
                    maxInstallments: 1,
                  },
                }}
                onSubmit={async ({ formData }) => {
                  setError(null);
                  const token = await getIdToken();
                  if (!token) {
                    setError('Sessão expirada.');
                    return;
                  }
                  const res = await fetch('/api/mercadopago/create-payment', {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                      mode: 'brick',
                      formData: formData as unknown as Record<string, unknown>,
                    }),
                  });
                  const data = (await res.json()) as {
                    status?: string;
                    qrCode?: string | null;
                    qrCodeBase64?: string | null;
                    ticketUrl?: string | null;
                    error?: string;
                  };
                  if (!res.ok) {
                    setError(data.error || 'Pagamento não concluído.');
                    return;
                  }
                  if (data.status === 'approved') {
                    setFeedback(
                      'Pagamento aprovado! Sua assinatura está ativa e suas ofertas foram liberadas.'
                    );
                    setCheckoutOpen(false);
                    await onPaymentCompleted();
                  } else if (data.qrCode || data.qrCodeBase64) {
                    setPixData({
                      qrCode: data.qrCode,
                      qrCodeBase64: data.qrCodeBase64,
                      ticketUrl: data.ticketUrl,
                    });
                  } else {
                    setFeedback(
                      'Pagamento em processamento. Assim que aprovado, sua conta será ativada automaticamente.'
                    );
                  }
                }}
                onError={(brickError) => {
                  console.error('[MercadoPago Brick] Erro:', brickError);
                  setError(
                    'Erro ao carregar formulário MercadoPago. Use o botão Checkout MercadoPago.'
                  );
                }}
              />
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
