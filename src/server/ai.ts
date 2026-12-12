/**
 * Server-side AI.
 *  - Sentence embeddings with MiniLM (Xenova/all-MiniLM-L6-v2, quantised ONNX, runs on CPU via transformers.js).
 *    Used for semantic L2 ("same issue in different words") and as features for the category classifier.
 *  - A category classifier: softmax regression trained at start-up on the seeded complaints (80/20 split),
 *    on MiniLM embeddings, or on hashed word features when the model can't be loaded.
 * If the model can't be downloaded or loaded, everything falls back to TF-IDF and the health check says so.
 */
import path from 'node:path';
import { CATEGORIES } from '@/lib/constants';
import type { Category } from '@/lib/types';
import type { AiStatus, CategorySuggestion } from '@/api/types';
import { suggestCategory as keywordCategory } from '@/engine/classify';
import type { Db } from '@/mock/db';
import { pool } from './pg';

export const MODEL_ID = process.env.EMBEDDING_MODEL || 'Xenova/all-MiniLM-L6-v2';
const DIM_HASH = 1024;
const SEMANTIC_THRESHOLD = Number(process.env.SEMANTIC_THRESHOLD || 0.82);

type Extractor = (texts: string[], opts: { pooling: 'mean'; normalize: boolean }) => Promise<{ data: Float32Array; dims: number[] }>;

interface Classifier { W: Float32Array; b: Float32Array; dim: number; accuracy: number; keywordAccuracy: number; trainSize: number; testSize: number }

interface AiState {
  mode: 'minilm' | 'tfidf';
  status: 'starting' | 'loading-model' | 'embedding' | 'training' | 'ready';
  note?: string;
  extractor: Extractor | null;
  vecByText: Map<string, Float32Array>;
  classifier: Classifier | null;
  totalCases: number;
  warming: Promise<void> | null;
}

const g = globalThis as unknown as { __samanvayAi?: AiState };
const A: AiState = (g.__samanvayAi ??= { mode: 'tfidf', status: 'starting', extractor: null, vecByText: new Map(), classifier: null, totalCases: 0, warming: null });

// ───────────── features ─────────────
const tokens = (t: string) => t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2);

function fnv(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Hashed bag of words and bigrams, log-scaled and L2-normalised (the no-model fallback). */
function hashed(text: string): Float32Array {
  const v = new Float32Array(DIM_HASH);
  const w = tokens(text);
  const grams = [...w, ...w.slice(1).map((x, i) => `${w[i]}_${x}`)];
  for (const t of grams) v[fnv(t) % DIM_HASH] += 1;
  let n = 0;
  for (let i = 0; i < v.length; i++) { v[i] = v[i] ? 1 + Math.log(v[i]) : 0; n += v[i] * v[i]; }
  n = Math.sqrt(n) || 1;
  for (let i = 0; i < v.length; i++) v[i] /= n;
  return v;
}

function cosine(a: Float32Array, b: Float32Array) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s; // both are normalised
}

// ───────────── model ─────────────
async function loadExtractor(): Promise<Extractor | null> {
  if (process.env.AI_DISABLE === 'true') { A.note = 'AI_DISABLE=true: running on TF-IDF only.'; return null; }
  try {
    const tf = await import('@huggingface/transformers');
    tf.env.cacheDir = process.env.MODEL_CACHE_DIR || path.join(process.cwd(), '.models');
    tf.env.allowRemoteModels = process.env.ALLOW_MODEL_DOWNLOAD !== 'false';
    const pipe = await tf.pipeline('feature-extraction', MODEL_ID, { dtype: 'q8' });
    return (async (texts, opts) => {
      const out = await pipe(texts, opts);
      return { data: out.data as Float32Array, dims: out.dims as number[] };
    }) as Extractor;
  } catch (e) {
    A.note = `MiniLM could not be loaded (${(e as Error).message.slice(0, 160)}). Running on TF-IDF and hashed word features.`;
    console.warn('[ai]', A.note);
    return null;
  }
}

