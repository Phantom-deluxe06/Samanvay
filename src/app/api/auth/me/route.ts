import type { NextRequest } from 'next/server';
import { errorResponse, json, requireUser } from '@/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const u = await requireUser(req);
    return json({ session: { role: u.role, officer: u.officer, ...(u.region ? { region: u.region } : {}) }, email: u.email });
  } catch (e) {
    return errorResponse(e);
  }
}
