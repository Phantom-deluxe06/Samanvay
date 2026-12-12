'use client';
import * as React from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useParams, useRouter } from 'next/navigation';
import type { ColumnDef } from '@tanstack/react-table';
import { ArrowLeft, EyeOff, Lock } from 'lucide-react';
import { useTrust } from '@/api/hooks';
import type { TrustCaseRef } from '@/api/types';
import { BUREAU_NAMES, BUREAU_SHORT } from '@/lib/constants';
import { caseHref, fmtDate } from '@/lib/utils';
import { Card, CardBody, CardHeader, Skeleton } from '@/components/ui/primitives';
import { BureauTag, RiskBadge, SlaBadge, StatusPill } from '@/components/common/badges';
import { DataTable } from '@/components/common/DataTable';
import { ErrorState, LoadingCards } from '@/components/common/states';

const TrustGraph = dynamic(() => import('@/components/trusts/TrustGraph'), { ssr: false, loading: () => <Skeleton className="h-[480px] w-full" /> });

export default function TrustPage() {
  const router = useRouter();
  const params = useParams<{ trustId: string }>();
  const id = decodeURIComponent(params.trustId);
  const { data: t, isLoading, error, refetch } = useTrust(id);

  const nameOf = React.useMemo(() => new Map((t?.colleges ?? []).map((c) => [c.aicteId, c])), [t]);
  const columns = React.useMemo<ColumnDef<TrustCaseRef, unknown>[]>(() => [
    {
      id: 'caseId', header: 'Case', accessorKey: 'caseId',
      cell: ({ row }) => row.original.canOpen
        ? <Link href={caseHref(row.original.caseId)} onClick={(e) => e.stopPropagation()} className="font-semibold text-brand-blue hover:underline">{row.original.caseId}</Link>
        : <span className="inline-flex items-center gap-1 font-semibold text-muted" title="Held by another bureau: coordinate through the trust note, not the case file"><Lock className="h-3 w-3" />{row.original.caseId}</span>,
    },
    { id: 'college', header: 'College', accessorFn: (r) => nameOf.get(r.aicteId)?.name ?? r.aicteId, cell: ({ row }) => <div className="max-w-[260px]"><div className="truncate font-medium">{nameOf.get(row.original.aicteId)?.name}</div><div className="text-[11px] text-muted">{nameOf.get(row.original.aicteId)?.region}</div></div> },
    { id: 'bureau', header: 'Bureau', accessorKey: 'bureau', cell: ({ row }) => <BureauTag bureau={row.original.bureau} /> },
    { id: 'category', header: 'Issue', accessorKey: 'category' },
    { id: 'status', header: 'Status', accessorKey: 'status', cell: ({ row }) => <StatusPill status={row.original.status} overdue={row.original.overdue} /> },
    { id: 'sla', header: 'SLA', accessorKey: 'daysLeft', cell: ({ row }) => <SlaBadge daysLeft={row.original.daysLeft} disposed={false} /> },
    { id: 'received', header: 'Received', accessorKey: 'receivedAt', cell: ({ row }) => <span className="whitespace-nowrap text-xs text-muted">{fmtDate(row.original.receivedAt)}</span> },
  ], [nameOf]);

  if (isLoading) return <LoadingCards count={2} className="lg:grid-cols-2" />;
  if (error || !t) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <>
      <Link href="/trusts" className="inline-flex items-center gap-1 text-xs font-semibold text-brand-blue hover:underline"><ArrowLeft className="h-3.5 w-3.5" /> Trust links</Link>
      <div className="mb-4 mt-1 grid gap-4 lg:grid-cols-[1fr_340px]">
        <Card className="overflow-hidden">
          <div className="border-b border-line bg-[linear-gradient(120deg,#fbf8f1,#f3ecdc)] px-5 py-4">
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-saffron">{t.signal ? 'L3 · different colleges, same management' : 'Trust profile'}</div>
            <h1 className="mt-1 font-display text-2xl font-semibold text-navy">{t.name}</h1>
            <p className="mt-0.5 text-[13px] text-muted">Chair {t.chairman} · {t.trustId} · runs {t.colleges.length} college{t.colleges.length > 1 ? 's' : ''}</p>
          </div>
          <CardBody className="p-0" data-tour="trust-graph">
            <TrustGraph trust={t} onSelectCase={(cid) => router.push(caseHref(cid))} onSelectCollege={(aid) => router.push(`/institutions/${encodeURIComponent(aid)}`)} />
          </CardBody>
          <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-2 text-[11px] text-muted">
            <span>Circles are open cases, coloured by bureau.</span><span>Red ring: overdue.</span><span>Dashed: held by another bureau.</span>
          </div>
        </Card>
        <div className="space-y-4">
          <Card data-tour="trust-why">
            <CardHeader title="Why these colleges were linked" subtitle="Plain reasons, so an officer can check them" />
            <CardBody>
              {t.reasons.length ? (
                <ul className="space-y-2 text-[13px] text-navy">{t.reasons.map((r) => <li key={r} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-saffron" />{r}</li>)}</ul>
              ) : <p className="text-[13px] text-muted">Only one of this trust&apos;s colleges has open cases, so there is no L3 link right now.</p>}
              {t.blindSpot && (
                <p className="mt-3 flex items-start gap-1.5 rounded-md bg-[#fdf1e2] p-2 text-xs text-[#7a3e06]"><EyeOff className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Before SAMANVAY, each bureau saw one college at a time. This pattern was invisible to all of them.</p>
              )}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Bureaus involved" />
            <CardBody className="space-y-1.5">
              {t.bureaus.map((b) => (
                <div key={b} className="flex items-center justify-between text-[13px]">
                  <span className="flex items-center gap-2"><BureauTag bureau={b} /> <span className="text-muted">{BUREAU_NAMES[b]}</span></span>
                  <span className="font-semibold tabular-nums">{t.cases.filter((c) => c.bureau === b).length}</span>
                </div>
              ))}
              <p className="pt-2 text-[11px] text-muted">Suggested next step: one shared note to {t.bureaus.map((b) => BUREAU_SHORT[b]).join(', ')} before any bureau issues a notice to a college of this trust.</p>
            </CardBody>
          </Card>
        </div>
      </div>
      <Card className="mb-4">
        <CardHeader title="Colleges of this trust" />
        <div className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-4">
          {t.colleges.map((c) => (
            <Link key={c.aicteId} href={`/institutions/${encodeURIComponent(c.aicteId)}`} className="bg-card p-3 transition-colors hover:bg-bg">
              <div className="truncate text-[13px] font-semibold text-navy">{c.name}</div>
              <div className="text-[11px] text-muted">{c.city} · {c.region} · {c.aicteId}</div>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-xs"><strong className="tabular-nums">{c.openCases}</strong> open / {c.totalCases}</span>
                <RiskBadge risk={c.risk} />
              </div>
            </Link>
          ))}
        </div>
      </Card>
      <DataTable columns={columns} data={t.cases} getRowId={(r) => r.caseId} onRowClick={(r) => r.canOpen && router.push(caseHref(r.caseId))} emptyTitle="No open cases" emptyBody="None of this trust's colleges has an open case." initialSorting={[{ id: 'received', desc: true }]} />
      <p className="mt-2 text-[11px] text-muted">Officers see the facts needed to coordinate on another bureau&apos;s case (bureau, issue, status, timeline) but not the complainant&apos;s details. Every trust view is written to the audit log.</p>
    </>
  );
}
