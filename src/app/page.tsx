import { AppShell } from '@/components/AppShell';
import { OfferFeedClient } from '@/components/feed/OfferFeedClient';
import { getActiveFeedOffers } from '@/lib/offers/queries';

export const revalidate = 60;

export default async function HomePage() {
  const offers = await getActiveFeedOffers({ limit: 40 });

  return (
    <AppShell>
      <OfferFeedClient initialOffers={offers} />
    </AppShell>
  );
}
