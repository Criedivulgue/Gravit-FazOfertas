'use client';

import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '@/hooks/usePWAInstall';

export function PWAInstallBanner() {
  const { isInstallable, isIOS, canShowBanner, promptInstall, dismissBanner } =
    usePWAInstall();

  if (!canShowBanner) {
    return null;
  }

  return (
    <div className="fixed inset-x-0 bottom-20 z-40 mx-auto max-w-lg px-3 sm:bottom-4">
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#DBDBDB] bg-white/95 p-3 shadow-lg backdrop-blur dark:border-[#262626] dark:bg-zinc-900/95">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ig-gradient text-sm font-bold text-white">
            FO
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">
              Instale o app FazOfertas
            </p>
            {isIOS && !isInstallable ? (
              <p className="flex items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400">
                Toque em <Share className="inline h-3.5 w-3.5" /> e em{' '}
                <strong className="font-medium">Adicionar à Tela de Início</strong>
              </p>
            ) : (
              <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                Acesse ofertas da sua cidade com 1 toque
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isInstallable && (
            <button
              type="button"
              onClick={() => {
                void promptInstall();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-ig-gradient px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90"
            >
              <Download className="h-3.5 w-3.5" />
              Instalar
            </button>
          )}
          <button
            type="button"
            aria-label="Dispensar aviso de instalação"
            onClick={dismissBanner}
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
