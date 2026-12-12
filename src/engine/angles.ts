/**
 * Detectors for the three "new angle" candidates. Pure functions over cases + the seed extension,
 * so they run in the browser mock today and port 1:1 to the FastAPI backend later.
 * Like the rest of the engine, they only recommend: nothing is merged, moved or blocked automatically.
 */
import type { BureauCode, Case, Category } from '@/lib/types';
import type { ApprovalWindow, Hop, SeedExt, Trust } from '@/mock/seedExt';

const DAY = 86_400_000;
const isOpen = (c: Pick<Case, 'status'>) => c.status !== 'Disposed';
const days = (ms: number) => Math.round(ms / DAY);

// ─────────────────────────── 1. Follow the Trust (L3) ───────────────────────────

export interface TrustSignal {
  trust: Trust;
  /** Colleges of this trust that have open cases. */
  colleges: { aicteId: string; openCases: Case[] }[];
  bureaus: BureauCode[];
  /** Categories raised at two or more of the trust's colleges: a pattern at management level. */
  sharedCategories: Category[];
  /** True when no single bureau holds open cases from more than one of these colleges. */
  blindSpot: boolean;
  score: number;
  reasons: string[];
}

/**
 * L1 = same college across bureaus, L2 = same issue in different words.
 * L3 = different colleges run by the same trust/society, with open cases spread across bureaus.
 */
export function detectTrustOverlaps(cases: Case[], ext: Pick<SeedExt, 'trusts'>): TrustSignal[] {
  const openByInst = new Map<string, Case[]>();
  for (const c of cases) {
    if (!isOpen(c) || !c.match.aicteId) continue;
    const a = openByInst.get(c.match.aicteId) ?? [];
    a.push(c);
    openByInst.set(c.match.aicteId, a);
  }
  const out: TrustSignal[] = [];
  for (const trust of ext.trusts) {
    if (trust.institutionIds.length < 2) continue;
    const colleges = trust.institutionIds.map((id) => ({ aicteId: id, openCases: openByInst.get(id) ?? [] })).filter((x) => x.openCases.length);
    if (colleges.length < 2) continue;
    const all = colleges.flatMap((x) => x.openCases);
    const bureaus = [...new Set(all.map((c) => c.bureau))].sort();
    const catColleges = new Map<Category, Set<string>>();
    for (const x of colleges) for (const c of x.openCases) {
      const s = catColleges.get(c.category) ?? new Set<string>();
      s.add(x.aicteId);
      catColleges.set(c.category, s);
    }
    const sharedCategories = [...catColleges].filter(([, s]) => s.size >= 2).map(([k]) => k);
    const perBureauColleges = bureaus.map((b) => new Set(all.filter((c) => c.bureau === b).map((c) => c.match.aicteId)).size);
    const blindSpot = Math.max(...perBureauColleges) <= 1;

    const reasons = [
      `${colleges.length} colleges of ${trust.name} have ${all.length} open cases`,
      `Spread across ${bureaus.length} bureau${bureaus.length > 1 ? 's' : ''}: ${bureaus.join(', ')}`,
    ];
    if (sharedCategories.length) reasons.push(`Same issue at more than one college: ${sharedCategories.join(', ')}`);
    if (blindSpot) reasons.push('No single bureau can see more than one of these colleges');
    const score = Math.min(100, colleges.length * 15 + bureaus.length * 10 + sharedCategories.length * 15 + (blindSpot ? 15 : 0));
    out.push({ trust, colleges, bureaus, sharedCategories, blindSpot, score, reasons });
  }
  return out.sort((a, b) => b.score - a.score);
}

// ─────────────────────────── 2. Ping-pong tracker ───────────────────────────

export interface MovementSignal {
  caseId: string;
  path: BureauCode[];
  transfers: number;
  /** A bureau received the case back after sending it away. */
  loop: boolean;
  /** Days between receipt and arrival at the current/final bureau. */
  daysInTransit: number;
  reasons: string[];
}

