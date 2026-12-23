import type { Timestamp } from 'firebase/firestore';
import type { DeliveryMode, ReturnPolicy } from '@/lib/offers/constants';

export type SubscriptionStatus =
  | 'active'
  | 'grace_period'
  | 'blocked'
  | 'none';

export interface UserSubscription {
  status: SubscriptionStatus;
  planPrice: 30;
  lastPaymentId?: string;
  lastPaidAt?: Timestamp;
  currentPeriodEnd?: Timestamp; // Vencimento mensal (+30 dias após pagamento)
  gracePeriodEndsAt?: Timestamp; // currentPeriodEnd + 10 dias (após isso: blocked)
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  whatsapp?: string;
  city?: string;
  state?: string; // UF (ex: 'PE', 'SP')
  citySlug?: string; // ex: 'recife'
  deliveryMode?: DeliveryMode;
  returnPolicy?: ReturnPolicy;
  affiliateSlug?: string;
  affiliateMattWord?: string;
  affiliateMattTool?: string;
  subscription: UserSubscription;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type OfferStatus = 'active' | 'expired' | 'paused_by_billing';

export interface Offer {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerAvatarUrl?: string;
  ownerWhatsapp: string;
  title: string; // máx 80 chars
  description: string; // máx 300 chars
  deliveryMode?: DeliveryMode;
  returnPolicy?: ReturnPolicy;
  price: number; // em BRL
  originalPrice?: number; // para exibir "De R$ X por R$ Y"
  category: string;
  tags: string[]; // geradas automaticamente / informadas para Busca Inteligente
  imageUrl: string;
  city: string;
  state: string;
  citySlug: string;
  status: OfferStatus;
  isOwnerBlocked: boolean; // espelho rápido para filtrar na Home sem joins
  createdAt: Timestamp;
  expiresAt: Timestamp; // OBRIGATÓRIO: createdAt + 40 dias exatos
}

/**
 * Versão serializada (JSON-safe) de Offer para passagem entre Server e Client Components.
 */
export interface SerializedOffer
  extends Omit<Offer, 'createdAt' | 'expiresAt'> {
  createdAtMs: number;
  expiresAtMs: number;
}

export type AdminMessageType = 'info' | 'warning' | 'billing';
export type AdminMessageTargetType = 'all' | 'user';

export interface SerializedAdminMessage {
  id: string;
  title: string;
  body: string;
  type: AdminMessageType;
  targetType: AdminMessageTargetType;
  targetUserId?: string;
  targetUserEmail?: string;
  targetUserName?: string;
  senderEmail: string;
  isRead: boolean;
  readCount: number;
  createdAtMs: number;
}

export interface ExternalOffer {
  id: string;
  source: 'mercadolivre';
  title: string;
  category?: string;
  price: number | null;
  originalPrice: number | null;
  discountPercentage: number | null;
  freeShipping: boolean;
  imageUrl: string;
  permalink: string;
  condition: 'new' | 'used' | string;
  installmentsText?: string;
  isBestSeller?: boolean;
  isCurated?: boolean;
}
