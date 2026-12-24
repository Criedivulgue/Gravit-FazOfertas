'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { sendPasswordResetEmail } from 'firebase/auth';
import {
  AlertTriangle,
  Loader2,
  Lock,
  Mail,
  User as UserIcon,
} from 'lucide-react';
import { checkEmailHasGoogleOnly } from '@/app/actions/account';
import { AppShell } from '@/components/AppShell';
import { BrandLogo } from '@/components/BrandLogo';
import { useAuth } from '@/context/AuthContext';
import { auth } from '@/lib/firebase/client';

function isInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Instagram|FBAN|FBAV|WhatsApp|TikTok|Line\/|Musical\.ly|Snapchat/i.test(
    navigator.userAgent || ''
  );
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading, signInWithGoogle, signInWithEmail, signUpWithEmail } =
    useAuth();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isInApp, setIsInApp] = useState(false);

  const returnTo = searchParams.get('returnTo');

  const navigateAfterAuth = useCallback(() => {
    if (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//')) {
      router.replace(returnTo);
      return;
    }
    router.replace('/account');
  }, [returnTo, router]);

  useEffect(() => {
    setIsInApp(isInAppBrowser());
  }, []);

  useEffect(() => {
    if (!loading && user) {
      navigateAfterAuth();
    }
  }, [loading, user, navigateAfterAuth]);

  async function handleGoogle() {
    setError(null);
    setInfoMessage(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
      navigateAfterAuth();
    } catch (err) {
      const code = (err as { code?: string }).code ?? '';
      const message =
        err instanceof Error ? err.message : 'Erro ao entrar com Google.';

      if (
        code === 'auth/popup-closed-by-user' ||
        message.includes('auth/popup-closed-by-user')
      ) {
        setError('Login cancelado. Tente novamente.');
      } else if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        setError(
          'Este navegador bloqueou o login do Google. Abra no Chrome/Safari ou entre com E-mail e Senha abaixo.'
        );
      } else {
        setError('Não foi possível concluir o login com Google.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email.trim(), password);
      } else {
        if (name.trim().length < 2) {
          setError('Informe seu nome ou nome da sua loja.');
          setSubmitting(false);
          return;
        }
        await signUpWithEmail(name, email.trim(), password);
      }
      navigateAfterAuth();
    } catch (err) {
      const code = (err as { code?: string }).code ?? '';
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        const isGoogleOnly = await checkEmailHasGoogleOnly(email.trim());
        setError(
          isGoogleOnly
            ? 'Você já possui conta no Google, entre pelo botão acima.'
            : 'E-mail ou senha incorretos.'
        );
      } else if (code === 'auth/email-already-in-use') {
        const isGoogleOnly = await checkEmailHasGoogleOnly(email.trim());
        setError(
          isGoogleOnly
            ? 'Você já possui conta no Google, entre pelo botão acima.'
            : 'Este e-mail já possui conta. Faça login.'
        );
      } else if (code === 'auth/weak-password') {
        setError('A senha deve ter pelo menos 6 caracteres.');
      } else {
        setError('Não foi possível autenticar. Verifique os dados.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetPassword() {
    setError(null);
    setInfoMessage(null);
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Digite seu e-mail no campo acima para receber o link de senha.');
      return;
    }

    setSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setInfoMessage(
        'Enviamos um link para o seu e-mail para criar ou redefinir sua senha.'
      );
    } catch {
      setError('Não foi possível enviar o e-mail de redefinição agora.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-8">
      <div className="rounded-2xl border border-[#DBDBDB] bg-white p-6 shadow-sm dark:border-[#262626] dark:bg-zinc-950">
        <div className="mb-6 text-center">
          <BrandLogo size={48} className="mx-auto mb-3 h-12 w-12 rounded-2xl" />
          <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
            Entrar no FazOfertas
          </h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Publique até 10 ofertas na sua cidade por R$ 30,00/mês
          </p>
        </div>

        {isInApp ? (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-300/70 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="text-[11px] leading-relaxed">
              No WhatsApp/Instagram, use <strong>E-mail e Senha</strong> abaixo
              ou toque nos <strong>3 pontinhos (⋮)</strong> para abrir no Chrome
              / Safari.
            </p>
          </div>
        ) : null}

        {error ? (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        ) : null}

        {infoMessage ? (
          <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
            {infoMessage}
          </div>
        ) : null}

        <button
          type="button"
          disabled={submitting || loading}
          onClick={() => {
            void handleGoogle();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#DBDBDB] bg-white px-4 py-3 text-sm font-semibold text-zinc-800 shadow-xs transition hover:bg-zinc-50 disabled:opacity-60 dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <span className="text-base font-bold text-[#E1306C]">G</span>
          )}
          Continuar com Google
        </button>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#DBDBDB] dark:bg-[#262626]" />
          <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            ou com e-mail
          </span>
          <div className="h-px flex-1 bg-[#DBDBDB] dark:bg-[#262626]" />
        </div>

        <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-zinc-100 p-1 text-xs font-semibold dark:bg-zinc-900">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
              setInfoMessage(null);
            }}
            className={`rounded-lg py-1.5 transition ${
              mode === 'login'
                ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                : 'text-zinc-500'
            }`}
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
              setInfoMessage(null);
            }}
            className={`rounded-lg py-1.5 transition ${
              mode === 'register'
                ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                : 'text-zinc-500'
            }`}
          >
            Criar conta
          </button>
        </div>

        <form onSubmit={handleEmailSubmit} className="space-y-3">
          {mode === 'register' ? (
            <label className="relative block">
              <UserIcon className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-zinc-400" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Seu nome ou nome da loja"
                className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
              />
            </label>
          ) : null}

          <label className="relative block">
            <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-zinc-400" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seu@email.com"
              className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
            />
          </label>

          <label className="relative block">
            <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-zinc-400" />
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Sua senha (mín. 6 caracteres)"
              className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
            />
          </label>

          {mode === 'login' ? (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  void handleResetPassword();
                }}
                className="text-[11px] font-medium text-zinc-500 hover:text-[#E1306C] dark:text-zinc-400"
              >
                Esqueci / Criar senha
              </button>
            </div>
          ) : null}

          <button
            type="submit"
            disabled={submitting || loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-ig-gradient px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : null}
            {mode === 'login' ? 'Entrar com E-mail' : 'Criar Conta Grátis'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="flex min-h-[50vh] items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#E1306C]" />
          </div>
        }
      >
        <LoginContent />
      </Suspense>
    </AppShell>
  );
}
