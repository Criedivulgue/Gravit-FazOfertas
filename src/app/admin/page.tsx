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
  Loader2,
  Mail,
  Send,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  getAdminDashboardData,
  sendAdminMessage,
  type AdminDashboardKpis,
  type AdminPaymentRow,
  type AdminUserRow,
} from '@/app/actions/admin';
import { useAuth } from '@/context/AuthContext';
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
  const [activeTab, setActiveTab] = useState<'finance' | 'messages'>('finance');

  const [kpis, setKpis] = useState<AdminDashboardKpis | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [payments, setPayments] = useState<AdminPaymentRow[]>([]);
  const [messages, setMessages] = useState<SerializedAdminMessage[]>([]);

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
      setUsers(res.users);
      setPayments(res.payments);
      setMessages(res.messages);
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
        <div className="px-4 py-8">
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
      <div className="space-y-4 px-4 py-5">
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
        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#DBDBDB] bg-white p-1.5 dark:border-[#262626] dark:bg-zinc-950">
          <button
            type="button"
            onClick={() => setActiveTab('finance')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
              activeTab === 'finance'
                ? 'bg-ig-gradient text-white shadow-sm'
                : 'text-zinc-600 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-zinc-900'
            }`}
          >
            <DollarSign className="h-4 w-4" />
            Financeiro & Usuários
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('messages')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
              activeTab === 'messages'
                ? 'bg-ig-gradient text-white shadow-sm'
                : 'text-zinc-600 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-zinc-900'
            }`}
          >
            <Mail className="h-4 w-4" />
            Enviar Mensagens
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
                          {u.activeOffersCount} ofertas ativas
                          {u.currentPeriodEndMs
                            ? ` • Vence ${formatDateTimePtBR(u.currentPeriodEndMs)}`
                            : ''}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleOpenDirectMessage(u.uid)}
                        className="shrink-0 rounded-lg border border-[#DBDBDB] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#E1306C] hover:bg-pink-50 dark:border-[#262626] dark:bg-zinc-950"
                      >
                        Mensagem
                      </button>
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
                        <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-50">
                          {p.userName || p.userEmail || p.userId}
                        </p>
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
      </div>
    </AppShell>
  );
}
