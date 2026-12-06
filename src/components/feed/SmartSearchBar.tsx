'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  Loader2,
  Lock,
  MapPin,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  getAiQuotaForUserAction,
  searchHybridOffers,
  type HybridSearchAiStatus,
} from '@/app/actions/hybrid-search';
import { CityAutocomplete } from '@/components/CityAutocomplete';
import { useAuth } from '@/context/AuthContext';
import type { GeographicCity } from '@/lib/city-resolution';
import {
  AI_CREDITS_PACK_AMOUNT,
  AI_CREDITS_PACK_PRICE_BRL,
} from '@/lib/offers/constants';
import type { SerializedAiQuota } from '@/lib/offers/serialize';
import type { ExternalOffer, SerializedOffer } from '@/types';

const QUICK_CHIPS = [
  { label: '🔥 Em Alta', query: 'oferta do dia' },
  { label: '📱 Eletrônicos', query: 'eletronicos celular' },
  { label: '🏠 Casa', query: 'casa cozinha' },
  { label: '👗 Moda', query: 'moda tenis roupas' },
  { label: '⚡ Ofertas Relâmpago', query: 'promocao relampago' },
] as const;

interface SmartSearchBarProps {
  initialCitySlug?: string;
  initialCityLabel?: string;
  onResults: (payload: {
    internalOffers: SerializedOffer[];
    externalOffers: ExternalOffer[];
    assistantTip: string | null;
    usedAi: boolean;
    isFiltered: boolean;
    activeCitySlug: string;
  }) => void;
  onReset: () => void;
}

