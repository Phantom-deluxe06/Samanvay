import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { REGIONS } from '@/lib/constants';
import { COOKIE, cookieOptions, demoAccounts, ensureUsers, findUser, sessionOf, signToken, verifyToken } from '@/server/auth';
import { auditNow, errorResponse, json, roleLabel } from '@/server/http';
import { getServerDb } from '@/server/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const Body = z.object({ role: z.enum(['PGRC', 'RB', 'RO', 'SENIOR', 'ADMIN']), region: z.enum(REGIONS as [string, ...string[]]).optional() });

/**
 * Role switch for the guided demo and demo controls: signs in as that role's demo account.
 * Only for someone already signed in, and only while demo accounts are on (SHOW_DEMO_ACCOUNTS is not false).
 */
export async function POST(req: NextRequest) {
  try {
    if (process.env.SHOW_DEMO_ACCOUNTS === 'false') return json({ error: 'Role switching is off on this server' }, 403);
    const me = await verifyToken(req.cookies.get(COOKIE)?.value);
    if (!me) return json({ error: 'Please sign in again' }, 401);
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: 'Unknown role' }, 400);
    await getServerDb();
    await ensureUsers();
    const { role, region } = parsed.data;
    const acct = demoAccounts().find((a) => a.role === role && (role !== 'RO' || a.region === (region ?? 'Southern')));
    const user = acct && (await findUser(acct.email));
    if (!user || !user.active) return json({ error: 'No demo account for that role' }, 404);
    const session = sessionOf(user);
    await auditNow({ actor: user.name, role: roleLabel(session), action: 'Role switched', target: 'session', detail: `from ${me.email}` });
    const res = json({ session, email: user.email });
    res.cookies.set(COOKIE, await signToken(user), cookieOptions(req.nextUrl.protocol === 'https:'));
    return res;
  } catch (e) {
    return errorResponse(e);
  }
}
