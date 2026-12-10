# Synthetic org data attribution

## Primary source

The anonymized sample roster bundled for server-side staffing match is adapted
from the **KISSS 2026 AI Coding Hackathon** public dataset:

- Repo: https://github.com/Heimat-Software/kisss-2026-ai-coding-hackathon
- Path: `/data` (`01_employees.csv`, `02_skills.csv`, `03_employee_skills.csv`)
- Purpose of original dataset: staffing, skill-gap, and delivery planning demos

Raw HR CSVs are **not shipped** with this app. Names are replaced with
`Teammate <id>` labels; salary bands, hourly rates, manager IDs, and start dates
are omitted. Capacity (`availability_pct`) is synthetic.

## Local regeneration (optional)

Developers may place the upstream CSVs under `data/seed/` (gitignored) and run
`npm run db:seed` to rebuild the bundled roster module. That path is never part
of the published upload.

## Replace with real org data later

Wire `lib/db.ts` to your HR system or private database instead of the bundled
sample. Keep sensitive fields off any static files the host could serve.