export function analyseMovement(caseId: string, hops: Hop[]): MovementSignal {
  const path = hops.map((h) => h.bureau);
  const transfers = Math.max(0, hops.length - 1);
  const loop = path.some((b, i) => path.indexOf(b) < i);
  const daysInTransit = hops.length > 1 ? days(new Date(hops[hops.length - 1].enteredAt).getTime() - new Date(hops[0].enteredAt).getTime()) : 0;
  const reasons: string[] = [];
  if (loop) reasons.push(`Came back to ${path.find((b, i) => path.indexOf(b) < i)} after being sent away`);
  if (transfers >= 2) reasons.push(`Transferred ${transfers} times: ${path.join(' → ')}`);
  if (daysInTransit > 0) reasons.push(`${daysInTransit} days passed before it reached the bureau now holding it`);
  return { caseId, path, transfers, loop, daysInTransit, reasons };
}

export interface MovementReport {
  flagged: MovementSignal[];
  /** from → to → count, for a flow (Sankey) chart. */
  flows: { from: BureauCode; to: BureauCode; count: number; days: number }[];
  totalTransitDays: number;
}

export function detectPingPong(cases: Case[], ext: Pick<SeedExt, 'hops'>, opts: { openOnly?: boolean } = {}): MovementReport {
  const flagged: MovementSignal[] = [];
  const flowMap = new Map<string, { from: BureauCode; to: BureauCode; count: number; days: number }>();
  let totalTransitDays = 0;
  for (const c of cases) {
    if (opts.openOnly && !isOpen(c)) continue;
    const hops = ext.hops[c.caseId];
    if (!hops) continue;
    for (let i = 0; i < hops.length - 1; i++) {
      const key = `${hops[i].bureau}>${hops[i + 1].bureau}`;
      const f = flowMap.get(key) ?? { from: hops[i].bureau, to: hops[i + 1].bureau, count: 0, days: 0 };
      f.count++;
      f.days += days(new Date(hops[i + 1].enteredAt).getTime() - new Date(hops[i].enteredAt).getTime());
      flowMap.set(key, f);
    }
    const m = analyseMovement(c.caseId, hops);
    totalTransitDays += m.daysInTransit;
    if (m.loop || m.transfers >= 2) flagged.push(m);
  }
  flagged.sort((a, b) => b.daysInTransit - a.daysInTransit);
  return { flagged, flows: [...flowMap.values()].sort((a, b) => b.count - a.count), totalTransitDays };
}

// ─────────────────────────── 3. Approval-cycle radar ───────────────────────────

export interface ApprovalSignal {
  approval: ApprovalWindow;
  daysLeft: number;
  openCases: Case[];
  bureaus: BureauCode[];
  /** The bureau taking the approval decision holds none of the open cases. */
  decidingBureauUnaware: boolean;
  reasons: string[];
}

export function approvalRadar(cases: Case[], ext: Pick<SeedExt, 'approvals'>, now: Date, horizonDays = 30): ApprovalSignal[] {
  const openByInst = new Map<string, Case[]>();
  for (const c of cases) if (isOpen(c) && c.match.aicteId) {
    const a = openByInst.get(c.match.aicteId) ?? [];
    a.push(c);
    openByInst.set(c.match.aicteId, a);
  }
  const out: ApprovalSignal[] = [];
  for (const ap of ext.approvals) {
    const daysLeft = days(new Date(ap.decisionDue).getTime() - now.getTime());
    if (daysLeft < 0 || daysLeft > horizonDays) continue;
    const open = openByInst.get(ap.aicteId) ?? [];
    if (!open.length) continue;
    const bureaus = [...new Set(open.map((c) => c.bureau))].sort();
    const decidingBureauUnaware = !bureaus.includes(ap.decidingBureau);
    const reasons = [
      `${ap.kind} decision due in ${daysLeft} days (${ap.stage})`,
      `${open.length} open complaint${open.length > 1 ? 's' : ''} with ${bureaus.join(', ')}`,
    ];
    if (decidingBureauUnaware) reasons.push(`${ap.decidingBureau}, which decides, holds none of them`);
    out.push({ approval: ap, daysLeft, openCases: open, bureaus, decidingBureauUnaware, reasons });
  }
  return out.sort((a, b) => a.daysLeft - b.daysLeft || b.openCases.length - a.openCases.length);
}
