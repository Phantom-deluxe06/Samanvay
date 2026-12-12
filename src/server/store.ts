/**
 * Server-side store. PostgreSQL is the system of record; the engine works on an in-memory copy that is
 * loaded from PostgreSQL at start-up and written back (write-through) at the end of every request that
 * changes anything. Writes are serialised with a mutex, so this runs as one app process.
 */
import type { PoolClient } from 'pg';
import { ANCHOR, DEFAULT_SETTINGS } from '@/lib/constants';
import type { AppNotification, AuditEvent, Case, Cluster, Institution } from '@/lib/types';
import { buildFreshDb, Db } from '@/mock/db';
import { generateSeed, type Scenario } from '@/mock/seed';
import { generateSeedExt } from '@/mock/seedExt';
import { pool, SCHEMA } from './pg';

interface Snapshot {
  cases: Map<string, string>;
  insts: Map<string, string>;
  clusters: Map<string, string>;
  notifs: Map<string, string>;
  audit: number;
  state: string;
}

interface StoreState {
  db: Promise<Db> | null;
  snap: Snapshot | null;
  lock: Promise<unknown>;
  lastSweep: number;
  onLoad: ((db: Db) => void)[];
}

const g = globalThis as unknown as { __samanvayStore?: StoreState };
const S: StoreState = (g.__samanvayStore ??= { db: null, snap: null, lock: Promise.resolve(), lastSweep: 0, onLoad: [] });

const emptySnap = (): Snapshot => ({ cases: new Map(), insts: new Map(), clusters: new Map(), notifs: new Map(), audit: 0, state: '' });

/** Run fn with the write lock held (one writer at a time). */
export function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = S.lock.then(fn, fn);
  S.lock = run.catch(() => undefined);
  return run;
}

/** Register a callback that runs each time the database is loaded or re-seeded (used by the AI module). */
export function onDbLoad(cb: (db: Db) => void) {
  S.onLoad.push(cb);
}

export async function migrate() {
  await pool().query(SCHEMA);
}

export function getServerDb(): Promise<Db> {
  if (!S.db) {
    S.db = (async () => {
      await migrate();
      const { rows } = await pool().query('SELECT 1 FROM app_state WHERE id = 1');
      const db = rows.length ? await loadDb() : await seedDb('full');
      S.onLoad.forEach((cb) => cb(db));
      return db;
    })();
    S.db.catch(() => { S.db = null; });
  }
  return S.db;
}

/** Wipe all case data and seed again from the deterministic generator. Users are kept. */
export async function resetServerDb(scenario: Scenario): Promise<Db> {
  S.db = (async () => {
    await migrate();
    await pool().query('TRUNCATE case_embeddings, cases, clusters, notifications, institutions, trusts, app_state');
    // audit_events is append-only row by row; a demo reset truncates the whole chain and starts a new one.
    await pool().query('TRUNCATE audit_events');
    const db = await seedDb(scenario);
    S.onLoad.forEach((cb) => cb(db));
    return db;
  })();
  return S.db;
}

