import type { Timestamp } from 'firebase-admin/firestore';
import { findOfferCategoryDefinition } from '@/lib/offers/categories';
import {
  isValidDeliveryMode,
  isValidReturnPolicy,
  type DeliveryMode,
  type ReturnPolicy,
} from '@/lib/offers/constants';
import type {
  AdminMessageTargetType,
  AdminMessageType,
  OfferStatus,
  SerializedAdminMessage,
  SerializedOffer,
  SubscriptionStatus,
} from '@/types';

export interface SerializedSubscription {
  status: SubscriptionStatus;
  planPrice: 30;
  lastPaymentId?: string;
  lastPaidAtMs?: number;
  currentPeriodEndMs?: number;
  gracePeriodEndsAtMs?: number;
  daysOverdue: number;
  graceDaysRemaining: number;
  activeDaysRemaining: number;
}

export interface SerializedAiQuota {
  dailyLimit: number;
  dailyUsed: number;
  dailyRemaining: number;
  paidCredits: number;
  totalAvailable: number;
  dateKey: string;
}

export interface SerializedUserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  whatsapp?: string;
  city?: string;
  state?: string;
  citySlug?: string;
  deliveryMode?: DeliveryMode;
  returnPolicy?: ReturnPolicy;
  affiliateSlug?: string;
  affiliateMattWord?: string;
  affiliateMattTool?: string;
  isSuperAdmin?: boolean;
  subscription: SerializedSubscription;
  aiQuota: SerializedAiQuota;
}

export function timestampToMs(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'number') return value;
  if (value instanceof Date) return value.getTime();
  if (typeof (value as Timestamp).toMillis === 'function') {
    return (value as Timestamp).toMillis();
  }
  const maybe = value as { seconds?: number; _seconds?: number };
  const secs = maybe.seconds ?? maybe._seconds;
  if (typeof secs === 'number') {
    return secs * 1000;
  }
  return 0;
}

export function getOfferDaysRemaining(expiresAtMs: number): number {
  const diff = expiresAtMs - Date.now();
  if (diff <= 0) return 0;
  return Math.ceil(diff / (24 * 60 * 60 * 1000));
}

export function serializeOfferDoc(
  id: string,
  data: Record<string, unknown>
): SerializedOffer {
  const createdAtMs = timestampToMs(data.createdAt);
  const expiresAtMs = timestampToMs(data.expiresAt);
  const rawStatus = (data.status as OfferStatus) ?? 'active';
  const effectiveStatus: OfferStatus =
    rawStatus === 'active' && expiresAtMs > 0 && expiresAtMs <= Date.now()
      ? 'expired'
      : rawStatus;

  const rawCategory = String(data.category ?? '').trim();
  const normalizedCategory =
    findOfferCategoryDefinition(rawCategory)?.label ?? (rawCategory || 'Outros');
  const deliveryMode = isValidDeliveryMode(data.deliveryMode)
    ? data.deliveryMode
    : undefined;
  const returnPolicy = isValidReturnPolicy(data.returnPolicy)
    ? data.returnPolicy
    : undefined;

  return {
    id,
    ownerId: String(data.ownerId ?? ''),
    ownerName: String(data.ownerName ?? 'Anunciante'),
    ownerAvatarUrl:
      typeof data.ownerAvatarUrl === 'string' && data.ownerAvatarUrl
        ? data.ownerAvatarUrl
        : undefined,
    ownerWhatsapp: String(data.ownerWhatsapp ?? ''),
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    ...(deliveryMode ? { deliveryMode } : {}),
    ...(returnPolicy ? { returnPolicy } : {}),
    price: Number(data.price ?? 0),
    originalPrice:
      typeof data.originalPrice === 'number' && data.originalPrice > 0
        ? data.originalPrice
        : undefined,
    category: normalizedCategory,
    tags: Array.isArray(data.tags)
      ? data.tags.map((tag) => String(tag)).filter(Boolean)
      : [],
    imageUrl: String(data.imageUrl ?? ''),
    city: String(data.city ?? ''),
    state: String(data.state ?? ''),
    citySlug: String(data.citySlug ?? ''),
    status: effectiveStatus,
    isOwnerBlocked: Boolean(data.isOwnerBlocked),
    createdAtMs,
    expiresAtMs,
  };
}

export function serializeAdminMessageDoc(
  id: string,
  data: Record<string, unknown>,
  viewerUid?: string
): SerializedAdminMessage {
  const readBy = Array.isArray(data.readBy)
    ? data.readBy.map((u) => String(u))
    : [];

  return {
    id,
    title: String(data.title ?? ''),
    body: String(data.body ?? ''),
    type: ((data.type as AdminMessageType) ?? 'info'),
    targetType: ((data.targetType as AdminMessageTargetType) ?? 'all'),
    targetUserId:
      typeof data.targetUserId === 'string' && data.targetUserId
        ? data.targetUserId
        : undefined,
    targetUserEmail:
      typeof data.targetUserEmail === 'string' && data.targetUserEmail
        ? data.targetUserEmail
        : undefined,
    targetUserName:
      typeof data.targetUserName === 'string' && data.targetUserName
        ? data.targetUserName
        : undefined,
    senderEmail: String(data.senderEmail ?? 'fazofertas@gmail.com'),
    isRead: viewerUid ? readBy.includes(viewerUid) : false,
    readCount: readBy.length,
    createdAtMs: timestampToMs(data.createdAt),
  };
}
