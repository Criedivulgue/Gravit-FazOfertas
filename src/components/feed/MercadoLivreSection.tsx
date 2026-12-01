'use client';

import Image from 'next/image';
import { ExternalLink, ShoppingBag, Truck } from 'lucide-react';
import { formatBRL } from '@/lib/utils';
import type { ExternalOffer } from '@/types';

export function MercadoLivreSection({
  offers,
}: {
  offers: ExternalOffer[];
}) {
  if (offers.length === 0) {
    return null;
  }

  return (
    <section aria-label="Achados no Mercado Livre" className="space-y-3 pt-2">
      <div className="px-4 sm:px-1">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-zinc-900 dark:text-zinc-50">
            <span aria-hidden="true">🛍️</span>
            Achados no Mercado Livre
          </h2>
          <span className="rounded-full bg-[#FFE600] px-2 py-0.5 text-[10px] font-bold text-zinc-900">
            Parceiro
          </span>
        </div>
        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
          Ofertas selecionadas enquanto nossa vitrine local cresce.
        </p>
      </div>

      <div className="space-y-0 sm:space-y-4">
        {offers.map((offer) => (
          <article
            key={offer.id}
            className="overflow-hidden border-b border-[#DBDBDB] bg-white dark:border-[#262626] dark:bg-[#09090B] sm:rounded-2xl sm:border"
          >
            {/* Cabeçalho estilo Instagram */}
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFE600] text-zinc-900 shadow-xs">
                  <ShoppingBag className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                    Mercado Livre
                  </p>
                  <p className="truncate text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    Oferta Verificada
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {offer.discountPercentage && offer.discountPercentage > 0 ? (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    {offer.discountPercentage}% OFF
                  </span>
                ) : null}
                {offer.freeShipping ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <Truck className="h-3 w-3" />
                    Frete Grátis
                  </span>
                ) : null}
              </div>
            </div>

            {/* Foto HD */}
            <div className="relative aspect-[4/5] w-full bg-white sm:aspect-square">
              <Image
                src={offer.imageUrl}
                alt={offer.title}
                fill
                sizes="(max-width: 640px) 100vw, 512px"
                className="object-contain p-4"
              />
            </div>

            {/* Preço, Título e CTA externo */}
            <div className="space-y-3 p-4">
              <div>
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-50">
                    {formatBRL(offer.price)}
                  </span>
                  {offer.originalPrice && offer.originalPrice > offer.price ? (
                    <span className="text-xs text-zinc-400 line-through">
                      De {formatBRL(offer.originalPrice)}
                    </span>
                  ) : null}
                </div>
                {offer.installmentsText ? (
                  <p className="mt-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    em até {offer.installmentsText}
                  </p>
                ) : null}
              </div>

              <h3 className="line-clamp-2 text-sm font-bold leading-snug text-zinc-900 dark:text-zinc-50">
                {offer.title}
              </h3>

              <a
                href={offer.permalink}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#DBDBDB] bg-[#FFE600] px-4 py-3 text-sm font-bold text-zinc-900 shadow-xs transition hover:brightness-95 dark:border-transparent"
              >
                Ver Oferta no Mercado Livre
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
