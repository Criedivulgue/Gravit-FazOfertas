import { MercadoPagoConfig, Payment, Preference } from 'mercadopago';
import { ProxyAgent, setGlobalDispatcher } from 'undici';

const globalForProxy = globalThis as typeof globalThis & {
  __fazofertasProxyConfigured?: boolean;
};

function ensureProxyDispatcher() {
  if (globalForProxy.__fazofertasProxyConfigured) return;

  const proxyUrl = process.env.https_proxy || process.env.HTTPS_PROXY;
  if (proxyUrl) {
    setGlobalDispatcher(new ProxyAgent(proxyUrl));
  }
  globalForProxy.__fazofertasProxyConfigured = true;
}

export function getMercadoPagoClient(): MercadoPagoConfig {
  ensureProxyDispatcher();

  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!accessToken) {
    throw new Error(
      'MERCADOPAGO_ACCESS_TOKEN não configurado nas variáveis de ambiente.'
    );
  }

  return new MercadoPagoConfig({
    accessToken,
    options: {
      timeout: 15000,
    },
  });
}

export { Payment, Preference };
