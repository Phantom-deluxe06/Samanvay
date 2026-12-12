'use client';
import * as React from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowRight, Fingerprint, Hourglass, Lock, Network, ScrollText, Sparkles } from 'lucide-react';
import { useSession } from '@/store/session';
import { homeFor } from '@/components/shell/nav';
import { HeroArt } from './HeroArt';
import { StoryGraph } from './StoryGraph';
import { MEDIA } from './media';
import { storyStep } from './story';
import { useReducedMotion, useRevealAll, useScrollProgress, useStickyWorks, WordReveal } from './motion';

const STAGES = [
  { tag: 'L1 · same college', title: 'Three bureaus, one college, three spellings.', body: 'PGRC, the Regulation Bureau and a Regional Office each hold a case on the same college, written three different ways. SAMANVAY links all three to one AICTE ID and tells every bureau involved.' },
  { tag: 'L2 · same issue', title: 'The same complaint, in different words.', body: 'Two complaints about unpaid salary share almost no words. SAMANVAY compares their meaning (MiniLM sentence embeddings, with TF-IDF as a fallback) and flags them as one issue.' },
  { tag: 'L3 · same trust', title: 'Then it follows the trust.', body: 'Different colleges run by the same trust or society, with cases spread across bureaus. No single bureau could see this pattern. SAMANVAY can, and it shows the officers why.' },
];

function Slot({ label, file }: { label: string; file: string }) {
  return (
    <span className="pointer-events-none absolute bottom-3 left-3 z-10 rounded-full border border-dashed border-navy/25 bg-ivory/80 px-2.5 py-1 text-[10.5px] font-medium text-muted backdrop-blur">
      {label} slot · drop your file at <code>public{file}</code>
    </span>
  );
}

