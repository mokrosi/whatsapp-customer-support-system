# Local run guide

How to run the WhatsApp Support Desk on your own machine, from zero to a working back office.

- [1. Prerequisites](#1-prerequisites)
- [2. Get the code](#2-get-the-code)
- [3. Environment file](#3-environment-file)
- [4. Start PostgreSQL](#4-start-postgresql)
- [5. Run the app](#5-run-the-app)
- [6. Sign in](#6-sign-in)
- [7. Test without a phone](#7-test-without-a-phone)
- [8. Connect a real WhatsApp number (optional)](#8-connect-a-real-whatsapp-number-optional)
- [9. Configure the AI (optional)](#9-configure-the-ai-optional)
- [10. Useful scripts](#10-useful-scripts)
- [11. Production build](#11-production-build)
- [12. Troubleshooting](#12-troubleshooting)

## 1. Prerequisites

| Tool | Version | Notes |
| --- | --- | --- |
| Node.js | 20.9 or newer | Next.js 16 requires it. Check with `node -v`. |
| npm | 10+ | Ships with Node. |
| Docker | any recent version | Only used to start PostgreSQL. You can use your own PostgreSQL 18 instead. |

Optional: a phone with WhatsApp, if you want to connect a real number. Not needed to try the system.

## 2. Get the code

```bash
git clone https://github.com/mokrosi/whatsapp-customer-support-system.git
cd whatsapp-customer-support-system
npm install
```

## 3. Environment file

```bash
cp .env.example .env
```

Open `.env` and set at least a real session secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Paste the output as `SESSION_SECRET`. The rest of the file can stay as-is for local use.

| Variable | Default | What it does |
| --- | --- | --- |
| `DATABASE_URL` | `postgres://support:support@localhost:5433/support_desk` | PostgreSQL connection string |
| `SESSION_SECRET` | dev-only fallback | Signs session cookies. Always set it. |
| `PORT` | `3000` | HTTP port of the app |
| `WHATSAPP_ENABLED` | `true` | Starts the Baileys WhatsApp connection on boot |
| `DATA_DIR` | `./data` | WhatsApp auth state and downloaded media |
| `ENABLE_PROFILE_SWITCHER` | `true` | Prototype-only header dropdown to switch staff profiles |
| `SEED_PASSWORD` | `Support@2026` | Password given to every seeded account |
| `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` | empty | Optional AI defaults; values saved in Settings override these |

`data/` and `.env` are gitignored. Never commit them.

## 4. Start PostgreSQL

```bash
npm run db:up
```

This starts PostgreSQL 18 in Docker on **port 5433** (`docker-compose.yml`) and stores data in a Docker volume.

Check it is running:

```bash
docker compose ps
```

Using your own PostgreSQL instead? Create a database and point `DATABASE_URL` at it. No other change is needed.

## 5. Run the app

```bash
npm run dev
```

Open <http://localhost:3000>.

On the first boot, the server automatically:

1. applies the migrations in `src/server/db/migrations`, and
2. seeds a demo database (staff, customers, orders, tickets, quick replies and knowledge base) — only when the `users` table is empty.

`npm run dev` watches `src/server/**` and restarts the server when backend code changes. Frontend changes hot-reload through Next.js.

## 6. Sign in

Use any seeded account. The password is `SEED_PASSWORD` from `.env` (`Support@2026` by default).

| Account | Role |
| --- | --- |
| `admin@support.test` | Admin |
| `huda@support.test` | Supervisor |
| `ahmed@support.test`, `maryam@support.test` | Agent |
| `salim@support.test` | Agent (seeded as *Away*) |
| `fatma@support.test` | Agent |
| `yousuf@support.test` | Agent |

The header dropdown switches between staff profiles in one click (prototype only; disable with `ENABLE_PROFILE_SWITCHER=false`).

## 7. Test without a phone

Two options, both work with `WHATSAPP_ENABLED=false`:

- **Simulator** page — send messages as a fake customer (any number, text, voice note, image). It goes through the exact same pipeline as WhatsApp; replies to simulated customers are stored but never delivered.
- **Seeded tickets** — the demo database already contains open, queued and AI-active tickets.

To run without starting WhatsApp at all, set `WHATSAPP_ENABLED=false` in `.env` and restart `npm run dev`.

## 8. Connect a real WhatsApp number (optional)

1. Set `WHATSAPP_ENABLED=true` (the default).
2. Sign in as an admin and open **Settings → WhatsApp**.
3. Scan the QR with *WhatsApp → Linked devices* on the phone.

Auth state is written to `data/wa-auth/`. To pair a different number, stop the app, delete `data/wa-auth/` and scan again.

> Baileys is an unofficial WhatsApp Web client. Use a test number, not your main business number.

## 9. Configure the AI (optional)

Without a model the app still works: a keyword-based bot handles the same rules. To use a real model:

1. Sign in as an admin and open **Settings → AI**.
2. Pick a preset (Qwen, OpenRouter, OpenAI, Ollama, Custom), then set the base URL, model and API key.
3. Click **Test connection**, then save.

Or set the defaults in `.env` (`AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`) before first boot. Values saved in Settings take precedence.

## 10. Useful scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with restart on backend changes |
| `npm run build` | Production build |
| `npm start` | Run the production build (sets `NODE_ENV=production`) |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check (`tsc --noEmit`) |
| `npm run db:up` | Start PostgreSQL in Docker |
| `npm run db:migrate` | Apply pending migrations |
| `npm run db:generate` | Generate a new migration after editing the schema |
| `npm run db:reset` | Drop, migrate and reseed — **deletes all data** |
| `npm run db:studio` | Open Drizzle Studio |

## 11. Production build

```bash
npm run build
npm start
```

Run a **single instance**: the WhatsApp socket, the in-process queues and the background jobs assume one long-running process.

## 12. Troubleshooting

- **Port 3000 already in use** — set `PORT=3001` in `.env` and restart.
- **Cannot connect to PostgreSQL** — check `docker compose ps`. If the container is not healthy, run `docker compose logs postgres`. Make sure `DATABASE_URL` matches the credentials in `docker-compose.yml`.
- **Seed data did not appear** — seeding only runs when the database is empty. Run `npm run db:reset` to drop and reseed.
- **Wrong seed password** — `SEED_PASSWORD` is only applied when the seed runs. Change it in `.env`, then `npm run db:reset`.
- **`npm run typecheck` reports errors in `.next/types`** — stale generated types after routes changed. Delete `.next/` and run it again.
- **WhatsApp QR does not appear** — confirm `WHATSAPP_ENABLED=true` and check the terminal output. Delete `data/wa-auth/` and restart to force a new QR.
- **AI answers seem generic** — no model is configured, so the rule-based bot is replying. See step 9.
