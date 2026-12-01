'use client';

import { useState } from 'react';
import { ChevronDown, Loader2, MapPin, Search, Sparkles, X } from 'lucide-react';
import { searchHybridOffers } from '@/app/actions/hybrid-search';
import { CityAutocomplete } from '@/components/CityAutocomplete';
import type { GeographicCity } from '@/lib/city-resolution';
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
  const [query, setQuery] = useState('');
  const [citySlug, setCitySlug] = useState(initialCitySlug);
  const [showCityField, setShowCityField] = useState(Boolean(initialCitySlug));
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function executeSearch(nextQuery: string, nextCitySlug: string) {
    if (!nextQuery.trim() && !nextCitySlug) {
      onReset();
      return;
    }

    setSearching(true);
    setError(null);
    try {
      const data = await searchHybridOffers({
        query: nextQuery.trim(),
        citySlug: nextCitySlug,
      });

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

  function handleCitySelect(city: GeographicCity | null) {
    const nextSlug = city?.canonicalSlug ?? '';
    setCitySlug(nextSlug);
    void executeSearch(query, nextSlug);
  }

  function handleClearAll() {
    setQuery('');
    setCitySlug(initialCitySlug);
    setError(null);
    onReset();
  }

  function handleChipClick(chipQuery: string) {
    setQuery(chipQuery);
    void executeSearch(chipQuery, citySlug);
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
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            Buscar
          </button>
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

      {error ? (
        <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>
      ) : null}
    </section>
  );
}

export { SmartOfferSearchBar as SmartSearchBar };
