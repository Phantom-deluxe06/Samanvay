/**
 * Seed extension for the three "new angle" candidates. It sits on top of the base seed and never changes it,
 * so every existing screen keeps working. It uses its own RNG seed, so the base data stays identical.
 *
 *  1. Trusts / societies  → "Follow the Trust" (L3 overlap: different colleges, same management)
 *  2. Case movement hops  → "Ping-pong tracker" (cases bounced between bureaus, days lost in transit)
 *  3. Approval calendar   → "Approval-cycle radar" (open complaints on colleges whose approval decision is near)
 *
 * All names are fictional. Planted patterns are listed in `extTruth` so the detectors can be measured.
 */
import type { BureauCode, Case, Institution } from '@/lib/types';
import type { SeedResult } from './seed';
import { HERO_ID } from './seed';
import { Rng } from './rng';
import { ANCHOR, REGION_TO_BUREAU } from '@/lib/constants';

const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString();
export const EXT_SEED = 2027;

export interface Trust {
  trustId: string;
  name: string;
  chairman: string;
  institutionIds: string[];
}

export interface Hop {
  bureau: BureauCode;
  enteredAt: string;
  leftAt?: string;
  /** Why the case left this bureau (only for hops that ended in a transfer). */
  reason?: string;
}

export type ApprovalStage = 'Application filed' | 'Scrutiny' | 'Expert visit' | 'Decision pending';

export interface ApprovalWindow {
  aicteId: string;
  /** The approval being decided (e.g. extension of approval for the next academic year). */
  kind: 'Extension of approval' | 'Increase in intake' | 'New course';
  stage: ApprovalStage;
  decisionDue: string;
  /** Bureau that takes the approval decision. */
  decidingBureau: BureauCode;
}

export interface SeedExt {
  trusts: Trust[];
  trustOf: Record<string, string>;
  hops: Record<string, Hop[]>;
  approvals: ApprovalWindow[];
  extTruth: {
    multiCollegeTrusts: string[];
    pingPongCases: string[];
    approvalCollisions: string[];
  };
}

const TRUST_WORDS = ['Educational', 'Charitable', 'Knowledge', 'Vidya', 'Gyan', 'Seva', 'Shiksha', 'Saraswati', 'Pragati', 'Jyothi'];
const TRUST_TAIL = ['Trust', 'Society', 'Foundation', 'Educational Trust', 'Welfare Society'];
const CHAIR_FIRST = ['R.', 'K.', 'S.', 'M.', 'P.', 'V.', 'A.', 'G.', 'N.', 'T.'];
const CHAIR_LAST = ['Raghavan', 'Menon', 'Chandrasekar', 'Kulkarni', 'Banerjee', 'Shetty', 'Joshi', 'Pillai', 'Verma', 'Naidu'];
const TRANSFER_REASONS = [
  'Subject matter falls under the other bureau',
  'Institution located in another region',
  'Regulatory action needed, not grievance redressal',
  'Grievance part, not regulatory',
  'Returned: not within our remit',
];

const isOpen = (c: Case) => c.status !== 'Disposed';

