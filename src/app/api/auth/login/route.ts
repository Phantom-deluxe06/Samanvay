import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { checkPassword, COOKIE, cookieOptions, ensureUsers, findUser, noteAttempt, sessionOf, signToken, tooManyAttempts } from '@/server/auth';
import { auditNow, errorResponse, json, roleLabel } from '@/server/http';
import { pool } from '@/server/pg';
import { getServerDb } from '@/server/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const Body = z.object({ email: z.string().email().max(200), password: z.string().min(1).max(200) });

export async function POST(req: NextRequest) {
  try {
    await getServerDb(); // creates the tables on first start
    await ensureUsers();
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: 'Enter your email and password' }, 400);
    const { email, password } = parsed.data;
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || req.ip || 'local';
    const key = `${ip}|${email.toLowerCase()}`;
    if (tooManyAttempts(key)) return json({ error: 'Too many attempts. Wait five minutes and try again.' }, 429);

    const user = await findUser(email);
    const ok = !!user && user.active && (await checkPassword(user, password));
    noteAttempt(key, ok);
    if (!ok || !user) {
      await auditNow({ actor: email.toLowerCase(), role: 'Unknown', action: 'Sign-in failed', target: 'session', detail: `from ${ip}` });
      return json({ error: 'That email and password don’t match an account' }, 401);
    }
    await pool().query('UPDATE users SET last_login_at = now() WHERE id = $1', [user.id]);
    const session = sessionOf(user);
    await auditNow({ actor: user.name, role: roleLabel(session), action: 'Signed in', target: 'session', detail: user.email });
    const res = json({ session, email: user.email });
    res.cookies.set(COOKIE, await signToken(user), cookieOptions(req.nextUrl.protocol === 'https:'));
    return res;
  } catch (e) {
    return errorResponse(e);
  }
}