async function seedDb(scenario: Scenario): Promise<Db> {
  const db = await buildFreshDb(scenario);
  S.snap = emptySnap();
  const c = await pool().connect();
  try {
    await c.query('BEGIN');
    const trusts = db.ext.trusts;
    await insertChunks(c, trusts, (t) => [t.trustId, t.name, t.chairman],
      'INSERT INTO trusts (trust_id, name, chairman) SELECT * FROM unnest($1::text[], $2::text[], $3::text[]) ON CONFLICT DO NOTHING');
    await writeChanges(c, db, S.snap);
    await c.query('COMMIT');
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
  return db;
}

async function loadDb(): Promise<Db> {
  const q = pool();
  const [st, insts, cases, clusters, notifs, audit] = await Promise.all([
    q.query('SELECT * FROM app_state WHERE id = 1'),
    q.query('SELECT doc FROM institutions ORDER BY aicte_id'),
    q.query('SELECT doc FROM cases ORDER BY received_at, case_id'),
    q.query('SELECT doc FROM clusters ORDER BY cluster_id'),
    q.query('SELECT doc FROM notifications ORDER BY at DESC'),
    q.query('SELECT * FROM audit_events ORDER BY seq'),
  ]);
  const row = st.rows[0];
  const scenario = row.scenario as Scenario;
  // Ground truth (for the model-quality page) and the trust calendar are deterministic: rebuild them.
  const seed = generateSeed(scenario);
  const db = new Db({
    scenario,
    institutions: insts.rows.map((r) => r.doc as Institution),
    cases: cases.rows.map((r) => r.doc as Case),
    clusters: clusters.rows.map((r) => r.doc as Cluster),
    audit: audit.rows.map((r): AuditEvent => ({
      id: r.id, at: new Date(r.at).toISOString(), actor: r.actor, role: r.role, action: r.action, target: r.target,
      ...(r.detail === null ? {} : { detail: r.detail }), prevHash: r.prev_hash, hash: r.hash,
    })),
    notifications: notifs.rows.map((r) => r.doc as AppNotification),
    settings: { ...DEFAULT_SETTINGS, ...row.settings },
    clockOffsetDays: row.clock_offset_days,
    startedRealMs: Number(row.started_real_ms),
    counters: row.counters,
    truth: seed.truth,
  });
  db.ext = generateSeedExt(scenario === 'full' ? seed : generateSeed('full'), ANCHOR);
  db.markSeeded();
  S.snap = snapshotOf(db);
  return db;
}

function stateJson(db: Db) {
  const s = db.state;
  return JSON.stringify({ scenario: s.scenario, settings: s.settings, counters: s.counters, clock: s.clockOffsetDays, started: s.startedRealMs });
}

function snapshotOf(db: Db): Snapshot {
  return {
    cases: new Map(db.state.cases.map((c) => [c.caseId, JSON.stringify(c)])),
    insts: new Map(db.state.institutions.map((i) => [i.aicteId, JSON.stringify(i)])),
    clusters: new Map(db.state.clusters.map((c) => [c.clusterId, JSON.stringify(c)])),
    notifs: new Map(db.state.notifications.map((n) => [n.id, JSON.stringify(n)])),
    audit: db.state.audit.length,
    state: stateJson(db),
  };
}

/** Write everything that changed since the last save, in one transaction. Call with the lock held. */
export async function saveDb(db: Db) {
  await db.settle();
  const snap = S.snap ?? emptySnap();
  const c = await pool().connect();
  try {
    await c.query('BEGIN');
    await writeChanges(c, db, snap);
    await c.query('COMMIT');
  } catch (e) {
    await c.query('ROLLBACK');
    S.snap = null; // force a full compare next time
    throw e;
  } finally {
    c.release();
  }
}

async function insertChunks<T>(c: PoolClient, items: T[], cols: (x: T) => unknown[], sql: string, size = 500) {
  for (let i = 0; i < items.length; i += size) {
    const part = items.slice(i, i + size).map(cols);
    if (!part.length) continue;
    const arrays = part[0].map((_, k) => part.map((r) => r[k]));
    await c.query(sql, arrays);
  }
}

function changed<T>(items: T[], key: (x: T) => string, seen: Map<string, string>): { upsert: T[]; removed: string[] } {
  const upsert: T[] = [];
  const present = new Set<string>();
  for (const it of items) {
    const k = key(it);
    present.add(k);
    const j = JSON.stringify(it);
    if (seen.get(k) !== j) { upsert.push(it); seen.set(k, j); }
  }
  const removed = [...seen.keys()].filter((k) => !present.has(k));
  removed.forEach((k) => seen.delete(k));
  return { upsert, removed };
}

async function writeChanges(c: PoolClient, db: Db, snap: Snapshot) {
  const trustOf = new Map<string, string>();
  for (const t of db.ext?.trusts ?? []) for (const id of t.institutionIds) trustOf.set(id, t.trustId);

  const insts = changed(db.state.institutions, (i) => i.aicteId, snap.insts);
  await insertChunks(c, insts.upsert, (i) => [i.aicteId, i.name, i.city, i.state, i.region, i.type, trustOf.get(i.aicteId) ?? null, i.aliases.join('\u001f'), [i.name, ...i.aliases].join(' | '), JSON.stringify(i)],
    `INSERT INTO institutions (aicte_id, name, city, state, region, type, trust_id, aliases, search_text, doc)
     SELECT a, b, c, d, e, f, g, string_to_array(h, '\u001f'), i, j::jsonb
     FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[], $7::text[], $8::text[], $9::text[], $10::text[]) AS t(a, b, c, d, e, f, g, h, i, j)
     ON CONFLICT (aicte_id) DO UPDATE SET name = EXCLUDED.name, aliases = EXCLUDED.aliases, search_text = EXCLUDED.search_text, doc = EXCLUDED.doc`);

  const cases = changed(db.state.cases, (x) => x.caseId, snap.cases);
  await insertChunks(c, cases.upsert, (x) => [x.caseId, x.receivedAt, x.match.aicteId, x.bureau, x.status, x.category, x.expectedDisposal || null, JSON.stringify(x)],
    `INSERT INTO cases (case_id, received_at, aicte_id, bureau, status, category, expected_disposal, doc)
     SELECT a, b, c, d, e, f, g, h::jsonb FROM unnest($1::text[], $2::timestamptz[], $3::text[], $4::text[], $5::text[], $6::text[], $7::timestamptz[], $8::text[]) AS t(a, b, c, d, e, f, g, h)
     ON CONFLICT (case_id) DO UPDATE SET aicte_id = EXCLUDED.aicte_id, bureau = EXCLUDED.bureau, status = EXCLUDED.status, category = EXCLUDED.category,
       expected_disposal = EXCLUDED.expected_disposal, doc = EXCLUDED.doc, updated_at = now()`);

  const clusters = changed(db.state.clusters, (x) => x.clusterId, snap.clusters);
  await insertChunks(c, clusters.upsert, (x) => [x.clusterId, x.aicteId, x.level, x.status, JSON.stringify(x)],
    `INSERT INTO clusters (cluster_id, aicte_id, level, status, doc)
     SELECT a, b, c, d, e::jsonb FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[]) AS t(a, b, c, d, e)
     ON CONFLICT (cluster_id) DO UPDATE SET status = EXCLUDED.status, doc = EXCLUDED.doc`);
  if (clusters.removed.length) await c.query('DELETE FROM clusters WHERE cluster_id = ANY($1)', [clusters.removed]);

  const notifs = changed(db.state.notifications, (x) => x.id, snap.notifs);
  await insertChunks(c, notifs.upsert, (x) => [x.id, x.at, x.bureau ?? null, x.read, JSON.stringify(x)],
    `INSERT INTO notifications (id, at, bureau, read, doc)
     SELECT a, b, c, d, e::jsonb FROM unnest($1::text[], $2::timestamptz[], $3::text[], $4::boolean[], $5::text[]) AS t(a, b, c, d, e)
     ON CONFLICT (id) DO UPDATE SET read = EXCLUDED.read, doc = EXCLUDED.doc`);
  if (notifs.removed.length) await c.query('DELETE FROM notifications WHERE id = ANY($1)', [notifs.removed]);

  const newAudit = db.state.audit.slice(snap.audit).map((e, k) => ({ e, seq: snap.audit + k + 1 }));
  await insertChunks(c, newAudit, ({ e, seq }) => [seq, e.id, e.at, e.actor, e.role, e.action, e.target, e.detail ?? null, e.prevHash, e.hash],
    `INSERT INTO audit_events (seq, id, at, actor, role, action, target, detail, prev_hash, hash)
     SELECT * FROM unnest($1::int[], $2::text[], $3::timestamptz[], $4::text[], $5::text[], $6::text[], $7::text[], $8::text[], $9::text[], $10::text[])`);
  snap.audit = db.state.audit.length;

  const st = stateJson(db);
  if (st !== snap.state) {
    const s = db.state;
    await c.query(
      `INSERT INTO app_state (id, scenario, settings, counters, clock_offset_days, started_real_ms) VALUES (1, $1, $2, $3, $4, $5)
       ON CONFLICT (id) DO UPDATE SET scenario = EXCLUDED.scenario, settings = EXCLUDED.settings, counters = EXCLUDED.counters,
         clock_offset_days = EXCLUDED.clock_offset_days, started_real_ms = EXCLUDED.started_real_ms`,
      [s.scenario, JSON.stringify(s.settings), JSON.stringify(s.counters), s.clockOffsetDays, s.startedRealMs],
    );
    snap.state = st;
  }
}

/** The SLA monitor: escalate overdue cases at most every few minutes (replaces a Celery beat job). */
export async function maybeSlaSweep(db: Db, everyMs = 5 * 60_000) {
  if (Date.now() - S.lastSweep < everyMs) return;
  S.lastSweep = Date.now();
  await withLock(async () => {
    db.slaSweep();
    await saveDb(db);
  });
}

/** Counts for the health check. */
export async function dbCounts() {
  const { rows } = await pool().query(`SELECT
    (SELECT count(*) FROM institutions)::int AS institutions, (SELECT count(*) FROM cases)::int AS cases,
    (SELECT count(*) FROM clusters)::int AS clusters, (SELECT count(*) FROM trusts)::int AS trusts,
    (SELECT count(*) FROM audit_events)::int AS audit, (SELECT count(*) FROM users)::int AS users,
    (SELECT count(*) FROM case_embeddings)::int AS embeddings`);
  return rows[0] as Record<string, number>;
}
