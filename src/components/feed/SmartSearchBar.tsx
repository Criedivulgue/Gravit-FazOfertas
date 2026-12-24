'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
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
import { SEARCH_CHIPS } from '@/lib/offers/categories';
import {
  AI_CREDITS_PACK_AMOUNT,
  AI_CREDITS_PACK_PRICE_BRL,
} from '@/lib/offers/constants';
import type { SerializedAiQuota } from '@/lib/offers/serialize';
import type { ExternalOffer, SerializedOffer } from '@/types';

interface SmartSearchBarProps {
  initialCitySlug?: string;
  initialCityLabel?: string;
  onResults: (payload: {
    internalOffers: SerializedOffer[];
    externalOffers: ExternalOffer[];
    externalHasMore: boolean;
    externalNextOffset: number;
    externalQueryUsed: string;
    externalCategoryId: string;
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
  const [selectedChipId, setSelectedChipId] = useState<string | null>(null);
  const [citySlug, setCitySlug] = useState(initialCitySlug);
  const [showCityField, setShowCityField] = useState(Boolean(initialCitySlug));
  const [useAiMode, setUseAiMode] = useState(false);
  const [aiNotice, setAiNotice] = useState<HybridSearchAiStatus | null>(null);
  const [aiQuota, setAiQuota] = useState<SerializedAiQuota | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chipsRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateChipsScroll = useCallback(() => {
    const el = chipsRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateChipsScroll();
    window.addEventListener('resize', updateChipsScroll);
    return () => window.removeEventListener('resize', updateChipsScroll);
  }, [updateChipsScroll]);

  function scrollChips(direction: -1 | 1) {
    chipsRef.current?.scrollBy({
      left: direction * 260,
      behavior: 'smooth',
    });
  }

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
    withAi = useAiMode,
    nextChipId: string | null = selectedChipId
  ) {
    if (!nextQuery.trim() && !nextCitySlug && !nextChipId) {
      if (withAi && !user) {
        setAiNotice('login_required');
        return;
      }
      setAiNotice(null);
      onReset();
      return;
    }

    if (withAi && !user) {
      setAiNotice('login_required');
    } else {
      setAiNotice(null);
    }

    const effectiveWithAi = Boolean(withAi && user);

    setSearching(true);
    setError(null);
    try {
      const idToken = effectiveWithAi ? ((await getIdToken()) ?? undefined) : undefined;
      const response = await fetch('/api/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        },
        body: JSON.stringify({
          query: nextQuery.trim(),
          citySlug: nextCitySlug,
          categoryId: nextChipId ?? '',
          useAi: effectiveWithAi,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = (await response.json()) as {
        internalOffers: SerializedOffer[];
        externalOffers: ExternalOffer[];
        externalHasMore?: boolean;
        externalNextOffset?: number;
        externalQueryUsed?: string;
        assistantTip?: string | null;
        usedAi?: boolean;
        aiStatus: HybridSearchAiStatus;
        aiQuota?: SerializedAiQuota | null;
      };

      if (data.aiQuota) {
        setAiQuota(data.aiQuota);
      }

      if (effectiveWithAi && data.aiStatus !== 'used' && data.aiStatus !== 'disabled') {
        setAiNotice(data.aiStatus);
      }

      onResults({
        internalOffers: data.internalOffers ?? [],
        externalOffers: data.externalOffers ?? [],
        externalHasMore: Boolean(data.externalHasMore),
        externalNextOffset: data.externalNextOffset ?? 0,
        externalQueryUsed: data.externalQueryUsed ?? nextQuery.trim(),
        externalCategoryId: nextChipId ?? '',
        assistantTip: data.assistantTip ?? null,
        usedAi: Boolean(data.usedAi),
        isFiltered: Boolean(nextQuery.trim() || nextCitySlug || nextChipId),
        activeCitySlug: nextCitySlug,
      });
    } catch {
      setError('Não foi possível realizar a busca agora.');
    } finally {
      setSearching(false);
    }
  }

  function handleCitySelect(city: GeographicCity | null) {
    const nextSlug = city?.canonicalSlug ?? '';
    setCitySlug(nextSlug);
    void executeSearch(query, nextSlug, false, selectedChipId);
  }

  function handleClearAll() {
    setQuery('');
    setSelectedChipId(null);
    setCitySlug(initialCitySlug);
    setAiNotice(null);
    setError(null);
    onReset();
  }

  function handleChipClick(chipId: string) {
    const nextChipId = selectedChipId === chipId ? null : chipId;
    setSelectedChipId(nextChipId);
    setQuery('');
    setAiNotice(null);
    void executeSearch('', citySlug, false, nextChipId);
  }

  return (
    <section
      id="buscar"
      className="border-b border-[#DBDBDB] bg-white px-4 py-3.5 dark:border-[#262626] dark:bg-[#09090B] sm:mx-4 sm:mt-4 sm:rounded-2xl sm:border"
    >
      <div className="w-full">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void executeSearch(query, citySlug);
          }}
          className="space-y-2.5"
        >
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12 md:items-center">
            <div className="flex items-center gap-2 md:col-span-8">
              <div className="relative flex min-w-0 flex-1 items-center">
                <Search className="pointer-events-none absolute left-3 h-4 w-4 text-zinc-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    if (selectedChipId) {
                      setSelectedChipId(null);
                    }
                  }}
                  placeholder="O que você procura? (ex: celular, presente até 100 reais...)"
                  className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] py-2.5 pl-9 pr-36 text-sm text-zinc-900 outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-100"
                />
                {query ? (
                  <button
                    type="button"
                    aria-label="Limpar busca"
                    onClick={handleClearAll}
                    className="absolute right-[126px] rounded p-1 text-zinc-400 hover:text-zinc-600"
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
                  Buscar Ofertas
                </button>
              </div>

              <label
                title="Usar Busca Inteligente com IA (3 grátis/dia para usuários logados)"
                className={`flex shrink-0 cursor-pointer select-none items-center gap-1.5 rounded-xl border px-2.5 py-2.5 text-xs font-bold transition ${useAiMode
                  ? 'border-[#E1306C] bg-pink-50 text-[#E1306C] dark:bg-pink-950/40 dark:text-pink-300'
                  : 'border-[#DBDBDB] bg-[#FAFAFA] text-zinc-700 hover:border-[#E1306C]/60 dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-200'
                  }`}
              >
                <input
                  type="checkbox"
                  checked={useAiMode}
                  onChange={(e) => {
                    setUseAiMode(e.target.checked);
                    if (!e.target.checked) {
                      setAiNotice(null);
                    }
                  }}
                  className="h-3.5 w-3.5 accent-[#E1306C]"
                />
                <span>IA</span>
              </label>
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
                  className={`h-3.5 w-3.5 transition-transform ${showCityField ? 'rotate-180' : ''
                    }`}
                />
              </button>
            </div>

            <div
              className={
                showCityField
                  ? 'block md:col-span-4'
                  : 'hidden sm:block md:col-span-4'
              }
            >
              <CityAutocomplete
                valueSlug={citySlug}
                onChange={handleCitySelect}
                placeholder="Cidade (opcional)"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-[#FFE600] px-2.5 py-0.5 text-[10px] font-bold text-zinc-900 shadow-xs">
              MercadoLivre + Ofertas Locais
            </span>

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
        </form>

        {/* Chips rápidos de categorias e tendências com rolagem horizontal */}
        <div className="relative mt-2.5 flex items-center gap-1">
          {canScrollLeft ? (
            <button
              type="button"
              aria-label="Rolar categorias para a esquerda"
              onClick={() => scrollChips(-1)}
              className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#DBDBDB] bg-white text-zinc-700 shadow-xs transition hover:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-200 sm:inline-flex"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          ) : null}

          <div
            ref={chipsRef}
            onScroll={updateChipsScroll}
            onWheel={(e) => {
              const el = chipsRef.current;
              if (!el || el.scrollWidth <= el.clientWidth) return;
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                e.preventDefault();
                el.scrollLeft += e.deltaY;
              }
            }}
            className="flex flex-1 gap-1.5 overflow-x-auto pb-1 no-scrollbar scroll-smooth"
          >
            {SEARCH_CHIPS.map((chip) => {
              const isActive = selectedChipId === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => handleChipClick(chip.id)}
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition ${isActive
                      ? 'border-[#E1306C] bg-pink-50 text-[#E1306C] dark:bg-pink-950/40'
                      : 'border-[#DBDBDB] bg-[#FAFAFA] text-zinc-700 hover:border-[#E1306C]/50 dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-200'
                    }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {canScrollRight ? (
            <button
              type="button"
              aria-label="Rolar categorias para a direita"
              onClick={() => scrollChips(1)}
              className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#DBDBDB] bg-white text-zinc-700 shadow-xs transition hover:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-200 sm:inline-flex"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : null}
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
      </div>
    </section>
  );
}

export { SmartOfferSearchBar as SmartSearchBar };
