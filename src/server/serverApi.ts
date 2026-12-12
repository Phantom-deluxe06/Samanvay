/**
 * The real API: the same engine and role rules as the browser demo (MockApi), but running on the server,
 * on the PostgreSQL-backed store, with MiniLM for category suggestions and semantic L2, and pg_trgm search.
 */
import { MockApi, ApiError, type DbProvider } from '@/api/mockApi';
import { institutionRows } from '@/api/analytics';
import type { CaseMutationResult, CategorySuggestion, CreateCaseInput, InstitutionRow, ModelQuality } from '@/api/types';
import type { Session } from '@/lib/types';
import { aiStatus, classify, embedText, saveEmbedding, warmAi } from './ai';
import { pool } from './pg';
import { getServerDb, onDbLoad, resetServerDb } from './store';

const g = globalThis as unknown as { __samanvayAiHooked?: boolean };
if (!g.__samanvayAiHooked) {
  g.__samanvayAiHooked = true;
  onDbLoad((db) => { void warmAi(db); });
}

export const serverProvider: DbProvider = { get: getServerDb, reset: resetServerDb };

/** Methods the HTTP API exposes (everything in SamanvayApi except client-only plumbing). */
export const API_METHODS = new Set([
  'listCases', 'getCase', 'createCase', 'updateCase', 'addAction', 'revealContact', 'previewMatch',
  'listClusters', 'getCluster', 'decideCluster', 'listTrusts', 'getTrust',
  'listInstitutions', 'getInstitution', 'createInstitution', 'confirmMatch', 'unlinkMatch', 'listQueue',
  'getOverview', 'getReports', 'getModelQuality', 'getSla', 'listAudit', 'verifyAudit',
  'getSettings', 'updateSettings', 'listNotifications', 'markNotificationsRead', 'getCounts',
  'suggestCategory', 'getClock', 'advanceClock', 'resetDemo',
]);

export class ServerApi extends MockApi {
  constructor(session: Session) {
    super(serverProvider);
    this.session = session;
  }

  override async logRoleSwitch() {
    /* sign-ins are audited by the login route */
  }

  override async suggestCategory(description: string): Promise<CategorySuggestion> {
    return (await classify(description)) ?? super.suggestCategory(description);
  }

  override async createCase(input: CreateCaseInput): Promise<CaseMutationResult> {
    if (input.description) await embedText(input.description).catch(() => undefined);
    const res = await super.createCase(input);
    await saveEmbedding(res.case.caseId, res.case.description).catch(() => undefined);
    return res;
  }

  /** Institution search uses PostgreSQL trigram similarity (pg_trgm), so misspellings still find the college. */
  override async listInstitutions(q?: string): Promise<InstitutionRow[]> {
    const qq = q?.trim();
    if (!qq) return super.listInstitutions();
    const db = await this.db();
    if (!this.session) throw new ApiError('Not signed in', 401);
    const { rows } = await pool().query(
      `SELECT aicte_id, greatest(similarity(search_text, $1), word_similarity($1, search_text)) AS score
       FROM institutions
       WHERE search_text ILIKE '%' || $1 || '%' OR aicte_id ILIKE $1 || '%' OR $1 <% search_text
       ORDER BY score DESC LIMIT 60`,
      [qq],
    );
    const order = new Map(rows.map((r, i) => [r.aicte_id as string, i]));
    const insts = db.state.institutions.filter((i) => order.has(i.aicteId));
    return institutionRows(insts, db.state.cases, db.now()).sort((a, b) => order.get(a.aicteId)! - order.get(b.aicteId)!);
  }

  override async getModelQuality(): Promise<ModelQuality> {
    const q = await super.getModelQuality();
    const db = await this.db();
    const { status: _s, ...ai } = aiStatus(db);
    void _s;
    return { ...q, ai };
  }

  override async resetDemo(scenario: 'full' | 'demo' = 'full') {
    if (this.session?.role !== 'ADMIN' && process.env.DEMO_CONTROLS === 'false') throw new ApiError('Demo reset is switched off on this server', 403);
    await super.resetDemo(scenario);
  }
}
