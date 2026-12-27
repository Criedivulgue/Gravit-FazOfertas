'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  CheckCircle2,
  CreditCard,
  DollarSign,
  ExternalLink,
  Loader2,
  Mail,
  Plus,
  Send,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Users,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  createCuratedMlOffer,
  deleteCuratedMlOffer,
  deleteUserByAdmin,
  getAdminDashboardData,
  sendAdminMessage,
  togglePromoBanner,
  type AdminCuratedMlOffer,
  type AdminDashboardKpis,
  type AdminMlClickRow,
  type AdminPaymentRow,
  type AdminUserRow,
} from '@/app/actions/admin';
import { useAuth } from '@/context/AuthContext';
import { OFFER_CATEGORIES } from '@/lib/offers/constants';
import { formatBRL } from '@/lib/utils';
import type {
  AdminMessageType,
  SerializedAdminMessage,
  SubscriptionStatus,
} from '@/types';

function formatDateTimePtBR(ms?: number): string {
  if (!ms) return '--';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms));
}

function StatusBadge({ status }: { status: SubscriptionStatus }) {
  if (status === 'active') {
    return (
      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
        Ativo
      </span>
    );
  }
  if (status === 'grace_period') {
    return (
      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
        Carência
      </span>
    );
  }
  if (status === 'blocked') {
    return (
      <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 dark:bg-red-950/50 dark:text-red-300">
        Bloqueado
      </span>
    );
  }
  return (
    <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
      Inativo
    </span>
  );
}

