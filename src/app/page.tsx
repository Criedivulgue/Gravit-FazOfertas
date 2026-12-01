import { AppShell } from '@/components/AppShell';
import { OfferFeedClient } from '@/components/feed/OfferFeedClient';
import { fetchMercadoLivreOffers } from '@/lib/mercadolivre-api';
import { getActiveFeedOffers } from '@/lib/offers/queries';

export const revalidate = 60;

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
