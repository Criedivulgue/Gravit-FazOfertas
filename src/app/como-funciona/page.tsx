import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowLeft,
  Clock,
  Coins,
  CreditCard,
  MapPin,
  PackageX,
  PlusSquare,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Truck,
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
    title: 'Crie sua conta e ative seus 30 dias grátis',
    description:
      'Entre com Google ou E-mail/Senha e libere 30 dias gratuitos sem precisar passar pelo checkout. Depois do período grátis, a assinatura custa apenas R$ 30,00/mês via PIX ou Cartão no MercadoPago, e cancele bastando no continuar.',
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
        <div className="relative rounded-2xl border border-[#FFE600]/60 bg-white p-6 text-center shadow-sm dark:bg-zinc-950">
          <Link
            href="/"
            className="absolute left-4 top-4 inline-flex items-center gap-1 rounded-lg border border-[#DBDBDB] px-2.5 py-1 text-xs font-semibold text-zinc-600 transition hover:border-[#E1306C] hover:text-[#E1306C] dark:border-[#262626] dark:text-zinc-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar
          </Link>
          <BrandLogo size={48} className="mx-auto mb-3 h-12 w-12 rounded-2xl" />
          <span className="inline-flex items-center gap-1 rounded-full bg-[#FFE600] px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-zinc-900">
            <Sparkles className="h-3 w-3" />
            O Melhor dos 2 Mundos
          </span>
          <h1 className="mt-2 text-xl font-bold text-zinc-900 dark:text-zinc-50">
            Venda Local + Afiliado Mercado Livre na mesma assinatura
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
            <strong className="text-zinc-900 dark:text-zinc-100">
              Venda seus próprios produtos na sua cidade e fature também com milhares de ofertas do Mercado Livre.
            </strong>{' '}
            Divulgue até 10 ofertas locais com botão direto para o seu WhatsApp e, na mesma assinatura, ative sua vitrine de{' '}
            <strong className="text-zinc-900 dark:text-zinc-100">
              Afiliado Mercado Livre
            </strong>{' '}
            (<code>/a/sualoja</code>) para ganhar comissões de até 20%,
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="flex flex-col items-center rounded-2xl border border-[#DBDBDB] bg-white p-3.5 text-center shadow-sm dark:border-[#262626] dark:bg-zinc-950">
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFE600] text-zinc-900 shadow-xs">
              <Coins className="h-6 w-6" />
            </div>
            <span className="text-[11px] font-bold uppercase leading-tight text-zinc-900 dark:text-zinc-50">
              SEM INVESTIMENTO
              <br />
              INICIAL
            </span>
          </div>

          <div className="flex flex-col items-center rounded-2xl border border-[#DBDBDB] bg-white p-3.5 text-center shadow-sm dark:border-[#262626] dark:bg-zinc-950">
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFE600] text-zinc-900 shadow-xs">
              <PackageX className="h-6 w-6" />
            </div>
            <span className="text-[11px] font-bold uppercase leading-tight text-zinc-900 dark:text-zinc-50">
              SEM ESTOCAGEM DE
              <br />
              PRODUTOS
            </span>
          </div>

          <div className="flex flex-col items-center rounded-2xl border border-[#DBDBDB] bg-white p-3.5 text-center shadow-sm dark:border-[#262626] dark:bg-zinc-950">
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFE600] text-zinc-900 shadow-xs">
              <Truck className="h-6 w-6" />
            </div>
            <span className="text-[11px] font-bold uppercase leading-tight text-zinc-900 dark:text-zinc-50">
              SEM PREOCUPAÇÃO DE
              <br />
              ENTREGA
            </span>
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

        <div
          id="afiliado-ml"
          className="rounded-2xl border border-[#FFE600]/50 bg-white p-5 shadow-sm dark:bg-zinc-950"
        >
          <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
            Como se afiliar no Mercado Livre e pegar seu código
          </h2>
          <ol className="mt-2.5 space-y-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
            <li>
              <strong>1. Cadastre-se no Programa de Afiliados:</strong> acesse{' '}
              <a
                href="https://www.mercadolivre.com.br/afiliados"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#E1306C] underline"
              >
                mercadolivre.com.br/afiliados
              </a>{' '}
              e entre com sua conta do Mercado Livre.
            </li>
            <li>
              <strong>2. Copie seus dois códigos:</strong> no painel de
              afiliados, gere um link de qualquer produto e abra-o no navegador —
              na barra de endereços aparecerão{' '}
              <code>matt_word=...</code> (sua etiqueta) e{' '}
              <code>matt_tool=...</code> (sua ferramenta).
            </li>
            <li>
              <strong>3. Cole na sua conta FazOfertas:</strong> em{' '}
              <strong>Minha Conta</strong>, preencha esses dois campos e clique
              em <strong>Ativar Minha Vitrine de Afiliado</strong>.
            </li>
          </ol>
        </div>

        <div className="rounded-2xl border border-[#DBDBDB] bg-white p-5 text-center shadow-sm dark:border-[#262626] dark:bg-zinc-950">
          <p className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
            Pronto para vender na sua cidade ou como afiliado?
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            30 dias grátis para começar • Depois R$ 30,00/mês • Até 10 ofertas locais + Vitrine Afiliado ML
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
