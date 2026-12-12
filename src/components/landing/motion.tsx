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

/** Adds .is-in to every .reveal inside the root once it scrolls into view. */
export function useRevealAll(root: React.RefObject<HTMLElement>) {
  React.useEffect(() => {
    const el = root.current;
    if (!el) return;
    const items = Array.from(el.querySelectorAll<HTMLElement>('.reveal'));
    if (!('IntersectionObserver' in window)) { items.forEach((i) => i.classList.add('is-in')); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    items.forEach((i) => io.observe(i));
    return () => io.disconnect();
  }, [root]);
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
