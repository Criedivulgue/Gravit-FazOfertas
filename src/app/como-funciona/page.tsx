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
      'Entre com Google ou E-mail/Senha e ative sua assinatura mensal via PIX ou Cartão no MercadoPago para liberar suas ofertas locais e a opção de Afiliado ML.',
    icon: CreditCard,
  },
  {
    number: '2',
    title: 'Publique na sua cidade e/ou ative sua vitrine ML',
    description:
      'Cadastre até 10 ofertas próprias simultâneas no feed nacional e na página da sua cidade (/cidade/sua-cidade) com botão direto para o seu WhatsApp — e, se quiser, conecte seu código de afiliado ML na sua conta para ter sua vitrine /a/sualoja.',
    icon: MapPin,
  },
  {
    number: '3',
    title: 'Ofertas locais no ar por 40 dias automáticos',
    description:
      'Após 40 dias, cada oferta local expira sozinha para manter o feed sempre fresco (com renovação em 1 clique), enquanto sua vitrine de afiliado ML continua atualizada automaticamente.',
    icon: Clock,
  },
  {
    number: '4',
    title: 'Regra transparente de carência e bloqueio',
    description:
      'Atrasos acima de 10 dias após o vencimento suspendem temporariamente a exibição das ofertas e da vitrine, e tudo volta ao ar imediatamente no próximo pagamento.',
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
            Simples, direto e feito para comerciantes e empreendedores de todo o Brasil{' '}
            <strong className="text-zinc-700 dark:text-zinc-200">
              publicarem seus próprios produtos localmente
            </strong>{' '}
            e{' '}
            <strong className="text-zinc-700 dark:text-zinc-200">
              venderem milhares de produtos do Mercado Livre como afiliado
            </strong>{' '}
            ganhando comissões de até 20%, sem investir em estoque e sem se preocupar com envios.
          </p>
        </div>

        <div className="rounded-2xl border border-[#FFE600]/60 bg-[#FFE600]/10 p-5 shadow-sm dark:bg-[#FFE600]/10">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFE600] text-zinc-900 shadow-xs">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-pink-50 px-2.5 py-0.5 text-[10px] font-bold text-[#E1306C] dark:bg-pink-950/50 dark:text-pink-300">
                <Sparkles className="h-3 w-3" />
                Venda Local + Afiliado ML na mesma assinatura
              </span>
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                Publique na sua cidade e ganhe comissões no Mercado Livre
              </h2>
              <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                Na mesma assinatura você divulga até 10 ofertas próprias direto para o público da sua cidade (com botão para o seu WhatsApp) e, opcionalmente, ativa o{' '}
                <strong>Afiliado Mercado Livre + FazOfertas</strong> na sua conta para vender milhares de produtos automaticamente com o{' '}
                <strong>seu código</strong> em sua própria vitrine (<code>/a/sualoja</code>).
              </p>
            </div>
          </div>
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

        <div className="rounded-2xl border border-[#DBDBDB] bg-white p-5 text-center shadow-sm dark:border-[#262626] dark:bg-zinc-950">
          <p className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
            Pronto para vender na sua cidade ou como afiliado?
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            R$ 30,00/mês • Até 10 ofertas locais + Vitrine Afiliado ML • Todos os 5.570 municípios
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
