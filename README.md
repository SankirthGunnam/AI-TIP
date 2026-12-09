# PlanForge — AI Project Planner

An AI-powered project planning tool for engineering managers and leads. Enter a new project's details and get an instant, fully editable plan covering team structure, tech stack, project phases, and skill requirements.

## Features

- **AI-generated plans** via OpenAI GPT-4o — structured JSON response mapped directly to UI
- **Drag-and-drop boards** for Team Roles, Tech Stack, Phases, and Skills
- **Inline editing** — click any field to rename, adjust headcount, change levels, etc.
- **Demo mode** — works without an API key (returns a realistic mock plan)
- **Export** — download the final plan as JSON

## Running Locally

```bash
npm install
npm run dev
```

The app runs at `http://localhost:3000`.

### With OpenAI (optional)

Create `.env.local` and add:
```
OPENAI_API_KEY=sk-...
```

Without a key, the app uses a built-in mock plan for demo purposes.

## Deployment

### Vercel (recommended for Next.js)
1. Push to GitHub
2. Import the repo on [vercel.com](https://vercel.com)
3. Add `OPENAI_API_KEY` as an environment variable in Vercel dashboard
4. Deploy — Vercel handles everything automatically

### Docker / Self-hosted
```bash
npm run build
npm start
```

## API

**POST `/api/generate-plan`**

Request body matches the `ProjectInput` type. Returns a `ProjectPlan` with:
- `teamRoles[]` — roles with headcount, level, skills
- `techStack[]` — technologies grouped by category
- `phases[]` — ordered timeline phases with deliverables
- `skills[]` — skill requirements mapped to roles

See `types/plan.ts` for the full TypeScript contract.
