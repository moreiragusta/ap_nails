/**
 * Fotos enviadas pelo painel: a Amanda escolhe o recorte (PhotoCropper) e o
 * resultado é comprimido em WebP no próprio celular, para o envio ser rápido.
 */

/** Maior lado da foto carregada para recortar (economiza memória no celular). */
const MAX_SOURCE = 2400;

/**
 * Lê a foto já na orientação correta (EXIF) e reduzida, num canvas.
 * `turns` gira em passos de 90° no sentido horário.
 */
export async function loadPhoto(file: Blob, turns = 0): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions)
    .catch(() => createImageBitmap(file));
  const k = Math.min(1, MAX_SOURCE / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * k);
  const h = Math.round(bitmap.height * k);
  const t = ((turns % 4) + 4) % 4;
  const canvas = document.createElement('canvas');
  canvas.width = t % 2 ? h : w;
  canvas.height = t % 2 ? w : h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((t * Math.PI) / 2);
  ctx.drawImage(bitmap, -w / 2, -h / 2, w, h);
  bitmap.close();
  return canvas;
}

export interface CropRect { x: number; y: number; w: number; h: number }

/** Recorta a área escolhida e comprime (WebP; JPEG em navegadores sem WebP no canvas). */
export async function cropPhoto(source: HTMLCanvasElement, rect: CropRect, aspect: number, maxWidth = 1200, quality = 0.82): Promise<Blob> {
  const outW = Math.max(1, Math.round(Math.min(maxWidth, rect.w)));
  const outH = Math.max(1, Math.round(outW / aspect));
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, rect.x, rect.y, rect.w, rect.h, 0, 0, outW, outH);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', quality));
  if (blob && blob.type === 'image/webp') return blob;
  return new Promise<Blob>((r, j) => canvas.toBlob((b) => (b ? r(b) : j(new Error('Falha ao processar a foto'))), 'image/jpeg', 0.85));
}

/** Nome de arquivo coerente com o tipo gerado. */
export const photoName = (b: Blob) => (b.type === 'image/webp' ? 'foto.webp' : 'foto.jpg');
