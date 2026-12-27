'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  MessageCircle,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  syncAccountState,
  updateAffiliateSettings,
} from '@/app/actions/account';
import { useAuth } from '@/context/AuthContext';
import type { SerializedUserProfile } from '@/lib/offers/serialize';

export default function AccountAffiliatePage() {
  const router = useRouter();
  const { user, loading: authLoading, getIdToken } = useAuth();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<SerializedUserProfile | null>(null);

  const [affiliateSlug, setAffiliateSlug] = useState('');
  const [mattWord, setMattWord] = useState('');
  const [mattTool, setMattTool] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const loadProfile = useCallback(async () => {
    const token = await getIdToken();
    if (!token) return;
    setLoading(true);
    const res = await syncAccountState(token);
    if (res.ok) {
      setProfile(res.profile);
      setAffiliateSlug(res.profile.affiliateSlug ?? '');
      setMattWord(res.profile.affiliateMattWord ?? '');
      setMattTool(res.profile.affiliateMattTool ?? '');
    }
    setLoading(false);
  }, [getIdToken]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/login');
      return;
    }
    void loadProfile();
  }, [authLoading, user, router, loadProfile]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const token = await getIdToken();
    if (!token) {
      setError('Sessão expirada. Faça login novamente.');
      return;
    }

    setSaving(true);
    try {
      const res = await updateAffiliateSettings(token, {
        affiliateSlug,
        affiliateMattWord: mattWord,
        affiliateMattTool: mattTool,
      });

      if (!res.ok) {
        setError(res.error);
        return;
      }

      await loadProfile();
      setSuccess(
        'Configuração salva! Use sua URL própria abaixo para divulgar e ganhar comissões no Mercado Livre.'
      );
    } finally {
      setSaving(false);
    }
  }

  if (authLoading || (user && loading && !profile)) {
    return (
      <AppShell>
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-[#E1306C]" />
        </div>
      </AppShell>
    );
  }

  if (!user || !profile) {
    return null;
  }

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://fazofertas--fazofertas.us-east4.hosted.app';
  const isConfigured = Boolean(
    profile.affiliateSlug &&
      profile.affiliateMattWord &&
      profile.affiliateMattTool
  );
  const myStoreUrl = profile.affiliateSlug
    ? `${origin}/a/${profile.affiliateSlug}`
    : '';
  const whatsappShareHref = myStoreUrl
    ? `https://wa.me/?text=${encodeURIComponent(
        `Confira minha vitrine de ofertas no FazOfertas + Mercado Livre:\n${myStoreUrl}`
      )}`
    : '';

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl space-y-5 px-4 py-5">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/account"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-[#E1306C] dark:text-zinc-300"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar para Minha Conta
          </Link>
        </div>

        {/* Cabeçalho */}
        <section className="rounded-2xl border border-[#FFE600]/50 bg-white p-5 shadow-sm dark:bg-zinc-950">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFE600] text-zinc-900 shadow-xs">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-pink-50 px-2.5 py-0.5 text-[10px] font-bold text-[#E1306C] dark:bg-pink-950/50 dark:text-pink-300">
                <Sparkles className="h-3 w-3" />
                Mercado Livre + FazOfertas
              </span>
              <h1 className="mt-1 text-lg font-bold text-zinc-900 dark:text-zinc-50">
                Seja um Afiliado Mercado Livre + FazOfertas
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                Tenha sua própria vitrine completa com produtos automáticos do
                Mercado Livre + suas ofertas locais, gerando comissões direto
                para a sua conta de afiliado.
              </p>
            </div>
          </div>
        </section>

        {/* Instruções */}
        <section className="rounded-2xl border border-[#DBDBDB] bg-white p-5 shadow-sm dark:border-[#262626] dark:bg-zinc-950">
          <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
            Como funciona (3 passos simples)
          </h2>
          <ol className="mt-3 space-y-2.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
            <li>
              <strong>1. Acesse o Programa de Afiliados do Mercado Livre:</strong>{' '}
              entre com sua conta em{' '}
              <a
                href="https://www.mercadolivre.com.br/afiliados"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#E1306C] underline"
              >
                mercadolivre.com.br/afiliados
              </a>{' '}
              (no menu da sua conta, procure por <strong>Afiliados</strong>).
            </li>
            <li>
              <strong>2. Gere um link no Gerador de Links (Linkbuilder):</strong>{' '}
              dentro do painel, abra{' '}
              <a
                href="https://www.mercadolivre.com.br/afiliados/linkbuilder"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#E1306C] underline"
              >
                Gerador de links
              </a>
              , cole qualquer produto do Mercado Livre e gere o link. Se vier
              encurtado (<code>meli.la</code>), abra-o no navegador e olhe a
              barra de endereços: lá estarão os dois códigos{' '}
              <code>matt_word=...</code> (sua etiqueta, visível também em{' '}
              <strong>Administrar etiquetas</strong>) e{' '}
              <code>matt_tool=...</code> (o número da sua ferramenta).
            </li>
            <li>
              <strong>3. Ative sua URL própria abaixo:</strong> informe o nome
              curto da sua loja e cole esses dois códigos. A partir daí, todos os
              produtos automáticos do Mercado Livre dentro da{' '}
              <strong>sua vitrine</strong> usarão o <strong>seu código</strong>.
            </li>
          </ol>

          <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-300/60 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              <strong>Importante:</strong> após salvar seus códigos, divulgue{' '}
              <strong>sempre a sua URL própria</strong> (ex.:{' '}
              <code>/a/sualoja</code>) no WhatsApp e Instagram. Quem entrar pela
              página principal do FazOfertas verá o código padrão da plataforma.
            </p>
          </div>
        </section>

        {/* Formulário de ativação */}
        <section className="rounded-2xl border border-[#DBDBDB] bg-white p-5 shadow-sm dark:border-[#262626] dark:bg-zinc-950">
          <h2 className="mb-3 text-sm font-bold text-zinc-900 dark:text-zinc-50">
            Configurar minha Vitrine de Afiliado
          </h2>

          {(() => {
            const defaultTag = process.env.NEXT_PUBLIC_ML_AFFILIATE_TAG ?? '';
            const params = new URLSearchParams(defaultTag);
            const defaultWord = params.get('matt_word') ?? '';
            const defaultTool = params.get('matt_tool') ?? '';
            if (!defaultWord || !defaultTool) return null;
            return (
              <div className="mb-4 rounded-xl border border-[#FFE600]/60 bg-[#FFE600]/10 p-3.5 text-xs text-zinc-700 dark:text-zinc-200">
                <p className="font-semibold text-zinc-900 dark:text-zinc-50">
                  Ainda não tem seu código de afiliado Mercado Livre?
                </p>
                <p className="mt-1 leading-relaxed">
                  Use o código padrão abaixo apenas para ativar e destravar sua
                  vitrine agora. Quando você tiver seu próprio código no Mercado
                  Livre, volte aqui, substitua e comece a gerar renda por
                  comissões oferecendo milhares de produtos.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMattWord(defaultWord);
                    setMattTool(defaultTool);
                  }}
                  className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-[#FFE600] px-3 py-1.5 text-xs font-bold text-zinc-900 shadow-xs transition hover:brightness-95"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Usar código padrão por enquanto
                </button>
              </div>
            );
          })()}

          {error ? (
            <div className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          ) : null}

          {success ? (
            <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
              {success}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-3">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Nome curto da sua loja (URL)
              </span>
              <div className="flex items-center overflow-hidden rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] dark:border-[#262626] dark:bg-zinc-900">
                <span className="border-r border-[#DBDBDB] px-3 py-2 text-xs text-zinc-500 dark:border-[#262626]">
                  /a/
                </span>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={30}
                  value={affiliateSlug}
                  onChange={(e) =>
                    setAffiliateSlug(
                      e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')
                    )
                  }
                  placeholder="lojadojoao"
                  className="w-full bg-transparent px-3 py-2 text-xs outline-none"
                />
              </div>
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Etiqueta ML (matt_word)
                </span>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={mattWord}
                  onChange={(e) => setMattWord(e.target.value)}
                  placeholder="Ex: suaetiqueta123"
                  className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Ferramenta ML (matt_tool)
                </span>
                <input
                  type="text"
                  required
                  maxLength={20}
                  value={mattTool}
                  onChange={(e) =>
                    setMattTool(e.target.value.replace(/\D/g, ''))
                  }
                  placeholder="Ex: 31143273"
                  className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-ig-gradient px-4 py-3 text-xs font-bold text-white shadow-sm transition hover:opacity-90 disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Salvando configuração...
                </>
              ) : isConfigured ? (
                'Atualizar Meus Códigos de Afiliado'
              ) : (
                'Ativar Minha Vitrine de Afiliado'
              )}
            </button>
          </form>

          {isConfigured && myStoreUrl ? (
            <div className="mt-4 space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
              <p className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
                Sua URL própria está ativa! Divulgue este link:
              </p>
              <p className="break-all rounded-lg bg-white px-3 py-2 font-mono text-[11px] text-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                {myStoreUrl}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard
                      ?.writeText(myStoreUrl)
                      .then(() => {
                        setCopied(true);
                        setTimeout(() => setCopied(false), 2000);
                      })
                      .catch(() => undefined);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#DBDBDB] bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-[#262626] dark:bg-zinc-950 dark:text-zinc-200"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Copiado!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copiar Link
                    </>
                  )}
                </button>

                <a
                  href={whatsappShareHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Compartilhar no WhatsApp
                </a>

                <Link
                  href={`/a/${profile.affiliateSlug}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFE600] px-3 py-1.5 text-xs font-bold text-zinc-900 hover:brightness-95"
                >
                  Abrir Minha Vitrine
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </AppShell>
  );
}
