'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  Check,
  Copy,
  Loader2,
  Lock,
  Mail,
  User as UserIcon,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { BrandLogo } from '@/components/BrandLogo';
import { useAuth } from '@/context/AuthContext';
import {
  getCentralAuthUrl,
  isInAppBrowser,
  isProductionCitySubdomain,
  isSafeReturnToUrl,
} from '@/lib/auth/cross-domain';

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
  const [isInApp, setIsInApp] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const returnTo = searchParams.get('returnTo');

  const navigateAfterAuth = useCallback(() => {
    if (returnTo && isSafeReturnToUrl(returnTo)) {
      if (returnTo.startsWith('http')) {
        window.location.replace(returnTo);
        return;
      }
      router.replace(returnTo);
      return;
    }
    router.replace('/account');
  }, [returnTo, router]);

  useEffect(() => {
    setIsInApp(isInAppBrowser());
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!user && isProductionCitySubdomain()) {
      window.location.replace(getCentralAuthUrl('/login', searchParams));
      return;
    }
    if (user) {
      navigateAfterAuth();
    }
  }, [loading, user, searchParams, navigateAfterAuth]);

  async function handleCopyLink() {
    try {
      const targetUrl = isProductionCitySubdomain()
        ? getCentralAuthUrl('/login', searchParams)
        : window.location.href;
      await navigator.clipboard.writeText(targetUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 3000);
    } catch {
      setError(
        'Toque nos 3 pontinhos (⋮) no topo direito e escolha "Abrir no Chrome / Navegador".'
      );
    }
  }

  async function handleGoogle() {
    if (isProductionCitySubdomain()) {
      window.location.replace(getCentralAuthUrl('/login', searchParams));
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
      navigateAfterAuth();
    } catch (err) {
      const code = (err as { code?: string }).code ?? '';
      const message =
        err instanceof Error ? err.message : 'Erro ao entrar com Google.';

      if (code === 'auth/popup-closed-by-user' || message.includes('auth/popup-closed-by-user')) {
        setError('Login cancelado. Tente novamente.');
      } else if (code === 'auth/popup-blocked') {
        setError(
          'O navegador bloqueou a janela do Google. Se estiver no WhatsApp, abra no Chrome/Safari ou entre com E-mail e Senha abaixo.'
        );
      } else if (code === 'auth/operation-not-supported-in-this-environment') {
        setError(
          'Este navegador interno não suporta login do Google. Abra no Chrome/Safari ou use E-mail e Senha abaixo.'
        );
      } else if (code === 'auth/unauthorized-domain') {
        setError(
          'Este subdomínio precisa autenticar no domínio principal ou via E-mail e Senha abaixo.'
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
        setError('E-mail ou senha incorretos.');
      } else if (code === 'auth/email-already-in-use') {
        setError('Este e-mail já possui conta. Faça login.');
      } else if (code === 'auth/weak-password') {
        setError('A senha deve ter pelo menos 6 caracteres.');
      } else {
        setError('Não foi possível autenticar. Verifique os dados.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell>
      <div className="px-4 py-8">
        <div className="rounded-2xl border border-[#DBDBDB] bg-white p-6 shadow-sm dark:border-[#262626] dark:bg-zinc-950">
          <div className="mb-6 text-center">
            <BrandLogo size={48} className="mx-auto mb-3 h-12 w-12 rounded-2xl" />
            <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
              {mode === 'login' ? 'Entrar no FazOfertas' : 'Criar sua conta'}
            </h1>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Publique até 10 ofertas na sua cidade por R$ 30,00/mês
            </p>
          </div>

          {error ? (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          ) : null}

          {isInApp ? (
            <div className="mb-4 space-y-2 rounded-xl border border-amber-300/60 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                <p className="leading-relaxed">
                  <strong>Acessando pelo WhatsApp ou Instagram?</strong> O
                  botão do Google costuma ser bloqueado aqui dentro. Você pode{' '}
                  <strong>entrar ou criar conta com E-mail e Senha abaixo</strong>{' '}
                  ou abrir no Chrome/Safari:
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  void handleCopyLink();
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-400/50 bg-white/80 px-3 py-1.5 text-[11px] font-semibold text-zinc-900 transition hover:bg-white dark:bg-zinc-900 dark:text-zinc-100"
              >
                {copiedLink ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedLink
                  ? 'Link copiado! Cole no Chrome ou Safari'
                  : 'Copiar link para abrir no Chrome / Safari'}
              </button>
            </div>
          ) : null}

          <button
            type="button"
            disabled={submitting || loading}
            onClick={() => {
              void handleGoogle();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#DBDBDB] bg-white px-4 py-2.5 text-sm font-semibold text-zinc-800 transition hover:bg-zinc-50 disabled:opacity-60 dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
                />
              </svg>
            )}
            Continuar com Google
          </button>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-[#DBDBDB] dark:bg-[#262626]" />
            <span className="text-[11px] font-medium uppercase text-zinc-400">
              ou com e-mail
            </span>
            <div className="h-px flex-1 bg-[#DBDBDB] dark:bg-[#262626]" />
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-3">
            {mode === 'register' ? (
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Nome ou Loja
                </span>
                <div className="relative">
                  <UserIcon className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: Padaria Central"
                    className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
                  />
                </div>
              </label>
            ) : null}

            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                E-mail
              </span>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@exemplo.com"
                  className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Senha
              </span>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
                />
              </div>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-ig-gradient px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              {mode === 'login' ? 'Entrar' : 'Criar conta gratuita'}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-zinc-500 dark:text-zinc-400">
            {mode === 'login' ? (
              <>
                Ainda não tem conta?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className="font-semibold text-[#E1306C] hover:underline"
                >
                  Criar conta
                </button>
              </>
            ) : (
              <>
                Já tem cadastro?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className="font-semibold text-[#E1306C] hover:underline"
                >
                  Entrar
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </AppShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <div className="flex min-h-[60vh] items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-[#E1306C]" />
          </div>
        </AppShell>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
