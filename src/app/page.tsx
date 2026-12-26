import type { Metadata } from 'next';
import { AppShell } from '@/components/AppShell';
import { OfferFeedClient } from '@/components/feed/OfferFeedClient';
import { adminDb } from '@/lib/firebase/admin-sdk';
import { fetchMercadoLivreOffersPage } from '@/lib/mercadolivre-api';
import { getActiveFeedOffers } from '@/lib/offers/queries';
import { getAppBaseUrl } from '@/lib/utils';

export const revalidate = 60;

export const metadata: Metadata = {
  alternates: {
    canonical: getAppBaseUrl(),
  },
};

export default async function HomePage() {
  const [internalOffers, externalPage, bannerSnap] = await Promise.all([
    getActiveFeedOffers({ limit: 40 }),
    fetchMercadoLivreOffersPage({ query: '', limit: 12, offset: 0 }),
    adminDb
      .collection('config')
      .doc('siteBanner')
      .get()
      .catch(() => null),
  ]);

  const showPromoBanner = Boolean(bannerSnap?.data()?.enabled);

  return (
    <AppShell>
      <OfferFeedClient
        initialInternalOffers={internalOffers}
        initialExternalOffers={externalPage.items}
        initialExternalHasMore={externalPage.hasMore}
        initialExternalNextOffset={externalPage.nextOffset}
        showPromoBanner={showPromoBanner}
      />
    </AppShell>
  );
}
