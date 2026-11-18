import { bad } from './env';
import { detectImage } from './security';

const MAX_PHOTO = 3 * 1024 * 1024;
const PHOTO_TYPES = ['image/webp', 'image/jpeg', 'image/png'];

export interface UploadedPhoto { bytes: ArrayBuffer; type: string; ext: string }

/** Valida a foto enviada pelo painel pelo conteúdo real do arquivo (não pelo tipo informado). */
export async function readPhoto(value: unknown): Promise<UploadedPhoto | null> {
  if (!(value instanceof File) || value.size === 0) return null;
  if (value.size > MAX_PHOTO) throw bad('Foto muito grande (máx. 3 MB).');
  const bytes = await value.arrayBuffer();
  const type = detectImage(new Uint8Array(bytes.slice(0, 16)));
  if (!type || !PHOTO_TYPES.includes(type)) throw bad('Arquivo inválido. Envie uma foto (JPG, PNG ou WebP).');
  const ext = type === 'image/webp' ? 'webp' : type === 'image/png' ? 'png' : 'jpg';
  return { bytes, type, ext };
}

/** Grava no R2 e devolve a chave. A chave muda a cada envio (cache longo no navegador). */
export async function storePhoto(bucket: R2Bucket, prefix: 'services' | 'gallery' | 'about', name: string | number, photo: UploadedPhoto) {
  const key = `${prefix}/${name}-${Date.now()}.${photo.ext}`;
  await bucket.put(key, photo.bytes, { httpMetadata: { contentType: photo.type } });
  return key;
}

/** Chaves aceitas em /photos/*. */
export const PHOTO_KEY = /^(services|gallery|about)\/[\w.-]+$/;
