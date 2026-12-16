'use client';

import { useEffect, useState } from 'react';
import { Check, ChevronDown, Loader2, ShieldCheck, Store, Truck } from 'lucide-react';
import { updateUserProfile } from '@/app/actions/account';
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

  useEffect(() => {
    setDisplayName(profile.displayName);
    setWhatsapp(profile.whatsapp ?? '');
    setCitySlug(profile.citySlug ?? '');
    setDeliveryMode(profile.deliveryMode ?? 'a_combinar');
    setReturnPolicy(profile.returnPolicy ?? 'a_combinar');
  }, [profile]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);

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

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-ig-gradient px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-60"
          >
            {saving ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Salvando perfil...
              </>
            ) : (
              'Salvar Perfil e Padrão de Entrega'
            )}
          </button>
        </form>
      ) : null}
    </section>
  );
}
