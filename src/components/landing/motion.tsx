'use client';
import * as React from 'react';

export function useReducedMotion() {
  const [reduced, setReduced] = React.useState(false);
  React.useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

/**
 * Adds .is-in to every .reveal inside the root once it scrolls into view.
 * Content is visible by default: the root only gets .reveal-ready (which hides
 * .reveal items) once this hook runs, and anything already on screen, plus a
 * safety timer, makes sure nothing stays hidden if the observer never fires.
 */
export function useRevealAll(root: React.RefObject<HTMLElement>) {
  React.useEffect(() => {
    const el = root.current;
    if (!el) return;
    const items = Array.from(el.querySelectorAll<HTMLElement>('.reveal'));
    const showAll = () => items.forEach((i) => i.classList.add('is-in'));
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { showAll(); return; }
    const inView = (i: HTMLElement) => { const r = i.getBoundingClientRect(); return r.top < window.innerHeight && r.bottom > 0; };
    items.forEach((i) => { if (inView(i)) i.classList.add('is-in'); });
    el.classList.add('reveal-ready');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0 });
    items.forEach((i) => io.observe(i));
    // Anything scrolled past very fast (or jumped to with a nav link) still shows.
    const onScroll = () => items.forEach((i) => { if (!i.classList.contains('is-in') && i.getBoundingClientRect().top < window.innerHeight) i.classList.add('is-in'); });
    window.addEventListener('scroll', onScroll, { passive: true });
    const safety = window.setTimeout(onScroll, 1500);
    return () => { io.disconnect(); window.removeEventListener('scroll', onScroll); window.clearTimeout(safety); };
  }, [root]);
}

/** True when position: sticky actually pins inside this page (it fails under an overflow:hidden ancestor). */
export function useStickyWorks() {
  const [ok, setOk] = React.useState(true);
  React.useEffect(() => { setOk(typeof CSS !== 'undefined' && CSS.supports('position', 'sticky') && CSS.supports('overflow', 'clip')); }, []);
  return ok;
}

/** 0..1 progress of a tall section scrolling past a sticky viewport. */
export function useScrollProgress(ref: React.RefObject<HTMLElement>) {
  const [p, setP] = React.useState(0);
  React.useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      setP(total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0);
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(tick); };
    tick();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); cancelAnimationFrame(raf); };
  }, [ref]);
  return p;
}

export function WordReveal({ text, className, delay = 0, step = 70, accent }: { text: string; className?: string; delay?: number; step?: number; accent?: string[] }) {
  const words = text.split(' ');
  return (
    <span className={`word-reveal ${className ?? ''}`} aria-label={text}>
      {words.map((w, i) => (
        <span key={i} aria-hidden style={{ animationDelay: `${delay + i * step}ms` }} className={accent?.includes(w.replace(/[.,]/g, '')) ? 'italic text-brand-blue' : undefined}>
          {w}{i < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </span>
  );
}
