'use client';

/**
 * Redimensiona e comprime uma imagem no navegador via Canvas antes do upload ao Storage.
 * Mantém a proporção original com lado maior máximo de 1080px.
 */
export async function optimizeImage(
  file: File,
  maxDimension = 1080,
  quality = 0.82
): Promise<Blob> {
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(new Error('Não foi possível ler a imagem selecionada.'));
      image.src = objectUrl;
    });

    const { naturalWidth, naturalHeight } = img;
    if (!naturalWidth || !naturalHeight) {
      throw new Error('Dimensões inválidas da imagem.');
    }

    const scale = Math.min(1, maxDimension / Math.max(naturalWidth, naturalHeight));
    const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
    const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Contexto Canvas 2D indisponível neste navegador.');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const webpBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/webp', quality);
    });

    if (webpBlob && webpBlob.size > 0) {
      return webpBlob;
    }

    const jpegBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/jpeg', quality);
    });

    if (!jpegBlob) {
      throw new Error('Falha ao comprimir a imagem no navegador.');
    }

    return jpegBlob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
