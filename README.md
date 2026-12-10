# AI-TIP — AI Talent Intelligence Platform

An AI-powered talent and project planning tool for engineering managers and leads. Enter a new project's details and get an instant, fully editable plan covering team structure, tech stack, project phases, and skill requirements — then match that plan against a local org roster.

## Features

- **AI-generated plans** via OpenAI GPT-4o — structured JSON mapped directly to UI
- **Drag-and-drop boards** for Team Roles, Tech Stack, Phases, and Skills
- **Inline editing** — click any field to rename, adjust headcount, change levels, etc.
- **Org staffing match** — matches recommended roles to synthetic employees in SQLite
- **Demo mode** — works without an API key (returns a realistic mock plan)
- **Export** — download the final plan as JSON

## Database (SQLite)

Lightweight local SQLite — no Postgres server needed for the competition.

| Table | Contents |
|-------|----------|
| `employees` | ~1.7k active people (role, seniority, location, availability %) |
| `skills` | 45 tech skills (React, AWS, Kubernetes, LLM Applications, …) |
| `employee_skills` | proficiency + years experience links |

**Source:** adapted from the public [KISSS 2026 AI Coding Hackathon](https://github.com/Heimat-Software/kisss-2026-ai-coding-hackathon/tree/main/data) HR CSVs. See `data/ATTRIBUTION.md`.

```bash
npm run db:seed   # rebuilds data/planforge.db from data/seed/*.csv
```

`postinstall` also runs the seed so a fresh `npm install` is enough.

### APIs

- `GET /api/employees?stats=1` — org capacity summary
- `GET /api/employees?q=react&available=1` — browse roster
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

Employee skills and roles are structured. Matching “need 2 Senior React engineers who are ≥25% free” is SQL + scoring, not embeddings. Add a vector store later only if you want semantic search over free-text skill notes or past project docs.

## Deployment

### Vercel
1. Push to GitHub / import on Vercel
2. Add `OPENAI_API_KEY` env var
3. Ensure `postinstall` / `db:seed` runs so `data/planforge.db` exists (or commit the seeded DB)

### Self-hosted
```bash
npm run build
npm start
```