function MagneticButton({ href, children, variant = 'primary' }: { href: string; children: React.ReactNode; variant?: 'primary' | 'ghost' }) {
  const ref = React.useRef<HTMLAnchorElement>(null);
  const reduced = useReducedMotion();
  const move = (e: React.MouseEvent) => {
    if (reduced || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    ref.current.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px, ${(e.clientY - r.top - r.height / 2) * 0.25}px)`;
  };
  const leave = () => { if (ref.current) ref.current.style.transform = ''; };
  return (
    <Link ref={ref} href={href} onMouseMove={move} onMouseLeave={leave}
      className={`btn-civic group inline-flex h-12 items-center gap-2 rounded-full px-6 text-sm font-semibold transition-[transform,box-shadow,background-color] duration-200 ease-out ${variant === 'primary' ? 'bg-brand-blue text-white shadow-[0_14px_30px_-14px_rgba(38,48,122,.8)] hover:bg-[#1E2766]' : 'border border-navy/15 bg-card/70 text-navy backdrop-blur hover:border-navy/30'}`}>
      {children}
    </Link>
  );
}

export function Landing() {
  const root = React.useRef<HTMLDivElement>(null);
  const story = React.useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const stickyOk = useStickyWorks();
  const pinned = !reduced && stickyOk;
  const p = useScrollProgress(story);
  useRevealAll(root);
  const { session } = useSession();
  const enter = session ? homeFor(session.role) : '/login';
  // The story has three steps. Each gets an equal third of the pinned scroll:
  // step 1 for progress 0 to 1/3, step 2 to 2/3, step 3 for the last third.
  const { active, seg } = storyStep(pinned ? p : 1);
  const stage = pinned ? active + 1 : 3;

  return (
    <div ref={root} className="grain relative min-h-screen bg-ivory text-navy" style={{ overflowX: 'clip' }}>
      {/* nav */}
      <header className="fixed inset-x-0 top-0 z-50 border-b border-transparent bg-ivory/70 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5">
          <Link href="/" className="font-display text-xl font-semibold tracking-wide">SAMAN<span className="text-brand-saffron">VAY</span></Link>
          <nav className="hidden gap-5 text-[13px] text-muted md:flex">
            <a href="#story" className="hover:text-navy">How it links</a>
            <a href="#trust" className="hover:text-navy">Follow the Trust</a>
            <a href="#built" className="hover:text-navy">What&apos;s inside</a>
          </nav>
          <Link href={enter} className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-full bg-navy px-4 text-[13px] font-semibold text-white transition-transform hover:-translate-y-px">
            {session ? 'Open dashboard' : 'Sign in'} <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </header>

      {/* hero */}
      <div className="relative">
      {MEDIA.heroBg && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
          <picture>
            {MEDIA.heroBgWebp && <source srcSet={MEDIA.heroBgWebp} type="image/webp" />}
            <img src={MEDIA.heroBg} alt="" className="absolute inset-0 h-full w-full object-cover object-[60%_center]" />
          </picture>
          {/* keeps the headline readable over the bright sky: ivory on the left, a touch of indigo on the right */}
          <div className="absolute inset-0 bg-gradient-to-r from-ivory via-ivory/85 to-[#26307a]/15 lg:via-ivory/70" />
          <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-ivory/90 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ivory to-transparent" />
        </div>
      )}
      <section className="relative mx-auto grid min-h-[100svh] max-w-6xl items-center gap-10 px-5 pb-16 pt-24 lg:grid-cols-[1.05fr_1fr]">
        <div className="blob blob-a left-[-160px] top-[60px] h-[420px] w-[420px]" />
        <div className="blob blob-b bottom-[0px] right-[-120px] h-[480px] w-[480px]" />
        <div className="relative">
          <div className="fade-up text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-saffron">SIH 2026 · PS 26264 · AICTE</div>
          <h1 className="mt-4 font-display text-[44px] font-semibold leading-[1.04] tracking-tight md:text-[64px]">
            <WordReveal text="Follow the case." delay={150} />
            <br />
            <WordReveal text="Then follow the trust." delay={450} accent={['trust']} />
          </h1>
          <p className="fade-up mt-6 max-w-lg text-[16px] leading-relaxed text-muted" style={{ animationDelay: '900ms' }}>
            One window for every complaint about a technical institution, across PGRC, the Regulation Bureau and all Regional Offices.
            SAMANVAY links the same college however it is spelt, spots the same issue in different words, and finds colleges run by the same trust.
            Officers still make every decision.
          </p>
          <div className="fade-up mt-8 flex flex-wrap items-center gap-3" style={{ animationDelay: '1050ms' }}>
            <MagneticButton href={enter}>{session ? 'Open dashboard' : 'Try the live demo'} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></MagneticButton>
            <MagneticButton href="#story" variant="ghost">See how it links <ArrowDown className="h-4 w-4 transition-transform group-hover:translate-y-0.5" /></MagneticButton>
          </div>
          <dl className="fade-up mt-12 grid max-w-lg grid-cols-3 gap-4 border-t border-line pt-6" style={{ animationDelay: '1200ms' }}>
            <div><dt className="text-[11px] text-muted">Overlap levels</dt><dd className="font-display text-2xl font-semibold">L1 · L2 · L3</dd><dd className="text-[11px] text-muted">college, issue and trust</dd></div>
            <div><dt className="text-[11px] text-muted">Complaints auto-linked</dt><dd className="font-display text-2xl font-semibold">90%</dd><dd className="text-[11px] text-muted">at 99.7% accuracy, synthetic test</dd></div>
            <div><dt className="text-[11px] text-muted">Audit log</dt><dd className="font-display text-2xl font-semibold">SHA-256</dd><dd className="text-[11px] text-muted">hash-chained, append-only</dd></div>
          </dl>
        </div>
        <div className="fade-up relative aspect-[5/4] w-full overflow-hidden rounded-[24px] border border-line bg-card shadow-[0_40px_100px_-50px_rgba(27,31,59,.55)]" style={{ animationDelay: '300ms' }}>
          {MEDIA.heroVideo ? (
            <video className="h-full w-full object-cover" src={MEDIA.heroVideo} poster={MEDIA.heroPoster ?? undefined} autoPlay={!reduced} muted loop playsInline aria-label="Aerial view of a college campus" />
          ) : (
            <>
              <HeroArt />
            </>
          )}
          <div className="absolute right-3 top-3 rounded-2xl border border-line bg-card/90 px-3 py-2 text-[11px] shadow-sm backdrop-blur">
            <div className="font-semibold text-navy">3 bureaus · 1 college</div>
            <div className="text-muted">linked to AICTE ID 1-4417XXXXXX</div>
          </div>
        </div>
      </section>

      </div>

      {/* marquee */}
      <div className="relative overflow-hidden border-y border-line bg-card/60 py-3 text-[13px] text-muted">
        <div className="marquee flex w-max gap-10 whitespace-nowrap">
          {Array.from({ length: 2 }).flatMap((_, k) => ['Public Grievance Redressal Cell', 'Regulation Bureau', 'Southern RO', 'Western RO', 'Northern RO', 'Eastern RO', 'Central RO', 'South-Western RO', 'North-Western RO', 'North-Eastern RO'].map((b) => (
            <span key={`${k}-${b}`} className="inline-flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-brand-gold" />{b}</span>
          )))}
        </div>
      </div>

      {/* pinned scroll story */}
      <section id="story" ref={story} className={!pinned ? 'relative' : 'relative h-[400vh]'}>
        <div className={!pinned ? 'mx-auto max-w-6xl px-5 py-20' : 'sticky top-0 mx-auto flex h-[100svh] max-w-6xl items-center px-5 pt-16'}>
          <div className="grid w-full items-center gap-10 lg:grid-cols-2">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-saffron">How it links</div>
              <div className="relative mt-4 min-h-[240px]">
                {STAGES.map((s, i) => (
                  <div key={s.tag} className={!pinned ? 'mb-8' : 'absolute inset-0 transition-all duration-500'} style={!pinned ? undefined : { opacity: active === i ? 1 : 0, transform: `translateY(${(i - active) * 24}px)` }} aria-hidden={pinned && active !== i}>
                    <div className="inline-flex rounded-full border border-line bg-card px-3 py-1 text-[11px] font-semibold text-brand-blue">{s.tag}</div>
                    <h2 className="mt-3 font-display text-3xl font-semibold leading-tight md:text-4xl">{s.title}</h2>
                    <p className="mt-3 max-w-md text-[15px] leading-relaxed text-muted">{s.body}</p>
                  </div>
                ))}
              </div>
              {pinned && (
                <div className="mt-6 flex gap-2" aria-hidden>
                  {STAGES.map((s, i) => <span key={s.tag} className="h-1 w-16 overflow-hidden rounded-full bg-line"><span className="block h-full bg-brand-blue transition-all" style={{ width: `${Math.min(100, Math.max(0, (seg - i) * 100))}%` }} /></span>)}
                </div>
              )}
            </div>
            <div className="relative aspect-[6/5] rounded-[24px] border border-line bg-card/80 p-4 shadow-[0_30px_80px_-50px_rgba(27,31,59,.5)] backdrop-blur">
              <StoryGraph stage={stage} />
            </div>
          </div>
        </div>
      </section>

      {/* Follow the trust band with a picture slot */}
      <section id="trust" className="relative overflow-hidden">
        <div className="absolute inset-0">
          {MEDIA.band ? <img src={MEDIA.band} alt="" className="h-full w-full object-cover object-right" /> : (
            <svg className="h-full w-full" preserveAspectRatio="xMidYMid slice" viewBox="0 0 1200 600" aria-hidden>
              <rect width="1200" height="600" fill="#1b1f3b" />
              {Array.from({ length: 18 }).map((_, i) => <path key={i} d={`M-50 ${60 + i * 32} C 300 ${20 + i * 30}, 700 ${120 + i * 28}, 1250 ${50 + i * 33}`} stroke="#3a3f6e" strokeWidth="1" fill="none" />)}
              <circle cx="980" cy="160" r="220" fill="#26307a" opacity=".55" />
              <circle cx="180" cy="520" r="200" fill="#8a6a2f" opacity=".25" />
            </svg>
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-navy via-navy/80 to-transparent" />
        </div>
        {!MEDIA.band && <Slot label="Picture" file="/media/band.jpg" />}
        <div className="relative mx-auto grid max-w-6xl gap-10 px-5 py-24 text-white lg:grid-cols-2">
          <div className="reveal">
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f2b46b]">The new angle</div>
            <h2 className="mt-3 font-display text-4xl font-semibold leading-tight md:text-5xl">Complaints are filed against colleges. <em className="text-[#c7cdf5]">Problems often start at the trust.</em></h2>
          </div>
          <div className="reveal space-y-4 text-[15px] leading-relaxed text-[#d8d6e6]" style={{ transitionDelay: '120ms' }}>
            <p>When salaries go unpaid at four colleges of the same society, in four regions, each Regional Office sees one late salary. SAMANVAY sees one employer.</p>
            <p>The Trust Links page shows every trust with open cases at two or more colleges, which bureaus hold them, which issues repeat, and where no single bureau can see the pattern.</p>
            <Link href={enter} className="inline-flex items-center gap-1.5 font-semibold text-white underline decoration-[#f2b46b] underline-offset-4 hover:decoration-2">Open Trust Links <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </div>
      </section>

      {/* what's inside */}
      <section id="built" className="mx-auto max-w-6xl px-5 py-24">
        <div className="reveal max-w-2xl">
          <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-saffron">What&apos;s inside</div>
          <h2 className="mt-3 font-display text-4xl font-semibold leading-tight">A working system, not a mock-up.</h2>
        </div>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {[
            { icon: Sparkles, t: 'AI that explains itself', d: 'MiniLM embeddings for meaning, a trained category classifier, fuzzy and acronym matching for names. Every link shows its reasons.' },
            { icon: Network, t: 'PostgreSQL with pg_trgm', d: 'Cases, clusters, trusts and users in a real database. Trigram search finds a college even when the name is misspelt.' },
            { icon: Lock, t: 'Real sign-in and roles', d: 'Hashed passwords and signed tokens. Each bureau sees its own cases plus any overlap that involves it. Senior management is read only.' },
            { icon: ScrollText, t: 'Tamper-evident audit', d: 'Every sign-in, view and decision is chained with SHA-256 in an append-only table. One click verifies the whole chain.' },
            { icon: Hourglass, t: 'SLA monitor', d: 'Overdue cases escalate on their own, up the chain the settings define, with a notification to the bureau.' },
            { icon: Fingerprint, t: 'Officers decide', d: 'Nothing is merged, moved or closed by the machine. It recommends a lead bureau; an officer accepts or dismisses.' },
          ].map((f, i) => (
            <div key={f.t} className="reveal group rounded-[20px] border border-line bg-card p-6 transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_24px_50px_-30px_rgba(27,31,59,.5)]" style={{ transitionDelay: `${(i % 3) * 90}ms` }}>
              <span className="inline-flex rounded-xl bg-ivory p-2.5 text-brand-blue transition-colors group-hover:bg-brand-blue group-hover:text-white"><f.icon className="h-5 w-5" /></span>
              <h3 className="mt-4 font-display text-xl font-semibold">{f.t}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-muted">{f.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* closing */}
      <section className="relative mx-5 mb-10 overflow-hidden rounded-[28px] md:mx-auto md:max-w-6xl">
        <div className="absolute inset-0">
          {MEDIA.closing ? <><img src={MEDIA.closing} alt="" className="h-full w-full object-cover object-bottom" /><div className="absolute inset-0 bg-gradient-to-b from-ivory/80 via-ivory/40 to-transparent" /></> : <div className="h-full w-full bg-[radial-gradient(800px_400px_at_20%_0%,#c7cdf5,transparent),radial-gradient(700px_400px_at_100%_100%,#ffd3a3,transparent)] bg-card" />}
        </div>
        {!MEDIA.closing && <Slot label="Picture" file="/media/closing.jpg" />}
        <div className="reveal relative px-8 py-16 text-center md:py-20">
          <h2 className="mx-auto max-w-2xl font-display text-4xl font-semibold leading-tight md:text-5xl">See it with real roles and a real database.</h2>
          <p className="mx-auto mt-4 max-w-lg text-muted">Sign in as PGRC, the Regulation Bureau, any Regional Office or senior management. All data is synthetic.</p>
          <div className="mt-8 flex justify-center"><MagneticButton href={enter}>{session ? 'Open dashboard' : 'Sign in to the demo'} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></MagneticButton></div>
        </div>
      </section>
      <footer className="pb-10 text-center text-[11px] text-muted">SAMANVAY · Team Neural Nexus V1 · prototype with synthetic data · all institution names are fictional</footer>
    </div>
  );
}
