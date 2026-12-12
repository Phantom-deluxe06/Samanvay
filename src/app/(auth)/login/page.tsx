'use client';
import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Eye, FileSearch, Gavel, KeyRound, Loader2, MapPin, ShieldCheck } from 'lucide-react';
import { API_MODE } from '@/api/client';
import { REGIONAL_OFFICERS, REGIONS, ROLES } from '@/lib/constants';
import type { Region, RoleId, Session } from '@/lib/types';
import { useSession } from '@/store/session';
import { Button, Input } from '@/components/ui/primitives';
import { Select } from '@/components/ui/overlays';
import { homeFor } from '@/components/shell/nav';

const ICON: Record<RoleId, React.ReactNode> = {
  PGRC: <FileSearch className="h-4 w-4" />, RB: <Gavel className="h-4 w-4" />, RO: <MapPin className="h-4 w-4" />,
  SENIOR: <Eye className="h-4 w-4" />, ADMIN: <ShieldCheck className="h-4 w-4" />,
};

interface DemoAccount { email: string; name: string; role: RoleId; region?: Region }

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grain relative min-h-screen overflow-hidden bg-ivory">
      <img src="/media/hero-bg.jpg" alt="" aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[70%] w-full object-cover object-bottom opacity-80" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-ivory via-ivory/75 to-ivory/10" aria-hidden />
      <div className="blob blob-a left-[-120px] top-[-80px] h-[420px] w-[420px]" />
      <div className="blob blob-b bottom-[-140px] right-[-100px] h-[460px] w-[460px]" />
      <div className="relative mx-auto grid min-h-screen max-w-6xl items-center gap-10 px-5 py-10 lg:grid-cols-[1.05fr_1fr]">{children}</div>
    </div>
  );
}

function Intro() {
  return (
    <div className="fade-up">
      <Link href="/" className="font-display text-3xl font-semibold tracking-wide text-navy">SAMAN<span className="text-brand-saffron">VAY</span></Link>
      <h1 className="mt-6 font-display text-4xl font-semibold leading-[1.1] text-navy md:text-5xl">Sign in to see every bureau&apos;s cases <em className="text-brand-blue">in one place.</em></h1>
      <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted">Your role decides what you see. Officers see their own bureau plus any overlap that involves it. Senior management sees everything, read only.</p>
      <div className="mt-6 flex flex-wrap gap-2 text-xs text-muted">
        <span className="rounded-full border border-line bg-card px-3 py-1">Passwords hashed with bcrypt</span>
        <span className="rounded-full border border-line bg-card px-3 py-1">Signed session token, 8 hours</span>
        <span className="rounded-full border border-line bg-card px-3 py-1">Every sign-in written to the audit log</span>
      </div>
    </div>
  );
}

