'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  Sparkles,
} from 'lucide-react';
import { activateFreeTrial } from '@/app/actions/account';
import { MercadoPagoCheckoutBox } from '@/components/account/MercadoPagoCheckoutBox';
import { SUBSCRIPTION_PRICE_BRL } from '@/lib/offers/constants';
import type { SerializedSubscription } from '@/lib/offers/serialize';

interface SubscriptionCardProps {
  subscription: SerializedSubscription;
  userEmail: string;
  isSuperAdmin?: boolean;
  getIdToken: () => Promise<string | null>;
  onPaymentCompleted: () => Promise<void>;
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
  isSuperAdmin = false,
  getIdToken,
  onPaymentCompleted,
}: SubscriptionCardProps) {
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [activatingTrial, setActivatingTrial] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { status, currentPeriodEndMs, daysOverdue, graceDaysRemaining } =
    subscription;
  const canUseFreeTrial = status === 'none' && !currentPeriodEndMs;

  async function handleActivateTrial() {
    setError(null);
    setFeedback(null);
    const token = await getIdToken();
    if (!token) {
      setError('Sessão expirada. Faça login novamente.');
      return;
    }
    setActivatingTrial(true);
    try {
      const res = await activateFreeTrial(token);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setFeedback(
        '30 dias grátis ativados! Você já pode publicar até 10 ofertas na sua cidade e ativar sua vitrine de afiliado.'
      );
      await onPaymentCompleted();
    } finally {
      setActivatingTrial(false);
    }
  }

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

      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {canUseFreeTrial ? (
          <button
            type="button"
            disabled={isSuperAdmin || activatingTrial}
            onClick={() => void handleActivateTrial()}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {activatingTrial ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Ativar 30 dias grátis (sem checkout)
          </button>
        ) : null}

        <button
          type="button"
          disabled={isSuperAdmin}
          onClick={() => {
            setCheckoutOpen((prev) => !prev);
            setError(null);
          }}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-ig-gradient px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <CreditCard className="h-4 w-4" />
          Pagar / Renovar Mensalidade (R$ 30,00)
        </button>
      </div>

      {checkoutOpen ? (
        <MercadoPagoCheckoutBox
          purchaseType="subscription"
          amount={SUBSCRIPTION_PRICE_BRL}
          userEmail={userEmail}
          proDescription="Você será redirecionado para o ambiente seguro do MercadoPago (PIX, Cartão de Crédito/Débito ou Saldo)."
          approvedMessage="Pagamento aprovado! Sua assinatura está ativa e suas ofertas foram liberadas."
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
