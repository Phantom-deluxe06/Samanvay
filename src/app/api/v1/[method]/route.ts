import type { NextRequest } from 'next/server';
import { ApiError } from '@/api/mockApi';
import { API_METHODS, ServerApi } from '@/server/serverApi';
import { errorResponse, json, requireUser } from '@/server/http';
import { getServerDb, maybeSlaSweep, saveDb, withLock } from '@/server/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/{method}  body: { "args": [...] }
 * One endpoint per SamanvayApi method (see docs/backend.md). The signed-in user's role comes from the
 * token cookie, never from the request body, and every role rule is checked on the server.
 */
export async function POST(req: NextRequest, { params }: { params: { method: string } }) {
  try {
    const user = await requireUser(req);
    const method = params.method;
    if (!API_METHODS.has(method)) throw new ApiError(`Unknown API method: ${method}`, 404);
    const body = (await req.json().catch(() => ({}))) as { args?: unknown };
    const args = Array.isArray(body.args) ? body.args : [];
    if (args.length > 3) throw new ApiError('Too many arguments', 400);

    const db = await getServerDb();
    await maybeSlaSweep(db);
    const api = new ServerApi({ role: user.role, officer: user.officer, ...(user.region ? { region: user.region } : {}) });
    const result = await withLock(async () => {
      const before = db.version;
      const fn = (api as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>)[method];
      const out = await fn.apply(api, args);
      const live = await getServerDb(); // resetDemo swaps the database
      if (live !== db || live.version !== before) await saveDb(live);
      return out;
    });
    return json({ data: result ?? null });
  } catch (e) {
    return errorResponse(e);
  }
}
