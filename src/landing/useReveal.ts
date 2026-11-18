import { useEffect } from 'react';

/**
 * Elementos com `data-reveal` surgem suavemente quando entram na tela
 * (a classe `is-in` liga a transição definida no CSS).
 * `deps`: rode de novo quando entrar conteúdo novo (ex.: serviços carregados).
 * Sem IntersectionObserver ou com "reduzir movimento", tudo aparece direto.
 */
export function useReveal(deps: unknown[]) {
  useEffect(() => {
    const els = [...document.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-in)')];
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}
