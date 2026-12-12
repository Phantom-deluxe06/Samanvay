'use client';
import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, EyeOff, Network } from 'lucide-react';
import { useTrusts } from '@/api/hooks';
import type { TrustView } from '@/api/types';
import { Card } from '@/components/ui/primitives';
import { BureauTag } from '@/components/common/badges';
import { EmptyState, ErrorState, KpiCard, LoadingCards, PageHeader } from '@/components/common/states';
import { ExportMenu } from '@/components/common/ExportMenu';
import { BUREAU_SHORT } from '@/lib/constants';

function TrustCard({ t }: { t: TrustView }) {
  return (
    <Link
      href={`/trusts/${t.trustId}`}
      className="group block rounded-card border border-line bg-card p-4 transition-all hover:-translate-y-0.5 hover:shadow-[0_12px_30px_-18px_rgba(27,31,59,.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-saffron">L3 · same management</div>
          <h2 className="mt-1 font-display text-lg font-semibold leading-snug text-navy">{t.name}</h2>
          <p className="text-xs text-muted">Chair {t.chairman} · {t.trustId}</p>
        </div>
        <div className="shrink-0 text-right">
          <div className="font-display text-3xl font-semibold tabular-nums text-navy">{t.collegesWithOpen}</div>
          <div className="text-[11px] text-muted">colleges with<br />open cases</div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {t.bureaus.map((b) => <BureauTag key={b} bureau={b} />)}
        <span className="text-xs text-muted">· {t.openCases} open cases</span>
      </div>
      {t.sharedCategories.length > 0 && (
        <p className="mt-2 text-[13px] text-navy">
          Same issue at more than one college: <strong>{t.sharedCategories.join(', ')}</strong>
        </p>
      )}
      <div className="mt-3 flex items-center justify-between">
        {t.blindSpot ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#fdf1e2] px-2 py-0.5 text-[11px] font-semibold text-brand-saffron"><EyeOff className="h-3 w-3" /> No bureau sees more than one college</span>
        ) : <span />}
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-blue">Follow the trust <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" /></span>
      </div>
    </Link>
  );
}

export default function TrustsPage() {
  const { data, isLoading, error, refetch } = useTrusts();
  const [only, setOnly] = React.useState<'all' | 'blind' | 'shared'>('all');
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  const rows = (data ?? []).filter((t) => only === 'all' || (only === 'blind' ? t.blindSpot : t.sharedCategories.length > 0));
  const count = (fn: (t: TrustView) => boolean) => (data ?? []).filter(fn).length;

  return (
    <>
      <PageHeader
        title="Trust Links (L3)"
        subtitle="L1 links one college across bureaus and L2 links the same issue in different words. L3 links different colleges run by the same trust or society, whose open cases sit with different bureaus."
        actions={
          <ExportMenu
            title="Trust links (L3)"
            fileName="samanvay-trust-links"
            columns={[{ key: 'id', label: 'Trust ID' }, { key: 'name', label: 'Trust' }, { key: 'chair', label: 'Chair' }, { key: 'colleges', label: 'Colleges with open cases' }, { key: 'open', label: 'Open cases' }, { key: 'bureaus', label: 'Bureaus' }, { key: 'shared', label: 'Shared issues' }, { key: 'blind', label: 'Blind spot' }]}
            getRows={() => rows.map((t) => ({ id: t.trustId, name: t.name, chair: t.chairman, colleges: t.collegesWithOpen, open: t.openCases, bureaus: t.bureaus.map((b) => BUREAU_SHORT[b]).join(', '), shared: t.sharedCategories.join(', '), blind: t.blindSpot ? 'Yes' : 'No' }))}
          />
        }
      />
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KpiCard label="Trusts with cases at 2+ colleges" value={isLoading ? '…' : count(() => true)} tone="navy" onClick={() => setOnly('all')} active={only === 'all'} />
        <KpiCard label="Same issue at several colleges" value={isLoading ? '…' : count((t) => t.sharedCategories.length > 0)} tone="saffron" hint="a pattern at management level" onClick={() => setOnly('shared')} active={only === 'shared'} />
        <KpiCard label="Blind spots" value={isLoading ? '…' : count((t) => t.blindSpot)} tone="red" hint="no bureau sees more than one college" onClick={() => setOnly('blind')} active={only === 'blind'} />
      </div>
      {isLoading ? (
        <LoadingCards count={4} className="md:grid-cols-2" />
      ) : rows.length ? (
        <div className="grid gap-4 md:grid-cols-2" data-tour="trust-list">{rows.map((t) => <TrustCard key={t.trustId} t={t} />)}</div>
      ) : (
        <Card><EmptyState title="No trust links here" body="A trust appears when two or more of its colleges have open cases. Bureau officers see a trust once one of those cases is with their bureau." /></Card>
      )}
      <p className="mt-4 flex items-center gap-1.5 text-xs text-muted"><Network className="h-3.5 w-3.5" /> The system recommends and officers decide: a trust link never merges, moves or closes a case.</p>
    </>
  );
}
