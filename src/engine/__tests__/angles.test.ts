import { beforeAll, describe, expect, it } from 'vitest';
import { generateSeed, HERO_ID, type SeedResult } from '@/mock/seed';
import { generateSeedExt, type SeedExt } from '@/mock/seedExt';
import { analyseMovement, approvalRadar, detectPingPong, detectTrustOverlaps } from '@/engine/angles';
import { ANCHOR } from '@/lib/constants';

let base: SeedResult;
let ext: SeedExt;

beforeAll(() => {
  base = generateSeed('full');
  ext = generateSeedExt(base);
});

describe('seed extension', () => {
  it('is deterministic and leaves the base seed alone', () => {
    const again = generateSeedExt(generateSeed('full'));
    expect(again.trusts.length).toBe(ext.trusts.length);
    expect(again.extTruth).toEqual(ext.extTruth);
    expect(base.cases.length).toBe(2000);
  });
  it('gives every institution exactly one trust', () => {
    expect(Object.keys(ext.trustOf).length).toBe(base.institutions.length);
  });
});

describe('Follow the Trust (L3)', () => {
  it('finds most planted multi-college trusts and the hero trust', () => {
    const sig = detectTrustOverlaps(base.cases, ext);
    const planted = new Set(ext.extTruth.multiCollegeTrusts);
    const found = sig.filter((s) => planted.has(s.trust.trustId)).length;
    expect(found / planted.size).toBeGreaterThanOrEqual(0.8);
    const hero = sig.find((s) => s.trust.institutionIds.includes(HERO_ID))!;
    expect(hero.colleges.length).toBeGreaterThanOrEqual(3);
    expect(hero.sharedCategories).toContain('Salary not paid');
  });
});

describe('Ping-pong tracker', () => {
  it('flags loops and counts transfers', () => {
    const m = analyseMovement('X', [
      { bureau: 'PGRC', enteredAt: '2026-01-01T00:00:00Z', leftAt: '2026-01-05T00:00:00Z' },
      { bureau: 'RB', enteredAt: '2026-01-05T00:00:00Z', leftAt: '2026-01-11T00:00:00Z' },
      { bureau: 'PGRC', enteredAt: '2026-01-11T00:00:00Z' },
    ]);
    expect(m.loop).toBe(true);
    expect(m.transfers).toBe(2);
    expect(m.daysInTransit).toBe(10);
  });
  it('finds every planted loop', () => {
    const r = detectPingPong(base.cases, ext);
    const flagged = new Set(r.flagged.map((f) => f.caseId));
    for (const id of ext.extTruth.pingPongCases) expect(flagged.has(id)).toBe(true);
  });
});

describe('Approval-cycle radar', () => {
  it('lists approvals due soon on colleges with open complaints, nearest first', () => {
    const r = approvalRadar(base.cases, ext, ANCHOR, 30);
    expect(r.length).toBeGreaterThan(0);
    for (let i = 1; i < r.length; i++) expect(r[i - 1].daysLeft).toBeLessThanOrEqual(r[i].daysLeft);
    expect(r.some((s) => s.approval.aicteId === HERO_ID)).toBe(true);
  });
});
