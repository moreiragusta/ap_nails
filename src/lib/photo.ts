/** Endereço de uma foto guardada pela chave do R2 (ex.: about/sobre-123.webp). */
export const photoSrc = (key: string) => (/^(blob:|data:|https?:)/.test(key) ? key : `/photos/${key}`);
