/* Prints what each of the three angle detectors finds on the synthetic data. Run: npm run angles:preview */
import { generateSeed, HERO_ID } from '../src/mock/seed';
import { generateSeedExt } from '../src/mock/seedExt';
import { approvalRadar, detectPingPong, detectTrustOverlaps } from '../src/engine/angles';
import { ANCHOR } from '../src/lib/constants';

const base = generateSeed('full');
const ext = generateSeedExt(base);
const name = (id: string) => base.institutions.find((i) => i.aicteId === id)?.name ?? id;
const region = (id: string) => base.institutions.find((i) => i.aicteId === id)?.region ?? '?';

console.log('\n=== 1. FOLLOW THE TRUST (L3: different colleges, same management) ===');
const trusts = detectTrustOverlaps(base.cases, ext);
const planted = new Set(ext.extTruth.multiCollegeTrusts);
console.log(`Signals: ${trusts.length} · planted trusts found: ${trusts.filter((t) => planted.has(t.trust.trustId)).length}/${planted.size} · blind spots: ${trusts.filter((t) => t.blindSpot).length}`);
const hero = trusts.find((t) => t.trust.institutionIds.includes(HERO_ID));
for (const t of [hero, ...trusts.filter((x) => x !== hero).slice(0, 2)].filter(Boolean)) {
  console.log(`\n${t!.trust.name} (chair ${t!.trust.chairman}) · score ${t!.score}`);
  t!.colleges.forEach((c) => console.log(`   ${name(c.aicteId)} [${region(c.aicteId)}]: ${c.openCases.map((x) => `${x.caseId} ${x.bureau} ${x.category}`).join('; ')}`));
  t!.reasons.forEach((r) => console.log(`   · ${r}`));
}

console.log('\n=== 2. PING-PONG TRACKER (cases bounced between bureaus) ===');
const pp = detectPingPong(base.cases, ext);
const plantedPP = new Set(ext.extTruth.pingPongCases);
console.log(`Flagged: ${pp.flagged.length} · planted loops found: ${pp.flagged.filter((f) => plantedPP.has(f.caseId)).length}/${plantedPP.size} · total days in transit: ${pp.totalTransitDays}`);
pp.flagged.slice(0, 3).forEach((f) => console.log(`   ${f.caseId}: ${f.path.join(' → ')} · ${f.reasons.join(' · ')}`));
console.log('   Busiest transfer routes: ' + pp.flows.slice(0, 4).map((f) => `${f.from}→${f.to} ×${f.count} (avg ${Math.round(f.days / f.count)} d)`).join(', '));

console.log('\n=== 3. APPROVAL-CYCLE RADAR (open complaints vs approval decisions due) ===');
const ar = approvalRadar(base.cases, ext, ANCHOR, 30);
console.log(`Approvals due in 30 days with open complaints: ${ar.length} · deciding bureau holds none: ${ar.filter((a) => a.decidingBureauUnaware).length}`);
ar.slice(0, 4).forEach((a) => console.log(`   ${name(a.approval.aicteId)}: ${a.reasons.join(' · ')}`));
