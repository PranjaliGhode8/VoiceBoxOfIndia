# Awaaz India — Deployment & Operations Guide

## 1. Environment Variables

Copy `.env.example` to `.env` (or configure secrets in your hosting provider's environment settings):

- `DATABASE_URL`: PostgreSQL connection string.
- `ADMIN_PASSWORD`: Strong password for `/admin` moderation sign-in.
- `ADMIN_SESSION_SECRET`: Long random secret for signing `awaaz_admin_session` cookies.
- `OLLAMA_BASE_URL`: URL of your Ollama service (local `http://127.0.0.1:11434` or a separate hosted AI worker).
- `OLLAMA_MODEL`: Chat/classification model (default `llama3.2`).
- `OLLAMA_EMBED_MODEL`: Embedding model for semantic duplicate detection (default `nomic-embed-text`).

Never commit `.env` to version control.

## 2. Database Migrations

In production, apply existing migrations without generating new ones:

```bash
npx prisma migrate deploy
npx prisma generate
```

## 3. Production Build & Start

```bash
npm ci
npm run build
npm run start
```

Verify service health at:

```text
GET /api/health
```

It returns HTTP `200` (`{ status: "ok", database: "connected", ai: "online" | "offline" }`) when PostgreSQL is reachable, or HTTP `503` if the database is unreachable.

## 4. AI Service Boundary

Ollama runs as an independent HTTP service (`OLLAMA_BASE_URL`). If Ollama is offline in production:
- Citizen submissions (`/submit`), public feed (`/explore`), map (`/map`), dashboard (`/dashboard`), and admin moderation (`/admin`) continue working normally.
- Duplicate detection falls back to lexical similarity.
- AI classification/moderation, translation, and RAG synthesis degrade gracefully with clear status messages.

## 5. Backups

Schedule regular logical backups of PostgreSQL:

```bash
pg_dump "$DATABASE_URL" --format=custom --file=awaazindia_$(date +%F).dump
```
