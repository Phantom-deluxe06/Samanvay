// End-to-end checks over HTTP against the running app. Usage: node e2e.mjs http://127.0.0.1:3200
const B = process.argv[2];
const PW = 'Samanvay@2026';
const results = [];
const ok = (name, pass, info = '') => { results.push({ name, pass, info }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${info ? '  ' + info : ''}`); };
async function login(email) {
  const r = await fetch(B + '/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: PW }) });
  const c = (r.headers.get('set-cookie') || '').split(';')[0];
  return { status: r.status, cookie: c, body: await r.json().catch(() => ({})) };
}
async function call(cookie, method, ...args) {
  const r = await fetch(`${B}/api/v1/${method}`, { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify({ args }) });
  const raw = await r.json().catch(() => null); const j = raw && "data" in raw ? raw.data : raw;
  return { status: r.status, j };
}
async function page(cookie, path) {
  const r = await fetch(B + path, { headers: cookie ? { cookie } : {}, redirect: 'manual' });
  return { status: r.status, loc: r.headers.get('location'), html: r.status === 200 ? await r.text() : '' };
}

// public pages
for (const p of ['/', '/login']) { const r = await page(null, p); ok(`public page ${p}`, r.status === 200, String(r.status)); }
const land = await page(null, '/');
ok('landing has hero photo', land.html.includes('/media/hero-campus.webp'));
ok('landing has trust band picture', land.html.includes('/media/band.jpg'));
ok('landing has closing picture', land.html.includes('/media/closing.jpg'));
ok('landing story has all three stages in HTML', ['L1 · same college', 'L2 · same issue', 'L3 · same trust'].every((t) => land.html.includes(t)));
ok('landing no longer clips sticky (overflow-x clip)', land.html.includes('overflow-x:clip'));
const guard = await page(null, '/overview');
ok('dashboard needs sign-in', guard.status === 307 && (guard.loc || '').includes('/login'), `${guard.status} -> ${guard.loc}`);
const bad = await login('pgrc@samanvay.demo'.replace('pgrc', 'nobody'));
ok('wrong account refused', bad.status === 401, String(bad.status));

const accounts = (await (await fetch(B + '/api/auth/demo-accounts')).json()).accounts;
ok('demo accounts listed', accounts.length === 12, String(accounts.length));

const pages = ['/overview', '/cases', '/overlaps', '/trusts', '/institutions', '/needs-confirmation', '/sla', '/reports', '/audit', '/settings'];
for (const a of accounts) {
  const L = await login(a.email);
  if (L.status !== 200) { ok(`${a.email} sign-in`, false, String(L.status)); continue; }
  const me = await (await fetch(B + '/api/auth/me', { headers: { cookie: L.cookie } })).json();
  const role = me.session?.role;
  let pagesOk = 0;
  for (const p of pages) { const r = await page(L.cookie, p); if (r.status === 200) pagesOk++; }
  const ov = await call(L.cookie, 'getOverview');
  const cases = await call(L.cookie, 'listCases');
  const trusts = await call(L.cookie, 'listTrusts');
  const cl = await call(L.cookie, 'listClusters');
  const n = await call(L.cookie, 'listNotifications');
  const fine = ov.status === 200 && cases.status === 200 && trusts.status === 200 && cl.status === 200 && n.status === 200 && pagesOk === pages.length;
  ok(`${a.email} (${role}) sign-in, ${pages.length} pages, overview, cases, trusts, overlaps`, fine,
    `pages ${pagesOk}/${pages.length}, cases ${cases.j?.length ?? cases.status}, trusts ${trusts.j?.length ?? trusts.status}, overlaps ${cl.j?.length ?? cl.status}`);
  // open a case, a trust and an overlap page of this role
  if (cases.j?.length) {
    const c = cases.j[0]; c.id = c.id ?? c.caseId;
    const g = await call(L.cookie, 'getCase', c.id);
    const pg = await page(L.cookie, `/cases/${encodeURIComponent(c.id)}`);
    ok(`  ${role}: open case ${c.id}`, g.status === 200 && pg.status === 200, `${g.status}/${pg.status}`);
    if (c.institution?.aicteId || c.aicteId) {
      const id = c.institution?.aicteId || c.aicteId;
      const gi = await call(L.cookie, 'getInstitution', id);
      ok(`  ${role}: open institution ${id}`, gi.status === 200, String(gi.status));
    }
  }
  if (trusts.j?.length) {
    const t = trusts.j[0]; t.id = t.id ?? t.trustId;
    const gt = await call(L.cookie, 'getTrust', t.id);
    const pt = await page(L.cookie, `/trusts/${encodeURIComponent(t.id)}`);
    ok(`  ${role}: open trust "${t.name}"`, gt.status === 200 && pt.status === 200, `${gt.status}/${pt.status}, ${gt.j?.colleges?.length ?? '?'} colleges`);
  }
  if (cl.j?.length) {
    const k = cl.j[0];
    const gk = await call(L.cookie, "getCluster", k.id ?? k.clusterId);
    ok(`  ${role}: open overlap`, gk.status === 200, String(gk.status));
  }
}

// write flows as PGRC: register a case that overlaps, then act on it
const P = await login('pgrc@samanvay.demo');
const sug = await call(P.cookie, 'suggestCategory', 'The college has not paid faculty salaries for four months and staff are protesting');
ok('AI category suggestion', sug.status === 200 && !!sug.j?.category, `${sug.j?.category} (${sug.j?.method}, ${Math.round((sug.j?.confidence ?? 0) * 100)}%)`);
const inst = (await call(P.cookie, 'listInstitutions', 'Venkatesa Instutute')).j?.[0];
ok('misspelt college search', !!inst, inst?.name ?? '');
const prev = await call(P.cookie, 'previewMatch', inst ? inst.name.replace('Institute', 'Instt.') : 'SVET', {});
ok('name match preview', prev.status === 200, prev.j?.best ? `${prev.j.best.name ?? ''} ${Math.round((prev.j.best.score ?? prev.j.best.confidence ?? 0) * 100)}%` : JSON.stringify(prev.j)?.slice(0, 80));
const created = await call(P.cookie, 'createCase', {
  bureau: 'PGRC', complainant: { type: 'Faculty', name: 'Test Faculty', phone: '9000000000', email: 'test@example.com' },
  rawInstitutionText: inst?.name ?? 'Sri Venkatesa Institute of Technology', aicteId: inst?.aicteId, city: inst?.city,
  category: sug.j?.category ?? 'Salary not paid', description: 'Salary not paid to faculty for four months.', attachments: [],
});
const cv = created.j?.case; if (cv) cv.id = cv.id ?? cv.caseId;
ok('register a new case', created.status === 200 && !!cv, `${cv?.id ?? created.status} ${JSON.stringify(created.j)?.slice(0, 120) ?? ''}`);
const ovn = created.j?.overlap;
ok('overlap alert on the new case', !!ovn, ovn ? `${ovn.clusters?.length} overlap(s), ${ovn.related?.length} related case(s)${ovn.trust ? ', trust ' + ovn.trust.name : ''}` : 'none');
if (cv) {
  const act = await call(P.cookie, 'addAction', cv.id, { type: 'note', remarks: 'Called the college; reply awaited.' });
  ok('add an action to the case', act.status === 200, String(act.status));
  const st = await call(P.cookie, 'addAction', cv.id, { type: 'status', status: 'Under Process', remarks: 'Notice drafted' });
  ok('change case status', st.status === 200, st.status === 200 ? '' : JSON.stringify(st.j)?.slice(0, 120));
  if (ovn?.clusters?.length) {
    const d = await call(P.cookie, 'decideCluster', (ovn.clusters[0].id ?? ovn.clusters[0].clusterId), { type: 'note', text: 'Checked by PGRC test' });
    ok('note on the overlap', d.status === 200, String(d.status));
  }
}
const S = await login('senior@samanvay.demo');
const ro = await call(S.cookie, 'createCase', { bureau: 'PGRC', complainant: { type: 'Student', name: 'x', phone: '1', email: 'x@y.z' }, rawInstitutionText: 'x', category: 'Other', description: 'x', attachments: [] });
ok('senior management is read only', ro.status === 403, String(ro.status));
const A = await login('admin@samanvay.demo');
const va = await call(A.cookie, 'verifyAudit');
ok('audit chain verifies', va.j?.ok === true, `${va.j?.checked} entries`);
const out = await fetch(B + '/api/auth/logout', { method: 'POST', headers: { cookie: A.cookie } });
ok('sign out', out.status === 200 || out.status === 204, String(out.status));

const f = results.filter((r) => !r.pass);
console.log(`\n${results.length - f.length}/${results.length} passed`);
