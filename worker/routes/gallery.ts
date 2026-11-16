import { Hono } from 'hono';
import type { GalleryPhoto } from '../../shared/types';
import { bad, type AppEnv, type Ctx } from '../env';
import { readPhoto, storePhoto } from '../photos';
import { audit } from '../security';
import { idParam, text } from '../util';

/** Galeria "Trabalhos" da landing, editada pela Amanda no painel. */
export const galleryRoutes = new Hono<AppEnv>();

const MAX_PHOTOS = 24;

interface Row { id: number; photo_key: string | null; static_src: string | null; alt: string; sort: number }

const toPhoto = (r: Row): GalleryPhoto => ({
  id: r.id,
  src: r.photo_key ? `/photos/${r.photo_key}` : r.static_src!,
  alt: r.alt,
  uploaded: !!r.photo_key,
});

export async function listGallery(db: D1Database): Promise<GalleryPhoto[]> {
  const { results } = await db.prepare('SELECT id, photo_key, static_src, alt, sort FROM gallery_photos ORDER BY sort, id').all<Row>();
  return results.map(toPhoto);
}

const getRow = (db: D1Database, id: number) =>
  db.prepare('SELECT id, photo_key, static_src, alt, sort FROM gallery_photos WHERE id = ?').bind(id).first<Row>();

galleryRoutes.get('/', async (c) => c.json(await listGallery(c.env.DB)));

/** Corpo multipart: photo (obrigatória ao adicionar) + alt (descrição da foto). */
async function save(c: Ctx, id: number | null) {
  const form = await c.req.parseBody();
  const photo = await readPhoto(form.photo);
  const alt = text(form.alt, 160);
  const db = c.env.DB;

  if (!id) {
    if (!photo) throw bad('Escolha uma foto.');
    const count = await db.prepare('SELECT COUNT(*) AS n FROM gallery_photos').first<{ n: number }>();
    if ((count?.n ?? 0) >= MAX_PHOTOS) throw bad(`A galeria aceita até ${MAX_PHOTOS} fotos. Remova alguma antes.`);
    const key = await storePhoto(c.env.PHOTOS, 'gallery', 'g', photo);
    // Foto nova entra no começo: é a primeira que a cliente vê.
    const r = await db.prepare(
      'INSERT INTO gallery_photos (photo_key, alt, sort) VALUES (?, ?, (SELECT COALESCE(MIN(sort), 0) - 1 FROM gallery_photos)) RETURNING id',
    ).bind(key, alt).first<{ id: number }>();
    await audit(c, 'gallery_added', alt || 'sem descrição');
    return c.json(toPhoto((await getRow(db, r!.id))!), 201);
  }

  const current = await getRow(db, id);
  if (!current) throw bad('Foto não encontrada.', 404);
  if (photo) {
    const key = await storePhoto(c.env.PHOTOS, 'gallery', 'g', photo);
    await db.prepare('UPDATE gallery_photos SET photo_key = ?, static_src = NULL, alt = ? WHERE id = ?').bind(key, alt, id).run();
    if (current.photo_key) await c.env.PHOTOS.delete(current.photo_key);
  } else {
    await db.prepare('UPDATE gallery_photos SET alt = ? WHERE id = ?').bind(alt, id).run();
  }
  const ch = [photo ? 'foto trocada' : '', alt !== current.alt ? 'descrição' : ''].filter(Boolean);
  if (ch.length) await audit(c, 'gallery_updated', `${alt || 'sem descrição'} · ${ch.join(' · ')}`);
  return c.json(toPhoto((await getRow(db, id))!));
}

galleryRoutes.post('/', (c) => save(c, null));
galleryRoutes.put('/:id', (c) => save(c, idParam(c.req.param('id'))));

/** Nova ordem: { ids: number[] } */
galleryRoutes.post('/reorder', async (c) => {
  const { ids } = await c.req.json<{ ids: unknown }>();
  if (!Array.isArray(ids) || ids.some((id) => !Number.isInteger(Number(id)))) throw bad('Ordem inválida.');
  await c.env.DB.batch(ids.map((id, i) => c.env.DB.prepare('UPDATE gallery_photos SET sort = ? WHERE id = ?').bind(i, Number(id))));
  return c.json(await listGallery(c.env.DB));
});

galleryRoutes.delete('/:id', async (c) => {
  const id = idParam(c.req.param('id'));
  const row = await getRow(c.env.DB, id);
  if (!row) throw bad('Foto não encontrada.', 404);
  await c.env.DB.prepare('DELETE FROM gallery_photos WHERE id = ?').bind(id).run();
  if (row.photo_key) await c.env.PHOTOS.delete(row.photo_key);
  await audit(c, 'gallery_removed', row.alt || 'sem descrição');
  return c.json({ ok: true });
});
