'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Clock,
  MapPin,
  MessageCircle,
  Share2,
  ShieldCheck,
  Store,
  Truck,
} from 'lucide-react';
import {
  getDeliveryModeLabel,
  getReturnPolicyLabel,
} from '@/lib/offers/constants';
import { getOfferDaysRemaining } from '@/lib/offers/serialize';
import {
  buildOfferPublicUrl,
  buildOfferWhatsappShareHref,
  formatBRL,
  getDiscountPercentage,
} from '@/lib/utils';
import type { SerializedOffer } from '@/types';

export function OfferCard({ offer }: { offer: SerializedOffer }) {
  const [copied, setCopied] = useState(false);
  const daysLeft = getOfferDaysRemaining(offer.expiresAtMs);
  const discountPct = getDiscountPercentage(offer.price, offer.originalPrice);
  const deliveryMode = offer.deliveryMode ?? 'a_combinar';
  const deliveryLabel = getDeliveryModeLabel(deliveryMode);
  const returnLabel = getReturnPolicyLabel(offer.returnPolicy);
  const cityHref = `/cidade/${offer.citySlug}`;
  const origin =
    typeof window !== 'undefined' ? window.location.origin : undefined;
  const shareUrl = buildOfferPublicUrl(offer.id, origin);
  const whatsappShareHref = buildOfferWhatsappShareHref(offer, origin);

  const whatsappText = encodeURIComponent(
    `Olá! Vi sua oferta "${offer.title}" por ${formatBRL(offer.price)} no FazOfertas (${offer.city}/${offer.state}) e quero garantir!`
  );
  const whatsappUrl = `https://wa.me/${offer.ownerWhatsapp}?text=${whatsappText}`;

  async function handleShare() {
    const shareData = {
      title: `${offer.title} — ${formatBRL(offer.price)}`,
      text: `Oferta em ${offer.city}/${offer.state}: ${offer.title}`,
      url: shareUrl,
    };

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch {
        // Fallback para área de transferência se usuário cancelar ou navegador bloquear
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignora erro de clipboard
    }
  }

  return (
    <article
      id={offer.id}
      className="flex h-full flex-col overflow-hidden border-b border-[#DBDBDB] bg-white dark:border-[#262626] dark:bg-[#09090B] sm:rounded-2xl sm:border"
    >
      {/* Cabeçalho estilo Instagram */}
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {offer.ownerAvatarUrl ? (
            <img
              src={offer.ownerAvatarUrl}
              alt={offer.ownerName}
              className="h-9 w-9 shrink-0 rounded-full border border-[#DBDBDB] object-cover dark:border-[#262626]"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ig-gradient text-xs font-bold text-white">
              {offer.ownerName.slice(0, 2).toUpperCase()}
            </div>
          )}

          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">
              {offer.ownerName}
            </p>
            <Link
              href={cityHref}
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 transition hover:text-[#E1306C] dark:text-zinc-400"
            >
              <MapPin className="h-3 w-3 text-[#E1306C]" />
              {offer.city}/{offer.state}
            </Link>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {discountPct ? (
            <span className="rounded-full bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              {discountPct}% OFF
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-medium text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300">
            <Clock className="h-3 w-3 text-[#E1306C]" />
            Expira em {daysLeft}d
          </span>
        </div>
      </div>

      {/* Mídia 1:1 / 4:5 */}
      <div className="relative aspect-[4/5] w-full bg-zinc-100 dark:bg-zinc-900 sm:aspect-square">
        <img
          src={offer.imageUrl}
          alt={offer.title}
          loading="lazy"
          className="h-full w-full object-cover"
        />
        <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
          {offer.category}
        </span>
      </div>

      {/* Bloco de preço, texto e CTA */}
      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-2xl font-extrabold tracking-tight text-[#E1306C]">
              {formatBRL(offer.price)}
            </span>
            {offer.originalPrice && offer.originalPrice > offer.price ? (
              <span className="text-xs text-zinc-400 line-through">
                De {formatBRL(offer.originalPrice)}
              </span>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <a
              href={whatsappShareHref}
              target="_blank"
              rel="noopener noreferrer"
              title="Compartilhar no WhatsApp"
              aria-label="Compartilhar oferta no WhatsApp"
              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Enviar
            </a>

            <button
              type="button"
              onClick={() => {
                void handleShare();
              }}
              aria-label="Compartilhar oferta"
              className="inline-flex items-center gap-1 rounded-full border border-[#DBDBDB] px-2.5 py-1 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-[#262626] dark:text-zinc-200 dark:hover:bg-zinc-900"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Copiado
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" />
                  Link
                </>
              )}
            </button>
          </div>
        </div>

          <div>
            <h2 className="text-base font-bold leading-snug text-zinc-900 dark:text-zinc-50">
              {offer.title}
            </h2>
            <p className="mt-1 line-clamp-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
              {offer.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                deliveryMode === 'frete_gratis'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'border border-[#DBDBDB] bg-[#FAFAFA] text-zinc-700 dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-200'
              }`}
            >
              {deliveryMode === 'frete_gratis' ? (
                <Truck className="h-3 w-3" />
              ) : deliveryMode === 'pegar_na_loja' ? (
                <Store className="h-3 w-3 text-[#E1306C]" />
              ) : (
                <MessageCircle className="h-3 w-3 text-[#E1306C]" />
              )}
              {deliveryLabel}
            </span>

            {offer.returnPolicy ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#DBDBDB] bg-[#FAFAFA] px-2.5 py-1 text-[11px] font-medium text-zinc-600 dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-300">
                <ShieldCheck className="h-3 w-3 text-[#E1306C]" />
                {returnLabel}
              </span>
            ) : null}
          </div>
        </div>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-ig-gradient px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:opacity-95"
        >
          <MessageCircle className="h-4 w-4" />
          Garantir Oferta no WhatsApp
        </a>
      </div>
    </article>
  );
}
