import type { Session } from '@/lib/types';
import type { SamanvayApi } from './types';

export class HttpError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function call(method: string, args: unknown[]) {
  const res = await fetch(`/api/v1/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ args }),
  });
  const body = (await res.json().catch(() => ({}))) as { data?: unknown; error?: string };
  if (res.status === 401 && typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
    window.location.href = `/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
  }
  if (!res.ok) throw new HttpError(body.error || `Request failed (${res.status})`, res.status);
  return body.data;
}

/**
 * Talks to the real backend (/api/v1/*). The session lives in an httpOnly cookie set by /api/auth/login,
 * so setSession is a no-op here; the server decides what each role may see and do.
 */
export function createHttpApi(): SamanvayApi {
  const local = {
    setSession(_s: Session | null) { void _s; },
    async logRoleSwitch() { /* audited by the server at sign-in */ },
  };
  return new Proxy(local as unknown as SamanvayApi, {
    get(target, prop: string) {
      if (prop in target) return (target as unknown as Record<string, unknown>)[prop];
      if (prop === 'then') return undefined;
      return (...args: unknown[]) => {
        // Drop trailing undefined arguments so the server's default parameters apply.
        let n = args.length;
        while (n > 0 && args[n - 1] === undefined) n--;
        return call(prop, args.slice(0, n));
      };
    },
  });
}
