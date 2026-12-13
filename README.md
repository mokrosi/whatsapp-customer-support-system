# WhatsApp Support Desk — prototype

A standalone prototype of an omnichannel WhatsApp customer-support and ticketing system: a WhatsApp number (Baileys, QR pairing) connected to an AI assistant and a 6-person support team, with a Next.js back-office, PostgreSQL storage and live WebSocket updates. It is built to test operational workflows before the flow is integrated into the main ERP.

The app is company-agnostic: the company name, AI prompt, knowledge base, departments and customer-facing messages are all configured in the back office, not in the code. See [Make it yours](#make-it-yours).

## Stack

| Layer | Choice |
| --- | --- |
| Web | Next.js 16 (App Router) + Tailwind CSS 4, shadcn/ui (Base UI) + ReUI components |
| Server | Custom Node server (`server.ts`) running Next.js, Socket.IO, Baileys and background jobs in **one long-running process** |
| Database | PostgreSQL 18 via Drizzle ORM (migrations in `src/server/db/migrations`) |
| WhatsApp | [Baileys](https://github.com/WhiskeySockets/Baileys) v7 (WhatsApp Web multi-device, QR pairing) |
| AI | Any **OpenAI-compatible** chat endpoint: Qwen (Alibaba Model Studio), OpenRouter, OpenAI, Ollama, vLLM, … with a rule-based fallback bot when no model is configured |
| Realtime | Socket.IO (messages, ticket changes, staff workload, WhatsApp status) |

## Quick start

New here? **[LOCAL_RUN.md](LOCAL_RUN.md)** has the full local setup guide (prerequisites, database, sign-in, testing without a phone, troubleshooting).

```bash
cp .env.example .env            # set SESSION_SECRET; AI keys are optional
npm install
npm run db:up                   # Postgres 18 in Docker on port 5433
npm run dev                     # migrates + seeds on first boot → http://localhost:3000
                                # restarts itself when server code (src/server) changes
```

Sign in with any seeded account (password `Support@2026`, set by `SEED_PASSWORD`). The header dropdown switches between staff profiles in one click (prototype only; disable with `ENABLE_PROFILE_SWITCHER=false`).

| Account | Role | Department |
| --- | --- | --- |
| admin@support.test | Admin | — |
| huda@support.test | Supervisor | all (oversight) |
| ahmed@support.test, maryam@support.test | Agent | Orders & Delivery |
| salim@support.test | Agent | Billing & Accounts (seeded as *Away*) |
| fatma@support.test | Agent | IT & Technical Support |
| yousuf@support.test | Agent | General / Reception |

Other scripts: `npm run build && npm start` (production), `npm run db:migrate` (apply new migrations), `npm run db:reset` (drop, migrate, reseed — deletes all data), `npm run db:generate` (new migration after schema edits), `npm run typecheck`, `npm run lint`.

### Language and theme

- **Arabic / English**: the header language button switches the whole UI (layout flips to right-to-left). The choice is stored in the `wsd_locale` cookie. Strings live in `src/i18n/messages/{en,ar}/<area>.ts`; the Arabic files are typed against the English ones, so a missing translation fails `npm run typecheck`.
- **Light / dark / system**: the sun/moon button in the header (stored per browser).
- **UI rules**: see `docs/ui-guidelines.md` (compact density, dot + text statuses, no decorative icon tiles or pill overload).
- **Colours**: all tokens are in `src/app/globals.css` (teal primary; AI violet, queued amber, open green, on-hold blue, closed gray). Change the palette there.

### Pair WhatsApp

Sign in as admin, open **Settings → WhatsApp**, then scan the QR with *WhatsApp → Linked devices* on the phone. Credentials are stored in `data/wa-auth/` and media in `data/media/`. Set `WHATSAPP_ENABLED=false` to run without WhatsApp.

### Test without a phone

**Simulator** acts as a WhatsApp customer (any number, text, voice note, image). It goes through exactly the same pipeline as real WhatsApp messages; replies to simulated customers are stored but never sent.

### Configure the AI

Open **Settings → AI**, pick a preset (Qwen, OpenRouter, OpenAI, Ollama, Custom), then enter the base URL, model name and API key, and use **Test connection**. Defaults can also come from `AI_BASE_URL`, `AI_API_KEY` and `AI_MODEL`. With no model configured, a keyword bot handles the same rules, so the workflow can be tested offline. The **Emergency kill switch** immediately hands every live bot chat and all new messages to human queues.

## Make it yours

Everything company-specific lives in settings and the database — not in the code:

- **Settings → Messages** — company name (`{{company}}`), assistant name, welcome menu, handoff and closing texts.
- **Settings → AI** — the assistant's system prompt. The built-in default is generic; **Reset to default** restores it. Put business facts in the knowledge base, not in the prompt.
- **Knowledge base** — services, hours, locations, prices and policies. Essential articles are sent with every prompt.
- **Settings → Staff** — staff accounts and departments (two sub-pages: Team / Departments).
- **Quick replies** — the `/` shortcuts offered to staff (English and Arabic).
- **Settings → Hours** — timezone and opening hours.

The seeded data (staff names, customers, orders, phone numbers and KB articles) is fictional sample data for the demo; it is safe to replace.

## Project structure (MVC)

Translations sit next to the UI in `src/i18n/` (`config.ts`, `translate.ts`, `provider.tsx` for `useI18n()`, `server.ts` for server components, `messages/en|ar/*`).


```
server.ts                       custom server: Next + Socket.IO + Baileys + jobs
src/
  app/                          routing only
    (auth)/login/               sign-in page
    (desk)/<page>/page.tsx      back-office pages (thin: render one feature component)
    api/**/route.ts             thin adapters → controllers
  server/
    config/env.ts               environment
    db/                         Drizzle client, schema, migrations, seed
    models/                     M — data access, one file per entity
    controllers/                C — auth/role checks, validation (zod), response shaping
    services/                   business logic
      ticket.service.ts         lifecycle: escalate, take over, claim, hold, transfer, close
      distribution.service.ts   least-busy assignment, queue draining, capacity lock
      incoming.service.ts       inbound pipeline: dedupe → ticket → AI or human
      outbound.service.ts       persist + deliver (WhatsApp or simulated)
      ai/                       agent loop, tools, prompt, handoff summary, providers/
      whatsapp/                 Baileys connection + bridge used by route handlers
    jobs/scheduler.ts           idle-bot auto-close, queue safety net
    lib/                        http helpers, errors
  components/                   V — component-based UI
    ui/ reui/                   primitives (shadcn + ReUI)
    layout/ shared/             app shell, nav, status/profile switchers, badges
    inbox/ tickets/ dashboard/ quick-replies/ knowledge/ settings/ simulator/
  hooks/                        socket, session, SWR data hooks
  lib/                          client API wrapper, formatters
  types/                        shared DTOs, domain enums, realtime events
```

## How the workflow behaves

1. **Inbound**: duplicate WhatsApp message IDs are dropped. A customer has at most one unclosed ticket. A ticket closed within the reopen window (default 4 h) is reopened; otherwise a new **Bot Active** ticket is created. Messages from the same customer are processed one at a time.
2. **AI**: answers from the knowledge base (*core* articles are always in context, the rest are searched on demand) and looks up mock orders. Order details are only shared when the WhatsApp number matches the order, or after the customer types the registered number's last 4 digits.
3. **Escalation** happens when any of these occur:
   - the customer asks for a human
   - a voice note, image or file arrives
   - 2 consecutive "not understood" replies
   - anger, a complaint or a refund request
   - an unknown order number
   - a provider error

   Keyword checks (English and Arabic) back up the model for the hard rules. At handoff the AI pins a 3-line summary, picks the department (fallback: General) and tells the customer. Outside business hours it also sends the hours and the ticket number.
4. **Distribution**: the least-busy *Available* member of the department who is under capacity gets the ticket, and ties go to whoever was assigned least recently. If nobody qualifies, the ticket is **Queued**, and the next agent who frees capacity gets the oldest one. Assignment runs under a Postgres advisory lock. Manual claims and take-overs are compare-and-set, so the second person gets "X already claimed it".
5. **Human handling**: the AI is muted. The composer has WhatsApp reply vs internal note and a `/` quick-reply menu. Agents can put a ticket on hold (kept or released to the queue), transfer it with a mandatory note, or close it with an optional 1–5 rating request. After 24 h without a customer message, only templates can be sent.

## Assumptions to confirm

These spec points were ambiguous, so the prototype picks one behaviour. Each is a small change if you want it different.

- **"Round-robin" vs "least busy"**: the spec describes least-busy, so that is the rule. Round-robin only breaks ties.
- **Capacity** counts *Open* tickets only. On-hold tickets do not block new assignments.
- **The supervisor** has no department, so they are never auto-assigned, but they can claim, take over and reassign anything.
- **Reopened tickets** always go back to the AI first. If the AI hands over again, the agent who handled that customer before gets it when they are available.
- **A bare 1–5 reply** after the closing survey is stored as the rating and does not reopen the ticket.
- **Idle AI chats** close after 60 min of silence (configurable) and count as "solved by AI" on the dashboard.
- **Out-of-hours handoffs** still go to anyone who is Available; customers also get the out-of-hours notice.
- **Signing in** sets you *Available*; signing out sets *Offline*.
- **The 24-hour rule and templates are simulated.** Baileys does not enforce them; the official WhatsApp Cloud API does.

## Production notes

- Baileys is an **unofficial** WhatsApp Web client. It suits a prototype, but WhatsApp may restrict numbers that use it. For production, swap the gateway in `src/server/services/whatsapp/` for the official WhatsApp Business Cloud API; nothing else in the app depends on Baileys.
- The AI API key is stored in the `settings` table in plain text (prototype). Move it to a secret store before production.
- Run a single instance: the WhatsApp socket and the in-process queues assume one process.

## License

[MIT](LICENSE) © Mohammed Al Kharusi