async function embedBatch(texts: string[]): Promise<Float32Array[]> {
  if (!A.extractor) return texts.map(hashed);
  const out: Float32Array[] = [];
  for (let i = 0; i < texts.length; i += 32) {
    const part = texts.slice(i, i + 32);
    const { data, dims } = await A.extractor(part, { pooling: 'mean', normalize: true });
    const d = dims[dims.length - 1];
    for (let k = 0; k < part.length; k++) out.push(Float32Array.from(data.subarray(k * d, (k + 1) * d)));
  }
  return out;
}

/** Embed one text (cached by text). Used before a new complaint is saved, so L2 can compare meanings. */
export async function embedText(text: string): Promise<Float32Array> {
  const hit = A.vecByText.get(text);
  if (hit) return hit;
  const [v] = await embedBatch([text]);
  A.vecByText.set(text, v);
  return v;
}

export async function saveEmbedding(caseId: string, text: string) {
  if (A.mode !== 'minilm') return;
  const v = A.vecByText.get(text);
  if (!v) return;
  await pool().query('INSERT INTO case_embeddings (case_id, model, vec) VALUES ($1, $2, $3) ON CONFLICT (case_id) DO UPDATE SET vec = EXCLUDED.vec, model = EXCLUDED.model', [caseId, MODEL_ID, Array.from(v)]);
}

// ───────────── classifier ─────────────
function train(X: Float32Array[], y: number[], K: number, epochs = 250, lr = 4, l2 = 1e-5) {
  const dim = X[0].length;
  const W = new Float32Array(K * dim);
  const b = new Float32Array(K);
  const p = new Float32Array(K);
  const gW = new Float32Array(K * dim);
  const gb = new Float32Array(K);
  for (let ep = 0; ep < epochs; ep++) {
    gW.fill(0); gb.fill(0);
    for (let n = 0; n < X.length; n++) {
      const x = X[n];
      let max = -Infinity;
      for (let k = 0; k < K; k++) {
        let s = b[k];
        const o = k * dim;
        for (let i = 0; i < dim; i++) s += W[o + i] * x[i];
        p[k] = s; if (s > max) max = s;
      }
      let z = 0;
      for (let k = 0; k < K; k++) { p[k] = Math.exp(p[k] - max); z += p[k]; }
      for (let k = 0; k < K; k++) {
        const gk = p[k] / z - (y[n] === k ? 1 : 0);
        gb[k] += gk;
        const o = k * dim;
        for (let i = 0; i < dim; i++) gW[o + i] += gk * x[i];
      }
    }
    const m = 1 / X.length;
    for (let j = 0; j < W.length; j++) W[j] -= lr * (gW[j] * m + l2 * W[j]);
    for (let k = 0; k < K; k++) b[k] -= lr * gb[k] * m;
  }
  return { W, b, dim };
}

function predict(c: Pick<Classifier, 'W' | 'b' | 'dim'>, x: Float32Array): number[] {
  const K = c.b.length;
  const s = new Array<number>(K);
  let max = -Infinity;
  for (let k = 0; k < K; k++) {
    let v = c.b[k];
    const o = k * c.dim;
    for (let i = 0; i < c.dim; i++) v += c.W[o + i] * x[i];
    s[k] = v; if (v > max) max = v;
  }
  let z = 0;
  for (let k = 0; k < K; k++) { s[k] = Math.exp(s[k] - max); z += s[k]; }
  return s.map((v) => v / z);
}

function trainClassifier(db: Db): Classifier | null {
  const labelled = db.state.cases.filter((c) => db.isSeededCase(c.caseId) && CATEGORIES.includes(c.category));
  if (labelled.length < 50) return null;
  // Deterministic 80/20 split by case id.
  const test = labelled.filter((c) => fnv(c.caseId) % 5 === 0);
  const trainSet = labelled.filter((c) => fnv(c.caseId) % 5 !== 0);
  const feat = (t: string) => A.vecByText.get(t) ?? hashed(t);
  const X = trainSet.map((c) => feat(c.description));
  const y = trainSet.map((c) => CATEGORIES.indexOf(c.category));
  const model = train(X, y, CATEGORIES.length);
  let right = 0, kwRight = 0;
  for (const c of test) {
    const pr = predict(model, feat(c.description));
    if (CATEGORIES[pr.indexOf(Math.max(...pr))] === c.category) right++;
    if (keywordCategory(c.description).category === c.category) kwRight++;
  }
  return { ...model, accuracy: right / test.length, keywordAccuracy: kwRight / test.length, trainSize: trainSet.length, testSize: test.length };
}

