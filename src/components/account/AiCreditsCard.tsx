'use client';

import { useEffect, useState } from 'react';
import { CreditCard, Sparkles } from 'lucide-react';
import { MercadoPagoCheckoutBox } from '@/components/account/MercadoPagoCheckoutBox';
import {
  AI_CREDITS_PACK_AMOUNT,
  AI_CREDITS_PACK_PRICE_BRL,
} from '@/lib/offers/constants';
import type { SerializedAiQuota } from '@/lib/offers/serialize';

interface AiCreditsCardProps {
  aiQuota: SerializedAiQuota;
  userEmail: string;
  defaultOpen?: boolean;
  getIdToken: () => Promise<string | null>;
  onPaymentCompleted: () => Promise<void>;
}

export function AiCreditsCard({
  aiQuota,
  userEmail,
  defaultOpen = false,
  getIdToken,
  onPaymentCompleted,
}: AiCreditsCardProps) {
  const [checkoutOpen, setCheckoutOpen] = useState(defaultOpen);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (defaultOpen) {
      setCheckoutOpen(true);
    }
  }, [defaultOpen]);

  return (
    <section
      id="creditos-ia"
      className="rounded-2xl border border-[#DBDBDB] bg-white p-5 shadow-sm dark:border-[#262626] dark:bg-zinc-950"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Busca Inteligente com IA • {aiQuota.dailyLimit} grátis/dia
          </span>
          <h2 className="mt-1 flex items-center gap-1.5 text-lg font-bold text-zinc-900 dark:text-zinc-50">
            <Sparkles className="h-4 w-4 text-[#E1306C]" />
            Buscas com IA
          </h2>
        </div>

        <span className="inline-flex items-center rounded-full bg-pink-50 px-3 py-1 text-xs font-semibold text-[#E1306C] dark:bg-pink-950/50 dark:text-pink-300">
          {aiQuota.totalAvailable}{' '}
          {aiQuota.totalAvailable === 1 ? 'disponível' : 'disponíveis'}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] p-3 dark:border-[#262626] dark:bg-zinc-900">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Grátis hoje
          </p>
          <p className="mt-0.5 text-base font-bold text-zinc-900 dark:text-zinc-50">
            {aiQuota.dailyRemaining} / {aiQuota.dailyLimit}
          </p>
        </div>
        <div className="rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] p-3 dark:border-[#262626] dark:bg-zinc-900">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Créditos extras
          </p>
          <p className="mt-0.5 text-base font-bold text-zinc-900 dark:text-zinc-50">
            {aiQuota.paidCredits}
          </p>
        </div>
      </div>

      <p className="mt-2.5 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
        A busca simples e os botões de categoria são sempre gratuitos. Você tem{' '}
        <strong>{aiQuota.dailyLimit} buscas com IA gratuitas por dia</strong>;
        quando acabarem, seus créditos extras entram automaticamente (e nunca
        expiram).
      </p>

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

      <div className="mt-4">
        <button
          type="button"
          onClick={() => {
            setCheckoutOpen((prev) => !prev);
            setError(null);
          }}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-4 py-2.5 text-sm font-semibold text-zinc-900 transition hover:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-100"
        >
          <CreditCard className="h-4 w-4 text-[#E1306C]" />
          Comprar +{AI_CREDITS_PACK_AMOUNT} Buscas com IA (R${' '}
          {AI_CREDITS_PACK_PRICE_BRL},00)
        </button>
      </div>

      {checkoutOpen ? (
        <MercadoPagoCheckoutBox
          purchaseType="ai_credits"
          amount={AI_CREDITS_PACK_PRICE_BRL}
          userEmail={userEmail}
          proDescription={`Adicione +${AI_CREDITS_PACK_AMOUNT} buscas inteligentes com IA pelo ambiente seguro do MercadoPago (PIX ou Cartão).`}
          approvedMessage={`Pagamento aprovado! +${AI_CREDITS_PACK_AMOUNT} buscas com IA adicionadas à sua conta.`}
          getIdToken={getIdToken}
          onPaymentCompleted={onPaymentCompleted}
          onClose={() => setCheckoutOpen(false)}
          onError={setError}
          onFeedback={setFeedback}
        />
      ) : null}
    </section>
  );
}
