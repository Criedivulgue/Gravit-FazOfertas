import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Timestamp } from 'firebase-admin/firestore';
import { Store } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { OfferFeedClient } from '@/components/feed/OfferFeedClient';
import { adminDb } from '@/lib/firebase/admin-sdk';
import { fetchMercadoLivreOffersPage } from '@/lib/mercadolivre-api';
import { serializeOfferDoc } from '@/lib/offers/serialize';
import { getAppBaseUrl } from '@/lib/utils';

export const revalidate = 120;

interface AffiliateStorePageProps {
  params: Promise<{ slug: string }>;
}

async function getAffiliateStoreBySlug(slug: string) {
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug) return null;

  try {
    const snap = await adminDb
      .collection('users')
      .where('affiliateSlug', '==', cleanSlug)
      .limit(1)
      .get();

    if (snap.empty) return null;
    const docSnap = snap.docs[0];
    const data = docSnap.data() as Record<string, unknown>;
    const mattWord =
      typeof data.affiliateMattWord === 'string'
        ? data.affiliateMattWord.trim()
        : '';
    const mattTool =
      typeof data.affiliateMattTool === 'string'
        ? data.affiliateMattTool.trim()
        : '';

    if (!mattWord || !mattTool) return null;

    return {
      uid: docSnap.id,
      displayName: String(data.displayName || 'Loja Parceira'),
      city: typeof data.city === 'string' ? data.city : undefined,
      state: typeof data.state === 'string' ? data.state : undefined,
      affiliateSlug: cleanSlug,
      affiliateTag: `matt_word=${encodeURIComponent(
        mattWord
      )}&matt_tool=${encodeURIComponent(mattTool)}`,
    };
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: AffiliateStorePageProps): Promise<Metadata> {
  const { slug } = await params;
  const store = await getAffiliateStoreBySlug(slug);
  if (!store) {
    return {
      title: 'Vitrine não encontrada',
      robots: { index: false, follow: false },
    };
  }

  const canonicalUrl = `${getAppBaseUrl()}/a/${store.affiliateSlug}`;
  return {
    title: `${store.displayName} — Ofertas Selecionadas`,
    description: `Confira as ofertas selecionadas por ${store.displayName} no FazOfertas + Mercado Livre.`,
    alternates: { canonical: canonicalUrl },
  };
}

export default async function AffiliateStorePage({
  params,
}: AffiliateStorePageProps) {
  const { slug } = await params;
  const store = await getAffiliateStoreBySlug(slug);
  if (!store) {
    notFound();
  }

  const nowTs = Timestamp.now();
  const [ownerOffersSnap, externalPage] = await Promise.all([
    adminDb
      .collection('offers')
      .where('ownerId', '==', store.uid)
      .where('status', '==', 'active')
      .where('isOwnerBlocked', '==', false)
      .where('expiresAt', '>', nowTs)
      .limit(20)
      .get()
      .catch(() => null),
    fetchMercadoLivreOffersPage({ query: '', limit: 12, offset: 0 }),
  ]);

  const nowMs = Date.now();
  const internalOffers = ownerOffersSnap
    ? ownerOffersSnap.docs
        .map((d) =>
          serializeOfferDoc(d.id, d.data() as Record<string, unknown>)
        )
        .filter((o) => o.expiresAtMs > nowMs)
        .sort((a, b) => b.createdAtMs - a.createdAtMs)
    : [];

  return (
    <AppShell cityLabel={store.displayName}>
      <div className="mx-3 mt-3 flex items-center gap-2.5 rounded-2xl border border-[#FFE600]/40 bg-white px-4 py-3 text-xs shadow-xs dark:bg-zinc-950 sm:mx-4">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FFE600] text-zinc-900">
          <Store className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="truncate font-bold text-zinc-900 dark:text-zinc-50">
            Vitrine de {store.displayName}
          </p>
          <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
            {store.city && store.state
              ? `${store.city}/${store.state} • `
              : ''}
            Ofertas selecionadas + Mercado Livre
          </p>
        </div>
      </div>

      <OfferFeedClient
        hideSellerBar
        initialInternalOffers={internalOffers}
        initialExternalOffers={externalPage.items}
        initialExternalHasMore={externalPage.hasMore}
        initialExternalNextOffset={externalPage.nextOffset}
        affiliateTag={store.affiliateTag}
      />
    </AppShell>
  );
}
