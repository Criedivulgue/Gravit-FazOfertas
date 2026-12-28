'use client';

import Image from 'next/image';
import Link from 'next/link';
import {
  ChevronDown,
  ExternalLink,
  Flame,
  Loader2,
  MessageCircle,
  ShoppingBag,
  Sparkles,
  Truck,
} from 'lucide-react';
import { formatBRL } from '@/lib/utils';
import type { ExternalOffer } from '@/types';

interface MercadoLivreSectionProps {
  offers: ExternalOffer[];
  hasMore?: boolean;
  loadingMore?: boolean;
  affiliateTag?: string;
  onLoadMore?: () => void;
}

function resolveOfferPermalink(rawUrl: string, affiliateTag?: string): string {
  if (!affiliateTag) return rawUrl;
  try {
    const url = new URL(rawUrl);
    const host = url.hostname.toLowerCase();
    const isShort =
      host === 'meli.la' ||
      url.pathname.startsWith('/sec/') ||
      url.pathname.startsWith('/social/');
    if (isShort) return rawUrl;
    const params = new URLSearchParams(affiliateTag);
    params.forEach((value, key) => {
      if (key && value) url.searchParams.set(key, value);
    });
    return url.toString();
  } catch {
    return rawUrl;
  }
}

function extractMattWord(targetUrl: string): string {
  try {
    return new URL(targetUrl).searchParams.get('matt_word') || '';
  } catch {
    return '';
  }
}

function trackMlClick(offer: ExternalOffer, targetPermalink: string): void {
  if (typeof window === 'undefined') return;
  const payload = JSON.stringify({
    offerId: offer.id,
    title: offer.title.slice(0, 160),
    isCurated: Boolean(offer.isCurated),
    mattWord: extractMattWord(targetPermalink),
  });

  if (navigator.sendBeacon) {
    const blob = new Blob([payload], { type: 'application/json' });
    if (navigator.sendBeacon('/api/ml-click', blob)) {
      return;
    }
  }

  void fetch('/api/ml-click', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload,
    keepalive: true,
  }).catch(() => undefined);
}

export function MercadoLivreSection({
  offers,
  hasMore = false,
  loadingMore = false,
  affiliateTag,
  onLoadMore,
}: MercadoLivreSectionProps) {
  if (offers.length === 0) {
    return null;
  }

  return (
    <section
      id="vitrine-ml"
      aria-label="Vitrine Mercado Livre + Ofertas Locais"
      className="space-y-4 pt-1"
    >
      <div className="grid grid-cols-1 gap-0 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
        {offers.map((offer) => {
          const hasPrice =
            typeof offer.price === 'number' && offer.price > 0;
          const targetPermalink = resolveOfferPermalink(
            offer.permalink,
            affiliateTag
          );
          const whatsappShareHref = `https://wa.me/?text=${encodeURIComponent(
            `*${offer.title}*\nConfira no Mercado Livre: ${targetPermalink}`
          )}`;

          return (
            <article
              key={offer.id}
              className="flex h-full flex-col overflow-hidden border-b border-[#DBDBDB] bg-white dark:border-[#262626] dark:bg-[#09090B] sm:rounded-2xl sm:border"
            >
              {/* Cabeçalho estilo Instagram */}
              <div className="flex items-center justify-between gap-2 px-4 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFE600] text-zinc-900 shadow-xs">
                    <ShoppingBag className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                      Mercado Livre
                    </p>
                    <p className="truncate text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      {offer.category || (offer.isBestSeller ? 'Destaque ML' : 'Oferta Verificada')}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <a
                    href={whatsappShareHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Compartilhar no WhatsApp"
                    aria-label="Compartilhar oferta no WhatsApp"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                  </a>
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
                  {!hasPrice ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-pink-50 px-2.5 py-1 text-[11px] font-bold text-[#E1306C] dark:bg-pink-950/50 dark:text-pink-300">
                      <Sparkles className="h-3 w-3" />
                      Super ofertas ML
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

              {/* Preço ou Selo Super FazOferta • ML + Botão Ver */}
              <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                <div className="space-y-2">
                  {hasPrice && offer.price !== null ? (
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
                  ) : null}

                  <h3 className="line-clamp-2 text-sm font-bold leading-snug text-zinc-900 dark:text-zinc-50">
                    {offer.title}
                  </h3>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <Link
                    href="/como-funciona"
                    className="inline-flex shrink-0 items-center justify-center rounded-xl border border-amber-400/70 bg-[#FFE600]/15 px-4 py-2.5 text-sm font-bold text-amber-800 transition hover:bg-[#FFE600]/25 dark:border-[#FFE600]/40 dark:bg-[#FFE600]/10 dark:text-[#FFE600]"
                  >
                    Vender
                  </Link>

                  <a
                    href={targetPermalink}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackMlClick(offer, targetPermalink)}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#FFE600] px-5 py-2.5 text-sm font-bold text-zinc-900 shadow-xs transition hover:brightness-95"
                  >
                    Comprar
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {hasMore && onLoadMore ? (
        <div className="flex justify-center px-4 pb-2">
          <button
            type="button"
            disabled={loadingMore}
            onClick={onLoadMore}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#DBDBDB] bg-white px-6 py-2.5 text-xs font-bold text-zinc-800 shadow-xs transition hover:border-[#FFE600] hover:bg-[#FFE600]/15 disabled:opacity-60 dark:border-[#262626] dark:bg-zinc-950 dark:text-zinc-100"
          >
            {loadingMore ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-[#FFE600]" />
                Carregando mais ofertas...
              </>
            ) : (
              <>
                <ChevronDown className="h-4 w-4 text-[#E1306C]" />
                Ver mais ofertas do Mercado Livre
              </>
            )}
          </button>
        </div>
      ) : null}
    </section>
  );
}
