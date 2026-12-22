# PocketDesk Container Architecture & Production Deployment Guide

## 1. Overview & Service Topology

PocketDesk is structured into decoupled, production-ready container services:

```mermaid
graph TD
    Client["Client / Frontend"] -->|HTTP / REST| API["PocketDesk API (Node 22)"]
    API -->|Read/Write| MongoDB[("MongoDB Atlas")]
    API -->|Enqueue Jobs| Redis[("Redis 7 (BullMQ)")]
    
    subgraph "Background Worker Service"
        Worker["BullMQ Worker (Node 22)"] -->|Dequeue Jobs| Redis
        Worker -->|Update Status| MongoDB
        Worker -->|Extract Text (HTTP)| Python["Python PDF Processor (FastAPI)"]
        Worker -->|Download / Upload| R2["Cloudflare R2 Storage"]
        Worker -->|Dispatch Email| Resend["Resend API"]
        Worker -->|Generate Embeddings| OpenAI["OpenAI / Ollama"]
    end
```

---

## 2. Service Separation & Startup Commands

| Service | Container Target | Startup Command | Port | Description |
|---|---|---|---|---|
| **Node API** | `api` stage in `backend/Dockerfile` | `npm run start:api` (`node server.js`) | `5000` (`PORT`) | Express REST API. Serves endpoints, manages auth, uploads, chat, and enqueues BullMQ jobs. Embedded workers disabled (`START_WORKER=false`). |
| **BullMQ Worker** | `worker` stage in `backend/Dockerfile` | `npm run start:worker` (`node worker.js`) | None | Background job processor. Runs `reminderWorker` and `pdfWorker`. Health listener on container loopback port 9091. |
| **Python PDF Processor** | `python-processor/Dockerfile` | `uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}` | `8000` (`PORT`) | Fast PDFium text extraction and OCR engine (Tesseract). Protected by shared secret token (`X-Python-Service-Token`). |
| **Redis** | `redis:7-alpine` | `redis-server --appendonly yes` | `6379` | In-memory datastore and queue backend for BullMQ (`pdf-processing` and `reminder-queue`). |

### Local Development Mode
In local development (`NODE_ENV=development`), running `node server.js` or `npm run dev` automatically runs embedded workers if `START_WORKER` is not set to `false`. This allows single-command local development without requiring separate worker processes.

---

## 3. Health & Readiness Probes

The Node API provides separate probes for Kubernetes, Docker, and Cloud Run health monitoring:

### `GET /api/health/live` (Liveness)
- Verifies that the Node.js event loop is unblocked and the HTTP server is accepting requests.
- Returns HTTP 200:
  ```json
  {
    "status": "alive",
    "timestamp": "2026-10-04T15:40:00.000Z"
  }
  ```

### `GET /api/health/ready` (Readiness)
- Verifies that critical backing services are connected and ready to process traffic:
  - **MongoDB**: `mongoose.connection.readyState === 1`
  - **Redis**: Checks connection readiness if configured or in production
- Returns HTTP 200 when ready:
  ```json
  {
    "status": "ready",
    "database": "connected",
    "redis": {
      "configured": true,
      "ready": true,
      "connections": 2
    }
  }
  ```
- Returns HTTP 503 when dependencies are disconnected or unreachable:
  ```json
  {
    "status": "not ready",
    "database": "disconnected",
    "redis": {
      "configured": true,
      "ready": false,
      "connections": 0
    }
  }
  ```

### `GET /api/health`
- Backward-compatible alias returning HTTP 200 `status: ok`.

---

## 4. Graceful Shutdown & Fault Tolerance

Both the API and Worker processes implement idempotent graceful shutdown on `SIGTERM` and `SIGINT`:

1. **API Shutdown**:
   - Stops accepting new HTTP connections via `server.close()`.
   - Closes any embedded workers cleanly.
   - Closes Redis client connections.
   - Closes Mongoose database connection.
   - Guarded by a 15-second safety force-exit timeout (`setTimeout(...).unref()`) to prevent zombie processes.
2. **Worker Shutdown**:
   - Calls `worker.close()` on all active BullMQ workers.
   - BullMQ stops accepting new jobs immediately.
   - Active jobs currently in progress are given time to complete or are cleanly released back to the queue for retry.
   - Closes Redis and MongoDB connections.
   - Guarded by a 15-second safety timeout.

