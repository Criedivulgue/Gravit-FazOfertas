import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const DEFAULT_APP_URL = 'https://fazofertas--fazofertas.us-east4.hosted.app';

export function getAppBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || DEFAULT_APP_URL).replace(/\/+$/, '');
}

export function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

export function getDiscountPercentage(
  price: number,
  originalPrice?: number | null
): number | null {
  if (!originalPrice || originalPrice <= price || originalPrice <= 0) {
    return null;
  }
  const pct = Math.round(((originalPrice - price) / originalPrice) * 100);
  return pct > 0 ? pct : null;
}

export function buildOfferPublicUrl(offerId: string, origin?: string): string {
  const base = (origin || getAppBaseUrl()).replace(/\/+$/, '');
  return `${base}/oferta/${offerId}`;
}

export function buildOfferWhatsappShareHref(
  offer: {
    id: string;
    title: string;
    price: number;
    originalPrice?: number;
    city: string;
    state: string;
  },
  origin?: string
): string {
  const offerUrl = buildOfferPublicUrl(offer.id, origin);
  const discountPct = getDiscountPercentage(offer.price, offer.originalPrice);
  const priceLine =
    offer.originalPrice && offer.originalPrice > offer.price
      ? `De ${formatBRL(offer.originalPrice)} por *${formatBRL(offer.price)}*${
          discountPct ? ` (${discountPct}% OFF)` : ''
        }`
      : `Por *${formatBRL(offer.price)}*`;

  const message = `🔥 *${offer.title}*\n💰 ${priceLine}\n📍 ${offer.city}/${offer.state}\n👉 Confira no FazOfertas: ${offerUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

/**
 * Normaliza telefone brasileiro adicionando prefixo DDI 55 quando informado apenas com DDD + número.
 */
export function normalizeBrazilWhatsapp(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }
  return digits;
}
