'use server';

import { revalidatePath } from 'next/cache';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { z } from 'zod';
import { adminAuth, adminDb } from '@/lib/firebase/admin-sdk';
import { evaluateAndSyncUserSubscription } from '@/lib/billing/subscription';
import { resolveGeographicCity } from '@/lib/city-resolution';
import {
  MAX_ACTIVE_OFFERS,
  OFFER_TTL_MS,
} from '@/lib/offers/constants';
import { normalizeOfferCategoryLabel } from '@/lib/offers/categories';
import { serializeOfferDoc } from '@/lib/offers/serialize';
import { normalizeBrazilWhatsapp } from '@/lib/utils';
import type { SerializedOffer } from '@/types';

const OfferPayloadSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'O título deve ter pelo menos 3 caracteres.')
    .max(80, 'O título deve ter no máximo 80 caracteres.'),
  description: z
    .string()
    .trim()
    .min(5, 'A descrição deve ter pelo menos 5 caracteres.')
    .max(300, 'A descrição deve ter no máximo 300 caracteres.'),
  deliveryMode: z
    .enum(['frete_gratis', 'pegar_na_loja', 'a_combinar'])
    .optional(),
  returnPolicy: z
    .enum(['sete_dias', 'na_loja', 'a_combinar', 'nao_aplica'])
    .optional(),
  price: z.coerce
    .number()
    .positive('Informe um preço promocional maior que zero.')
    .max(9999999),
  originalPrice: z.coerce.number().nonnegative().max(9999999).optional(),
  category: z.string().trim().min(2, 'Selecione uma categoria.').max(50),
  tags: z.array(z.string().trim().max(30)).max(12).default([]),
  imageUrl: z.string().trim().url('A imagem da oferta é obrigatória.'),
  citySlug: z.string().trim().min(2, 'Selecione a cidade da oferta.'),
  ownerWhatsapp: z
    .string()
    .trim()
    .min(10, 'Informe um WhatsApp válido com DDD.')
    .max(20),
  ownerName: z.string().trim().max(60).optional(),
});

export type OfferFormInput = z.infer<typeof OfferPayloadSchema>;

function revalidateOfferPaths(
  offerId: string,
  citySlug?: string,
  previousCitySlug?: string
): void {
  revalidatePath('/');
  revalidatePath('/sitemap.xml');
  revalidatePath(`/oferta/${offerId}`);
  if (citySlug) {
    revalidatePath(`/cidade/${citySlug}`);
  }
  if (previousCitySlug && previousCitySlug !== citySlug) {
    revalidatePath(`/cidade/${previousCitySlug}`);
  }
}