---

## 5. Resource & Concurrency Controls

- **API Rate Limiting**: Global rate limiter (500 req/15 min) and strict authentication rate limiters (login: 5 req/15 min, password reset: 10 req/15 min).
- **Worker Concurrency**: Centralized in `config/queue.js`, configurable via `WORKER_CONCURRENCY` (default 1) and rate limits via `WORKER_RATE_LIMIT_MAX` (10 per second).
- **Embedding Concurrency Throttling**: PDF text chunks are processed in controlled batches (`EMBEDDING_BATCH_SIZE = 5`) instead of unbounded parallel requests, protecting memory and API rate limits.
- **Explicit Timeouts**:
  - Python PDF HTTP requests: 120s (`PYTHON_SERVICE_TIMEOUT_MS`).
  - OpenAI / Ollama embedding generation: 30s.
  - OpenAI / Ollama chat generation: 45s.
  - Cloudflare R2 S3 commands: 30s (`AbortSignal.timeout(30000)`).
  - MongoDB connection: 5s fail-fast server selection (`serverSelectionTimeoutMS: 5000`).

---

## 6. Observability & Logging Standards

All services use structured JSON log format with the following fields:
- `event`: Event identifier (e.g. `pdf.worker.processing_started`, `reminder.sent`).
- `queue`: Queue identifier (`pdf-processing`, `reminder-queue`).
- `jobId`: Deterministic or BullMQ job identifier.
- `pdfId` / `todoId`: Database record ID.
- `requestId`: Distributed tracing request ID.
- `attempt`: Current execution attempt (1-based).
- `stage`: Current processing stage (`started`, `downloading`, `completed`, `failed`).
- `durationMs`: Elapsed execution duration in milliseconds.
- `upstreamStatus`: HTTP status code from external services (if applicable).

### Privacy & Data Sanitization:
- **Emails**: Masked before logging (e.g. `u***r@domain.com`).
- **Secrets**: Passwords, JWT secrets, API keys, and connection strings are never logged.
- **Document Contents**: Full extracted document text is never output to stdout logs.

---

## 7. Local Testing with Docker Compose

To test the entire container stack locally:

```bash
# 1. Start Redis, Python Processor, API, and Worker
docker compose up --build

# 2. Verify health endpoints
curl http://localhost:5000/api/health/live
curl http://localhost:5000/api/health/ready
docker compose exec python-processor python -c "import urllib.request; print(urllib.request.urlopen('http://localhost:8000/health').read())"

# 3. Stop cleanly
docker compose down
```

## Deployment changes

- Run docker compose with --env-file pointing at your private settings. Set all required entries in backend/.env.example, including a verified RESEND_FROM, CONTACT_EMAIL, a randomly generated JWT_SECRET of at least 32 characters, and a separate random PYTHON_SERVICE_TOKEN. Rotate the old admin password and revoke exposed sessions before rollout. Review access to historical logs and uploaded files.
- Set TRUST_PROXY_HOPS to the trusted reverse proxy count. Use 0 for direct access and 1 for a single trusted proxy. Restrict direct network access when trusting forwarded headers. Set FRONTEND_URL to the web app origin and VITE_API_URL to the API origin for separate hosts.
- The API and worker share R2, Redis and MongoDB. Deploy them together with the frontend. Drain old workers first. Uploads return HTTP 202 with a jobId. GET /api/files/jobs/{id} requires the owner's bearer token. The existing pdf-processing queue handles all asset types. Set an R2 lifecycle policy on chatImage/ to expire files left by hard crashes.
- The default provider is OpenAI. Ollama requires AI_PROVIDER=ollama and OLLAMA_BASE_URL. Video transcription still requires OPENAI_API_KEY. The worker image includes FFmpeg and English OCR data. Reindex existing assets after switching embedding models. Existing local-only uploads need a separate migration to R2. Old notes without chunks require reindexing.
- The default PDF page limit is 300. Upload limits are 50 MiB for PDFs and videos, 10 MiB for images, and 512 KiB for UTF-8 notes. The MongoDB document size limit also bounds indexing. For tasks less than one hour away, reminders are queued immediately. Reconcile missing reminders with POST /api/todo/admin/reconcile after a queue outage.
