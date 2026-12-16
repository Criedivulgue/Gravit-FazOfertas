import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  Clock,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Store,
  Tag,
  Truck,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  getDeliveryModeLabel,
  getReturnPolicyLabel,
} from '@/lib/offers/constants';
import { getActiveOfferById } from '@/lib/offers/queries';
import { getOfferDaysRemaining } from '@/lib/offers/serialize';
import {
  buildOfferPublicUrl,
  buildOfferWhatsappShareHref,
  formatBRL,
  getDiscountPercentage,
} from '@/lib/utils';

export const revalidate = 120;

interface OfferDetailPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: OfferDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const offer = await getActiveOfferById(id);

  if (!offer) {
    return {
      title: 'Oferta não encontrada ou expirada',
      robots: { index: false, follow: false },
    };
  }

  const discountPct = getDiscountPercentage(offer.price, offer.originalPrice);
  const priceLabel = formatBRL(offer.price);
  const discountLabel = discountPct ? ` (${discountPct}% OFF)` : '';
  const canonicalUrl = buildOfferPublicUrl(offer.id);
  const title = `${offer.title} por ${priceLabel}${discountLabel} em ${offer.city}/${offer.state}`;
  const description = `${offer.description} • Oferta de ${offer.ownerName} em ${offer.city}/${offer.state}. Garanta direto pelo WhatsApp no FazOfertas.`;

  return {
    title,
    description: description.slice(0, 160),
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description: description.slice(0, 200),
      url: canonicalUrl,
      type: 'website',
      locale: 'pt_BR',
      images: [
        {
          url: offer.imageUrl,
          alt: offer.title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: description.slice(0, 200),
      images: [offer.imageUrl],
    },
  };
}

export default async function OfferDetailPage({
  params,
}: OfferDetailPageProps) {
  const { id } = await params;
  const offer = await getActiveOfferById(id);

  if (!offer) {
    notFound();
  }

  const daysLeft = getOfferDaysRemaining(offer.expiresAtMs);
  const discountPct = getDiscountPercentage(offer.price, offer.originalPrice);
  const deliveryMode = offer.deliveryMode ?? 'a_combinar';
  const deliveryLabel = getDeliveryModeLabel(deliveryMode);
  const returnLabel = getReturnPolicyLabel(offer.returnPolicy);
  const canonicalUrl = buildOfferPublicUrl(offer.id);
  const cityHref = `/cidade/${offer.citySlug}`;
  const whatsappShareHref = buildOfferWhatsappShareHref(offer);
  const whatsappBuyText = encodeURIComponent(
    `Olá! Vi sua oferta "${offer.title}" por ${formatBRL(offer.price)} no FazOfertas (${offer.city}/${offer.state}) e quero garantir!`
  );
  const whatsappBuyHref = `https://wa.me/${offer.ownerWhatsapp}?text=${whatsappBuyText}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: offer.title,
    description: offer.description,
    image: [offer.imageUrl],
    category: offer.category,
    offers: {
      '@type': 'Offer',
      url: canonicalUrl,
      priceCurrency: 'BRL',
      price: offer.price.toFixed(2),
      priceValidUntil: new Date(offer.expiresAtMs).toISOString().slice(0, 10),
      availability: 'https://schema.org/InStock',
      seller: {
        '@type': 'Organization',
        name: offer.ownerName,
      },
    },
  };

  return (
    <AppShell cityLabel={`${offer.city} - ${offer.state}`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="mx-auto max-w-3xl space-y-4 px-4 py-5">
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400"
        >
          <Link
            href={cityHref}
            className="inline-flex items-center gap-1 font-semibold text-zinc-700 hover:text-[#E1306C] dark:text-zinc-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Ver ofertas em {offer.city}/{offer.state}
          </Link>
          <span>•</span>
          <span>{offer.category}</span>
        </nav>

        <article className="overflow-hidden rounded-2xl border border-[#DBDBDB] bg-white shadow-sm dark:border-[#262626] dark:bg-[#09090B] md:grid md:grid-cols-2">
          <div className="relative aspect-[4/5] w-full bg-zinc-100 dark:bg-zinc-900 sm:aspect-square md:h-full">
            <img
              src={offer.imageUrl}
              alt={offer.title}
              className="h-full w-full object-cover"
            />
            <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
              <Tag className="h-3 w-3" />
              {offer.category}
            </span>
          </div>

          <div className="flex flex-col justify-between gap-5 p-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                    {offer.ownerName}
                  </p>
                  <Link
                    href={cityHref}
                    className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-[#E1306C] dark:text-zinc-400"
                  >
                    <MapPin className="h-3 w-3 text-[#E1306C]" />
                    {offer.city}/{offer.state}
                  </Link>
                </div>

                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-medium text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300">
                  <Clock className="h-3 w-3 text-[#E1306C]" />
                  Expira em {daysLeft}d
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-3xl font-extrabold tracking-tight text-[#E1306C]">
                    {formatBRL(offer.price)}
                  </span>
                  {offer.originalPrice && offer.originalPrice > offer.price ? (
                    <span className="text-sm text-zinc-400 line-through">
                      De {formatBRL(offer.originalPrice)}
                    </span>
                  ) : null}
                  {discountPct ? (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      {discountPct}% OFF
                    </span>
                  ) : null}
                </div>
              </div>

              <div>
                <h1 className="text-lg font-bold leading-snug text-zinc-900 dark:text-zinc-50">
                  {offer.title}
                </h1>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
                  {offer.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                    deliveryMode === 'frete_gratis'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'border border-[#DBDBDB] bg-[#FAFAFA] text-zinc-700 dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-200'
                  }`}
                >
                  {deliveryMode === 'frete_gratis' ? (
                    <Truck className="h-3.5 w-3.5" />
                  ) : deliveryMode === 'pegar_na_loja' ? (
                    <Store className="h-3.5 w-3.5 text-[#E1306C]" />
                  ) : (
                    <MessageCircle className="h-3.5 w-3.5 text-[#E1306C]" />
                  )}
                  Entrega: {deliveryLabel}
                </span>

                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-1 text-xs font-medium text-zinc-700 dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-200">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#E1306C]" />
                  {returnLabel}
                </span>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <a
                href={whatsappBuyHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-ig-gradient px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:opacity-95"
              >
                <MessageCircle className="h-4 w-4" />
                Garantir Oferta no WhatsApp
              </a>

              <a
                href={whatsappShareHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Compartilhar esta oferta no WhatsApp
              </a>
            </div>
          </div>
        </article>
      </div>
    </AppShell>
  );
}
