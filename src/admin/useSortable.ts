import { useEffect, useRef, useState } from 'react';

/**
 * Arrastar e soltar para reordenar, pensado para o dedo no celular.
 *
 * - Cada item da lista/grade leva `data-sort-id` (via `itemProps`).
 * - A alça de arrastar recebe `handleProps`: só ela arrasta, então rolar a tela
 *   pelo resto do item continua normal.
 * - A ordem muda ao vivo enquanto o dedo passa por cima dos outros itens;
 *   perto do topo ou do rodapé, a página rola sozinha.
 * - Teclado: setas na alça movem o item uma posição.
 */
export function useSortable<T extends { id: number }>(items: T[], onChange: (next: T[]) => void) {
  const [dragId, setDragId] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const latest = useRef(items);
  latest.current = items;
  const pointerY = useRef(0);
  const pointer = useRef({ x: 0, y: 0 });

  const moveTo = (id: number, index: number) => {
    const list = latest.current;
    const from = list.findIndex((x) => x.id === id);
    if (from < 0 || index < 0 || index >= list.length || from === index) return;
    const next = [...list];
    const [it] = next.splice(from, 1);
    next.splice(index, 0, it);
    latest.current = next;
    onChange(next);
  };

  /** Item que está sob o dedo (ignorando o que está sendo arrastado). */
  const hover = (id: number) => {
    const box = containerRef.current;
    if (!box) return;
    const { x, y } = pointer.current;
    for (const el of box.querySelectorAll<HTMLElement>('[data-sort-id]')) {
      const other = Number(el.dataset.sortId);
      if (other === id) continue;
      const r = el.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
        moveTo(id, latest.current.findIndex((t) => t.id === other));
        return;
      }
    }
  };

  // O movimento é acompanhado na janela inteira: o item muda de lugar na tela
  // durante o arraste e não pode "soltar" o dedo por isso.
  useEffect(() => {
    if (dragId === null) return;
    const move = (e: PointerEvent) => {
      e.preventDefault();
      pointer.current = { x: e.clientX, y: e.clientY };
      pointerY.current = e.clientY;
      hover(dragId);
    };
    const end = () => setDragId(null);
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    // Durante o arraste, o dedo não rola a página (quem rola é a borda, abaixo).
    const stopTouch = (e: TouchEvent) => e.preventDefault();
    window.addEventListener('touchmove', stopTouch, { passive: false });
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('touchmove', stopTouch);
    };
  }, [dragId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Rola a página enquanto o dedo está perto das bordas (com o item "preso" no dedo).
  useEffect(() => {
    if (dragId === null) return;
    let raf = 0;
    const tick = () => {
      const y = pointerY.current;
      const bottom = window.innerHeight - 140; // acima da barra de abas
      const step = y < 110 ? -Math.ceil((110 - y) / 10) : y > bottom ? Math.ceil((y - bottom) / 10) : 0;
      if (step) { window.scrollBy(0, step); hover(dragId); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [dragId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleProps = (id: number, label: string) => ({
    'aria-label': `Arrastar ${label}. Setas do teclado também movem.`,
    style: { touchAction: 'none' } as React.CSSProperties,
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      pointer.current = { x: e.clientX, y: e.clientY };
      pointerY.current = e.clientY;
      navigator.vibrate?.(10);
      setDragId(id);
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      const i = latest.current.findIndex((x) => x.id === id);
      if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); moveTo(id, i - 1); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); moveTo(id, i + 1); }
    },
  });

  const itemProps = (id: number) => ({
    'data-sort-id': id,
    className: dragId === id ? 'is-dragging' : dragId !== null ? 'is-drag-other' : '',
  });

  return { containerRef, handleProps, itemProps, dragging: dragId !== null };
}
