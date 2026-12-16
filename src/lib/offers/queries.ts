import { Timestamp } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase/admin-sdk';
import { serializeOfferDoc } from '@/lib/offers/serialize';
import type { SerializedOffer } from '@/types';

/**
 * Busca ofertas públicas ativas no Firestore aplicando sempre a trava tripla:
 * status == 'active', isOwnerBlocked == false e expiresAt > Timestamp.now().
 */
export async function getActiveFeedOffers(params?: {
  citySlug?: string;
  limit?: number;
}): Promise<SerializedOffer[]> {
  const limit = params?.limit ?? 40;
  const nowTs = Timestamp.now();

  try {
    let query = adminDb
      .collection('offers')
      .where('status', '==', 'active')
      .where('isOwnerBlocked', '==', false)
      .where('expiresAt', '>', nowTs);

    if (params?.citySlug) {
      query = query.where('citySlug', '==', params.citySlug);
    }

    const snap = await query.orderBy('expiresAt', 'desc').limit(limit).get();

    const nowMs = Date.now();
    const results = snap.docs
      .map((docSnap) =>
        serializeOfferDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
      )
      .filter(
        (offer) =>
          offer.status === 'active' &&
          !offer.isOwnerBlocked &&
          offer.expiresAtMs > nowMs
      );

    // Ordenar feed estilo Instagram pelas ofertas mais recentes primeiro
    results.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return results;
  } catch (error) {
    console.warn('[offers/queries] Falha ao consultar ofertas ativas:', error);
    return [];
  }
}

/**
 * Busca uma única oferta pública aplicando a mesma trava tripla:
 * status == 'active', isOwnerBlocked == false e expiresAt > now.
 */
export async function getActiveOfferById(
  offerId: string
): Promise<SerializedOffer | null> {
  const cleanId = offerId.trim();
  if (!cleanId) return null;

  try {
    const docSnap = await adminDb.collection('offers').doc(cleanId).get();
    if (!docSnap.exists) {
      return null;
    }

    const offer = serializeOfferDoc(
      docSnap.id,
      docSnap.data() as Record<string, unknown>
    );

    if (
      offer.status !== 'active' ||
      offer.isOwnerBlocked ||
      offer.expiresAtMs <= Date.now()
    ) {
      return null;
    }

    return offer;
  } catch (error) {
    console.warn('[offers/queries] Falha ao consultar oferta por ID:', error);
    return null;
  }
}
