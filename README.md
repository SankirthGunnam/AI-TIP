# AI-TIP — AI Talent Intelligence Platform

An AI-powered talent and project planning tool for engineering managers and leads. Enter a new project's details and get an instant, fully editable plan covering team structure, tech stack, project phases, and skill requirements — then match that plan against a sample org roster.

## Features

- **AI-generated plans** via OpenAI GPT-4o — structured JSON mapped directly to UI
- **Drag-and-drop boards** for Team Roles, Tech Stack, Phases, and Skills
- **Interactive plan graph** — horizontal tree with Roles, Staff, Tech, Phases, Skills
- **Inline editing** — click any field to rename, adjust headcount, change levels, etc.
- **Org staffing match** — matches recommended roles to an anonymized sample roster
- **Demo mode** — works without an API key (returns a realistic mock plan)
- **Export** — download the final plan as JSON

## Sample roster

Staffing uses a **bundled anonymized** sample (roles, skills, capacity only — no salaries, rates, manager IDs, start dates, or real names). See `data/ATTRIBUTION.md`.

Optional local rebuild (CSVs under `data/seed/` are gitignored and never published):

```bash
npm run db:seed   # regenerates lib/roster-data.ts from local seed CSVs
```

### APIs (signed-in viewer required when published)

- `GET /api/employees?stats=1` — org capacity summary
- `GET /api/employees?q=react&available=1` — browse roster (capped)
- `POST /api/match-staff` — body `{ roles: [{ title, count, level, skills }] }` → matches + hiring gaps

## Running Locally

```bash
npm install
npm run dev
```

### With OpenAI (optional)

Create `.env.local`:
```
OPENAI_API_KEY=sk-...
```

Without a key, the app uses a built-in mock plan.

## Why not a vector DB?

Employee skills and roles are structured. Matching “need 2 Senior React engineers who are ≥25% free” is scoring over the roster, not embeddings. Add a vector store later only if you want semantic search over free-text skill notes or past project docs.

## Deployment

Build and host with your preferred Next.js platform. Bind `OPENAI_API_KEY` as an app secret when you want live LLM plans; otherwise mock plans are used.
