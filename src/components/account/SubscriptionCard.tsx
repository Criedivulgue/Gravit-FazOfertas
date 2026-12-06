'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Lock,
} from 'lucide-react';
import { MercadoPagoCheckoutBox } from '@/components/account/MercadoPagoCheckoutBox';
import { SUBSCRIPTION_PRICE_BRL } from '@/lib/offers/constants';
import type { SerializedSubscription } from '@/lib/offers/serialize';

interface SubscriptionCardProps {
  subscription: SerializedSubscription;
  userEmail: string;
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
  getIdToken,
  onPaymentCompleted,
}: SubscriptionCardProps) {
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
          }}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-ig-gradient px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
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
