# Multi-stage Dockerfile for PocketDesk Node Services (API & Worker)
FROM node:22-slim AS base

WORKDIR /app

# Install security updates and curl for health checks
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install production dependencies
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Source stage
FROM base AS source
COPY . .
USER node

# ── API Target ─────────────────────────────────────────────────────────────
FROM source AS api
ENV NODE_ENV=production
ENV START_WORKER=false
ENV PORT=5000

EXPOSE 5000

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:${PORT}/api/health/live || exit 1

CMD ["node", "server.js"]

# ── Worker Target ──────────────────────────────────────────────────────────
FROM source AS worker
USER root
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
USER node
HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=3 CMD curl -f http://127.0.0.1:9091/ || exit 1
ENV NODE_ENV=production

CMD ["node", "worker.js"]
