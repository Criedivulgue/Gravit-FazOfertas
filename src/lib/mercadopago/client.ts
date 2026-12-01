import { MercadoPagoConfig, Payment, Preference } from 'mercadopago';
import { ensureProxyDispatcher } from '@/lib/network/proxy';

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