export function SmartOfferSearchBar({
  initialCitySlug = '',
  initialCityLabel = '',
  onResults,
  onReset,
}: SmartSearchBarProps) {
  const { user, getIdToken } = useAuth();
  const [query, setQuery] = useState('');
  const [citySlug, setCitySlug] = useState(initialCitySlug);
  const [showCityField, setShowCityField] = useState(Boolean(initialCitySlug));
  const [useAiMode, setUseAiMode] = useState(false);
  const [aiNotice, setAiNotice] = useState<HybridSearchAiStatus | null>(null);
  const [aiQuota, setAiQuota] = useState<SerializedAiQuota | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!user) {
      setAiQuota(null);
      return;
    }

    void getIdToken().then((token) => {
      if (!token || !active) return;
      void getAiQuotaForUserAction(token).then((quota) => {
        if (active && quota) {
          setAiQuota(quota);
        }
      });
    });

    return () => {
      active = false;
    };
  }, [user, getIdToken]);

  async function executeSearch(
    nextQuery: string,
    nextCitySlug: string,
    withAi = useAiMode
  ) {
    if (!nextQuery.trim() && !nextCitySlug) {
      setAiNotice(null);
      onReset();
      return;
    }

    if (withAi && !user) {
      setAiNotice('login_required');
      setUseAiMode(false);
    } else {
      setAiNotice(null);
    }

    const effectiveWithAi = Boolean(withAi && user);

    setSearching(true);
    setError(null);
    try {
      const idToken = effectiveWithAi ? ((await getIdToken()) ?? undefined) : undefined;
      const data = await searchHybridOffers({
        query: nextQuery.trim(),
        citySlug: nextCitySlug,
        useAi: effectiveWithAi,
        idToken,
      });

      if (data.aiQuota) {
        setAiQuota(data.aiQuota);
      }

      if (effectiveWithAi && data.aiStatus !== 'used' && data.aiStatus !== 'disabled') {
        setAiNotice(data.aiStatus);
      }

      onResults({
        internalOffers: data.internalOffers,
        externalOffers: data.externalOffers,
        assistantTip: data.assistantTip ?? null,
        usedAi: data.usedAi,
        isFiltered: Boolean(nextQuery.trim() || nextCitySlug),
        activeCitySlug: nextCitySlug,
      });
    } catch {
      setError('Não foi possível realizar a busca agora.');
    } finally {
      setSearching(false);
    }
  }

  function handleToggleAiMode() {
    if (!useAiMode && !user) {
      setAiNotice('login_required');
      return;
    }
    const nextAi = !useAiMode;
    setUseAiMode(nextAi);
    setAiNotice(null);
  }

  function handleCitySelect(city: GeographicCity | null) {
    const nextSlug = city?.canonicalSlug ?? '';
    setCitySlug(nextSlug);
    void executeSearch(query, nextSlug, false);
  }

  function handleClearAll() {
    setQuery('');
    setCitySlug(initialCitySlug);
    setAiNotice(null);
    setError(null);
    onReset();
  }

  function handleChipClick(chipQuery: string) {
    setQuery(chipQuery);
    setAiNotice(null);
    void executeSearch(chipQuery, citySlug, false);
  }

  return (
    <section
      id="buscar"
      className="border-b border-[#DBDBDB] bg-white px-4 py-3.5 dark:border-[#262626] dark:bg-[#09090B]"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void executeSearch(query, citySlug);
        }}
        className="space-y-2.5"
      >
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-zinc-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="O que você procura? (ex: celular, presente até 100 reais...)"
            className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] py-2.5 pl-9 pr-24 text-sm text-zinc-900 outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-100"
          />
          {query ? (
            <button
              type="button"
              aria-label="Limpar busca"
              onClick={handleClearAll}
              className="absolute right-[72px] rounded p-1 text-zinc-400 hover:text-zinc-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
          <button
            type="submit"
            disabled={searching}
            className="absolute right-1.5 inline-flex items-center gap-1 rounded-lg bg-ig-gradient px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-60"
          >
            {searching ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : useAiMode ? (
              <Sparkles className="h-3.5 w-3.5" />
            ) : (
              <Search className="h-3.5 w-3.5" />
            )}
            {useAiMode ? 'Buscar IA' : 'Buscar'}
          </button>
        </div>

        {/* Alternador entre Busca Simples (sempre grátis) e Busca com IA (logado) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setUseAiMode(false);
                setAiNotice(null);
              }}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                !useAiMode
                  ? 'border-[#E1306C] bg-pink-50 text-[#E1306C] dark:bg-pink-950/40'
                  : 'border-[#DBDBDB] bg-[#FAFAFA] text-zinc-600 dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-300'
              }`}
            >
              Busca Simples (livre)
            </button>
            <button
              type="button"
              onClick={handleToggleAiMode}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                useAiMode
                  ? 'border-[#E1306C] bg-ig-gradient text-white shadow-sm'
                  : 'border-[#DBDBDB] bg-[#FAFAFA] text-zinc-700 hover:border-[#E1306C]/60 dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-200'
              }`}
            >
              <Sparkles className="h-3 w-3" />
              Busca com IA
              {!user ? <Lock className="h-2.5 w-2.5 opacity-80" /> : null}
            </button>
          </div>

          {user && aiQuota ? (
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              IA:{' '}
              <strong className="text-zinc-800 dark:text-zinc-200">
                {aiQuota.dailyRemaining}/{aiQuota.dailyLimit} hoje
              </strong>
              {aiQuota.paidCredits > 0 ? ` + ${aiQuota.paidCredits} cr.` : ''}
            </span>
          ) : (
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
              IA grátis: 3/dia logado
            </span>
          )}
        </div>

        {/* Toggle discreto de cidade no mobile; expandido por padrão se já houver cidade ou em telas sm+ */}
        <div className="flex items-center justify-between sm:hidden">
          <button
            type="button"
            onClick={() => setShowCityField((prev) => !prev)}
            className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-[#E1306C] dark:text-zinc-400"
          >
            <MapPin className="h-3.5 w-3.5 text-[#E1306C]" />
            {citySlug
              ? `Cidade: ${initialCityLabel || citySlug}`
              : 'Filtrar por cidade (opcional)'}
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${
                showCityField ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>

        <div className={showCityField ? 'block' : 'hidden sm:block'}>
          <CityAutocomplete
            valueSlug={citySlug}
            onChange={handleCitySelect}
            placeholder="Cidade (opcional)"
          />
        </div>
      </form>

      {/* Chips rápidos de categorias e tendências */}
      <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {QUICK_CHIPS.map((chip) => {
          const isActive = query.trim().toLowerCase() === chip.query;
          return (
            <button
              key={chip.query}
              type="button"
              onClick={() => handleChipClick(chip.query)}
              className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition ${
                isActive
                  ? 'border-[#E1306C] bg-pink-50 text-[#E1306C] dark:bg-pink-950/40'
                  : 'border-[#DBDBDB] bg-[#FAFAFA] text-zinc-700 hover:border-[#E1306C]/50 dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-200'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {aiNotice === 'login_required' ? (
        <div className="mt-2.5 rounded-xl border border-[#E1306C]/35 bg-pink-50/70 p-3 text-xs text-zinc-800 dark:bg-pink-950/30 dark:text-zinc-200">
          <p className="font-semibold">
            🔒 A busca com IA exige estar logado (3 buscas grátis por dia!).
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-600 dark:text-zinc-300">
            Sem login você continua podendo usar a{' '}
            <strong>Busca Simples</strong> e os botões de categoria
            normalmente.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Link
              href="/login"
              className="rounded-lg bg-ig-gradient px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm transition hover:opacity-90"
            >
              Entrar / Criar conta grátis
            </Link>
            <button
              type="button"
              onClick={() => {
                setAiNotice(null);
                setUseAiMode(false);
                if (query.trim() || citySlug) {
                  void executeSearch(query, citySlug, false);
                }
              }}
              className="rounded-lg border border-[#DBDBDB] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-200"
            >
              Usar Busca Simples
            </button>
          </div>
        </div>
      ) : aiNotice === 'quota_exhausted' ? (
        <div className="mt-2.5 rounded-xl border border-amber-300/60 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
          <p className="font-semibold">
            Você usou suas 3 buscas com IA gratuitas de hoje e está sem créditos
            extras.
          </p>
          <p className="mt-0.5 text-[11px]">
            A <strong>Busca Simples</strong> continua livre para usar à vontade!
            Se precisar de mais pesquisas com IA, adquira o pacote de +
            {AI_CREDITS_PACK_AMOUNT} buscas por R$ {AI_CREDITS_PACK_PRICE_BRL}
            ,00.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Link
              href="/account?buyAi=1#creditos-ia"
              className="rounded-lg bg-ig-gradient px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm transition hover:opacity-90"
            >
              Comprar +{AI_CREDITS_PACK_AMOUNT} buscas (R${' '}
              {AI_CREDITS_PACK_PRICE_BRL},00)
            </Link>
            <button
              type="button"
              onClick={() => {
                setAiNotice(null);
                setUseAiMode(false);
              }}
              className="rounded-lg border border-amber-400/50 px-2.5 py-1.5 text-[11px] font-semibold"
            >
              Continuar na Busca Simples
            </button>
          </div>
        </div>
      ) : aiNotice === 'unavailable' ? (
        <div className="mt-2.5 rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-[11px] text-zinc-600 dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-300">
          A IA está temporariamente indisponível no momento — exibindo os
          resultados da Busca Simples.
        </div>
      ) : null}

      {error ? (
        <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>
      ) : null}
    </section>
  );
}

export { SmartOfferSearchBar as SmartSearchBar };
