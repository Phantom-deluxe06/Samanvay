# SAMANVAY: Next.js app (UI + API) in one image. Used by docker-compose.yml.
FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-bookworm-slim AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build
# Bake the MiniLM model into the image so the app works offline. If the download fails here,
# the app tries again at start-up and falls back to TF-IDF until it succeeds.
RUN node scripts/fetch-model.mjs || echo "MiniLM download skipped"

FROM node:22-bookworm-slim AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0 MODEL_CACHE_DIR=/app/.models
COPY --from=build /app/.next/standalone ./
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/.models ./.models
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=60s --retries=10 CMD node -e "fetch('http://localhost:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
