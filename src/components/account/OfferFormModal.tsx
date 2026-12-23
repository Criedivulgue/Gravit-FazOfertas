'use client';

import { useEffect, useState } from 'react';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { CityAutocomplete } from '@/components/CityAutocomplete';
import { createOffer, updateOffer } from '@/app/actions/offers';
import { storage } from '@/lib/firebase/client';
import { optimizeImage } from '@/lib/image-optimize';
import {
  DELIVERY_MODES,
  OFFER_CATEGORIES,
  RETURN_POLICIES,
  type DeliveryMode,
  type ReturnPolicy,
} from '@/lib/offers/constants';
import { normalizeOfferCategoryLabel } from '@/lib/offers/categories';
import { formatBRL, getDiscountPercentage } from '@/lib/utils';
import type { SerializedOffer } from '@/types';

interface OfferFormModalProps {
  open: boolean;
  uid: string;
  getIdToken: () => Promise<string | null>;
  initialOffer: SerializedOffer | null;
  defaultCitySlug?: string;
  defaultWhatsapp?: string;
  defaultOwnerName?: string;
  defaultDeliveryMode?: DeliveryMode;
  defaultReturnPolicy?: ReturnPolicy;
  onClose: () => void;
  onSaved: (meta?: { pioneerBonusCredits?: number }) => Promise<void>;
}

