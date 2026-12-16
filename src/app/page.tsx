import type { Metadata } from 'next';
import { AppShell } from '@/components/AppShell';
import { OfferFeedClient } from '@/components/feed/OfferFeedClient';
import { fetchMercadoLivreOffers } from '@/lib/mercadolivre-api';
import { getActiveFeedOffers } from '@/lib/offers/queries';
import { getAppBaseUrl } from '@/lib/utils';

export const revalidate = 60;

export const metadata: Metadata = {
  alternates: {
    canonical: getAppBaseUrl(),
  },
};

export default async function HomePage() {
  const [internalOffers, externalOffers] = await Promise.all([
    getActiveFeedOffers({ limit: 40 }),
    fetchMercadoLivreOffers({ query: '', limit: 12 }),
  ]);

  return (
    <AppShell>
      <OfferFeedClient
        initialInternalOffers={internalOffers}
        initialExternalOffers={externalOffers}
      />
    </AppShell>
  );
}
