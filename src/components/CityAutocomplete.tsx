'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { MapPin, X } from 'lucide-react';
import {
  resolveGeographicCity,
  searchCities,
  type GeographicCity,
} from '@/lib/city-resolution';

interface CityAutocompleteProps {
  valueSlug: string;
  onChange: (city: GeographicCity | null) => void;
  placeholder?: string;
  allowClear?: boolean;
  className?: string;
}

export function CityAutocomplete({
  valueSlug,
  onChange,
  placeholder = 'Em qual cidade? (Ex: Recife, São Paulo...)',
  allowClear = true,
  className = '',
}: CityAutocompleteProps) {
  const initialCity = useMemo(() => {
    if (!valueSlug) return null;
    return resolveGeographicCity(valueSlug).city;
  }, [valueSlug]);

  const [query, setQuery] = useState(
    initialCity ? `${initialCity.city} - ${initialCity.uf}` : ''
  );
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialCity) {
      setQuery(`${initialCity.city} - ${initialCity.uf}`);
    } else if (!valueSlug) {
      setQuery('');
    }
  }, [initialCity, valueSlug]);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const suggestions = useMemo(() => searchCities(query, 10), [query]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative flex items-center">
        <MapPin className="pointer-events-none absolute left-3 h-4 w-4 text-zinc-400" />
        <input
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            if (!e.target.value.trim()) {
              onChange(null);
            }
          }}
          placeholder={placeholder}
          className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] py-2 pl-9 pr-8 text-sm text-zinc-900 outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-100"
        />
        {allowClear && query ? (
          <button
            type="button"
            aria-label="Limpar cidade"
            onClick={() => {
              setQuery('');
              onChange(null);
              setOpen(false);
            }}
            className="absolute right-2.5 rounded p-0.5 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      {open && suggestions.length > 0 ? (
        <ul className="absolute z-40 mt-1 max-h-60 w-full overflow-auto rounded-xl border border-[#DBDBDB] bg-white py-1 shadow-lg dark:border-[#262626] dark:bg-zinc-900">
          {suggestions.map((item) => (
            <li key={`${item.canonicalSlug}-${item.uf}`}>
              <button
                type="button"
                onClick={() => {
                  setQuery(`${item.city} - ${item.uf}`);
                  onChange(item);
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between px-3 py-2 text-left text-sm transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <span className="font-medium text-zinc-900 dark:text-zinc-100">
                  {item.city}
                </span>
                <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[11px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {item.uf}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
