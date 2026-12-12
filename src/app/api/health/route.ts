import { aiStatus } from '@/server/ai';
import { errorResponse, json } from '@/server/http';
import { ensureUsers } from '@/server/auth';
import '@/server/serverApi';
import { dbCounts, getServerDb } from '@/server/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const db = await getServerDb();
    await ensureUsers();
    return json({ ok: true, database: await dbCounts(), ai: aiStatus(db), clock: db.now().toISOString() });
  } catch (e) {
    return errorResponse(e);
  }
}
