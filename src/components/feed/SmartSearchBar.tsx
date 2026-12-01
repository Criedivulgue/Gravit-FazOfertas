'use client';

import { useState } from 'react';
import { Loader2, Search, Sparkles, X } from 'lucide-react';
import { CityAutocomplete } from '@/components/CityAutocomplete';
import type { GeographicCity } from '@/lib/city-resolution';
import type { SerializedOffer } from '@/types';

interface SmartSearchBarProps {
  initialCitySlug?: string;
  onResults: (payload: {
    offers: SerializedOffer[];
    aiExplanation: string | null;
    isFiltered: boolean;
  }) => void;
  onReset: () => void;
}

export function SmartSearchBar({
  initialCitySlug = '',
  onResults,
  onReset,
}: SmartSearchBarProps) {
  const [query, setQuery] = useState('');
  const [citySlug, setCitySlug] = useState(initialCitySlug);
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
      const res = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: nextQuery.trim(),
          citySlug: nextCitySlug,
        }),
      });

      const data = (await res.json()) as {
        offers?: SerializedOffer[];
        aiExplanation?: string | null;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error || 'Erro ao buscar ofertas.');
        return;
      }

      onResults({
        offers: data.offers ?? [],
        aiExplanation: data.aiExplanation ?? null,
        isFiltered: true,
      });
    } catch {
      setError('Sem conexão para realizar a busca agora.');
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
            placeholder="O que você procura hoje? (ex: jantar barato, presente...)"
            className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] py-2.5 pl-9 pr-20 text-sm text-zinc-900 outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-100"
          />
          {query ? (
            <button
              type="button"
              aria-label="Limpar busca"
              onClick={handleClearAll}
              className="absolute right-16 rounded p-1 text-zinc-400 hover:text-zinc-600"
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

        <CityAutocomplete
          valueSlug={citySlug}
          onChange={handleCitySelect}
          placeholder="Em qual cidade?"
        />
      </form>

      {error ? (
        <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>
      ) : null}
    </section>
  );
}
