export {
  OFFER_CATEGORIES,
  type OfferCategory,
} from '@/lib/offers/categories';

export const MAX_ACTIVE_OFFERS = 10;
export const OFFER_TTL_DAYS = 40;
export const OFFER_TTL_MS = OFFER_TTL_DAYS * 24 * 60 * 60 * 1000;

export const DELIVERY_MODES = [
  { value: 'frete_gratis', label: 'Frete Grátis' },
  { value: 'pegar_na_loja', label: 'Pegar na loja' },
  { value: 'a_combinar', label: 'A Combinar' },
] as const;

export type DeliveryMode = (typeof DELIVERY_MODES)[number]['value'];

export const RETURN_POLICIES = [
  { value: 'sete_dias', label: 'Troca em até 7 dias' },
  { value: 'na_loja', label: 'Troca na loja' },
  { value: 'a_combinar', label: 'Troca a combinar' },
  { value: 'nao_aplica', label: 'Não se aplica (Serviço)' },
] as const;

export type ReturnPolicy = (typeof RETURN_POLICIES)[number]['value'];

export function isValidDeliveryMode(value: unknown): value is DeliveryMode {
  return DELIVERY_MODES.some((item) => item.value === value);
}

export function isValidReturnPolicy(value: unknown): value is ReturnPolicy {
  return RETURN_POLICIES.some((item) => item.value === value);
}

export function getDeliveryModeLabel(mode?: DeliveryMode | null): string {
  return (
    DELIVERY_MODES.find((item) => item.value === mode)?.label ?? 'A Combinar'
  );
}

export function getReturnPolicyLabel(policy?: ReturnPolicy | null): string {
  return (
    RETURN_POLICIES.find((item) => item.value === policy)?.label ??
    'Troca a combinar'
  );
}

export const SUBSCRIPTION_PRICE_BRL = 30;
export const BILLING_PERIOD_DAYS = 30;
export const BILLING_PERIOD_MS = BILLING_PERIOD_DAYS * 24 * 60 * 60 * 1000;
export const GRACE_PERIOD_DAYS = 10;
export const GRACE_PERIOD_MS = GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000;

export const AI_DAILY_FREE_LIMIT = 3;
export const AI_CREDITS_PACK_PRICE_BRL = 30;
export const AI_CREDITS_PACK_AMOUNT = 100;