function buildSearchTags(
  title: string,
  category: string,
  city: string,
  explicitTags: string[]
): string[] {
  const baseWords = `${title} ${category} ${city}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);

  const normalizedExplicit = explicitTags
    .map((tag) =>
      tag
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim()
    )
    .filter((tag) => tag.length >= 2);

  return Array.from(new Set([...normalizedExplicit, ...baseWords])).slice(0, 15);
}

export async function createOffer(
  idToken: string,
  rawInput: OfferFormInput
): Promise<
  | { ok: true; offer: SerializedOffer; pioneerBonusCredits?: number }
  | { ok: false; error: string }
> {
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const parsed = OfferPayloadSchema.safeParse(rawInput);

    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? 'Dados da oferta inválidos.',
      };
    }

    const data = parsed.data;
    if (data.originalPrice && data.originalPrice <= data.price) {
      return {
        ok: false,
        error: 'O preço anterior deve ser maior que o preço promocional.',
      };
    }

    const whatsappDigits = normalizeBrazilWhatsapp(data.ownerWhatsapp);
    if (whatsappDigits.length < 12 || whatsappDigits.length > 13) {
      return {
        ok: false,
        error: 'Informe um número de WhatsApp válido com DDD (ex: 81999999999).',
      };
    }

    const cityResolution = resolveGeographicCity(data.citySlug);
    if (!cityResolution.city) {
      return {
        ok: false,
        error: 'Selecione um município brasileiro válido na lista.',
      };
    }

    // 1. Validar assinatura no Firebase Admin (ativa ou em carência de até 10 dias)
    const profile = await evaluateAndSyncUserSubscription({
      uid: decoded.uid,
      email: decoded.email,
      displayName: decoded.name,
      photoURL: decoded.picture,
    });

    if (
      profile.subscription.status !== 'active' &&
      profile.subscription.status !== 'grace_period'
    ) {
      return {
        ok: false,
        error:
          profile.subscription.status === 'blocked'
            ? 'Sua assinatura atrasou mais de 10 dias e está bloqueada. Regularize R$ 30,00 na sua conta para voltar a publicar.'
            : 'Ative sua assinatura mensal de R$ 30,00 na sua conta para publicar ofertas.',
      };
    }

    // 2. Validar limite estrito de 10 ofertas ativas não expiradas
    const nowTs = Timestamp.now();
    const activeOffersSnap = await adminDb
      .collection('offers')
      .where('ownerId', '==', decoded.uid)
      .where('status', '==', 'active')
      .where('expiresAt', '>', nowTs)
      .get();

    if (activeOffersSnap.size >= MAX_ACTIVE_OFFERS) {
      return {
        ok: false,
        error:
          'Você já atingiu o limite máximo de 10 ofertas ativas simultâneas. Aguarde uma expirar ou exclua uma oferta antiga.',
      };
    }

    // 3. Criar oferta com expiração exata de 40 dias
    const nowMs = Date.now();
    const createdAt = Timestamp.fromMillis(nowMs);
    const expiresAt = Timestamp.fromMillis(nowMs + OFFER_TTL_MS);
    const city = cityResolution.city;
    const ownerName = data.ownerName?.trim() || profile.displayName || 'Anunciante';
    const normalizedCategory = normalizeOfferCategoryLabel(data.category);
    const resolvedDeliveryMode =
      data.deliveryMode ?? profile.deliveryMode ?? 'a_combinar';
    const resolvedReturnPolicy =
      data.returnPolicy ?? profile.returnPolicy ?? 'a_combinar';

    const docRef = adminDb.collection('offers').doc();
    const offerRecord = {
      ownerId: decoded.uid,
      ownerName,
      ...(profile.photoURL ? { ownerAvatarUrl: profile.photoURL } : {}),
      ownerWhatsapp: whatsappDigits,
      title: data.title,
      description: data.description,
      deliveryMode: resolvedDeliveryMode,
      returnPolicy: resolvedReturnPolicy,
      price: Number(data.price.toFixed(2)),
      ...(data.originalPrice && data.originalPrice > data.price
        ? { originalPrice: Number(data.originalPrice.toFixed(2)) }
        : {}),
      category: normalizedCategory,
      tags: buildSearchTags(data.title, normalizedCategory, city.city, data.tags),
      imageUrl: data.imageUrl,
      city: city.city,
      state: city.uf,
      citySlug: city.canonicalSlug,
      status: 'active' as const,
      isOwnerBlocked: false,
      createdAt,
      expiresAt,
    };

    await docRef.set(offerRecord);

    // Bônus de pioneiro: +10 Créditos IA para o primeiro lojista a publicar na cidade
    let pioneerBonusCredits = 0;
    try {
      const existingCityOfferSnap = await adminDb
        .collection('offers')
        .where('citySlug', '==', city.canonicalSlug)
        .where('status', '==', 'active')
        .where('expiresAt', '>', nowTs)
        .limit(2)
        .get();

      const hasOtherActiveInCity = existingCityOfferSnap.docs.some(
        (d) => d.id !== docRef.id
      );

      if (!hasOtherActiveInCity) {
        await adminDb
          .collection('cityPioneers')
          .doc(city.canonicalSlug)
          .create({
            citySlug: city.canonicalSlug,
            city: city.city,
            state: city.uf,
            pioneerUid: decoded.uid,
            firstOfferId: docRef.id,
            creditsGranted: 10,
            createdAt: createdAt,
          });
        pioneerBonusCredits = 10;
      }
    } catch {
      // Já existe pioneiro registrado para esta cidade ou erro não-crítico
    }

    // Salva cidade/whatsapp padrão no perfil (e bônus IA se pioneiro)
    await adminDb
      .collection('users')
      .doc(decoded.uid)
      .set(
        {
          whatsapp: whatsappDigits,
          city: city.city,
          state: city.uf,
          citySlug: city.canonicalSlug,
          ...(pioneerBonusCredits > 0
            ? { aiCredits: FieldValue.increment(pioneerBonusCredits) }
            : {}),
          updatedAt: createdAt,
        },
        { merge: true }
      );

    revalidateOfferPaths(docRef.id, city.canonicalSlug);

    return {
      ok: true,
      offer: serializeOfferDoc(docRef.id, offerRecord),
      ...(pioneerBonusCredits > 0 ? { pioneerBonusCredits } : {}),
    };
  } catch (error) {
    console.error('[actions/offers] createOffer erro:', error);
    return {
      ok: false,
      error: 'Erro ao publicar oferta. Tente novamente.',
    };
  }
}

export async function updateOffer(
  idToken: string,
  offerId: string,
  rawInput: OfferFormInput
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const parsed = OfferPayloadSchema.safeParse(rawInput);

    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? 'Dados inválidos.',
      };
    }

    const offerRef = adminDb.collection('offers').doc(offerId);
    const snap = await offerRef.get();
    if (!snap.exists) {
      return { ok: false, error: 'Oferta não encontrada.' };
    }

    const existing = snap.data() as Record<string, unknown>;
    if (existing.ownerId !== decoded.uid) {
      return { ok: false, error: 'Você não tem permissão para editar esta oferta.' };
    }

    const data = parsed.data;
    if (data.originalPrice && data.originalPrice <= data.price) {
      return {
        ok: false,
        error: 'O preço anterior deve ser maior que o preço promocional.',
      };
    }

    const whatsappDigits = normalizeBrazilWhatsapp(data.ownerWhatsapp);
    if (whatsappDigits.length < 12 || whatsappDigits.length > 13) {
      return {
        ok: false,
        error: 'Informe um WhatsApp válido com DDD.',
      };
    }

    const cityResolution = resolveGeographicCity(data.citySlug);
    if (!cityResolution.city) {
      return {
        ok: false,
        error: 'Município inválido.',
      };
    }

    const city = cityResolution.city;
    const normalizedCategory = normalizeOfferCategoryLabel(data.category);

    await offerRef.update({
      title: data.title,
      description: data.description,
      deliveryMode: data.deliveryMode ?? 'a_combinar',
      returnPolicy: data.returnPolicy ?? 'a_combinar',
      price: Number(data.price.toFixed(2)),
      originalPrice:
        data.originalPrice && data.originalPrice > data.price
          ? Number(data.originalPrice.toFixed(2))
          : null,
      category: normalizedCategory,
      tags: buildSearchTags(data.title, normalizedCategory, city.city, data.tags),
      imageUrl: data.imageUrl,
      ownerWhatsapp: whatsappDigits,
      ...(data.ownerName?.trim() ? { ownerName: data.ownerName.trim() } : {}),
      city: city.city,
      state: city.uf,
      citySlug: city.canonicalSlug,
    });

    revalidateOfferPaths(
      offerId,
      city.canonicalSlug,
      typeof existing.citySlug === 'string' ? existing.citySlug : undefined
    );

    return { ok: true };
  } catch (error) {
    console.error('[actions/offers] updateOffer erro:', error);
    return { ok: false, error: 'Erro ao atualizar a oferta.' };
  }
}

export async function renewOffer(
  idToken: string,
  offerId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const offerRef = adminDb.collection('offers').doc(offerId);
    const snap = await offerRef.get();

    if (!snap.exists) {
      return { ok: false, error: 'Oferta não encontrada.' };
    }

    const existing = snap.data() as Record<string, unknown>;
    if (existing.ownerId !== decoded.uid) {
      return { ok: false, error: 'Sem permissão para renovar esta oferta.' };
    }

    const profile = await evaluateAndSyncUserSubscription({
      uid: decoded.uid,
      email: decoded.email,
      displayName: decoded.name,
      photoURL: decoded.picture,
    });

    if (
      profile.subscription.status !== 'active' &&
      profile.subscription.status !== 'grace_period'
    ) {
      return {
        ok: false,
        error: 'Renove sua assinatura de R$ 30,00 antes de reativar ofertas.',
      };
    }

    const nowTs = Timestamp.now();
    const isCurrentlyActive =
      existing.status === 'active' &&
      typeof (existing.expiresAt as Timestamp)?.toMillis === 'function' &&
      (existing.expiresAt as Timestamp).toMillis() > Date.now();

    if (!isCurrentlyActive) {
      const activeSnap = await adminDb
        .collection('offers')
        .where('ownerId', '==', decoded.uid)
        .where('status', '==', 'active')
        .where('expiresAt', '>', nowTs)
        .get();

      if (activeSnap.size >= MAX_ACTIVE_OFFERS) {
        return {
          ok: false,
          error:
            'Você já possui 10 ofertas ativas. Exclua uma oferta antes de reativar esta.',
        };
      }
    }

    const newExpiresAt = Timestamp.fromMillis(Date.now() + OFFER_TTL_MS);
    await offerRef.update({
      status: 'active',
      isOwnerBlocked: false,
      expiresAt: newExpiresAt,
    });

    revalidateOfferPaths(
      offerId,
      typeof existing.citySlug === 'string' ? existing.citySlug : undefined
    );

    return { ok: true };
  } catch (error) {
    console.error('[actions/offers] renewOffer erro:', error);
    return { ok: false, error: 'Erro ao renovar oferta por +40 dias.' };
  }
}

export async function deleteOffer(
  idToken: string,
  offerId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const offerRef = adminDb.collection('offers').doc(offerId);
    const snap = await offerRef.get();

    if (!snap.exists) {
      return { ok: false, error: 'Oferta não encontrada.' };
    }

    const existing = snap.data() as Record<string, unknown>;
    if (existing.ownerId !== decoded.uid) {
      return { ok: false, error: 'Sem permissão para excluir esta oferta.' };
    }

    await offerRef.delete();

    revalidateOfferPaths(
      offerId,
      typeof existing.citySlug === 'string' ? existing.citySlug : undefined
    );

    return { ok: true };
  } catch (error) {
    console.error('[actions/offers] deleteOffer erro:', error);
    return { ok: false, error: 'Erro ao excluir oferta.' };
  }
}
