import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { MapPin } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { OfferFeedClient } from '@/components/feed/OfferFeedClient';
import { resolveGeographicCity } from '@/lib/city-resolution';
import { fetchMercadoLivreOffersPage } from '@/lib/mercadolivre-api';
import { getActiveFeedOffers } from '@/lib/offers/queries';
import { buildOfferPublicUrl, getAppBaseUrl } from '@/lib/utils';

export const revalidate = 300;

function buildCityCanonicalUrl(canonicalSlug: string): string {
  return `${getAppBaseUrl()}/cidade/${canonicalSlug}`;
}

interface CityPageProps {
  params: Promise<{ citySlug: string }>;
}

export async function generateMetadata({
  params,
}: CityPageProps): Promise<Metadata> {
  const { citySlug } = await params;
  const resolution = resolveGeographicCity(citySlug);

  if (!resolution.city) {
    return {
      title: 'Escolha sua cidade',
      description: 'Encontre ofertas locais em todos os municípios do Brasil.',
    };
  }

  const { city, uf, canonicalSlug } = resolution.city;
  const canonicalUrl = buildCityCanonicalUrl(canonicalSlug);

  return {
    title: `Ofertas em ${city} - ${uf}`,
    description: `Veja as melhores promoções e ofertas locais em ${city}/${uf} direto no WhatsApp.`,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: `Ofertas em ${city} - ${uf} | FazOfertas`,
      description: `Promoções locais em ${city}/${uf} atualizadas diariamente.`,
      url: canonicalUrl,
      type: 'website',
      locale: 'pt_BR',
      images: [{ url: '/icons/icon-512.png', width: 512, height: 512, alt: `Ofertas em ${city}/${uf}` }],
    },
    twitter: {
      card: 'summary_large_image',
      title: `Ofertas em ${city} - ${uf} | FazOfertas`,
      description: `Promoções locais em ${city}/${uf} atualizadas diariamente.`,
      images: ['/icons/icon-512.png'],
    },
  };
}

export default async function CityPage({ params }: CityPageProps) {
  const { citySlug } = await params;
  const resolution = resolveGeographicCity(citySlug);

  if (resolution.shouldRedirect && resolution.canonicalSlug) {
    redirect(`/cidade/${resolution.canonicalSlug}`);
  }

  // Caso homônimo sem UF (ex: 'bonito') -> exibe escolha rápida da UF
  if (!resolution.city && resolution.ambiguousMatches.length > 0) {
    return (
      <AppShell>
        <div className="mx-auto max-w-lg px-4 py-8">
          <div className="rounded-2xl border border-[#DBDBDB] bg-white p-6 dark:border-[#262626] dark:bg-zinc-950">
            <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
              Qual cidade você procura?
            </h1>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Encontramos mais de um município com esse nome no Brasil:
            </p>
            <div className="mt-4 space-y-2">
              {resolution.ambiguousMatches.map((match) => (
                <Link
                  key={match.canonicalSlug}
                  href={`/cidade/${match.canonicalSlug}`}
                  className="flex items-center justify-between rounded-xl border border-[#DBDBDB] px-4 py-3 text-sm font-semibold text-zinc-800 transition hover:border-[#E1306C] dark:border-[#262626] dark:text-zinc-100"
                >
                  <span className="inline-flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-[#E1306C]" />
                    {match.city} ({match.stateName})
                  </span>
                  <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs dark:bg-zinc-800">
                    {match.uf}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  if (!resolution.city) {
    notFound();
  }

  const city = resolution.city;
  const [internalOffers, externalPage] = await Promise.all([
    getActiveFeedOffers({
      citySlug: city.canonicalSlug,
      limit: 40,
    }),
    fetchMercadoLivreOffersPage({ query: '', limit: 12, offset: 0 }),
  ]);

  const canonicalUrl = buildCityCanonicalUrl(city.canonicalSlug);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `Ofertas em ${city.city} - ${city.uf}`,
    url: canonicalUrl,
    about: {
      '@type': 'City',
      name: city.city,
      addressRegion: city.uf,
      addressCountry: 'BR',
    },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: internalOffers.length,
      itemListElement: internalOffers.slice(0, 10).map((offer, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: offer.title,
        url: buildOfferPublicUrl(offer.id),
      })),
    },
  };

  return (
    <AppShell cityLabel={`${city.city} - ${city.uf}`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <OfferFeedClient
        initialInternalOffers={internalOffers}
        initialExternalOffers={externalPage.items}
        initialExternalHasMore={externalPage.hasMore}
        initialExternalNextOffset={externalPage.nextOffset}
        initialCity={city}
      />
    </AppShell>
  );
}
