'use client';

import { useEffect, useState } from 'react';
import { initMercadoPago, Payment } from '@mercadopago/sdk-react';
import { ExternalLink, Loader2, QrCode, RefreshCw } from 'lucide-react';
import { formatBRL } from '@/lib/utils';

interface PixData {
  qrCode?: string | null;
  qrCodeBase64?: string | null;
  ticketUrl?: string | null;
}

interface MercadoPagoCheckoutBoxProps {
  purchaseType: 'subscription' | 'ai_credits';
  amount: number;
  userEmail: string;
  proDescription: string;
  approvedMessage: string;
  getIdToken: () => Promise<string | null>;
  onPaymentCompleted: () => Promise<void>;
  onClose: () => void;
  onError: (message: string | null) => void;
  onFeedback: (message: string | null) => void;
}

export function MercadoPagoCheckoutBox({
  purchaseType,
  amount,
  userEmail,
  proDescription,
  approvedMessage,
  getIdToken,
  onPaymentCompleted,
  onClose,
  onError,
  onFeedback,
}: MercadoPagoCheckoutBoxProps) {
  const rawMpPublicKey = process.env.NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY || '';
  const mpPublicKey = rawMpPublicKey === 'PENDENTE' ? '' : rawMpPublicKey;
  const [checkoutTab, setCheckoutTab] = useState<'brick' | 'pro'>(
    mpPublicKey ? 'brick' : 'pro'
  );
  const [loadingPro, setLoadingPro] = useState(false);
  const [pixData, setPixData] = useState<PixData | null>(null);

  useEffect(() => {
    if (checkoutTab === 'brick' && mpPublicKey) {
      initMercadoPago(mpPublicKey, { locale: 'pt-BR' });
    }
  }, [checkoutTab, mpPublicKey]);

  async function handleCheckoutPro() {
    onError(null);
    onFeedback(null);
    setLoadingPro(true);
    try {
      const token = await getIdToken();
      if (!token) {
        onError('Sessão expirada. Faça login novamente.');
        return;
      }

      const res = await fetch('/api/mercadopago/create-payment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ mode: 'preference', purchaseType }),
      });

      const data = (await res.json()) as {
        initPoint?: string;
        sandboxInitPoint?: string;
        error?: string;
      };

      if (!res.ok) {
        onError(data.error || 'Falha ao criar link de pagamento.');
        return;
      }

      const targetUrl = data.initPoint || data.sandboxInitPoint;
      if (!targetUrl) {
        onError('Link de checkout não retornado pelo MercadoPago.');
        return;
      }

      window.location.href = targetUrl;
    } catch {
      onError('Erro de comunicação ao abrir Checkout Pro do MercadoPago.');
    } finally {
      setLoadingPro(false);
    }
  }

  return (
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
            {proDescription}
          </p>
          <button
            type="button"
            disabled={loadingPro}
            onClick={() => {
              void handleCheckoutPro();
            }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#009EE3] px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-95 disabled:opacity-60"
          >
            {loadingPro ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ExternalLink className="h-4 w-4" />
            )}
            Abrir MercadoPago ({formatBRL(amount)})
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
                  onFeedback('Código PIX Copia e Cola copiado!');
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
              amount,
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
              onError(null);
              const token = await getIdToken();
              if (!token) {
                onError('Sessão expirada.');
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
                  purchaseType,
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
                onError(data.error || 'Pagamento não concluído.');
                return;
              }
              if (data.status === 'approved') {
                onFeedback(approvedMessage);
                onClose();
                await onPaymentCompleted();
              } else if (data.qrCode || data.qrCodeBase64) {
                setPixData({
                  qrCode: data.qrCode,
                  qrCodeBase64: data.qrCodeBase64,
                  ticketUrl: data.ticketUrl,
                });
              } else {
                onFeedback(
                  'Pagamento em processamento. Assim que aprovado, será liberado automaticamente.'
                );
              }
            }}
            onError={(brickError) => {
              console.error('[MercadoPago Brick] Erro:', brickError);
              onError(
                'Erro ao carregar formulário MercadoPago. Use o botão Checkout MercadoPago.'
              );
            }}
          />
        </div>
      )}
    </div>
  );
}
