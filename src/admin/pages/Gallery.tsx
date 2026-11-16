import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import type { GalleryPhoto } from '../../../shared/types';
import { api, errorMessage } from '../../lib/api';
import { photoName } from '../../lib/image';
import PhotoCropper from '../PhotoCropper';
import { confirmDialog, Empty, Icon, Loading, PageHead, Sheet, toast } from '../ui';

/** Proporção das fotos na galeria da landing (cartões 4:5). */
const ASPECT = 4 / 5;
const CROP_HINT = 'É assim que a foto aparece na galeria do site. Arraste e use dois dedos para aproximar.';

/** Fotos "Trabalhos" da landing: adicionar, recortar, trocar, reordenar e remover. */
export default function Gallery() {
  const navigate = useNavigate();
  const [photos, setPhotos] = useState<GalleryPhoto[] | null>(null);
  const [adding, setAdding] = useState<File | null>(null);
  const [editing, setEditing] = useState<GalleryPhoto | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    api<GalleryPhoto[]>('/api/admin/gallery').then(setPhotos).catch((e) => toast(errorMessage(e), 'error'));
  }, []);
  useEffect(load, [load]);

  async function add(blob: Blob) {
    setAdding(null);
    const fd = new FormData();
    fd.set('photo', blob, photoName(blob));
    setBusy(true);
    try {
      await api('/api/admin/gallery', { method: 'POST', body: fd });
      load();
      toast('Foto adicionada ao site');
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function move(index: number, dir: -1 | 1) {
    if (!photos) return;
    const j = index + dir;
    if (j < 0 || j >= photos.length) return;
    const next = [...photos];
    [next[index], next[j]] = [next[j], next[index]];
    setPhotos(next);
    try {
      setPhotos(await api<GalleryPhoto[]>('/api/admin/gallery/reorder', { body: { ids: next.map((p) => p.id) } }));
    } catch (e) {
      toast(errorMessage(e), 'error');
      load();
    }
  }

  return (
    <div className="page">
      <PageHead title="Galeria do site" eyebrow={photos ? `${photos.length} foto${photos.length === 1 ? '' : 's'} na página` : undefined}
        onBack={() => navigate('/admin/mais')} backLabel="Mais" />

      <button type="button" className="btn btn-primary btn-block" style={{ marginTop: 14 }} disabled={busy} onClick={() => fileRef.current?.click()}>
        <Icon name="plus" size={20} /> {busy ? 'Enviando…' : 'Adicionar foto'}
      </button>
      <input ref={fileRef} type="file" accept="image/*" hidden
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setAdding(f); }} />
      <p className="hint" style={{ marginTop: 14 }}>Aparecem em “Alguns trabalhos”, nesta ordem. A primeira é a que a cliente vê primeiro. Toque numa foto para trocar ou remover.</p>

      {!photos ? <Loading /> : photos.length === 0 ? (
        <Empty icon="image" title="Nenhuma foto na galeria" text="Sem fotos, a seção “Alguns trabalhos” não aparece no site." />
      ) : (
        <div className="gal-grid">
          {photos.map((p, i) => (
            <figure key={p.id} className="gal-tile">
              <button type="button" className="gal-img" onClick={() => setEditing(p)} aria-label={`Editar foto ${i + 1}`}>
                <img src={p.src} alt={p.alt} loading="lazy" />
                <span className="gal-pos">{i + 1}</span>
              </button>
              <figcaption className="gal-tools">
                <button type="button" className="icon-btn" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Mover para antes"><Icon name="left" size={18} /></button>
                <button type="button" className="icon-btn" onClick={() => setEditing(p)} aria-label="Editar"><Icon name="edit" size={17} /></button>
                <button type="button" className="icon-btn" disabled={i === photos.length - 1} onClick={() => move(i, 1)} aria-label="Mover para depois"><Icon name="right" size={18} /></button>
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      {adding && <PhotoCropper file={adding} aspect={ASPECT} title="Recortar foto" hint={CROP_HINT} onDone={add} onCancel={() => setAdding(null)} />}
      {editing && <GalleryEdit photo={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </div>
  );
}

function GalleryEdit({ photo, onClose, onSaved }: { photo: GalleryPhoto; onClose: () => void; onSaved: () => void }) {
  const [alt, setAlt] = useState(photo.alt);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [preview, setPreview] = useState(photo.src);
  const [cropping, setCropping] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => { if (blob) URL.revokeObjectURL(preview); }, [blob, preview]);

  async function save() {
    const fd = new FormData();
    fd.set('alt', alt);
    if (blob) fd.set('photo', blob, photoName(blob));
    setBusy(true);
    try {
      await api(`/api/admin/gallery/${photo.id}`, { method: 'PUT', body: fd });
      toast(blob ? 'Foto trocada no site' : 'Foto atualizada');
      onSaved();
    } catch (e) {
      toast(errorMessage(e), 'error');
      setBusy(false);
    }
  }

  async function remove() {
    if (!(await confirmDialog('Remover esta foto do site?', { text: 'Ela deixa de aparecer na galeria. Não dá para desfazer.', ok: 'Remover', danger: true }))) return;
    try {
      await api(`/api/admin/gallery/${photo.id}`, { method: 'DELETE' });
      toast('Foto removida do site');
      onSaved();
    } catch (e) { toast(errorMessage(e), 'error'); }
  }

  return (
    <Sheet title="Foto da galeria" onClose={onClose}
      footer={<button type="button" className="btn btn-primary btn-block btn-lg" disabled={busy} onClick={save}>{busy ? 'Salvando…' : 'Salvar'}</button>}>
      <button type="button" className="photo-pick has-photo gal-pick" onClick={() => fileRef.current?.click()}>
        <img src={preview} alt="" />
        <span className="photo-change"><Icon name="camera" size={16} /> Trocar foto</span>
      </button>
      <input ref={fileRef} type="file" accept="image/*" hidden
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setCropping(f); }} />

      <label className="field">
        <span>Descrição <small>(opcional · lida para quem usa leitor de tela)</small></span>
        <input value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={160} placeholder="Ex.: francesinha com glitter rosé" />
      </label>

      <button type="button" className="btn btn-ghost btn-block danger-text" onClick={remove}><Icon name="trash" size={18} /> Remover do site</button>

      {cropping && (
        <PhotoCropper file={cropping} aspect={ASPECT} title="Recortar foto" hint={CROP_HINT}
          onCancel={() => setCropping(null)}
          onDone={(b) => { setCropping(null); setBlob(b); setPreview(URL.createObjectURL(b)); }} />
      )}
    </Sheet>
  );
}
