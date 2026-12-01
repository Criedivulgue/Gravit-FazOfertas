'use client';

import { useState } from 'react';
import Link from 'next/link';
import { PlusSquare, Sparkles } from 'lucide-react';
import { OfferCard } from '@/components/feed/OfferCard';
import { SmartSearchBar } from '@/components/feed/SmartSearchBar';
import type { GeographicCity } from '@/lib/city-resolution';
import type { SerializedOffer } from '@/types';

interface OfferFeedClientProps {
  initialOffers: SerializedOffer[];
  initialCity?: GeographicCity | null;
}

export function OfferFeedClient({
  initialOffers,
  initialCity = null,
}: OfferFeedClientProps) {
  const [offers, setOffers] = useState<SerializedOffer[]>(initialOffers);
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [isFiltered, setIsFiltered] = useState(false);

  return (
    <div>
      <SmartSearchBar
        initialCitySlug={initialCity?.canonicalSlug ?? ''}
        onResults={(payload) => {
          setOffers(payload.offers);
          setAiExplanation(payload.aiExplanation);
          setIsFiltered(payload.isFiltered);
        }}
        onReset={() => {
          setOffers(initialOffers);
          setAiExplanation(null);
          setIsFiltered(false);
        }}
      />

      {aiExplanation ? (
        <div className="mx-3 mt-3 flex items-center gap-2 rounded-xl border border-[#E1306C]/30 bg-pink-50/70 px-3.5 py-2.5 text-xs text-zinc-800 dark:bg-pink-950/30 dark:text-zinc-200">
          <Sparkles className="h-4 w-4 shrink-0 text-[#E1306C]" />
          <p className="leading-snug">{aiExplanation}</p>
        </div>
      ) : null}

      <div className="space-y-0 py-0 sm:space-y-4 sm:px-3 sm:py-4">
        {offers.length === 0 ? (
          <div className="mx-4 my-8 rounded-2xl border border-dashed border-[#DBDBDB] bg-white p-8 text-center dark:border-[#262626] dark:bg-zinc-950">
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {isFiltered
                ? 'Nenhuma oferta encontrada para essa busca.'
                : initialCity
                  ? `Ainda não há ofertas ativas em ${initialCity.city}/${initialCity.uf}.`
                  : 'Nenhuma oferta publicada ainda.'}
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Seja o primeiro comerciante a anunciar aqui por R$ 30,00/mês!
            </p>
            <Link
              href="/account?new=1"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-ig-gradient px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-90"
            >
              <PlusSquare className="h-4 w-4" />
              Publicar Oferta Agora
            </Link>
          </div>
        ) : (
          offers.map((offer) => <OfferCard key={offer.id} offer={offer} />)
        )}
      </div>
    </div>
  );
}
