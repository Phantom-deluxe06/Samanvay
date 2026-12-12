import { MockApi } from './mockApi';
import { createHttpApi } from './httpApi';
import type { SamanvayApi } from './types';

/**
 * The single API client used by the UI.
 *  - Default: the real backend (Next.js API routes + PostgreSQL), see docs/backend.md.
 *  - NEXT_PUBLIC_API_MODE=mock: the self-contained browser demo (no server needed, e.g. a static preview).
 */
export const API_MODE: 'http' | 'mock' = process.env.NEXT_PUBLIC_API_MODE === 'mock' ? 'mock' : 'http';
export const api: SamanvayApi = API_MODE === 'mock' ? new MockApi() : createHttpApi();
