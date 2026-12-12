import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { jwtVerify, SignJWT } from 'jose';
import { REGIONAL_OFFICERS, REGIONS, ROLES } from '@/lib/constants';
import type { Region, RoleId, Session } from '@/lib/types';
import { pool } from './pg';

export const COOKIE = 'samanvay_token';
const TTL_HOURS = 8;

const g = globalThis as unknown as { __samanvaySecret?: Uint8Array; __samanvayUsersSeeded?: Promise<void> };

function secret(): Uint8Array {
  if (!g.__samanvaySecret) {
    const env = process.env.JWT_SECRET;
    if (!env || env.length < 32) {
      console.warn('[auth] JWT_SECRET is missing or shorter than 32 characters; using a random one, so sign-ins end when the server restarts.');
    }
    g.__samanvaySecret = new TextEncoder().encode(env && env.length >= 32 ? env : randomBytes(48).toString('hex'));
  }
  return g.__samanvaySecret;
}

export interface UserRow { id: number; email: string; name: string; role: RoleId; region: Region | null; password_hash: string; active: boolean }
export interface TokenClaims extends Session { sub: string; email: string }

export function demoPassword() {
  return process.env.DEMO_PASSWORD || 'Samanvay@2026';
}

/** One demo account per role (and one per Regional Office). Passwords are bcrypt-hashed. */
export function demoAccounts(): { email: string; name: string; role: RoleId; region?: Region }[] {
  const role = (id: RoleId) => ROLES.find((r) => r.id === id)!;
  return [
    { email: 'pgrc@samanvay.demo', name: role('PGRC').officer, role: 'PGRC' },
    { email: 'rb@samanvay.demo', name: role('RB').officer, role: 'RB' },
    ...REGIONS.map((r) => ({ email: `ro.${r.toLowerCase()}@samanvay.demo`, name: REGIONAL_OFFICERS[r], role: 'RO' as const, region: r })),
    { email: 'senior@samanvay.demo', name: role('SENIOR').officer, role: 'SENIOR' },
    { email: 'admin@samanvay.demo', name: role('ADMIN').officer, role: 'ADMIN' },
  ];
}

export function ensureUsers(): Promise<void> {
  g.__samanvayUsersSeeded ??= (async () => {
    const { rows } = await pool().query('SELECT count(*)::int AS n FROM users');
    if (rows[0].n > 0) return;
    const hash = await bcrypt.hash(demoPassword(), 10);
    for (const a of demoAccounts()) {
      await pool().query('INSERT INTO users (email, name, role, region, password_hash) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (email) DO NOTHING', [a.email, a.name, a.role, a.region ?? null, hash]);
    }
  })().catch((e) => { g.__samanvayUsersSeeded = undefined; throw e; });
  return g.__samanvayUsersSeeded;
}

export async function findUser(email: string): Promise<UserRow | null> {
  const { rows } = await pool().query('SELECT * FROM users WHERE lower(email) = lower($1)', [email.trim()]);
  return (rows[0] as UserRow) ?? null;
}

export async function checkPassword(user: UserRow, password: string) {
  return bcrypt.compare(password, user.password_hash);
}

export function sessionOf(u: Pick<UserRow, 'name' | 'role' | 'region'>): Session {
  return { role: u.role, officer: u.name, ...(u.role === 'RO' && u.region ? { region: u.region } : {}) };
}

export async function signToken(u: UserRow): Promise<string> {
  return new SignJWT({ ...sessionOf(u), email: u.email })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(u.id))
    .setIssuedAt()
    .setExpirationTime(`${TTL_HOURS}h`)
    .setIssuer('samanvay')
    .sign(secret());
}

export async function verifyToken(token: string | undefined): Promise<TokenClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { issuer: 'samanvay', algorithms: ['HS256'] });
    const p = payload as unknown as TokenClaims;
    if (!p.role || !p.officer) return null;
    return { sub: String(payload.sub), email: p.email, role: p.role, officer: p.officer, ...(p.region ? { region: p.region } : {}) };
  } catch {
    return null;
  }
}

export const cookieOptions = (secure: boolean) => ({ httpOnly: true, sameSite: 'lax' as const, secure, path: '/', maxAge: TTL_HOURS * 3600 });

/** Very small in-memory limiter for sign-in attempts (per IP + email). */
const attempts = new Map<string, { n: number; until: number }>();
export function tooManyAttempts(key: string): boolean {
  const a = attempts.get(key);
  return !!a && a.n >= 8 && a.until > Date.now();
}
export function noteAttempt(key: string, ok: boolean) {
  if (ok) { attempts.delete(key); return; }
  const a = attempts.get(key);
  const until = Date.now() + 5 * 60_000;
  attempts.set(key, a && a.until > Date.now() ? { n: a.n + 1, until } : { n: 1, until });
}
