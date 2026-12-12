import { NextResponse, type NextRequest } from 'next/server';
import { ApiError } from '@/api/mockApi';
import { ROLES } from '@/lib/constants';
import type { Session } from '@/lib/types';
import { COOKIE, verifyToken, type TokenClaims } from './auth';
import { getServerDb, saveDb, withLock } from './store';

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function errorResponse(e: unknown) {
  if (e instanceof ApiError) return json({ error: e.message }, e.status);
  console.error('[api]', e);
  return json({ error: 'Something went wrong on the server' }, 500);
}

export async function requireUser(req: NextRequest): Promise<TokenClaims> {
  const claims = await verifyToken(req.cookies.get(COOKIE)?.value);
  if (!claims) throw new ApiError('Please sign in again', 401);
  return claims;
}

export function roleLabel(s: Session) {
  const r = ROLES.find((x) => x.id === s.role)!;
  return s.role === 'RO' && s.region ? `${r.label} · ${s.region}` : r.label;
}

/** Write an audit entry from outside the API class (sign-in, sign-out) and save it. */
export async function auditNow(e: { actor: string; role: string; action: string; target: string; detail?: string }) {
  const db = await getServerDb();
  await withLock(async () => {
    await db.audit(e);
    await saveDb(db);
  });
}
