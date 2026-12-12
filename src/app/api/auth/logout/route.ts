import type { NextRequest } from 'next/server';
import { COOKIE, verifyToken } from '@/server/auth';
import { auditNow, errorResponse, json, roleLabel } from '@/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const u = await verifyToken(req.cookies.get(COOKIE)?.value);
    if (u) await auditNow({ actor: u.officer, role: roleLabel(u), action: 'Signed out', target: 'session', detail: u.email });
    const res = json({ ok: true });
    res.cookies.set(COOKIE, '', { path: '/', maxAge: 0 });
    return res;
  } catch (e) {
    return errorResponse(e);
  }
}
