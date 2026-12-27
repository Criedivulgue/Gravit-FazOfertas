'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Loader2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Truck,
} from 'lucide-react';
import {
  updateAffiliateSettings,
  updateUserProfile,
} from '@/app/actions/account';
import { CityAutocomplete } from '@/components/CityAutocomplete';
import {
  DELIVERY_MODES,
  getDeliveryModeLabel,
  getReturnPolicyLabel,
  RETURN_POLICIES,
  type DeliveryMode,
  type ReturnPolicy,
} from '@/lib/offers/constants';
import type { SerializedUserProfile } from '@/lib/offers/serialize';

interface StoreProfileCardProps {
  profile: SerializedUserProfile;
  getIdToken: () => Promise<string | null>;
  onSaved: () => Promise<void>;
}

export function StoreProfileCard({
  profile,
  getIdToken,
  onSaved,
}: StoreProfileCardProps) {
  const hasConfiguredDefaults = Boolean(
    profile.deliveryMode || profile.returnPolicy
  );
  const [expanded, setExpanded] = useState(!hasConfiguredDefaults);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [whatsapp, setWhatsapp] = useState(profile.whatsapp ?? '');
  const [citySlug, setCitySlug] = useState(profile.citySlug ?? '');
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>(
    profile.deliveryMode ?? 'a_combinar'
  );
  const [returnPolicy, setReturnPolicy] = useState<ReturnPolicy>(
    profile.returnPolicy ?? 'a_combinar'
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const [mattWord, setMattWord] = useState(profile.affiliateMattWord ?? '');
  const [mattTool, setMattTool] = useState(profile.affiliateMattTool ?? '');
  const [useDefaultCode, setUseDefaultCode] = useState(false);
  const [savingAffiliate, setSavingAffiliate] = useState(false);
  const [affiliateError, setAffiliateError] = useState<string | null>(null);
  const [affiliateSuccess, setAffiliateSuccess] = useState<string | null>(null);
  const [copiedStoreUrl, setCopiedStoreUrl] = useState(false);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setWhatsapp(profile.whatsapp ?? '');
    setCitySlug(profile.citySlug ?? '');
    setDeliveryMode(profile.deliveryMode ?? 'a_combinar');
    setReturnPolicy(profile.returnPolicy ?? 'a_combinar');
    setMattWord(profile.affiliateMattWord ?? '');
    setMattTool(profile.affiliateMattTool ?? '');
  }, [profile]);

  function slugifyStoreName(name: string): string {
    return name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 30);
  }

  const canActivateAffiliate =
    profile.isSuperAdmin ||
    profile.subscription.status === 'active' ||
    profile.subscription.status === 'grace_period';

  async function handleActivateAffiliate() {
    setAffiliateError(null);
    setAffiliateSuccess(null);

    const token = await getIdToken();
    if (!token) {
      setAffiliateError('Sessão expirada. Faça login novamente.');
      return;
    }

    const derivedSlug =
      profile.affiliateSlug || slugifyStoreName(displayName) || 'minhaloja';

    const defaultTag = process.env.NEXT_PUBLIC_ML_AFFILIATE_TAG ?? '';
    const params = new URLSearchParams(defaultTag);
    const defaultWord = params.get('matt_word') ?? '';
    const defaultTool = params.get('matt_tool') ?? '';

    const finalWord = useDefaultCode ? defaultWord : mattWord;
    const finalTool = useDefaultCode ? defaultTool : mattTool;

    setSavingAffiliate(true);
    try {
      const res = await updateAffiliateSettings(token, {
        affiliateSlug: derivedSlug,
        affiliateMattWord: finalWord,
        affiliateMattTool: finalTool,
      });
      if (!res.ok) {
        setAffiliateError(res.error);
        return;
      }
      await onSaved();
      setAffiliateSuccess(
        'Vitrine de Afiliado ativada! Use sua URL abaixo para divulgar e ganhar comissões.'
      );
    } finally {
      setSavingAffiliate(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);
    setAffiliateError(null);
    setAffiliateSuccess(null);

    const token = await getIdToken();
    if (!token) {
      setError('Sessão expirada. Faça login novamente.');
      return;
    }

    setSaving(true);
    try {
      const res = await updateUserProfile(token, {
        displayName,
        whatsapp,
        citySlug,
        deliveryMode,
        returnPolicy,
      });

      if (!res.ok) {
        setError(res.error);
        return;
      }

      const wantsAffiliate =
        useDefaultCode || Boolean(mattWord.trim() || mattTool.trim());
      if (wantsAffiliate) {
        if (!canActivateAffiliate) {
          setAffiliateError(
            'Perfil salvo! Para ativar a vitrine de afiliado, ative primeiro seus 30 dias grátis ou assinatura.'
          );
        } else {
          const defaultTag = process.env.NEXT_PUBLIC_ML_AFFILIATE_TAG ?? '';
          const params = new URLSearchParams(defaultTag);
          const defaultWord = params.get('matt_word') ?? '';
          const defaultTool = params.get('matt_tool') ?? '';
          const finalWord = useDefaultCode ? defaultWord : mattWord;
          const finalTool = useDefaultCode ? defaultTool : mattTool;
          const derivedSlug =
            profile.affiliateSlug || slugifyStoreName(displayName) || 'minhaloja';

          const affRes = await updateAffiliateSettings(token, {
            affiliateSlug: derivedSlug,
            affiliateMattWord: finalWord,
            affiliateMattTool: finalTool,
          });
          if (!affRes.ok) {
            setAffiliateError(affRes.error);
          } else {
            setAffiliateSuccess(
              'Perfil e Vitrine de Afiliado salvos! Use sua URL abaixo para divulgar.'
            );
          }
        }
      }

      setSavedNotice(true);
      await onSaved();
      setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#DBDBDB] bg-white p-5 shadow-sm dark:border-[#262626] dark:bg-zinc-950">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FAFAFA] text-[#E1306C] dark:bg-zinc-900">
            <Store className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
              Perfil da Loja e Padrão de Entrega
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {hasConfiguredDefaults
                ? `Padrão: ${getDeliveryModeLabel(profile.deliveryMode)} • ${getReturnPolicyLabel(profile.returnPolicy)}`
                : 'Defina cidade, WhatsApp, entrega e política de troca padrão'}
            </p>
          </div>
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform ${
            expanded ? 'rotate-180' : ''
          }`}
        />
      </button>

      {expanded ? (
        <form
          onSubmit={handleSubmit}
          className="mt-4 space-y-3 border-t border-[#DBDBDB]/70 pt-4 dark:border-[#262626]"
        >
          {error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          ) : null}

          {savedNotice ? (
            <div className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
              <Check className="h-4 w-4 shrink-0" />
              Perfil e padrão de entrega atualizados!
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Nome da Loja / Anunciante
              </span>
              <input
                type="text"
                required
                maxLength={60}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Ex: Loja Bom Preço"
                className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                WhatsApp padrão (com DDD)
              </span>
              <input
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="81999999999"
                className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
              />
            </label>
          </div>

          <div>
            <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Cidade padrão das ofertas (IBGE)
            </span>
            <CityAutocomplete
              valueSlug={citySlug}
              onChange={(city) => setCitySlug(city?.canonicalSlug ?? '')}
              placeholder="Selecione sua cidade principal..."
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                <Truck className="h-3.5 w-3.5 text-[#E1306C]" />
                Entrega padrão
              </span>
              <select
                value={deliveryMode}
                onChange={(e) =>
                  setDeliveryMode(e.target.value as DeliveryMode)
                }
                className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
              >
                {DELIVERY_MODES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                <ShieldCheck className="h-3.5 w-3.5 text-[#E1306C]" />
                Troca / Devolução padrão
              </span>
              <select
                value={returnPolicy}
                onChange={(e) =>
                  setReturnPolicy(e.target.value as ReturnPolicy)
                }
                className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
              >
                {RETURN_POLICIES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

      {/* Bloco integrado: Vitrine de Afiliado Mercado Livre (sem repetir nome da loja) */}
      <div className="mt-4 border-t border-[#DBDBDB] pt-4 dark:border-[#262626]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFE600] text-zinc-900">
              <ShoppingBag className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-zinc-900 dark:text-zinc-50">
                Vitrine de Afiliado Mercado Livre
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Opcional •{' '}
                <Link
                  href="/como-funciona"
                  className="font-semibold text-[#E1306C] underline"
                >
                  Ver como pegar seu código
                </Link>
              </p>
            </div>
          </div>
        </div>

        {affiliateError ? (
          <div className="mt-2.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            {affiliateError}
          </div>
        ) : null}

        {affiliateSuccess ? (
          <div className="mt-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
            {affiliateSuccess}
          </div>
        ) : null}

        <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
          <input
            type="checkbox"
            checked={useDefaultCode}
            onChange={(e) => {
              const checked = e.target.checked;
              setUseDefaultCode(checked);
              if (checked) {
                setMattWord('');
                setMattTool('');
              }
            }}
            className="h-3.5 w-3.5 rounded border-zinc-300 accent-[#E1306C]"
          />
          <span>Usar código padrão (apenas para destravar sua vitrine agora)</span>
        </label>

        <div
          className={`mt-3 grid grid-cols-1 gap-3 rounded-xl border p-3 transition sm:grid-cols-2 ${
            useDefaultCode
              ? 'border-[#DBDBDB] bg-zinc-50/50 opacity-50 dark:border-[#262626] dark:bg-zinc-900/40'
              : 'border-[#FFE600]/70 bg-[#FFE600]/5 dark:border-[#FFE600]/50 dark:bg-[#FFE600]/5'
          }`}
        >
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Etiqueta ML (matt_word)
            </span>
            <input
              type="text"
              disabled={useDefaultCode}
              value={mattWord}
              onChange={(e) => setMattWord(e.target.value)}
              placeholder="Ex: suaetiqueta123"
              className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#E1306C] disabled:cursor-not-allowed dark:border-[#262626] dark:bg-zinc-900"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Ferramenta ML (matt_tool)
            </span>
            <input
              type="text"
              disabled={useDefaultCode}
              value={mattTool}
              onChange={(e) => setMattTool(e.target.value)}
              placeholder="Ex: 31143273"
              className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#E1306C] disabled:cursor-not-allowed dark:border-[#262626] dark:bg-zinc-900"
            />
          </label>
        </div>

        {!canActivateAffiliate ? (
          <div className="mt-2.5 rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
            Ative seus <strong>30 dias grátis</strong> ou sua assinatura acima para liberar sua vitrine de afiliado.
          </div>
        ) : null}

        <button
          type="submit"
          disabled={saving}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-ig-gradient px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Salvando...
            </>
          ) : (
            'Salvar Perfil e Vitrine'
          )}
        </button>

        {profile.affiliateSlug ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs dark:border-emerald-900/50 dark:bg-emerald-950/30">
            <span className="truncate font-semibold text-emerald-800 dark:text-emerald-200">
              Sua vitrine: <code>/a/{profile.affiliateSlug}</code>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const url = `${window.location.origin}/a/${profile.affiliateSlug}`;
                  void navigator.clipboard.writeText(url);
                  setCopiedStoreUrl(true);
                  setTimeout(() => setCopiedStoreUrl(false), 2000);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-zinc-900 dark:text-emerald-200"
              >
                {copiedStoreUrl ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedStoreUrl ? 'Copiado' : 'Copiar link'}
              </button>
              <Link
                href={`/a/${profile.affiliateSlug}`}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white"
              >
                <ExternalLink className="h-3 w-3" />
                Abrir
              </Link>
            </div>
          </div>
        ) : null}
      </div>
        </form>
      ) : null}
    </section>
  );
}