export function OfferFormModal({
  open,
  uid,
  getIdToken,
  initialOffer,
  defaultCitySlug = '',
  defaultWhatsapp = '',
  defaultOwnerName = '',
  defaultDeliveryMode = 'a_combinar',
  defaultReturnPolicy = 'a_combinar',
  onClose,
  onSaved,
}: OfferFormModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [deliveryMode, setDeliveryMode] =
    useState<DeliveryMode>(defaultDeliveryMode);
  const [returnPolicy, setReturnPolicy] =
    useState<ReturnPolicy>(defaultReturnPolicy);
  const [price, setPrice] = useState('');
  const [originalPrice, setOriginalPrice] = useState('');
  const [category, setCategory] = useState<string>(OFFER_CATEGORIES[0]);
  const [tagsText, setTagsText] = useState('');
  const [citySlug, setCitySlug] = useState(defaultCitySlug);
  const [whatsapp, setWhatsapp] = useState(defaultWhatsapp);
  const [ownerName, setOwnerName] = useState(defaultOwnerName);
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (initialOffer) {
      setTitle(initialOffer.title);
      setDescription(initialOffer.description);
      setDeliveryMode(initialOffer.deliveryMode ?? 'a_combinar');
      setReturnPolicy(initialOffer.returnPolicy ?? 'a_combinar');
      setPrice(String(initialOffer.price));
      setOriginalPrice(
        initialOffer.originalPrice ? String(initialOffer.originalPrice) : ''
      );
      setCategory(normalizeOfferCategoryLabel(initialOffer.category));
      setTagsText(initialOffer.tags.join(', '));
      setCitySlug(initialOffer.citySlug);
      setWhatsapp(initialOffer.ownerWhatsapp);
      setOwnerName(initialOffer.ownerName);
      setImageUrl(initialOffer.imageUrl);
    } else {
      setTitle('');
      setDescription('');
      setDeliveryMode(defaultDeliveryMode);
      setReturnPolicy(defaultReturnPolicy);
      setPrice('');
      setOriginalPrice('');
      setCategory(OFFER_CATEGORIES[0]);
      setTagsText('');
      setCitySlug(defaultCitySlug);
      setWhatsapp(defaultWhatsapp);
      setOwnerName(defaultOwnerName);
      setImageUrl('');
    }
  }, [
    open,
    initialOffer,
    defaultCitySlug,
    defaultWhatsapp,
    defaultOwnerName,
    defaultDeliveryMode,
    defaultReturnPolicy,
  ]);

  if (!open) return null;

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setError(null);
    setUploadingImage(true);
    try {
      const optimizedBlob = await optimizeImage(file, 1080, 0.82);
      const ext = optimizedBlob.type === 'image/webp' ? 'webp' : 'jpg';
      const storageRef = ref(
        storage,
        `offers/${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
      );
      await uploadBytes(storageRef, optimizedBlob, {
        contentType: optimizedBlob.type,
        cacheControl: 'public,max-age=31536000',
      });
      const url = await getDownloadURL(storageRef);
      setImageUrl(url);
    } catch (err) {
      console.error('[OfferFormModal] Upload erro:', err);
      setError(
        'Não foi possível enviar a foto. Verifique sua conexão e tente novamente.'
      );
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!imageUrl) {
      setError('Envie uma foto da oferta antes de publicar.');
      return;
    }

    if (!citySlug) {
      setError('Selecione a cidade da oferta na lista.');
      return;
    }

    const token = await getIdToken();
    if (!token) {
      setError('Sessão expirada. Faça login novamente.');
      return;
    }

    const parsedPrice = Number(price.replace(',', '.'));
    const parsedOriginal = originalPrice
      ? Number(originalPrice.replace(',', '.'))
      : undefined;

    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      const payload = {
        title,
        description,
        deliveryMode,
        returnPolicy,
        price: parsedPrice,
        originalPrice:
          parsedOriginal && parsedOriginal > 0 ? parsedOriginal : undefined,
        category,
        tags,
        imageUrl,
        citySlug,
        ownerWhatsapp: whatsapp,
        ownerName,
      };

      const result = initialOffer
        ? await updateOffer(token, initialOffer.id, payload)
        : await createOffer(token, payload);

      if (!result.ok) {
        setError(result.error);
        return;
      }

      const bonus =
        'pioneerBonusCredits' in result &&
        typeof result.pioneerBonusCredits === 'number'
          ? result.pioneerBonusCredits
          : undefined;
      await onSaved(bonus ? { pioneerBonusCredits: bonus } : undefined);
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[#DBDBDB] bg-white p-5 shadow-xl dark:border-[#262626] dark:bg-zinc-950 sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
            {initialOffer ? 'Editar Oferta' : 'Publicar Nova Oferta'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar formulário"
            className="rounded-full p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error ? (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Upload de foto com compressão Canvas 1080px */}
          <div>
            <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Foto da Oferta (otimizada automaticamente)
            </span>
            <label className="flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-[#DBDBDB] bg-[#FAFAFA] p-4 text-center transition hover:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900">
              {uploadingImage ? (
                <div className="flex flex-col items-center gap-2 py-6">
                  <Loader2 className="h-6 w-6 animate-spin text-[#E1306C]" />
                  <span className="text-xs text-zinc-500">
                    Otimizando e enviando imagem...
                  </span>
                </div>
              ) : imageUrl ? (
                <div className="relative w-full">
                  <img
                    src={imageUrl}
                    alt="Prévia da oferta"
                    className="mx-auto max-h-60 w-full rounded-xl object-cover"
                  />
                  <span className="mt-2 inline-block text-xs font-medium text-[#E1306C]">
                    Clique para trocar a foto
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1.5 py-6">
                  <ImagePlus className="h-7 w-7 text-[#E1306C]" />
                  <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    Selecionar foto (1:1 ou 4:5)
                  </span>
                  <span className="text-[11px] text-zinc-400">
                    Redimensionada para 1080px direto no seu aparelho
                  </span>
                </div>
              )}
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  void handleFileChange(e);
                }}
                className="hidden"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Título da Oferta (máx. 80 caracteres)
            </span>
            <input
              type="text"
              required
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Combo X-Burger Artesanal + Refri"
              className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-sm outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Descrição curta (máx. 300 caracteres)
            </span>
            <textarea
              required
              maxLength={300}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detalhes do produto ou serviço..."
              className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-sm outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Entrega
              </span>
              <select
                value={deliveryMode}
                onChange={(e) =>
                  setDeliveryMode(e.target.value as DeliveryMode)
                }
                className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-sm outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
              >
                {DELIVERY_MODES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Troca / Devolução
              </span>
              <select
                value={returnPolicy}
                onChange={(e) =>
                  setReturnPolicy(e.target.value as ReturnPolicy)
                }
                className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-sm outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
              >
                {RETURN_POLICIES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="space-y-1.5">
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Preço da Oferta (R$)
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="29.90"
                  className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-sm outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Preço Normal / De (opcional)
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={originalPrice}
                  onChange={(e) => setOriginalPrice(e.target.value)}
                  placeholder="45.00"
                  className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-sm outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
                />
              </label>
            </div>
            {(() => {
              const p = Number(price.replace(',', '.'));
              const op = Number(originalPrice.replace(',', '.'));
              const pct =
                Number.isFinite(p) && Number.isFinite(op) && p > 0
                  ? getDiscountPercentage(p, op)
                  : null;
              if (!pct) return null;
              return (
                <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  Desconto exibido no anúncio: {pct}% OFF (De {formatBRL(op)} por{' '}
                  {formatBRL(p)})
                </p>
              );
            })()}
          </div>

          <div>
            <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Cidade / UF (IBGE)
            </span>
            <CityAutocomplete
              valueSlug={citySlug}
              allowClear={false}
              onChange={(city) => setCitySlug(city?.canonicalSlug ?? '')}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Categoria
              </span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-sm outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
              >
                {OFFER_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                WhatsApp (com DDD)
              </span>
              <input
                type="tel"
                required
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="81999999999"
                className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-sm outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Nome do Anunciante / Loja
              </span>
              <input
                type="text"
                maxLength={60}
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Sua Loja"
                className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-sm outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Tags (separadas por vírgula)
              </span>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="jantar, lanche, promoção"
                className="w-full rounded-xl border border-[#DBDBDB] bg-[#FAFAFA] px-3 py-2 text-sm outline-none focus:border-[#E1306C] dark:border-[#262626] dark:bg-zinc-900"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting || uploadingImage}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-ig-gradient px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Salvando oferta...
              </>
            ) : initialOffer ? (
              'Salvar Alterações'
            ) : (
              'Publicar Oferta (40 dias)'
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