export default function SuperAdminPage() {
  const router = useRouter();
  const { user, loading: authLoading, getIdToken } = useAuth();

  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'finance' | 'messages' | 'ml'>(
    'finance'
  );

  const [kpis, setKpis] = useState<AdminDashboardKpis | null>(null);
  const [promoBannerEnabled, setPromoBannerEnabled] = useState(false);
  const [togglingBanner, setTogglingBanner] = useState(false);
  const [mlClicks, setMlClicks] = useState<{
    total: number;
    today: number;
    last7Days: number;
    month: number;
    recent: AdminMlClickRow[];
  }>({ total: 0, today: 0, last7Days: 0, month: 0, recent: [] });
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [payments, setPayments] = useState<AdminPaymentRow[]>([]);
  const [messages, setMessages] = useState<SerializedAdminMessage[]>([]);
  const [curatedMlOffers, setCuratedMlOffers] = useState<AdminCuratedMlOffer[]>(
    []
  );

  const [statusFilter, setStatusFilter] = useState<'all' | SubscriptionStatus>('all');
  const [userSearch, setUserSearch] = useState('');

  // Formulário de envio de mensagens
  const [targetType, setTargetType] = useState<'all' | 'user'>('all');
  const [targetUserId, setTargetUserId] = useState('');
  const [msgType, setMsgType] = useState<AdminMessageType>('info');
  const [msgTitle, setMsgTitle] = useState('');
  const [msgBody, setMsgBody] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [msgFeedback, setMsgFeedback] = useState<string | null>(null);
  const [msgError, setMsgError] = useState<string | null>(null);

  // Formulário de Vitrine Mercado Livre (Afiliado)
  const [mlTitle, setMlTitle] = useState('');
  const [mlPermalink, setMlPermalink] = useState('');
  const [mlImageUrl, setMlImageUrl] = useState('');
  const [mlPrice, setMlPrice] = useState('');
  const [mlOriginalPrice, setMlOriginalPrice] = useState('');
  const [mlInstallments, setMlInstallments] = useState('');
  const [mlCategory, setMlCategory] = useState<string>(OFFER_CATEGORIES[2]);
  const [mlFreeShipping, setMlFreeShipping] = useState(true);
  const [savingMl, setSavingMl] = useState(false);
  const [deletingMlId, setDeletingMlId] = useState<string | null>(null);
  const [mlFeedback, setMlFeedback] = useState<string | null>(null);
  const [mlError, setMlError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    const token = await getIdToken();
    if (!token) return;

    setLoading(true);
    const res = await getAdminDashboardData(token);
    if (!res.ok) {
      setForbidden(res.error);
    } else {
      setForbidden(null);
      setKpis(res.kpis);
      setPromoBannerEnabled(res.promoBannerEnabled);
      setMlClicks(res.mlClicks);
      setUsers(res.users);
      setPayments(res.payments);
      setMessages(res.messages);
      setCuratedMlOffers(res.curatedMlOffers);
    }
    setLoading(false);
  }, [getIdToken]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/login');
      return;
    }
    void loadDashboard();
  }, [authLoading, user, router, loadDashboard]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== 'all' && u.subscriptionStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.city || '').toLowerCase().includes(q)
      );
    });
  }, [users, statusFilter, userSearch]);

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    setMsgError(null);
    setMsgFeedback(null);

    const token = await getIdToken();
    if (!token) {
      setMsgError('Sessão expirada.');
      return;
    }

    setSendingMsg(true);
    try {
      const res = await sendAdminMessage(token, {
        title: msgTitle,
        body: msgBody,
        type: msgType,
        targetType,
        targetUserId: targetType === 'user' ? targetUserId : undefined,
      });

      if (!res.ok) {
        setMsgError(res.error);
        return;
      }

      setMessages((prev) => [res.message, ...prev]);
      setMsgTitle('');
      setMsgBody('');
      setMsgFeedback(
        targetType === 'all'
          ? 'Comunicado enviado para todos os usuários!'
          : 'Mensagem direta enviada com sucesso!'
      );
    } finally {
      setSendingMsg(false);
    }
  }

  function handleOpenDirectMessage(uid: string) {
    setTargetType('user');
    setTargetUserId(uid);
    setActiveTab('messages');
    setMsgFeedback(null);
    setMsgError(null);
  }

  async function handleAddCuratedMlOffer(e: React.FormEvent) {
    e.preventDefault();
    setMlError(null);
    setMlFeedback(null);

    const token = await getIdToken();
    if (!token) {
      setMlError('Sessão expirada.');
      return;
    }

    const parsedPrice = Number(mlPrice.replace(',', '.'));
    const parsedOriginal = mlOriginalPrice
      ? Number(mlOriginalPrice.replace(',', '.'))
      : undefined;

    setSavingMl(true);
    try {
      const res = await createCuratedMlOffer(token, {
        title: mlTitle,
        permalink: mlPermalink,
        imageUrl: mlImageUrl,
        price: parsedPrice,
        originalPrice:
          parsedOriginal && parsedOriginal > 0 ? parsedOriginal : undefined,
        category: mlCategory,
        installmentsText: mlInstallments || undefined,
        freeShipping: mlFreeShipping,
      });

      if (!res.ok) {
        setMlError(res.error);
        return;
      }

      setCuratedMlOffers((prev) => [res.offer, ...prev]);
      setMlTitle('');
      setMlPermalink('');
      setMlImageUrl('');
      setMlPrice('');
      setMlOriginalPrice('');
      setMlInstallments('');
      setMlFeedback(
        'Oferta adicionada na Vitrine Mercado Livre com seu link de afiliado!'
      );
    } finally {
      setSavingMl(false);
    }
  }

  async function handleDeleteCuratedMlOffer(offerId: string) {
    const token = await getIdToken();
    if (!token) return;
    setDeletingMlId(offerId);
    try {
      const res = await deleteCuratedMlOffer(token, offerId);
      if (res.ok) {
        setCuratedMlOffers((prev) => prev.filter((item) => item.id !== offerId));
      } else {
        setMlError(res.error);
      }
    } finally {
      setDeletingMlId(null);
    }
  }

  if (authLoading || (user && loading)) {
    return (
      <AppShell>
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-[#E1306C]" />
        </div>
      </AppShell>
    );
  }

  if (forbidden) {
    return (
      <AppShell>
        <div className="mx-auto max-w-lg px-4 py-8">
          <div className="rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm dark:border-red-900/50 dark:bg-zinc-950">
            <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-red-500" />
            <h1 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
              {forbidden}
            </h1>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Entre com a conta autorizada de Super Administrador para acessar o
              painel financeiro e de mensagens.
            </p>
            <Link
              href="/account"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-ig-gradient px-4 py-2 text-xs font-semibold text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Voltar para Minha Conta
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-5">
        {/* Cabeçalho Super Admin */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#DBDBDB] bg-white p-4 shadow-sm dark:border-[#262626] dark:bg-zinc-950">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-ig-gradient text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                Painel Super Admin
              </h1>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {user?.email}
              </p>
            </div>
          </div>

          <Link
            href="/account"
            className="rounded-xl border border-[#DBDBDB] px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-[#262626] dark:text-zinc-200 dark:hover:bg-zinc-900"
          >
            Minha Conta
          </Link>
        </div>

        {/* Abas */}
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[#DBDBDB] bg-white p-1.5 dark:border-[#262626] dark:bg-zinc-950">
          <button
            type="button"
            onClick={() => setActiveTab('finance')}
            className={`inline-flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold transition ${
              activeTab === 'finance'
                ? 'bg-ig-gradient text-white shadow-sm'
                : 'text-zinc-600 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-zinc-900'
            }`}
          >
            <DollarSign className="h-3.5 w-3.5" />
            Financeiro
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('messages')}
            className={`inline-flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold transition ${
              activeTab === 'messages'
                ? 'bg-ig-gradient text-white shadow-sm'
                : 'text-zinc-600 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-zinc-900'
            }`}
          >
            <Mail className="h-3.5 w-3.5" />
            Mensagens
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ml')}
            className={`inline-flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold transition ${
              activeTab === 'ml'
                ? 'bg-ig-gradient text-white shadow-sm'
                : 'text-zinc-600 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-zinc-900'
            }`}
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            Vitrine ML
          </button>
        </div>

        {activeTab === 'finance' && kpis ? (
          <>
            {/* KPIs Financeiros */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-[#DBDBDB] bg-white p-4 dark:border-[#262626] dark:bg-zinc-950">
                <span className="text-[11px] font-medium text-zinc-500">
                  Receita do Mês
                </span>
                <p className="mt-1 text-xl font-extrabold text-[#E1306C]">
                  {formatBRL(kpis.monthRevenueBRL)}
                </p>
                <span className="text-[11px] text-zinc-400">
                  Total geral: {formatBRL(kpis.totalRevenueBRL)}
                </span>
              </div>

              <div className="rounded-2xl border border-[#DBDBDB] bg-white p-4 dark:border-[#262626] dark:bg-zinc-950">
                <span className="text-[11px] font-medium text-zinc-500">
                  MRR Estimado
                </span>
                <p className="mt-1 text-xl font-extrabold text-emerald-600">
                  {formatBRL(kpis.estimatedMrrBRL)}
                </p>
                <span className="text-[11px] text-zinc-400">
                  {kpis.activeCount} ativos × R$ 30,00
                </span>
              </div>

              <div className="rounded-2xl border border-[#DBDBDB] bg-white p-4 dark:border-[#262626] dark:bg-zinc-950">
                <span className="flex items-center gap-1 text-[11px] font-medium text-zinc-500">
                  <Users className="h-3.5 w-3.5" /> Assinantes
                </span>
                <p className="mt-1 text-lg font-bold text-zinc-900 dark:text-zinc-50">
                  {kpis.totalUsers} contas
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  {kpis.activeCount} ativos • {kpis.graceCount} carência •{' '}
                  {kpis.blockedCount} bloq.
                </p>
              </div>

              <div className="rounded-2xl border border-[#DBDBDB] bg-white p-4 dark:border-[#262626] dark:bg-zinc-950">
                <span className="flex items-center gap-1 text-[11px] font-medium text-zinc-500">
                  <CreditCard className="h-3.5 w-3.5" /> Ofertas no Ar
                </span>
                <p className="mt-1 text-lg font-bold text-zinc-900 dark:text-zinc-50">
                  {kpis.totalActiveOffers} ativas
                </p>
                <span className="text-[11px] text-zinc-400">
                  {payments.length} pagamentos registrados
                </span>
              </div>
            </div>

            {/* Tarja de Afiliação na Home */}
            <section className="flex items-center justify-between gap-3 rounded-2xl border border-[#DBDBDB] bg-white p-4 dark:border-[#262626] dark:bg-zinc-950">
              <div>
                <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                  Tarja de Afiliação na Home (tarja.jpg)
                </h2>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {promoBannerEnabled
                    ? 'Visível na página inicial levando para /como-funciona'
                    : 'Oculta na página inicial'}
                </p>
              </div>
              <button
                type="button"
                disabled={togglingBanner}
                onClick={() => {
                  void (async () => {
                    const token = await getIdToken();
                    if (!token) return;
                    setTogglingBanner(true);
                    const res = await togglePromoBanner(
                      token,
                      !promoBannerEnabled
                    );
                    if (res.ok) {
                      setPromoBannerEnabled(res.enabled);
                    }
                    setTogglingBanner(false);
                  })();
                }}
                className={`shrink-0 rounded-xl px-4 py-2 text-xs font-bold transition disabled:opacity-60 ${
                  promoBannerEnabled
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'border border-[#DBDBDB] bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-200'
                }`}
              >
                {togglingBanner
                  ? 'Salvando...'
                  : promoBannerEnabled
                    ? 'Ativa (Desativar)'
                    : 'Desativada (Ativar)'}
              </button>
            </section>

            {/* Cliques Mercado Livre (Contador interno em tempo real) */}
            <section className="rounded-2xl border border-[#FFE600]/50 bg-white p-4 dark:bg-zinc-950">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-1.5 text-sm font-bold text-zinc-900 dark:text-zinc-50">
                    <ShoppingBag className="h-4 w-4 text-[#FFE600]" />
                    Cliques Mercado Livre (FazOfertas)
                  </h2>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Hoje: <strong>{mlClicks.today}</strong> • Últimos 7 dias:{' '}
                    <strong>{mlClicks.last7Days}</strong> • Mês:{' '}
                    <strong>{mlClicks.month}</strong> • Total:{' '}
                    <strong>{mlClicks.total}</strong>
                  </p>
                </div>
              </div>

              {mlClicks.recent.length > 0 ? (
                <div className="mt-3 space-y-1.5">
                  {mlClicks.recent.slice(0, 6).map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-[11px] dark:border-[#262626] dark:bg-zinc-900"
                    >
                      <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                        {c.title}
                      </span>
                      <span className="shrink-0 text-zinc-500">
                        {c.mattWord} • {formatDateTimePtBR(c.createdAtMs)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs text-zinc-400">
                  Nenhum clique registrado ainda após esta atualização.
                </p>
              )}
            </section>

            {/* Lista de Usuários */}
            <section className="rounded-2xl border border-[#DBDBDB] bg-white p-4 dark:border-[#262626] dark:bg-zinc-950">
              <div className="mb-3 flex flex-col gap-2">
                <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                  Usuários e Assinaturas ({filteredUsers.length})
                </h2>

                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Filtrar por nome, e-mail ou cidade..."
                  className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
                />

                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['all', 'Todos'],
                      ['active', 'Ativos'],
                      ['grace_period', 'Carência'],
                      ['blocked', 'Bloqueados'],
                      ['none', 'Inativos'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setStatusFilter(val)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                        statusFilter === val
                          ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                          : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                {filteredUsers.length === 0 ? (
                  <p className="py-4 text-center text-xs text-zinc-400">
                    Nenhum usuário encontrado.
                  </p>
                ) : (
                  filteredUsers.map((u) => (
                    <div
                      key={u.uid}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] p-3 dark:border-[#262626] dark:bg-zinc-900"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-xs font-bold text-zinc-900 dark:text-zinc-50">
                            {u.displayName}
                          </p>
                          <StatusBadge status={u.subscriptionStatus} />
                        </div>
                        <p className="truncate text-[11px] text-zinc-500">
                          {u.email}
                        </p>
                        <p className="mt-0.5 text-[11px] text-zinc-400">
                          {u.city ? `${u.city}/${u.state} • ` : ''}
                          {u.activeOffersCount} ofertas ativas • IA hoje:{' '}
                          {u.aiDailyUsed}/3 • Créditos IA:{' '}
                          <strong className="text-zinc-700 dark:text-zinc-200">
                            {u.aiCredits}
                          </strong>
                          {u.currentPeriodEndMs
                            ? ` • Vence ${formatDateTimePtBR(u.currentPeriodEndMs)}`
                            : ''}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenDirectMessage(u.uid)}
                          className="rounded-lg border border-[#DBDBDB] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#E1306C] hover:bg-pink-50 dark:border-[#262626] dark:bg-zinc-950"
                        >
                          Mensagem
                        </button>
                        {u.email !== 'fazofertas@gmail.com' ? (
                          <button
                            type="button"
                            onClick={async () => {
                              if (
                                !window.confirm(
                                  `Tem certeza que deseja excluir o usuário "${u.displayName}" (${u.email})? Essa ação não pode ser desfeita.`
                                )
                              ) {
                                return;
                              }
                              const token = await getIdToken();
                              if (!token) return;
                              const res = await deleteUserByAdmin(token, u.uid);
                              if (res.ok) {
                                await loadDashboard();
                              } else {
                                window.alert(res.error);
                              }
                            }}
                            className="rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:bg-zinc-950 dark:text-red-400"
                          >
                            Excluir
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Extrato de Pagamentos */}
            <section className="rounded-2xl border border-[#DBDBDB] bg-white p-4 dark:border-[#262626] dark:bg-zinc-950">
              <h2 className="mb-3 text-sm font-bold text-zinc-900 dark:text-zinc-50">
                Pagamentos MercadoPago ({payments.length})
              </h2>

              {payments.length === 0 ? (
                <p className="py-4 text-center text-xs text-zinc-400">
                  Nenhum pagamento aprovado registrado ainda.
                </p>
              ) : (
                <div className="space-y-2">
                  {payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2.5 dark:border-[#262626] dark:bg-zinc-900"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-50">
                            {p.userName || p.userEmail || p.userId}
                          </p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              p.purchaseType === 'ai_credits'
                                ? 'bg-pink-50 text-[#E1306C] dark:bg-pink-950/50 dark:text-pink-300'
                                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                            }`}
                          >
                            {p.purchaseType === 'ai_credits'
                              ? `Pacote +${p.creditsGranted ?? 100} IA`
                              : 'Assinatura 30d'}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-500">
                          {formatDateTimePtBR(p.createdAtMs)} • {p.paymentMethod} • #
                          {p.paymentId}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs font-bold text-emerald-600">
                        {formatBRL(p.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : null}

        {activeTab === 'messages' ? (
          <div className="space-y-4">
            <section className="rounded-2xl border border-[#DBDBDB] bg-white p-4 dark:border-[#262626] dark:bg-zinc-950">
              <h2 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-zinc-900 dark:text-zinc-50">
                <Bell className="h-4 w-4 text-[#E1306C]" />
                Nova Mensagem para Usuários
              </h2>

              {msgError ? (
                <div className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                  {msgError}
                </div>
              ) : null}

              {msgFeedback ? (
                <div className="mb-3 flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {msgFeedback}
                </div>
              ) : null}

              <form onSubmit={handleSendMessage} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTargetType('all')}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      targetType === 'all'
                        ? 'border-[#E1306C] bg-pink-50 text-[#E1306C] dark:bg-pink-950/40'
                        : 'border-[#DBDBDB] text-zinc-600 dark:border-[#262626] dark:text-zinc-300'
                    }`}
                  >
                    Todos os usuários
                  </button>
                  <button
                    type="button"
                    onClick={() => setTargetType('user')}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      targetType === 'user'
                        ? 'border-[#E1306C] bg-pink-50 text-[#E1306C] dark:bg-pink-950/40'
                        : 'border-[#DBDBDB] text-zinc-600 dark:border-[#262626] dark:text-zinc-300'
                    }`}
                  >
                    Usuário específico
                  </button>
                </div>

                {targetType === 'user' ? (
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      Destinatário
                    </span>
                    <select
                      required
                      value={targetUserId}
                      onChange={(e) => setTargetUserId(e.target.value)}
                      className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
                    >
                      <option value="">Selecione um usuário...</option>
                      {users.map((u) => (
                        <option key={u.uid} value={u.uid}>
                          {u.displayName} ({u.email}) — {u.subscriptionStatus}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}

                <div>
                  <span className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Modelos prontos (preenchimento rápido)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMsgType('info');
                        setMsgTitle('Bem-vindo ao FazOfertas! Seus 30 dias grátis estão liberados');
                        setMsgBody(
                          'Olá! Que bom ter sua loja no FazOfertas. Você já pode ativar seus 30 dias grátis (sem cartão) na página Minha Conta e publicar até 10 ofertas na sua cidade com botão direto para o seu WhatsApp!'
                        );
                      }}
                      className="rounded-lg border border-[#DBDBDB] bg-[#FAFAFA] px-2.5 py-1.5 text-[11px] font-semibold text-zinc-700 transition hover:border-[#E1306C] hover:text-[#E1306C] dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-300"
                    >
                      Boas-vindas + 30 dias grátis
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMsgType('info');
                        setMsgTitle('Ative sua Vitrine de Afiliado Mercado Livre');
                        setMsgBody(
                          'Você já pode ativar sua vitrine própria (/a/sualoja) na aba Afiliado ML da sua conta! Se ainda não tiver seu código do Mercado Livre, use o código padrão de demonstração com 1 clique para destravar e testar agora mesmo.'
                        );
                      }}
                      className="rounded-lg border border-[#DBDBDB] bg-[#FAFAFA] px-2.5 py-1.5 text-[11px] font-semibold text-zinc-700 transition hover:border-[#E1306C] hover:text-[#E1306C] dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-300"
                    >
                      Ativar Vitrine Afiliado ML
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMsgType('info');
                        setMsgTitle('Seja o primeiro lojista da sua cidade e ganhe 10 Créditos IA');
                        setMsgBody(
                          'Sua cidade ainda está sem ofertas locais publicadas! Ative seu acesso gratuito de 30 dias, publique sua primeira oferta e ganhe 10 Créditos IA para pesquisas avançadas.'
                        );
                      }}
                      className="rounded-lg border border-[#DBDBDB] bg-[#FAFAFA] px-2.5 py-1.5 text-[11px] font-semibold text-zinc-700 transition hover:border-[#E1306C] hover:text-[#E1306C] dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-300"
                    >
                      Primeiro Lojista da Cidade
                    </button>
                  </div>
                </div>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Tipo do Aviso
                  </span>
                  <select
                    value={msgType}
                    onChange={(e) =>
                      setMsgType(e.target.value as AdminMessageType)
                    }
                    className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
                  >
                    <option value="info">Informativo</option>
                    <option value="billing">Cobrança / Assinatura</option>
                    <option value="warning">Alerta Importante</option>
                  </select>
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Título
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={msgTitle}
                    onChange={(e) => setMsgTitle(e.target.value)}
                    placeholder="Ex: Lembrete de renovação ou novidade no FazOfertas"
                    className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Mensagem
                  </span>
                  <textarea
                    required
                    rows={4}
                    maxLength={1000}
                    value={msgBody}
                    onChange={(e) => setMsgBody(e.target.value)}
                    placeholder="Escreva a mensagem que aparecerá na conta do(s) usuário(s)..."
                    className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
                  />
                </label>

                <button
                  type="submit"
                  disabled={sendingMsg}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-ig-gradient px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-60"
                >
                  {sendingMsg ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Enviar Mensagem
                </button>
              </form>
            </section>

            {/* Histórico de Mensagens Enviadas */}
            <section className="rounded-2xl border border-[#DBDBDB] bg-white p-4 dark:border-[#262626] dark:bg-zinc-950">
              <h3 className="mb-3 text-sm font-bold text-zinc-900 dark:text-zinc-50">
                Histórico de Mensagens ({messages.length})
              </h3>

              {messages.length === 0 ? (
                <p className="py-4 text-center text-xs text-zinc-400">
                  Nenhuma mensagem enviada ainda.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] p-3 dark:border-[#262626] dark:bg-zinc-900"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-bold text-zinc-900 dark:text-zinc-50">
                          {m.title}
                        </p>
                        <span className="shrink-0 rounded-full bg-zinc-200 px-2 py-0.5 text-[10px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                          {m.targetType === 'all'
                            ? 'Todos'
                            : m.targetUserEmail || 'Direta'}
                        </span>
                      </div>
                      <p className="mt-1 whitespace-pre-line text-xs text-zinc-600 dark:text-zinc-300">
                        {m.body}
                      </p>
                      <p className="mt-1.5 text-[10px] text-zinc-400">
                        {formatDateTimePtBR(m.createdAtMs)} • {m.readCount}{' '}
                        {m.readCount === 1 ? 'leitura' : 'leituras'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : null}

        {activeTab === 'ml' ? (
          <div className="space-y-4">
            <section className="rounded-2xl border border-[#DBDBDB] bg-white p-4 dark:border-[#262626] dark:bg-zinc-950">
              <div className="mb-3">
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-zinc-900 dark:text-zinc-50">
                  <ShoppingBag className="h-4 w-4 text-[#E1306C]" />
                  Cadastrar Oferta na Vitrine Mercado Livre
                </h2>
                <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                  Afiliado ativo: <strong>ce20250812051312</strong> (matt_tool:{' '}
                  <strong>31143273</strong>). Aceita links <code>meli.la</code>{' '}
                  ou URL normal do Mercado Livre.
                </p>
              </div>

              {mlError ? (
                <div className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                  {mlError}
                </div>
              ) : null}

              {mlFeedback ? (
                <div className="mb-3 flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {mlFeedback}
                </div>
              ) : null}

              <form onSubmit={handleAddCuratedMlOffer} className="space-y-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Título do Produto
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={140}
                    value={mlTitle}
                    onChange={(e) => setMlTitle(e.target.value)}
                    placeholder="Ex: Parafusadeira e Furadeira Impacto 21V"
                    className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Link do Mercado Livre (meli.la ou mercadolivre.com.br)
                  </span>
                  <input
                    type="url"
                    required
                    value={mlPermalink}
                    onChange={(e) => setMlPermalink(e.target.value)}
                    placeholder="https://meli.la/... ou https://www.mercadolivre.com.br/..."
                    className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    URL da Foto (mlstatic.com)
                  </span>
                  <input
                    type="url"
                    required
                    value={mlImageUrl}
                    onChange={(e) => setMlImageUrl(e.target.value)}
                    placeholder="https://http2.mlstatic.com/D_NQ_NP_...-O.webp"
                    className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      Preço Atual (R$)
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={mlPrice}
                      onChange={(e) => setMlPrice(e.target.value)}
                      placeholder="189.90"
                      className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      Preço Anterior (opcional)
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={mlOriginalPrice}
                      onChange={(e) => setMlOriginalPrice(e.target.value)}
                      placeholder="259.90"
                      className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      Categoria
                    </span>
                    <select
                      value={mlCategory}
                      onChange={(e) => setMlCategory(e.target.value)}
                      className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
                    >
                      {OFFER_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      Parcelamento (opcional)
                    </span>
                    <input
                      type="text"
                      maxLength={60}
                      value={mlInstallments}
                      onChange={(e) => setMlInstallments(e.target.value)}
                      placeholder="10x de R$ 18,99"
                      className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
                    />
                  </label>

                  <label className="flex items-center gap-2 pt-5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    <input
                      type="checkbox"
                      checked={mlFreeShipping}
                      onChange={(e) => setMlFreeShipping(e.target.checked)}
                      className="h-4 w-4 accent-[#E1306C]"
                    />
                    Frete Grátis
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={savingMl}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-ig-gradient px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-60"
                >
                  {savingMl ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  Adicionar na Vitrine ML
                </button>
              </form>
            </section>

            <section className="rounded-2xl border border-[#DBDBDB] bg-white p-4 dark:border-[#262626] dark:bg-zinc-950">
              <h3 className="mb-3 text-sm font-bold text-zinc-900 dark:text-zinc-50">
                Ofertas Curadas na Vitrine ({curatedMlOffers.length})
              </h3>

              {curatedMlOffers.length === 0 ? (
                <p className="py-4 text-center text-xs text-zinc-400">
                  Nenhuma oferta curada cadastrada ainda.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {curatedMlOffers.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] p-3 dark:border-[#262626] dark:bg-zinc-900"
                    >
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="h-14 w-14 shrink-0 rounded-lg bg-white object-contain p-1"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-zinc-900 dark:text-zinc-50">
                          {item.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-[#E1306C]">
                            {formatBRL(item.price)}
                          </span>
                          {item.category ? (
                            <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-[10px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                              {item.category}
                            </span>
                          ) : null}
                        </div>
                        <a
                          href={item.permalink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-[#E1306C]"
                        >
                          Abrir link de afiliado
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                      <button
                        type="button"
                        disabled={deletingMlId === item.id}
                        onClick={() => {
                          void handleDeleteCuratedMlOffer(item.id);
                        }}
                        aria-label="Excluir oferta curada"
                        className="rounded-lg border border-red-200 bg-white p-2 text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/50 dark:bg-zinc-950"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
