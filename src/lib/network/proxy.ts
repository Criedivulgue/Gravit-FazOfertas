import { ProxyAgent, setGlobalDispatcher } from 'undici';

const globalForProxy = globalThis as typeof globalThis & {
  __fazofertasProxyConfigured?: boolean;
};

/**
 * Configura ProxyAgent global do undici quando https_proxy/HTTPS_PROXY
 * estiver ativo no container do Firebase App Hosting (evita timeouts externos).
 */
export function ensureProxyDispatcher(): void {
  if (globalForProxy.__fazofertasProxyConfigured) return;

  const proxyUrl = process.env.https_proxy || process.env.HTTPS_PROXY;
  if (proxyUrl) {
    setGlobalDispatcher(new ProxyAgent(proxyUrl));
  }
  globalForProxy.__fazofertasProxyConfigured = true;
}
