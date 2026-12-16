'use client';

import { useEffect, useState } from 'react';
import { Check, ChevronDown, Loader2, Store, Truck } from 'lucide-react';
import { updateUserProfile } from '@/app/actions/account';
import { CityAutocomplete } from '@/components/CityAutocomplete';
import { MAX_DELIVERY_TERMS_LENGTH } from '@/lib/offers/constants';
import type { SerializedUserProfile } from '@/lib/offers/serialize';

const DELIVERY_TERM_PRESETS = [
  'Retirada na loja ou entrega na cidade no mesmo dia. Troca em até 7 dias com nota/comprovante.',
  'Entrega a combinar pelo WhatsApp. Prazo de devolução de 7 dias corridos para produtos sem uso.',
  'Atendimento com hora marcada ou delivery local. Consulte taxa de entrega para seu bairro.',
] as const;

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
  const [expanded, setExpanded] = useState(!profile.deliveryTerms);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [whatsapp, setWhatsapp] = useState(profile.whatsapp ?? '');
  const [citySlug, setCitySlug] = useState(profile.citySlug ?? '');
  const [deliveryTerms, setDeliveryTerms] = useState(profile.deliveryTerms ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setWhatsapp(profile.whatsapp ?? '');
    setCitySlug(profile.citySlug ?? '');
    setDeliveryTerms(profile.deliveryTerms ?? '');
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
        deliveryTerms,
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
              Perfil da Loja e Termos Padrão
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {profile.deliveryTerms
                ? 'Entrega e devolução configuradas (pré-preenchidas nas ofertas)'
                : 'Defina cidade, WhatsApp e regras de entrega/devolução uma única vez'}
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
        <form onSubmit={handleSubmit} className="mt-4 space-y-3 border-t border-[#DBDBDB]/70 pt-4 dark:border-[#262626]">
          {error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          ) : null}

          {savedNotice ? (
            <div className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
              <Check className="h-4 w-4 shrink-0" />
              Perfil e termos padrão atualizados!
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

          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                <Truck className="h-3.5 w-3.5 text-[#E1306C]" />
                Termos padrão de Entrega, Retirada e Devolução
              </span>
              <span className="text-[10px] text-zinc-400">
                {deliveryTerms.length}/{MAX_DELIVERY_TERMS_LENGTH}
              </span>
            </div>

            <textarea
              rows={3}
              maxLength={MAX_DELIVERY_TERMS_LENGTH}
              value={deliveryTerms}
              onChange={(e) => setDeliveryTerms(e.target.value)}
              placeholder="Ex: Retirada grátis no balcão ou entrega na cidade. Trocas e devoluções em até 7 dias."
              className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
            />

            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {DELIVERY_TERM_PRESETS.map((preset, idx) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDeliveryTerms(preset)}
                  className="rounded-lg border border-[#DBDBDB] bg-[#FAFAFA] px-2 py-1 text-[10px] font-medium text-zinc-600 transition hover:border-[#E1306C]/60 dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-300"
                >
                  Modelo {idx + 1}
                </button>
              ))}
            </div>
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
              'Salvar Perfil e Termos Padrão'
            )}
          </button>
        </form>
      ) : null}
    </section>
  );
}
