# Backend

SAMANVAY is one Next.js 14 app: the UI and the API run in the same Node.js server, backed by PostgreSQL.

```
Browser (React UI) ──fetch──▶ /api/auth/*   sign-in, sign-out, who am I, demo role switch
                     │        /api/v1/{method}   one POST endpoint per API method
                     │        /api/health
                     ▼
              Next.js route handlers (Node.js)
                     │  ServerApi: the matching / overlap / trust engine + role rules
                     │  AI: MiniLM embeddings + trained category classifier
                     ▼
              PostgreSQL 16 (pg_trgm)
```

## Why Next.js and not FastAPI

The engine (institution matching, L1/L2/L3 overlap detection, risk score, SLA escalation, hash-chained audit) was already written and tested in TypeScript. Running it in Next.js route handlers keeps one language and one tested code path, and the UI talks to the same `SamanvayApi` interface it always used (`src/api/types.ts`). The browser demo (`MockApi`) and the server (`ServerApi extends MockApi`) share every rule.

## Layers

| Layer | Where | Notes |
|---|---|---|
| API | `src/app/api/v1/[method]/route.ts` | `POST /api/v1/listCases` with body `{"args": [...]}`. Allow-listed methods only. The role comes from the token, never from the body. |
| Auth | `src/server/auth.ts`, `src/app/api/auth/*` | bcrypt password hashes in `users`, HS256 JWT in an httpOnly cookie (8 hours), sign-in rate limit, every sign-in and failed attempt audited. |
| Roles (RBAC) | `src/api/mockApi.ts` (shared) | PGRC, RB and each Regional Office see their own cases plus any overlap or trust that involves them. Senior management sees everything, read only. Contact details are masked unless revealed (audited). |
| Database | `src/server/pg.ts`, `src/server/store.ts` | Tables: `institutions`, `trusts`, `cases`, `case_embeddings`, `clusters`, `notifications`, `audit_events`, `users`, `app_state`. Created on first start, seeded from the deterministic generator. |
| Search | `ServerApi.listInstitutions` | pg_trgm trigram similarity on name + aliases, so "Pamba Enginering Colege" still finds the college. |
| AI | `src/server/ai.ts` | MiniLM (`Xenova/all-MiniLM-L6-v2`, quantised ONNX, CPU) embeds every complaint. Cosine ≥ 0.82 links paraphrases as L2, next to TF-IDF. A softmax classifier trained at start-up on those embeddings suggests the category; accuracy on a held-out 20% is shown on Reports. If the model can't load, it falls back to TF-IDF and hashed word features and `/api/health` says so. |
| Audit | `audit_events` | SHA-256 hash chain; a database trigger refuses UPDATE and DELETE. **Audit → Verify chain** re-checks every row. |
| SLA monitor | `maybeSlaSweep` in `store.ts` | Escalates overdue cases at most every 5 minutes, triggered by API traffic. This replaces the Redis/Celery beat job in the original plan. |

## How data is kept

PostgreSQL is the system of record. At start-up the server loads all rows into memory (2,000 cases is small) and the engine works on that copy. At the end of every request that changes anything, the changed rows are written back in one transaction (write-through). Writes are serialised, so run **one app container**. For a larger deployment the next step is moving the hot queries (case list, overview) to SQL and adding a job queue; the API interface would not change.

## Environment

| Variable | Default | |
|---|---|---|
| `DATABASE_URL` | (required) | PostgreSQL connection string |
| `JWT_SECRET` | random per start | At least 32 characters; set it so sign-ins survive restarts |
| `DEMO_PASSWORD` | `Samanvay@2026` | Password of the seeded demo accounts (used only when the users table is empty) |
| `SHOW_DEMO_ACCOUNTS` | `true` | `false` hides one-tap demo sign-in and role switching |
| `AI_DISABLE` | `false` | `true` skips MiniLM |
| `ALLOW_MODEL_DOWNLOAD` | `true` | `false` uses only a model already in `MODEL_CACHE_DIR` |
| `SEMANTIC_THRESHOLD` | `0.82` | MiniLM cosine for an L2 paraphrase link |
| `NEXT_PUBLIC_API_MODE` | `http` | `mock` builds the old browser-only demo |
