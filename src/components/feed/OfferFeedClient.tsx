'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Coins, MapPin, PlusSquare, Sparkles } from 'lucide-react';
import { MercadoLivreSection } from '@/components/feed/MercadoLivreSection';
import { OfferCard } from '@/components/feed/OfferCard';
import { SmartOfferSearchBar } from '@/components/feed/SmartSearchBar';
import {
  resolveGeographicCity,
  type GeographicCity,
} from '@/lib/city-resolution';
import type { ExternalOffer, SerializedOffer } from '@/types';

interface OfferFeedClientProps {
  initialInternalOffers: SerializedOffer[];
  initialExternalOffers: ExternalOffer[];
  initialExternalHasMore?: boolean;
  initialExternalNextOffset?: number;
  initialCity?: GeographicCity | null;
  affiliateTag?: string;
  showPromoBanner?: boolean;
}

export function OfferFeedClient({
  initialInternalOffers,
  initialExternalOffers,
  initialExternalHasMore = false,
  initialExternalNextOffset = 0,
  initialCity = null,
  affiliateTag,
  showPromoBanner = false,
}: OfferFeedClientProps) {
  const [internalOffers, setInternalOffers] = useState<SerializedOffer[]>(
    initialInternalOffers
  );
  const [externalOffers, setExternalOffers] = useState<ExternalOffer[]>(
    initialExternalOffers
  );
  const [externalHasMore, setExternalHasMore] = useState(initialExternalHasMore);
  const [externalNextOffset, setExternalNextOffset] = useState(
    initialExternalNextOffset
  );
  const [externalQueryUsed, setExternalQueryUsed] = useState('');
  const [externalCategoryId, setExternalCategoryId] = useState('');
  const [loadingMoreExternal, setLoadingMoreExternal] = useState(false);

  const [assistantTip, setAssistantTip] = useState<string | null>(null);
  const [activeCitySlug, setActiveCitySlug] = useState<string>(
    initialCity?.canonicalSlug ?? ''
  );
  const [activeViewTab, setActiveViewTab] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      setActiveViewTab(params.get('aba'));
    };
    const handleTabEvent = (event: Event) => {
      const custom = event as CustomEvent<string | null>;
      setActiveViewTab(custom.detail ?? null);
    };
    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    window.addEventListener('fazofertas:tabchange', handleTabEvent);
    return () => {
      window.removeEventListener('popstate', syncFromUrl);
      window.removeEventListener('fazofertas:tabchange', handleTabEvent);
    };
  }, []);

  useEffect(() => {
    const hasAutomaticMlItems = initialExternalOffers.some(
      (item) => !item.isCurated
    );
    if (hasAutomaticMlItems) return;
    let active = true;
    void fetch('/api/ml-offers?limit=12&offset=0')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { items?: ExternalOffer[]; hasMore?: boolean; nextOffset?: number } | null) => {
        if (!active || !data?.items?.length) return;
        setExternalOffers((prev) => {
          const seen = new Set(prev.map((item) => item.id));
          const unique = data.items!.filter((item) => !seen.has(item.id));
          return [...prev, ...unique];
        });
        setExternalHasMore(Boolean(data.hasMore));
        if (typeof data.nextOffset === 'number') {
          setExternalNextOffset(data.nextOffset);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [initialExternalOffers]);

  const activeCity =
    activeCitySlug && activeCitySlug !== initialCity?.canonicalSlug
      ? resolveGeographicCity(activeCitySlug).city
      : activeCitySlug === initialCity?.canonicalSlug
        ? initialCity
        : null;

  async function handleLoadMoreExternal() {
    if (loadingMoreExternal || !externalHasMore) return;
    setLoadingMoreExternal(true);
    try {
      const searchParams = new URLSearchParams({
        limit: '12',
        offset: String(externalNextOffset),
      });
      if (externalQueryUsed) {
        searchParams.set('q', externalQueryUsed);
      }
      if (externalCategoryId) {
        searchParams.set('categoryId', externalCategoryId);
      }

      const res = await fetch(`/api/ml-offers?${searchParams.toString()}`);
      if (!res.ok) return;

      const data = (await res.json()) as {
        items?: ExternalOffer[];
        hasMore?: boolean;
        nextOffset?: number;
      };

      const incoming = data.items ?? [];
      setExternalOffers((prev) => {
        const existingIds = new Set(prev.map((item) => item.id));
        const unique = incoming.filter((item) => !existingIds.has(item.id));
        return [...prev, ...unique];
      });
      setExternalHasMore(Boolean(data.hasMore) && incoming.length > 0);
      if (typeof data.nextOffset === 'number') {
        setExternalNextOffset(data.nextOffset);
      }
    } finally {
      setLoadingMoreExternal(false);
    }
  }

  const showLocalSection = activeViewTab !== 'ml';
  const showMlSection = activeViewTab !== 'cidade';

  return (
    <div>
      <SmartOfferSearchBar
        initialCitySlug={initialCity?.canonicalSlug ?? ''}
        initialCityLabel={
          initialCity ? `${initialCity.city} - ${initialCity.uf}` : ''
        }
        onResults={(payload) => {
          setInternalOffers(payload.internalOffers);
          setExternalOffers(payload.externalOffers);
          setExternalHasMore(payload.externalHasMore);
          setExternalNextOffset(payload.externalNextOffset);
          setExternalQueryUsed(payload.externalQueryUsed);
          setExternalCategoryId(payload.externalCategoryId);
          setAssistantTip(payload.assistantTip);
          setActiveCitySlug(payload.activeCitySlug);
        }}
        onReset={() => {
          setInternalOffers(initialInternalOffers);
          setExternalOffers(initialExternalOffers);
          setExternalHasMore(initialExternalHasMore);
          setExternalNextOffset(initialExternalNextOffset);
          setExternalQueryUsed('');
          setExternalCategoryId('');
          setAssistantTip(null);
          setActiveCitySlug(initialCity?.canonicalSlug ?? '');
        }}
      />

      {assistantTip ? (
        <div className="mx-3 mt-3 flex items-center gap-2 rounded-xl border border-[#E1306C]/30 bg-pink-50/70 px-3.5 py-2.5 text-xs text-zinc-800 dark:bg-pink-950/30 dark:text-zinc-200 sm:mx-4">
          <Sparkles className="h-4 w-4 shrink-0 text-[#E1306C]" />
          <p className="leading-snug">{assistantTip}</p>
        </div>
      ) : null}

      <div className="space-y-5 py-3 sm:px-4 sm:py-4">
        {/* Ação rápida sempre visível para lojistas anunciarem */}
        <div className="mx-3 rounded-2xl border border-[#DBDBDB] bg-white p-3.5 shadow-xs dark:border-[#262626] dark:bg-zinc-950 sm:mx-0">
          <div className="flex items-center gap-2">
            <Link
              href="/account?new=1"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-ig-gradient px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-90"
            >
              <PlusSquare className="h-3.5 w-3.5" />
              Publicar Oferta Agora
            </Link>
            <Link
              href="/como-funciona"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 px-3.5 py-2 text-xs font-extrabold tracking-wide text-zinc-950 shadow-sm transition hover:brightness-95"
            >
              <Coins className="h-3.5 w-3.5" />
              AFILIE-SE
            </Link>
          </div>
        </div>

        {/* Tarja promocional de Afiliação (controlada pelo /admin, apenas na Home) */}
        {showPromoBanner && !activeViewTab ? (
          <Link
            href="/como-funciona"
            className="mx-3 block overflow-hidden rounded-2xl border border-[#DBDBDB] shadow-sm transition hover:opacity-95 dark:border-[#262626] sm:mx-0"
          >
            <img
              src="/tarja.jpg"
              alt="Seja um Afiliado FazOfertas"
              className="h-auto w-full object-cover"
            />
          </Link>
        ) : null}

        {/* BLOCO 1 (TOPO — PRIORIDADE SOBERANA): OFERTAS LOCAIS DA CASA */}
        {showLocalSection && internalOffers.length > 0 ? (
          <section aria-label="Ofertas Locais FazOfertas" className="space-y-3">
            <div className="flex items-center justify-between px-4 sm:px-1">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-zinc-900 dark:text-zinc-50">
                <MapPin className="h-4 w-4 text-[#E1306C]" />
                {activeCity
                  ? `Ofertas em ${activeCity.city}/${activeCity.uf}`
                  : 'Ofertas Locais'}
              </h2>
              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                {internalOffers.length}{' '}
                {internalOffers.length === 1 ? 'oferta' : 'ofertas'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-0 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
              {internalOffers.map((offer) => (
                <OfferCard key={offer.id} offer={offer} />
              ))}
            </div>
          </section>
        ) : showLocalSection && activeViewTab === 'cidade' ? (
          <div className="mx-3 rounded-3xl border border-dashed border-[#E1306C]/40 bg-white px-6 py-10 text-center shadow-sm dark:bg-zinc-950 sm:mx-0">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-ig-gradient text-white shadow-md">
              <MapPin className="h-7 w-7" />
            </div>
            <h3 className="text-lg font-extrabold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-xl">
              {activeCity
                ? `Nenhuma oferta local em ${activeCity.city}/${activeCity.uf} ainda`
                : 'Nenhuma oferta local publicada ainda'}
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
              Seja o <strong>primeiro lojista</strong> a publicar aqui e ganhe{' '}
              <span className="font-bold text-[#E1306C]">
                10 Créditos IA grátis
              </span>{' '}
              para pesquisas avançadas, além de aparecer no topo da sua cidade!
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <Link
                href="/account?new=1"
                className="inline-flex items-center gap-2 rounded-xl bg-ig-gradient px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:opacity-90"
              >
                <PlusSquare className="h-4 w-4" />
                Publicar Primeira Oferta
              </Link>
              <Link
                href="/como-funciona"
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 px-4 py-2.5 text-sm font-extrabold text-zinc-950 shadow-sm transition hover:brightness-95"
              >
                <Coins className="h-4 w-4" />
                AFILIE-SE
              </Link>
            </div>
          </div>
        ) : null}

        {/* BLOCO 2 (LOGO ABAIXO): VITRINE EXCLUSIVA MERCADO LIVRE */}
        {showMlSection ? (
          <MercadoLivreSection
            offers={
              affiliateTag
                ? externalOffers.filter((item) => !item.isCurated)
                : externalOffers
            }
            hasMore={externalHasMore}
            loadingMore={loadingMoreExternal}
            affiliateTag={affiliateTag}
            onLoadMore={() => {
              void handleLoadMoreExternal();
            }}
          />
        ) : null}
      </div>
    </div>
  );
}