// ───────────── start-up ─────────────
/** Load the model, embed every complaint not yet embedded, train the classifier, switch semantic L2 on. */
export function warmAi(db: Db): Promise<void> {
  A.warming = (async () => {
    A.totalCases = db.state.cases.length;
    A.status = 'loading-model';
    A.extractor ??= await loadExtractor();
    A.mode = A.extractor ? 'minilm' : 'tfidf';
    if (A.extractor) {
      A.status = 'embedding';
      const { rows } = await pool().query('SELECT case_id, vec FROM case_embeddings WHERE model = $1', [MODEL_ID]);
      const stored = new Map<string, number[]>(rows.map((r) => [r.case_id as string, r.vec as number[]]));
      const missing = db.state.cases.filter((c) => !stored.has(c.caseId));
      for (const c of db.state.cases) {
        const v = stored.get(c.caseId);
        if (v) A.vecByText.set(c.description, Float32Array.from(v));
      }
      for (let i = 0; i < missing.length; i += 64) {
        const part = missing.slice(i, i + 64);
        const vecs = await embedBatch(part.map((c) => c.description));
        part.forEach((c, k) => A.vecByText.set(c.description, vecs[k]));
        await pool().query(
          `INSERT INTO case_embeddings (case_id, model, vec)
           SELECT id, $2, ARRAY(SELECT jsonb_array_elements_text(v)::real) FROM jsonb_to_recordset($1::jsonb) AS t(id text, v jsonb)
           ON CONFLICT (case_id) DO NOTHING`,
          [JSON.stringify(part.map((c, k) => ({ id: c.caseId, v: Array.from(vecs[k]) }))), MODEL_ID],
        );
      }
      db.semanticThreshold = SEMANTIC_THRESHOLD;
      db.semantic = (a, b) => {
        const va = A.vecByText.get(a), vb = A.vecByText.get(b);
        return va && vb ? cosine(va, vb) : undefined;
      };
    } else {
      db.semantic = undefined;
    }
    A.status = 'training';
    A.classifier = trainClassifier(db);
    A.status = 'ready';
  })().catch((e) => {
    A.note = `AI start-up failed: ${(e as Error).message}`;
    A.status = 'ready';
    console.error('[ai]', e);
  });
  return A.warming;
}

export function aiStatus(db: Db): AiStatus & { status: AiState['status'] } {
  const embedded = A.mode === 'minilm' ? db.state.cases.filter((c) => A.vecByText.has(c.description)).length : 0;
  return {
    status: A.status,
    mode: A.mode,
    ...(A.mode === 'minilm' ? { model: MODEL_ID } : {}),
    embeddedCases: embedded,
    totalCases: db.state.cases.length,
    ...(A.classifier ? { classifier: { accuracy: A.classifier.accuracy, keywordAccuracy: A.classifier.keywordAccuracy, trainSize: A.classifier.trainSize, testSize: A.classifier.testSize } } : {}),
    semanticThreshold: SEMANTIC_THRESHOLD,
    ...(A.note ? { note: A.note } : {}),
  };
}

export async function classify(description: string): Promise<CategorySuggestion | null> {
  if (!A.classifier || description.trim().length < 8) return null;
  const x = A.mode === 'minilm' ? await embedText(description) : hashed(description);
  const pr = predict(A.classifier, x);
  const ranked = pr.map((p, k) => ({ category: CATEGORIES[k] as Category, confidence: Math.round(p * 100) / 100 })).sort((a, b) => b.confidence - a.confidence);
  return { category: ranked[0].category, confidence: ranked[0].confidence, alternatives: ranked.slice(1, 3), method: A.mode, evidence: keywordCategory(description).hits };
}
