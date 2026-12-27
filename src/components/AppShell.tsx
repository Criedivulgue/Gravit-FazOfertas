'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Coins,
  Download,
  Flame,
  Home,
  MapPin,
  Moon,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { useAuth } from '@/context/AuthContext';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { cn } from '@/lib/utils';

export function AppShell({
  children,
  cityLabel,
}: {
  children: React.ReactNode;
  cityLabel?: string;
}) {
  const pathname = usePathname();
  const [activeTab, setActiveTab] = useState<string | null>(null);
  const { user } = useAuth();
  const { isInstallable, promptInstall } = usePWAInstall();
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncTab = () => {
      const params = new URLSearchParams(window.location.search);
      setActiveTab(params.get('aba'));
    };
    syncTab();
    window.addEventListener('popstate', syncTab);
    return () => {
      window.removeEventListener('popstate', syncTab);
    };
  }, [pathname]);

  function handleTabSelect(nextTab: string | null) {
    setActiveTab(nextTab);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('fazofertas:tabchange', { detail: nextTab })
      );
    }
  }

  function toggleTheme() {
    const nextDark = !isDark;
    setIsDark(nextDark);
    document.documentElement.classList.toggle('dark', nextDark);
    try {
      localStorage.setItem('fazofertas-theme', nextDark ? 'dark' : 'light');
    } catch {
      // Ignora indisponibilidade de storage
    }
  }

  return (
    <div className="min-h-screen bg-[#F0F1F4] pb-20 dark:bg-[#0F241C]">
      {/* Barra superior minimalista estilo Instagram */}
      <header className="sticky top-0 z-30 border-b border-[#DBDBDB] bg-white/95 backdrop-blur dark:border-[#262626] dark:bg-[#0F241C]/95">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <Link
            href="/"
            onClick={() => handleTabSelect(null)}
            className="flex items-center gap-2"
          >
            <BrandLogo size={32} className="h-8 w-8 rounded-xl" />
            <div className="leading-tight">
              <span className="block text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                FazOfertas
              </span>
              {cityLabel ? (
                <span className="block text-[11px] font-medium text-[#E1306C]">
                  {cityLabel}
                </span>
              ) : null}
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
              title={isDark ? 'Tema claro suave' : 'Instagram Dark'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#DBDBDB] text-zinc-700 transition hover:bg-zinc-100 dark:border-[#262626] dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              {isDark ? (
                <Sun className="h-3.5 w-3.5 text-amber-400" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-zinc-700" />
              )}
            </button>

            {isInstallable ? (
              <button
                type="button"
                onClick={() => {
                  void promptInstall();
                }}
                className="inline-flex items-center gap-1 rounded-full border border-[#DBDBDB] px-2.5 py-1 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-[#262626] dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <Download className="h-3.5 w-3.5 text-[#E1306C]" />
                App
              </button>
            ) : null}

            <Link
              href="/como-funciona"
              className="inline-flex items-center gap-1 rounded-full border border-amber-400/70 bg-[#FFE600]/15 px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-[#FFE600]/25 dark:border-[#FFE600]/40 dark:bg-[#FFE600]/10 dark:text-[#FFE600]"
            >
              Vender
            </Link>

            <Link
              href={user ? '/account' : '/login'}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
                user
                  ? 'border border-[#DBDBDB] bg-white text-zinc-900 hover:bg-zinc-50 dark:border-[#262626] dark:bg-zinc-900 dark:text-zinc-100'
                  : 'bg-ig-gradient text-white shadow-sm hover:opacity-90'
              )}
            >
              <UserIcon className="h-3.5 w-3.5" />
              {user ? 'Minha Conta' : 'Entrar'}
            </Link>
          </div>
        </div>
      </header>

      {/* Conteúdo centralizado responsivo (1 col celular, até 3 cols desktop) */}
      <main className="mx-auto max-w-6xl">{children}</main>

      {/* Barra inferior fixa estilo Instagram */}
      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#DBDBDB] bg-white/95 backdrop-blur dark:border-[#262626] dark:bg-[#0F241C]/95"
      >
        <div className="mx-auto grid h-14 max-w-lg grid-cols-5 items-center">
          <Link
            href="/"
            onClick={() => handleTabSelect(null)}
            className={cn(
              'flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition',
              pathname === '/' && !activeTab
                ? 'text-[#E1306C]'
                : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            )}
          >
            <Home className="h-5 w-5" />
            <span>Home</span>
          </Link>

          <Link
            href="/?aba=cidade#buscar"
            onClick={() => handleTabSelect('cidade')}
            className={cn(
              'flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition',
              (pathname === '/' && activeTab === 'cidade') ||
                pathname.startsWith('/cidade')
                ? 'text-[#E1306C]'
                : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            )}
          >
            <MapPin className="h-5 w-5" />
            <span>Na Cidade</span>
          </Link>

          <Link
            href="/?aba=ml#vitrine-ml"
            onClick={() => handleTabSelect('ml')}
            className={cn(
              'flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition',
              pathname === '/' && activeTab === 'ml'
                ? 'text-[#E1306C]'
                : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            )}
          >
            <Flame
              className={cn(
                'h-5 w-5',
                pathname === '/' && activeTab === 'ml'
                  ? 'text-[#E1306C]'
                  : 'text-[#FFE600]'
              )}
            />
            <span>Destaques ML</span>
          </Link>

          <Link
            href="/como-funciona"
            className={cn(
              'flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition',
              pathname === '/como-funciona'
                ? 'text-[#E1306C]'
                : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            )}
          >
            <Coins className="h-5 w-5" />
            <span>Afilie-se</span>
          </Link>

          <Link
            href="/account"
            className={cn(
              'flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition',
              pathname === '/account' || pathname === '/login' || pathname === '/admin'
                ? 'text-[#E1306C]'
                : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            )}
          >
            <UserIcon className="h-5 w-5" />
            <span>Conta</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
