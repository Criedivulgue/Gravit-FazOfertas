export const MAX_ACTIVE_OFFERS = 10;
export const OFFER_TTL_DAYS = 40;
export const OFFER_TTL_MS = OFFER_TTL_DAYS * 24 * 60 * 60 * 1000;

export const SUBSCRIPTION_PRICE_BRL = 30;
export const BILLING_PERIOD_DAYS = 30;
export const BILLING_PERIOD_MS = BILLING_PERIOD_DAYS * 24 * 60 * 60 * 1000;
export const GRACE_PERIOD_DAYS = 10;
export const GRACE_PERIOD_MS = GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000;

export const AI_DAILY_FREE_LIMIT = 3;
export const AI_CREDITS_PACK_PRICE_BRL = 30;
export const AI_CREDITS_PACK_AMOUNT = 100;

export const OFFER_CATEGORIES = [
  'Alimentação',
  'Mercado e Bebidas',
  'Moda e Acessórios',
  'Eletrônicos',
  'Casa e Decoração',
  'Beleza e Saúde',
  'Serviços',
  'Pets',
  'Lazer e Eventos',
  'Outros',
] as const;

export type OfferCategory = (typeof OFFER_CATEGORIES)[number];
