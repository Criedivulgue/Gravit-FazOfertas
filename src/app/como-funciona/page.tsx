import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Clock,
  CreditCard,
  MapPin,
  PlusSquare,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { BrandLogo } from '@/components/BrandLogo';
import { getAppBaseUrl } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Como Funciona',
  description:
    'Entenda como anunciar até 10 ofertas locais na sua cidade por R$ 30,00/mês e como ter sua vitrine de Afiliado Mercado Livre no FazOfertas.',
  alternates: {
    canonical: `${getAppBaseUrl()}/como-funciona`,
  },
};

const STEPS = [
  {
    number: '1',
    title: 'Crie sua conta e ative seu plano de R$ 30,00/mês',
    description:
      'Entre com Google ou E-mail/Senha e ative sua assinatura mensal via PIX ou Cartão no MercadoPago.',
    icon: CreditCard,
  },
  {
    number: '2',
    title: 'Publique até 10 ofertas simultâneas na sua cidade',
    description:
      'Cada oferta aparece no feed nacional e na página exclusiva da sua cidade (/cidade/sua-cidade), com link compartilhável e botão direto para o seu WhatsApp.',
    icon: MapPin,
  },
  {
    number: '3',
    title: 'Cada oferta fica no ar por 40 dias automáticos',
    description:
      'Após 40 dias, a oferta expira sozinha para manter o feed sempre fresco e atualizado — você pode renovar quando quiser com 1 clique.',
    icon: Clock,
  },
  {
    number: '4',
    title: 'Regra transparente de carência e bloqueio',
    description:
      'Atrasos acima de 10 dias após o vencimento suspendem temporariamente a exibição das ofertas, e tudo volta ao ar imediatamente no próximo pagamento.',
    icon: ShieldAlert,
  },
];

export default function ComoFuncionaPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-2xl space-y-5 px-4 py-6">
        <div className="rounded-2xl border border-[#DBDBDB] bg-white p-6 text-center shadow-sm dark:border-[#262626] dark:bg-zinc-950">
          <BrandLogo size={48} className="mx-auto mb-3 h-12 w-12 rounded-2xl" />
          <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
            Como funciona o FazOfertas
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
            Simples, direto e feito para comerciantes de todo o Brasil venderem
            todos os dias pelo WhatsApp.
          </p>
        </div>

        <div className="space-y-3">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.number}
                className="flex gap-3.5 rounded-2xl border border-[#DBDBDB] bg-white p-4 shadow-sm dark:border-[#262626] dark:bg-zinc-950"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ig-gradient text-white shadow-sm">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#E1306C]">
                    Passo {step.number}
                  </span>
                  <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                    {step.title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                    {step.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="rounded-2xl border border-[#FFE600]/60 bg-[#FFE600]/10 p-5 shadow-sm dark:bg-[#FFE600]/10">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFE600] text-zinc-900 shadow-xs">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-pink-50 px-2.5 py-0.5 text-[10px] font-bold text-[#E1306C] dark:bg-pink-950/50 dark:text-pink-300">
                <Sparkles className="h-3 w-3" />
                Novidade para Assinantes
              </span>
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                Seja um Afiliado Mercado Livre + FazOfertas
              </h2>
              <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                Além de divulgar suas ofertas locais, você pode conectar seus
                códigos de Afiliado do Mercado Livre em{' '}
                <strong>Minha Conta</strong> e ganhar sua própria vitrine (
                <code>/a/sualoja</code>). Todos os produtos automáticos do
                Mercado Livre lá dentro usarão o <strong>seu código</strong>{' '}
                para gerar comissões direto para você.
              </p>
              <div className="pt-1">
                <Link
                  href="/account/afiliado"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFE600] px-4 py-2 text-xs font-bold text-zinc-900 shadow-xs transition hover:brightness-95"
                >
                  Ativar Minha Vitrine de Afiliado
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#DBDBDB] bg-white p-5 text-center shadow-sm dark:border-[#262626] dark:bg-zinc-950">
          <p className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
            Pronto para divulgar suas ofertas?
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            R$ 30,00/mês • Até 10 ofertas ativas • Todos os 5.570 municípios
          </p>
          <Link
            href="/account"
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ig-gradient px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:opacity-90"
          >
            <PlusSquare className="h-4 w-4" />
            Começar Agora
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
