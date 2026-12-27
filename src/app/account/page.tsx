'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Bell,
  Check,
  Clock,
  Edit3,
  Loader2,
  LogOut,
  MessageCircle,
  Plus,
  RefreshCw,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { AiCreditsCard } from '@/components/account/AiCreditsCard';
import { OfferFormModal } from '@/components/account/OfferFormModal';
import { StoreProfileCard } from '@/components/account/StoreProfileCard';
import { SubscriptionCard } from '@/components/account/SubscriptionCard';
import {
  markAdminMessageAsRead,
  syncAccountState,
} from '@/app/actions/account';
import { deleteOffer, renewOffer } from '@/app/actions/offers';
import { useAuth } from '@/context/AuthContext';
import {
  getDeliveryModeLabel,
  getReturnPolicyLabel,
  MAX_ACTIVE_OFFERS,
} from '@/lib/offers/constants';
import {
  getOfferDaysRemaining,
  type SerializedUserProfile,
} from '@/lib/offers/serialize';
import {
  buildOfferPublicUrl,
  buildOfferWhatsappShareHref,
  formatBRL,
  getDiscountPercentage,
} from '@/lib/utils';
import type { SerializedAdminMessage, SerializedOffer } from '@/types';

function AccountContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading, getIdToken, logout } = useAuth();

  const [loadingAccount, setLoadingAccount] = useState(true);
  const [profile, setProfile] = useState<SerializedUserProfile | null>(null);
  const [offers, setOffers] = useState<SerializedOffer[]>([]);
  const [messages, setMessages] = useState<SerializedAdminMessage[]>([]);
  const [activeCount, setActiveCount] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<SerializedOffer | null>(null);
  const [busyOfferId, setBusyOfferId] = useState<string | null>(null);
  const [copiedOfferId, setCopiedOfferId] = useState<string | null>(null);

  const loadAccount = useCallback(async () => {
    const token = await getIdToken();
    if (!token) return;

    setLoadingAccount(true);
    const result = await syncAccountState(token);
    if (result.ok) {
      setProfile(result.profile);
      setOffers(result.offers);
      setMessages(result.messages);
      setActiveCount(result.activeCount);
    } else {
      setActionError(result.error);
    }
    setLoadingAccount(false);
  }, [getIdToken]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/login');
      return;
    }
    void loadAccount();
  }, [authLoading, user, router, loadAccount]);

  useEffect(() => {
    const paymentStatus = searchParams.get('payment');
    const paymentType = searchParams.get('type');
    if (paymentStatus === 'success') {
      setActionSuccess(
        paymentType === 'ai_credits'
          ? 'Pagamento recebido! Seus +100 créditos de busca com IA serão liberados em instantes.'
          : 'Pagamento recebido! Se o status ainda estiver atualizando, aguarde alguns segundos.'
      );
    } else if (paymentStatus === 'pending') {
      setActionSuccess(
        paymentType === 'ai_credits'
          ? 'Pagamento pendente. Assim que for confirmado, seus créditos de IA serão adicionados.'
          : 'Pagamento pendente. Assim que for confirmado, sua assinatura será ativada.'
      );
    } else if (paymentStatus === 'failure') {
      setActionError('O pagamento não foi concluído. Tente novamente.');
    }

    if (
      searchParams.get('new') === '1' &&
      profile &&
      (profile.subscription.status === 'active' ||
        profile.subscription.status === 'grace_period') &&
      activeCount < MAX_ACTIVE_OFFERS
    ) {
      setEditingOffer(null);
      setModalOpen(true);
    }
  }, [searchParams, profile, activeCount]);

  async function handleRenew(offerId: string) {
    setActionError(null);
    setActionSuccess(null);
    setBusyOfferId(offerId);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await renewOffer(token, offerId);
      if (!res.ok) {
        setActionError(res.error);
      } else {
        setActionSuccess('Oferta renovada por mais 40 dias!');
        await loadAccount();
      }
    } finally {
      setBusyOfferId(null);
    }
  }

  async function handleDelete(offerId: string) {
    setActionError(null);
    setActionSuccess(null);
    setBusyOfferId(offerId);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await deleteOffer(token, offerId);
      if (!res.ok) {
        setActionError(res.error);
      } else {
        setActionSuccess('Oferta excluída.');
        await loadAccount();
      }
    } finally {
      setBusyOfferId(null);
    }
  }

  if (authLoading || (user && loadingAccount && !profile)) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#E1306C]" />
      </div>
    );
  }

  if (!user || !profile) {
    return null;
  }

  const canPublishByBilling =
    profile.subscription.status === 'active' ||
    profile.subscription.status === 'grace_period';
  const canCreateOffer =
    canPublishByBilling && activeCount < MAX_ACTIVE_OFFERS;

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-5">
      {/* Cabeçalho do anunciante */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {profile.photoURL ? (
            <img
              src={profile.photoURL}
              alt={profile.displayName}
              className="h-11 w-11 rounded-full border border-[#DBDBDB] object-cover dark:border-[#262626]"
            />
          ) : (
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-ig-gradient text-sm font-bold text-white">
              {profile.displayName.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold text-zinc-900 dark:text-zinc-50">
              {profile.displayName}
            </h1>
            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
              {profile.email}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            void logout().then(() => router.replace('/'));
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#DBDBDB] bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50 dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-200"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sair
        </button>
      </div>

      {actionError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          {actionError}
        </div>
      ) : null}

      {actionSuccess ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          {actionSuccess}
        </div>
      ) : null}

      {/* Destaque puro: Vitrine própria do usuário */}
      <div className="px-1 py-1">
        <p className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
          Sua Vitrine Própria do MercadoLivre + Ofertas Locais
        </p>
        <div className="mt-1 flex items-center justify-between gap-2">
          <p className="min-w-0 truncate text-xs text-zinc-600 dark:text-zinc-300">
            Endereço de Sua Loja:{' '}
            {profile.affiliateSlug ? (
              <Link
                href={`/a/${profile.affiliateSlug}`}
                className="font-semibold text-[#E1306C] underline"
              >
                /a/{profile.affiliateSlug}
              </Link>
            ) : (
              <span className="font-medium text-zinc-500 dark:text-zinc-400">
                (quando ativa)
              </span>
            )}
          </p>
          {profile.affiliateSlug ? (
            <a
              href={`https://wa.me/?text=${encodeURIComponent(
                `Confira minha vitrine de ofertas no FazOfertas: https://fazofertas.com.br/a/${profile.affiliateSlug}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              title="Compartilhar minha vitrine no WhatsApp"
              aria-label="Compartilhar minha vitrine no WhatsApp"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-500/15 text-emerald-600 transition hover:bg-emerald-500/25 dark:text-emerald-400"
            >
              <MessageCircle className="h-4 w-4" />
            </a>
          ) : (
            <span
              title="Ative sua vitrine para compartilhar no WhatsApp"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#DBDBDB] text-zinc-400 opacity-50 dark:border-[#262626]"
            >
              <MessageCircle className="h-4 w-4" />
            </span>
          )}
        </div>
      </div>

      {/* Atalho exclusivo para Super Administrador */}
      {profile.isSuperAdmin ? (
        <Link
          href="/admin"
          className="flex items-center justify-between gap-3 rounded-2xl border border-[#E1306C]/30 bg-pink-50/70 p-4 text-xs transition hover:bg-pink-50 dark:bg-pink-950/30"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-ig-gradient text-white">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <p className="font-bold text-zinc-900 dark:text-zinc-50">
                Painel Super Administrador
              </p>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-300">
                Acompanhar financeiro e enviar mensagens aos usuários
              </p>
            </div>
          </div>
          <span className="rounded-lg bg-ig-gradient px-3 py-1.5 font-semibold text-white">
            Abrir
          </span>
        </Link>
      ) : null}

      {/* Caixa de mensagens enviadas pelo Super Admin */}
      {messages.some((m) => !m.isRead) ? (
        <section className="rounded-2xl border border-[#DBDBDB] bg-white p-4 shadow-sm dark:border-[#262626] dark:bg-zinc-950">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-zinc-900 dark:text-zinc-50">
              <Bell className="h-4 w-4 text-[#E1306C]" />
              Mensagens do FazOfertas
            </h2>
            <span className="rounded-full bg-[#E1306C] px-2 py-0.5 text-[10px] font-bold text-white">
              {messages.filter((m) => !m.isRead).length} nova(s)
            </span>
          </div>

          <div className="space-y-2">
            {messages
              .filter((m) => !m.isRead)
              .map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-xl border p-3 text-xs ${msg.isRead
                    ? 'border-[#DBDBDB] bg-[#FAFAFA] dark:border-[#262626] dark:bg-zinc-900'
                    : 'border-[#E1306C]/40 bg-pink-50/50 dark:bg-pink-950/20'
                    }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-zinc-900 dark:text-zinc-50">
                      {msg.title}
                    </p>
                    {!msg.isRead ? (
                      <button
                        type="button"
                        onClick={() => {
                          void (async () => {
                            const token = await getIdToken();
                            if (!token) return;
                            const res = await markAdminMessageAsRead(
                              token,
                              msg.id
                            );
                            if (res.ok) {
                              setMessages((prev) =>
                                prev.filter((item) => item.id !== msg.id)
                              );
                            }
                          })();
                        }}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#DBDBDB] bg-white px-2 py-0.5 text-[10px] font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-[#262626] dark:bg-zinc-950 dark:text-zinc-200"
                      >
                        <Check className="h-3 w-3 text-emerald-600" />
                        Lido / Excluir
                      </button>
                    ) : null}
                  </div>
                  <p className="mt-1 whitespace-pre-line text-zinc-600 dark:text-zinc-300">
                    {msg.body}
                  </p>
                </div>
              ))}
          </div>
        </section>
      ) : null}

      {/* Seção 1: Status da Assinatura & Pagamento MercadoPago */}
      <SubscriptionCard
        subscription={profile.subscription}
        userEmail={profile.email}
        isSuperAdmin={profile.isSuperAdmin}
        getIdToken={getIdToken}
        onPaymentCompleted={loadAccount}
      />

      {/* Seção 1.5: Cota e Créditos de Busca com IA */}
      <AiCreditsCard
        aiQuota={profile.aiQuota}
        userEmail={profile.email}
        defaultOpen={searchParams.get('buyAi') === '1'}
        getIdToken={getIdToken}
        onPaymentCompleted={loadAccount}
      />

      {/* Seção 1.75: Perfil da Loja e Termos Padrão */}
      <StoreProfileCard
        profile={profile}
        getIdToken={getIdToken}
        onSaved={loadAccount}
      />

      {/* Seção 2: Minhas Ofertas (Contador X / 10 ativas) */}
      <section className="rounded-2xl border border-[#DBDBDB] bg-white p-5 shadow-sm dark:border-[#262626] dark:bg-zinc-950">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
              Minhas Ofertas
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              <strong className="text-zinc-900 dark:text-zinc-100">
                {activeCount} / {MAX_ACTIVE_OFFERS}
              </strong>{' '}
              ativas no momento
            </p>
          </div>

          <button
            type="button"
            disabled={!canCreateOffer}
            onClick={() => {
              setEditingOffer(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-ig-gradient px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Plus className="h-4 w-4" />
            Nova Oferta
          </button>
        </div>

        {!canPublishByBilling ? (
          <p className="mt-3 rounded-xl bg-zinc-100 px-3 py-2 text-xs text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300">
            Ative ou regularize sua mensalidade acima para liberar a publicação
            de novas ofertas.
          </p>
        ) : activeCount >= MAX_ACTIVE_OFFERS ? (
          <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            Você atingiu o limite de 10 ofertas ativas simultâneas. Exclua uma
            oferta antiga para publicar outra.
          </p>
        ) : null}

        <div className="mt-4 space-y-3">
          {offers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#DBDBDB] py-8 text-center text-xs text-zinc-500 dark:border-[#262626] dark:text-zinc-400">
              Você ainda não publicou nenhuma oferta.
            </div>
          ) : (
            offers.map((offer) => {
              const daysLeft = getOfferDaysRemaining(offer.expiresAtMs);
              const isBusy = busyOfferId === offer.id;
              const discountPct = getDiscountPercentage(
                offer.price,
                offer.originalPrice
              );
              const isPublicActive =
                offer.status === 'active' && daysLeft > 0;
              const shareOrigin =
                typeof window !== 'undefined'
                  ? window.location.origin
                  : undefined;
              const offerPublicUrl = buildOfferPublicUrl(offer.id, shareOrigin);
              const whatsappShareHref = buildOfferWhatsappShareHref(
                offer,
                shareOrigin
              );

              return (
                <article
                  key={offer.id}
                  className="flex gap-3 rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] p-3 dark:border-[#262626] dark:bg-zinc-900"
                >
                  <img
                    src={offer.imageUrl}
                    alt={offer.title}
                    className="h-20 w-20 shrink-0 rounded-lg object-cover"
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate text-sm font-bold text-zinc-900 dark:text-zinc-50">
                        {offer.title}
                      </h3>
                      <div className="flex shrink-0 flex-col items-end">
                        <span className="text-sm font-bold text-[#E1306C]">
                          {formatBRL(offer.price)}
                        </span>
                        {offer.originalPrice &&
                          offer.originalPrice > offer.price ? (
                          <span className="text-[10px] text-zinc-400 line-through">
                            De {formatBRL(offer.originalPrice)}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                      {offer.city}/{offer.state} • {offer.category}
                      {discountPct ? ` • ${discountPct}% OFF` : ''}
                      {offer.deliveryMode
                        ? ` • ${getDeliveryModeLabel(offer.deliveryMode)}`
                        : ''}
                      {offer.returnPolicy
                        ? ` • ${getReturnPolicyLabel(offer.returnPolicy)}`
                        : ''}
                    </p>

                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {isPublicActive ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                          <Clock className="h-3 w-3" />
                          Ativa — expira em {daysLeft}d
                        </span>
                      ) : offer.status === 'paused_by_billing' ? (
                        <span className="inline-flex items-center rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 dark:bg-red-950/50 dark:text-red-300">
                          Oculta por bloqueio
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-zinc-200 px-2 py-0.5 text-[11px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                          Expirada
                        </span>
                      )}
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {isPublicActive ? (
                        <>
                          <a
                            href={whatsappShareHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Compartilhar oferta no WhatsApp"
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                          >
                            <MessageCircle className="h-3 w-3" />
                            WhatsApp
                          </a>
                          <button
                            type="button"
                            title="Copiar link da oferta"
                            onClick={() => {
                              void navigator.clipboard
                                ?.writeText(offerPublicUrl)
                                .then(() => {
                                  setCopiedOfferId(offer.id);
                                  setTimeout(() => setCopiedOfferId(null), 2000);
                                })
                                .catch(() => undefined);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#DBDBDB] bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-[#262626] dark:bg-zinc-950 dark:text-zinc-200"
                          >
                            {copiedOfferId === offer.id ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-600" />
                                Copiado
                              </>
                            ) : (
                              <>
                                <Share2 className="h-3 w-3" />
                                Link
                              </>
                            )}
                          </button>
                        </>
                      ) : null}

                      {canPublishByBilling ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            void handleRenew(offer.id);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#DBDBDB] bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-[#262626] dark:bg-zinc-950 dark:text-zinc-200"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Renovar (+40d)
                        </button>
                      ) : null}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setEditingOffer(offer);
                          setModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#DBDBDB] bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-[#262626] dark:bg-zinc-950 dark:text-zinc-200"
                      >
                        <Edit3 className="h-3 w-3" />
                        Editar
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          void handleDelete(offer.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/50 dark:bg-zinc-950 dark:text-red-400"
                      >
                        <Trash2 className="h-3 w-3" />
                        Excluir
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </section>

      <OfferFormModal
        open={modalOpen}
        uid={profile.uid}
        getIdToken={getIdToken}
        initialOffer={editingOffer}
        defaultCitySlug={profile.citySlug}
        defaultWhatsapp={profile.whatsapp}
        defaultOwnerName={profile.displayName}
        defaultDeliveryMode={profile.deliveryMode}
        defaultReturnPolicy={profile.returnPolicy}
        onClose={() => setModalOpen(false)}
        onSaved={async (meta) => {
          await loadAccount();
          if (meta?.pioneerBonusCredits) {
            setActionSuccess(
              `Parabéns! Você foi o primeiro lojista a publicar nesta cidade e ganhou +${meta.pioneerBonusCredits} Créditos IA!`
            );
          }
        }}
      />
    </div>
  );
}

export default function AccountPage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="flex min-h-[60vh] items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-[#E1306C]" />
          </div>
        }
      >
        <AccountContent />
      </Suspense>
    </AppShell>
  );
}
