'use client';

import { useState } from 'react';
import Link from 'next/link';
import { MapPin, PlusSquare, Sparkles } from 'lucide-react';
import { MercadoLivreSection } from '@/components/feed/MercadoLivreSection';
import { OfferCard } from '@/components/feed/OfferCard';
import { SmartOfferSearchBar } from '@/components/feed/SmartSearchBar';
import {
  resolveGeographicCity,
  type GeographicCity,
} from '@/lib/city-resolution';
import type { ExternalOffer, SerializedOffer } from '@/types';

interface OfferFeedClientProps {
  initialInternalOffers: SerializedOffer[];
  initialExternalOffers: ExternalOffer[];
  initialCity?: GeographicCity | null;
}

export function OfferFeedClient({
  initialInternalOffers,
  initialExternalOffers,
  initialCity = null,
}: OfferFeedClientProps) {
  const [internalOffers, setInternalOffers] = useState<SerializedOffer[]>(
    initialInternalOffers
  );
  const [externalOffers, setExternalOffers] = useState<ExternalOffer[]>(
    initialExternalOffers
  );
  const [assistantTip, setAssistantTip] = useState<string | null>(null);
  const [isFiltered, setIsFiltered] = useState(false);
  const [activeCitySlug, setActiveCitySlug] = useState<string>(
    initialCity?.canonicalSlug ?? ''
  );

  const activeCity =
    activeCitySlug && activeCitySlug !== initialCity?.canonicalSlug
      ? resolveGeographicCity(activeCitySlug).city
      : activeCitySlug === initialCity?.canonicalSlug
        ? initialCity
        : null;

  const cityTitleSuffix = activeCity
    ? ` em ${activeCity.city}/${activeCity.uf}`
    : '';

  return (
    <div>
      <SmartOfferSearchBar
        initialCitySlug={initialCity?.canonicalSlug ?? ''}
        initialCityLabel={
          initialCity ? `${initialCity.city} - ${initialCity.uf}` : ''
        }
        onResults={(payload) => {
          setInternalOffers(payload.internalOffers);
          setExternalOffers(payload.externalOffers);
          setAssistantTip(payload.assistantTip);
          setIsFiltered(payload.isFiltered);
          setActiveCitySlug(payload.activeCitySlug);
        }}
        onReset={() => {
          setInternalOffers(initialInternalOffers);
          setExternalOffers(initialExternalOffers);
          setAssistantTip(null);
          setIsFiltered(false);
          setActiveCitySlug(initialCity?.canonicalSlug ?? '');
        }}
      />

      {assistantTip ? (
        <div className="mx-3 mt-3 flex items-center gap-2 rounded-xl border border-[#E1306C]/30 bg-pink-50/70 px-3.5 py-2.5 text-xs text-zinc-800 dark:bg-pink-950/30 dark:text-zinc-200">
          <Sparkles className="h-4 w-4 shrink-0 text-[#E1306C]" />
          <p className="leading-snug">{assistantTip}</p>
        </div>
      ) : null}

      <div className="space-y-5 py-3 sm:px-3 sm:py-4">
        {/* BLOCO 1 (TOPO — PRIORIDADE SOBERANA): OFERTAS LOCAIS DA CASA */}
        <section aria-label="Ofertas Locais FazOfertas" className="space-y-3">
          {internalOffers.length > 0 ? (
            <>
              <div className="flex items-center justify-between px-4 sm:px-1">
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-zinc-900 dark:text-zinc-50">
                  <MapPin className="h-4 w-4 text-[#E1306C]" />
                  {activeCity
                    ? `Ofertas em ${activeCity.city}/${activeCity.uf}`
                    : 'Ofertas Locais'}
                </h2>
                <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  {internalOffers.length}{' '}
                  {internalOffers.length === 1 ? 'oferta' : 'ofertas'}
                </span>
              </div>

              <div className="space-y-0 sm:space-y-4">
                {internalOffers.map((offer) => (
                  <OfferCard key={offer.id} offer={offer} />
                ))}
              </div>
            </>
          ) : (
            <div className="mx-3 rounded-2xl border border-[#DBDBDB] bg-white p-4 shadow-xs dark:border-[#262626] dark:bg-zinc-950 sm:mx-0">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-ig-gradient text-white shadow-sm">
                  <PlusSquare className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-zinc-900 dark:text-zinc-50">
                    {isFiltered
                      ? `Nenhuma oferta local encontrada${cityTitleSuffix} para essa busca.`
                      : `Nenhuma oferta local publicada${cityTitleSuffix} ainda.`}
                  </p>
                  <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                    Seja o primeiro lojista por R$ 30/mês e apareça no topo!
                  </p>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2">
                <Link
                  href="/account?new=1"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-ig-gradient px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-90"
                >
                  <PlusSquare className="h-3.5 w-3.5" />
                  Publicar Oferta Agora
                </Link>
                <Link
                  href="/como-funciona"
                  className="rounded-xl border border-[#DBDBDB] px-3 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50 dark:border-[#262626] dark:text-zinc-200 dark:hover:bg-zinc-900"
                >
                  Como funciona
                </Link>
              </div>
            </div>
          )}
        </section>

        {/* BLOCO 2 (LOGO ABAIXO): VITRINE EXCLUSIVA MERCADO LIVRE */}
        <MercadoLivreSection offers={externalOffers} />
      </div>
    </div>
  );
}
