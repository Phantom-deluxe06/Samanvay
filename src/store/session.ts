'use client';
import { create } from 'zustand';
import type { Session } from '@/lib/types';
import { api, API_MODE } from '@/api/client';

const KEY = 'samanvay.session';

function load(): Session | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

interface SessionState {
  session: Session | null;
  hydrated: boolean;
  hydrate: () => void;
  signIn: (s: Session) => void;
  setLive: (s: Session) => void;
  signOut: () => void;
}

export const useSession = create<SessionState>((set) => ({
  session: null,
  hydrated: false,
  hydrate: () => {
    const s = load();
    api.setSession(s);
    set({ session: s, hydrated: API_MODE === 'mock' });
    if (API_MODE === 'http') {
      // The httpOnly token cookie is the real session; ask the server who is signed in.
      fetch('/api/auth/me', { credentials: 'same-origin' })
        .then((r) => (r.ok ? r.json() : null))
        .then((me: { session: Session } | null) => {
          const live = me?.session ?? null;
          try {
            if (live) window.localStorage.setItem(KEY, JSON.stringify(live));
            else window.localStorage.removeItem(KEY);
          } catch { /* ignore */ }
          set({ session: live, hydrated: true });
        })
        .catch(() => set({ session: null, hydrated: true }));
    }
  },
  signIn: (s) => {
    const commit = (live: Session) => {
      try {
        window.localStorage.setItem(KEY, JSON.stringify(live));
      } catch {
        /* storage blocked: the session lives in memory */
      }
      api.setSession(live);
      void api.logRoleSwitch(live);
      set({ session: live });
    };
    if (API_MODE === 'mock') return commit(s);
    // Real backend: a role switch from the demo controls is a real sign-in with that role's demo account.
    void fetch('/api/auth/demo-login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ role: s.role, region: s.region }) })
      .then(async (r) => {
        if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error || 'Role switch failed');
        const me = (await r.json()) as { session: Session };
        commit(me.session);
        window.dispatchEvent(new Event('samanvay:session'));
      })
      .catch((e: Error) => window.dispatchEvent(new CustomEvent('samanvay:session-error', { detail: e.message })));
  },
  /** Called by the login page after /api/auth/login succeeded. */
  setLive: (s: Session) => {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(s));
    } catch { /* ignore */ }
    api.setSession(s);
    set({ session: s, hydrated: true });
  },
  signOut: () => {
    try {
      window.localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
    api.setSession(null);
    if (API_MODE === 'http') void fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
    set({ session: null });
  },
}));
