import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cropPhoto, loadPhoto } from '../lib/image';
import { Icon, toast } from './ui';

interface View { s: number; x: number; y: number }
interface Size { w: number; h: number }

const MAX_ZOOM = 4;

/**
 * Recorte manual da foto, pensado para o celular:
 * arrastar posiciona, pinça (ou a barra) aproxima, o botão gira 90°.
 * A moldura tem a proporção em que a foto aparece no site.
 */
export default function PhotoCropper({ file, aspect, title, hint, onDone, onCancel }: {
  file: Blob;
  /** largura ÷ altura da moldura (ex.: 4/3 nos serviços, 4/5 na galeria) */
  aspect: number;
  title: string;
  hint?: string;
  onDone: (blob: Blob) => void;
  onCancel: () => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [turns, setTurns] = useState(0);
  const [stage, setStage] = useState<Size>({ w: 0, h: 0 });
  const [view, setView] = useState<View>({ s: 1, x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ dist: number; mid: { x: number; y: number } } | null>(null);

  // Moldura: o maior retângulo na proporção pedida que cabe no palco, com margem.
  const pad = 20;
  const fw = Math.max(0, Math.min(stage.w - pad * 2, (stage.h - pad * 2) * aspect));
  const fh = fw / aspect;
  const fx = (stage.w - fw) / 2;
  const fy = (stage.h - fh) / 2;
  const iw = source?.width ?? 1;
  const ih = source?.height ?? 1;
  const minS = Math.max(fw / iw, fh / ih) || 1;

  /** Mantém a foto cobrindo toda a moldura. x/y = canto da foto em relação à moldura. */
  const clamp = useCallback((v: View): View => {
    const s = Math.min(Math.max(v.s, minS), minS * MAX_ZOOM);
    const x = Math.min(0, Math.max(fw - iw * s, v.x));
    const y = Math.min(0, Math.max(fh - ih * s, v.y));
    return { s, x, y };
  }, [minS, fw, fh, iw, ih]);

  // Carrega (e gira) a foto.
  useEffect(() => {
    let alive = true;
    let objectUrl: string | null = null;
    setLoading(true);
    loadPhoto(file, turns)
      .then((canvas) => new Promise<void>((resolve) => {
        canvas.toBlob((b) => {
          if (!alive || !b) return resolve();
          objectUrl = URL.createObjectURL(b);
          setSource(canvas);
          setUrl(objectUrl);
          setLoading(false);
          resolve();
        }, 'image/jpeg', 0.9);
      }))
      .catch(() => { toast('Não foi possível abrir essa foto. Tente outra.', 'error'); onCancel(); });
    return () => { alive = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [file, turns]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tamanho do palco (muda ao girar o celular).
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setStage({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Foto nova ou palco novo: começa centralizada, cobrindo a moldura.
  useEffect(() => {
    if (!source || !fw) return;
    setView({ s: minS, x: (fw - iw * minS) / 2, y: (fh - ih * minS) / 2 });
  }, [source, fw, fh]); // eslint-disable-line react-hooks/exhaustive-deps

  // Esc fecha só o recorte (não o formulário de baixo).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      onCancel();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onCancel]);

  /** Zoom mantendo fixo o ponto (px, py) da moldura. */
  const zoomAt = (s: number, px: number, py: number, base = view) => {
    const k = s / base.s;
    return clamp({ s, x: px - (px - base.x) * k, y: py - (py - base.y) * k });
  };

  const local = (e: { clientX: number; clientY: number }) => {
    const r = stageRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left - fx, y: e.clientY - r.top - fy };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, local(e));
    gesture.current = null;
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    const pts = [...pointers.current.values()];
    if (pts.length === 1) {
      setView((v) => clamp({ ...v, x: v.x + p.x - prev.x, y: v.y + p.y - prev.y }));
    } else if (pts.length >= 2) {
      const [a, b] = pts;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const g = gesture.current;
      if (g) {
        setView((v) => {
          const moved = { ...v, x: v.x + mid.x - g.mid.x, y: v.y + mid.y - g.mid.y };
          return zoomAt(v.s * (dist / g.dist), mid.x, mid.y, moved);
        });
      }
      gesture.current = { dist, mid };
    }
  };
  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    gesture.current = null;
  };
  const onWheel = (e: React.WheelEvent) => {
    const p = local(e);
    setView((v) => zoomAt(v.s * (e.deltaY < 0 ? 1.1 : 1 / 1.1), p.x, p.y, v));
  };

  const zoom = view.s / minS;
  const setZoom = (z: number) => setView((v) => zoomAt(minS * z, fw / 2, fh / 2, v));

  async function done() {
    if (!source) return;
    setBusy(true);
    try {
      const rect = { x: -view.x / view.s, y: -view.y / view.s, w: fw / view.s, h: fh / view.s };
      onDone(await cropPhoto(source, rect, aspect));
    } catch {
      toast('Não foi possível recortar essa foto. Tente outra.', 'error');
      setBusy(false);
    }
  }

  return createPortal(
    <div className="cropper" role="dialog" aria-modal="true" aria-label={title}>
      <header className="cropper-head">
        <h2>{title}</h2>
      </header>

      <div
        ref={stageRef}
        className="cropper-stage"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
      >
        {url && source && fw > 0 && (
          <img
            src={url}
            alt=""
            draggable={false}
            style={{ left: fx + view.x, top: fy + view.y, width: iw * view.s, height: ih * view.s }}
          />
        )}
        {fw > 0 && <div className="cropper-frame" style={{ left: fx, top: fy, width: fw, height: fh }} aria-hidden="true" />}
        {!url && <p className="cropper-loading">Abrindo a foto…</p>}
      </div>

      <footer className="cropper-foot">
        <p className="cropper-hint">{hint ?? 'Arraste para posicionar e use dois dedos para aproximar.'}</p>
        <div className="cropper-tools">
          <button type="button" className="cropper-round" disabled={loading} onClick={() => setTurns((t) => t + 1)} aria-label="Girar 90 graus">
            <Icon name="rotate" size={20} />
          </button>
          <label className="cropper-zoom">
            <span className="sr-only">Zoom</span>
            <input type="range" min={1} max={MAX_ZOOM} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
          </label>
        </div>
        {/* Ações embaixo: ao alcance do polegar e longe da barra de status do celular. */}
        <div className="cropper-actions">
          <button type="button" className="cropper-btn" onClick={onCancel}>Cancelar</button>
          <button type="button" className="cropper-btn primary" disabled={!source || busy || loading} onClick={done}>
            {busy ? 'Salvando…' : 'Usar foto'}
          </button>
        </div>
      </footer>
    </div>,
    document.body,
  );
}
