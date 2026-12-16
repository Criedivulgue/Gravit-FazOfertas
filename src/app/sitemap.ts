import type { MetadataRoute } from 'next';
import { getFeaturedCapitals } from '@/lib/city-resolution';
import { getActiveFeedOffers } from '@/lib/offers/queries';
import { getAppBaseUrl } from '@/lib/utils';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getAppBaseUrl();
  const now = new Date();

  const entries: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: now,
      changeFrequency: 'hourly',
      priority: 1,
    },
    {
      url: `${baseUrl}/como-funciona`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
  ];

  const seenCitySlugs = new Set<string>();
  for (const capital of getFeaturedCapitals()) {
    seenCitySlugs.add(capital.canonicalSlug);
    entries.push({
      url: `${baseUrl}/cidade/${capital.canonicalSlug}`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.85,
    });
  }

  const activeOffers = await getActiveFeedOffers({ limit: 100 });
  for (const offer of activeOffers) {
    if (offer.citySlug && !seenCitySlugs.has(offer.citySlug)) {
      seenCitySlugs.add(offer.citySlug);
      entries.push({
        url: `${baseUrl}/cidade/${offer.citySlug}`,
        lastModified: new Date(offer.createdAtMs || now.getTime()),
        changeFrequency: 'daily',
        priority: 0.8,
      });
    }

    entries.push({
      url: `${baseUrl}/oferta/${offer.id}`,
      lastModified: new Date(offer.createdAtMs || now.getTime()),
      changeFrequency: 'weekly',
      priority: 0.75,
    });
  }

  return entries;
}