function RealLogin() {
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const setLive = useSession((s) => s.setLive);
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [demo, setDemo] = React.useState<{ accounts: DemoAccount[]; password?: string } | null>(null);

  React.useEffect(() => {
    fetch('/api/auth/demo-accounts').then((r) => r.json()).then(setDemo).catch(() => setDemo(null));
  }, []);

  const submit = async (e?: React.FormEvent, creds?: { email: string; password: string }) => {
    e?.preventDefault();
    const body = creds ?? { email, password };
    setBusy(true);
    setError(null);
    try {
      const r = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = (await r.json()) as { session?: Session; error?: string };
      if (!r.ok || !data.session) throw new Error(data.error || 'Sign-in failed');
      setLive(data.session);
      qc.clear();
      const next = params.get('next');
      router.push(next && next.startsWith('/') && !next.startsWith('//') ? next : homeFor(data.session.role));
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  const ro = demo?.accounts.filter((a) => a.role === 'RO') ?? [];
  const [region, setRegion] = React.useState<Region>('Southern');

  return (
    <div className="fade-up rounded-[24px] border border-line bg-card/90 p-6 shadow-[0_30px_80px_-50px_rgba(27,31,59,.6)] backdrop-blur md:p-8" style={{ animationDelay: '120ms' }}>
      <h2 className="font-display text-2xl font-semibold text-navy">Officer sign-in</h2>
      <form className="mt-5 space-y-3" onSubmit={submit}>
        <label className="block text-xs font-semibold text-navy">Email
          <Input className="mt-1 h-11" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="block text-xs font-semibold text-navy">Password
          <Input className="mt-1 h-11" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {error && <p role="alert" className="rounded-lg bg-[#fbe9e7] px-3 py-2 text-xs text-brand-red">{error}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <KeyRound />} Sign in</Button>
      </form>
      {!!demo?.accounts.length && (
        <div className="mt-6 border-t border-line pt-5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-saffron">Demo accounts</div>
          {demo.password && <p className="mt-1 text-xs text-muted">Every demo account uses the password <code className="rounded bg-ivory px-1.5 py-0.5 font-semibold text-navy">{demo.password}</code>. Tap a role to sign in with it.</p>}
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {ROLES.filter((r) => r.id !== 'RO').map((r) => {
              const a = demo.accounts.find((x) => x.role === r.id);
              if (!a) return null;
              return (
                <button key={r.id} disabled={busy} onClick={() => demo.password ? submit(undefined, { email: a.email, password: demo.password }) : (setEmail(a.email))}
                  className="group flex items-center gap-2 rounded-xl border border-line bg-ivory px-3 py-2 text-left transition-all hover:-translate-y-0.5 hover:border-brand-blue/40 hover:shadow-[0_10px_24px_-18px_rgba(38,48,122,.7)] disabled:opacity-50">
                  <span className="rounded-lg bg-card p-1.5 text-brand-blue">{ICON[r.id]}</span>
                  <span className="min-w-0 flex-1"><span className="block text-[13px] font-semibold text-navy">{r.label}</span><span className="block truncate text-[11px] text-muted">{a.email}</span></span>
                  <ArrowRight className="h-3.5 w-3.5 text-muted transition-transform group-hover:translate-x-0.5" />
                </button>
              );
            })}
            {ro.length > 0 && (
              <div className="flex items-center gap-2 rounded-xl border border-line bg-ivory px-3 py-2 sm:col-span-2">
                <span className="rounded-lg bg-card p-1.5 text-brand-blue">{ICON.RO}</span>
                <span className="text-[13px] font-semibold text-navy">Regional Officer</span>
                <div className="ml-auto w-44"><Select ariaLabel="Region" value={region} onValueChange={(v) => setRegion(v as Region)} options={REGIONS.map((x) => ({ value: x, label: `${x} · ${REGIONAL_OFFICERS[x]}` }))} /></div>
                <Button size="sm" disabled={busy} onClick={() => { const a = ro.find((x) => x.region === region); if (a && demo.password) void submit(undefined, { email: a.email, password: demo.password }); else if (a) setEmail(a.email); }}>Go</Button>
              </div>
            )}
          </div>
        </div>
      )}
      <p className="mt-5 text-center text-[11px] text-muted">Prototype · synthetic data · SIH 2026 PS 26264 · all institution names are fictional</p>
    </div>
  );
}

function MockLogin() {
  const router = useRouter();
  const qc = useQueryClient();
  const { signIn } = useSession();
  const [region, setRegion] = React.useState<Region>('Southern');
  const choose = (id: RoleId) => {
    const role = ROLES.find((r) => r.id === id)!;
    signIn({ role: id, officer: id === 'RO' ? REGIONAL_OFFICERS[region] : role.officer, region: id === 'RO' ? region : undefined });
    qc.invalidateQueries();
    router.push(homeFor(id));
  };
  return (
    <div className="fade-up space-y-2 rounded-[24px] border border-line bg-card/90 p-6 backdrop-blur" style={{ animationDelay: '120ms' }}>
      <h2 className="font-display text-2xl font-semibold text-navy">Offline demo</h2>
      <p className="text-xs text-muted">This build runs without a server, so there is no password. Pick a role.</p>
      {ROLES.map((r) => (
        <div key={r.id} className="flex items-center gap-2 rounded-xl border border-line bg-ivory px-3 py-2">
          <span className="rounded-lg bg-card p-1.5 text-brand-blue">{ICON[r.id]}</span>
          <span className="flex-1 text-[13px] font-semibold text-navy">{r.label}</span>
          {r.id === 'RO' && <div className="w-36"><Select ariaLabel="Region" value={region} onValueChange={(v) => setRegion(v as Region)} options={REGIONS.map((x) => ({ value: x, label: x }))} /></div>}
          <Button size="sm" onClick={() => choose(r.id)}>Continue</Button>
        </div>
      ))}
    </div>
  );
}

export default function LoginPage() {
  return (
    <Shell>
      <Intro />
      <React.Suspense fallback={null}>{API_MODE === 'mock' ? <MockLogin /> : <RealLogin />}</React.Suspense>
    </Shell>
  );
}