export function generateSeedExt(base: SeedResult, now: Date = ANCHOR): SeedExt {
  const rng = new Rng(EXT_SEED);
  const nowT = now.getTime();
  const insts = base.institutions;
  const byInst = new Map<string, Case[]>();
  for (const c of base.cases) {
    const id = base.truth.caseInstitution[c.caseId] ?? c.match.aicteId;
    if (!id) continue;
    if (!byInst.has(id)) byInst.set(id, []);
    byInst.get(id)!.push(c);
  }
  const openCount = (id: string) => (byInst.get(id) ?? []).filter(isOpen).length;

  // ---------- 1. Trusts ----------
  const trusts: Trust[] = [];
  const trustOf: Record<string, string> = {};
  let tn = 0;
  const trustName = () => {
    const a = rng.pick(TRUST_WORDS);
    let b = rng.pick(TRUST_WORDS);
    while (b === a) b = rng.pick(TRUST_WORDS);
    return `${a} ${b} ${rng.pick(TRUST_TAIL)}`;
  };
  const newTrust = (ids: string[]): Trust => {
    const t: Trust = {
      trustId: `TR-${String(++tn).padStart(4, '0')}`,
      name: trustName(),
      chairman: `${rng.pick(CHAIR_FIRST)} ${rng.pick(CHAIR_LAST)}`,
      institutionIds: ids,
    };
    trusts.push(t);
    ids.forEach((id) => (trustOf[id] = t.trustId));
    return t;
  };

  // Planted multi-college trusts: colleges in different regions that each have open cases, so no single
  // bureau sees more than one of them. The hero institution's trust is the demo story.
  const withOpen = rng.shuffle(insts.filter((i) => i.aicteId !== HERO_ID && openCount(i.aicteId) > 0).map((i) => i.aicteId));
  const used = new Set<string>([HERO_ID]);
  const take = (n: number, avoidRegion?: string, prefer?: (id: string) => boolean): string[] => {
    const out: string[] = [];
    const regions = new Set<string>(avoidRegion ? [avoidRegion] : []);
    const order = prefer ? [...withOpen.filter(prefer), ...withOpen.filter((id) => !prefer(id))] : withOpen;
    for (const id of order) {
      if (out.length >= n) break;
      if (used.has(id)) continue;
      const r = insts.find((i) => i.aicteId === id)!.region;
      if (regions.has(r) && rng.chance(0.8)) continue; // prefer spreading across regions
      out.push(id); used.add(id); regions.add(r);
    }
    return out;
  };
  const hero = insts.find((i) => i.aicteId === HERO_ID)!;
  // Demo story: unpaid salaries at colleges of the same trust in different regions, each seen by a different bureau.
  const hasOpenSalary = (id: string) => (byInst.get(id) ?? []).some((c) => isOpen(c) && c.category === 'Salary not paid' && c.bureau !== 'PGRC');
  const heroTrust = newTrust([HERO_ID, ...take(3, hero.region, hasOpenSalary)]);
  heroTrust.name = 'Sri Venkatesa Educational and Charitable Trust';
  heroTrust.chairman = 'R. Venkatesan';
  const multi = [heroTrust.trustId];
  for (let k = 0; k < 11; k++) multi.push(newTrust(take(rng.int(2, 5))).trustId);
  // Everyone else: mostly one college per trust, some small same-city pairs (normal, not suspicious).
  const rest = insts.filter((i) => !trustOf[i.aicteId]);
  for (let k = 0; k < rest.length; ) {
    const a = rest[k];
    const b = rest[k + 1];
    if (b && b.city === a.city && rng.chance(0.15)) { newTrust([a.aicteId, b.aicteId]); k += 2; }
    else { newTrust([a.aicteId]); k += 1; }
  }

  // ---------- 2. Case movement hops ----------
  const hops: Record<string, Hop[]> = {};
  const pingPong: string[] = [];
  const bureausFor = (inst: Institution | undefined): BureauCode[] => ['PGRC', 'RB', inst ? REGION_TO_BUREAU[inst.region] : 'RO-S'];
  const openCases = base.cases.filter(isOpen);
  const loopCandidates = new Set(rng.shuffle(openCases.filter((c) => !c.caseId.startsWith('PG/2026/088') && c.caseId !== 'RB/2026/01273').map((c) => c.caseId)).slice(0, 24));
  for (const c of base.cases) {
    const start = new Date(c.receivedAt).getTime();
    const end = c.disposedAt ? new Date(c.disposedAt).getTime() : nowT;
    const transferAct = c.actions.find((a) => a.type === 'Transferred');
    if (loopCandidates.has(c.caseId)) {
      // A → B → (C →) A : the case comes back to where it started; the last hop is the current bureau.
      const inst = insts.find((i) => i.aicteId === base.truth.caseInstitution[c.caseId]);
      const pool = bureausFor(inst).filter((b) => b !== c.bureau);
      const path: BureauCode[] = rng.chance(0.5) ? [c.bureau, pool[0], c.bureau] : [c.bureau, pool[0], pool[1], c.bureau];
      const span = Math.max(end - start, DAY * path.length * 3);
      const cuts = path.map((_, k) => start + (span * k) / path.length);
      hops[c.caseId] = path.map((b, k) => ({
        bureau: b,
        enteredAt: iso(cuts[k]),
        leftAt: k < path.length - 1 ? iso(cuts[k + 1]) : undefined,
        reason: k < path.length - 1 ? rng.pick(TRANSFER_REASONS) : undefined,
      }));
      pingPong.push(c.caseId);
    } else if (transferAct) {
      const from = transferAct.bureau;
      const at = new Date(transferAct.at).getTime();
      hops[c.caseId] = [
        { bureau: from, enteredAt: c.receivedAt, leftAt: iso(at), reason: transferAct.remarks ?? rng.pick(TRANSFER_REASONS) },
        { bureau: c.bureau, enteredAt: iso(at), leftAt: c.disposedAt },
      ];
    } else {
      hops[c.caseId] = [{ bureau: c.bureau, enteredAt: c.receivedAt, leftAt: c.disposedAt }];
    }
  }

  // ---------- 3. Approval calendar ----------
  const approvals: ApprovalWindow[] = [];
  const collisions: string[] = [];
  const stages: ApprovalStage[] = ['Application filed', 'Scrutiny', 'Expert visit', 'Decision pending'];
  for (const i of insts) {
    const forced = i.aicteId === HERO_ID || multi.slice(0, 4).some((t) => trusts.find((x) => x.trustId === t)!.institutionIds.includes(i.aicteId));
    const due = forced ? nowT + DAY * rng.int(9, 21) : nowT + DAY * rng.int(5, 150);
    const stage = due - nowT < DAY * 25 ? 'Decision pending' : rng.pick(stages.slice(0, 3));
    approvals.push({
      aicteId: i.aicteId,
      kind: rng.weighted([['Extension of approval', 80], ['Increase in intake', 12], ['New course', 8]] as const),
      stage,
      decisionDue: iso(due),
      decidingBureau: REGION_TO_BUREAU[i.region],
    });
    if (due - nowT < DAY * 30 && openCount(i.aicteId) > 0) collisions.push(i.aicteId);
  }

  return { trusts, trustOf, hops, approvals, extTruth: { multiCollegeTrusts: multi, pingPongCases: pingPong, approvalCollisions: collisions } };
}

