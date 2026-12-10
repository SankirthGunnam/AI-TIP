/**
 * Seeds data/planforge.db from the public KISSS 2026 hackathon HR CSVs
 * (Heimat-Software/kisss-2026-ai-coding-hackathon) plus synthetic availability %.
 *
 * Source: https://github.com/Heimat-Software/kisss-2026-ai-coding-hackathon/tree/main/data
 * License/context: synthetic hackathon dataset for staffing & skill-gap analysis.
 */
import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import { parse } from "csv-parse/sync";

const ROOT = process.cwd();
const SEED_DIR = path.join(ROOT, "data", "seed");
const DB_PATH = path.join(ROOT, "data", "planforge.db");

function readCsv<T>(filename: string): T[] {
  const raw = fs.readFileSync(path.join(SEED_DIR, filename), "utf8");
  return parse(raw, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as T[];
}

/** Deterministic pseudo-random 0..1 from employee id for reproducible availability */
function hash01(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return (h % 1000) / 1000;
}

type EmpCsv = {
  employee_id: string;
  employee_name: string;
  department: string;
  team: string;
  role: string;
  seniority: string;
  location: string;
  employment_type: string;
  weekly_capacity_hours: string;
  start_date: string;
  manager_id: string;
  salary_band: string;
  billable_role: string;
  standard_hourly_rate: string;
  status: string;
};

type SkillCsv = {
  skill_id: string;
  skill_name: string;
  skill_category: string;
  skill_type: string;
  market_scarcity: string;
  strategic_importance: string;
};

type LinkCsv = {
  employee_id: string;
  skill_id: string;
  proficiency_level: string;
  years_experience: string;
  last_used_date: string;
  certified: string;
  interest_level: string;
};

function main() {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  if (fs.existsSync(DB_PATH)) fs.unlinkSync(DB_PATH);

  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  db.exec(`
    CREATE TABLE employees (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      department TEXT NOT NULL,
      team TEXT NOT NULL,
      role TEXT NOT NULL,
      seniority TEXT NOT NULL,
      location TEXT NOT NULL,
      employment_type TEXT NOT NULL,
      weekly_capacity_hours INTEGER NOT NULL,
      availability_pct INTEGER NOT NULL,
      status TEXT NOT NULL,
      billable INTEGER NOT NULL DEFAULT 1,
      salary_band TEXT,
      manager_id TEXT,
      start_date TEXT
    );

    CREATE TABLE skills (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      type TEXT NOT NULL,
      scarcity TEXT,
      importance TEXT
    );

    CREATE TABLE employee_skills (
      employee_id TEXT NOT NULL,
      skill_id TEXT NOT NULL,
      proficiency INTEGER NOT NULL,
      years_experience REAL NOT NULL,
      last_used_date TEXT,
      certified INTEGER NOT NULL DEFAULT 0,
      interest_level INTEGER,
      PRIMARY KEY (employee_id, skill_id),
      FOREIGN KEY (employee_id) REFERENCES employees(id),
      FOREIGN KEY (skill_id) REFERENCES skills(id)
    );

    CREATE INDEX idx_employees_role ON employees(role);
    CREATE INDEX idx_employees_status_avail ON employees(status, availability_pct);
    CREATE INDEX idx_employee_skills_skill ON employee_skills(skill_id);
  `);

  const allEmployees = readCsv<EmpCsv>("01_employees.csv");
  const skills = readCsv<SkillCsv>("02_skills.csv");
  const links = readCsv<LinkCsv>("03_employee_skills.csv");

  // Keep Active employees only — still ~1.7k rows, fine for SQLite demos
  const employees = allEmployees.filter((e) => e.status === "Active");

  const insertSkill = db.prepare(
    `INSERT INTO skills (id, name, category, type, scarcity, importance)
     VALUES (@id, @name, @category, @type, @scarcity, @importance)`
  );
  const insertEmp = db.prepare(
    `INSERT INTO employees (
      id, name, department, team, role, seniority, location, employment_type,
      weekly_capacity_hours, availability_pct, status, billable, salary_band, manager_id, start_date
    ) VALUES (
      @id, @name, @department, @team, @role, @seniority, @location, @employment_type,
      @weekly_capacity_hours, @availability_pct, @status, @billable, @salary_band, @manager_id, @start_date
    )`
  );
  const insertLink = db.prepare(
    `INSERT INTO employee_skills (
      employee_id, skill_id, proficiency, years_experience, last_used_date, certified, interest_level
    ) VALUES (
      @employee_id, @skill_id, @proficiency, @years_experience, @last_used_date, @certified, @interest_level
    )`
  );

  const tx = db.transaction(() => {
    for (const s of skills) {
      insertSkill.run({
        id: s.skill_id,
        name: s.skill_name,
        category: s.skill_category,
        type: s.skill_type,
        scarcity: s.market_scarcity,
        importance: s.strategic_importance,
      });
    }

    const activeIds = new Set<string>();
    for (const e of employees) {
      // Synthetic availability: mix of free / partial / busy for realistic staffing gaps
      const r = hash01(e.employee_id);
      let availability_pct: number;
      if (r < 0.25) availability_pct = 80 + Math.floor(r * 80); // mostly free
      else if (r < 0.55) availability_pct = 40 + Math.floor(r * 60); // partial
      else if (r < 0.8) availability_pct = 15 + Math.floor(r * 40); // limited
      else availability_pct = Math.floor(r * 15); // fully booked

      insertEmp.run({
        id: e.employee_id,
        name: e.employee_name,
        department: e.department,
        team: e.team,
        role: e.role,
        seniority: e.seniority,
        location: e.location,
        employment_type: e.employment_type,
        weekly_capacity_hours: Number(e.weekly_capacity_hours) || 40,
        availability_pct,
        status: e.status,
        billable: String(e.billable_role).toLowerCase() === "true" ? 1 : 0,
        salary_band: e.salary_band,
        manager_id: e.manager_id || null,
        start_date: e.start_date,
      });
      activeIds.add(e.employee_id);
    }

    let linkCount = 0;
    for (const l of links) {
      if (!activeIds.has(l.employee_id)) continue;
      insertLink.run({
        employee_id: l.employee_id,
        skill_id: l.skill_id,
        proficiency: Number(l.proficiency_level) || 1,
        years_experience: Number(l.years_experience) || 0,
        last_used_date: l.last_used_date || null,
        certified: String(l.certified).toLowerCase() === "true" ? 1 : 0,
        interest_level: Number(l.interest_level) || null,
      });
      linkCount++;
    }

    return linkCount;
  });

  const linkCount = tx();

  const stats = db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM employees) AS employees,
         (SELECT COUNT(*) FROM skills) AS skills,
         (SELECT COUNT(*) FROM employee_skills) AS links,
         (SELECT ROUND(AVG(availability_pct),1) FROM employees) AS avg_avail`
    )
    .get();

  console.log("Seeded SQLite database at data/planforge.db");
  console.log(stats);
  console.log(`Imported ${linkCount} employee-skill links`);
  console.log(
    "Source: KISSS 2026 AI Coding Hackathon synthetic HR dataset (Heimat-Software)"
  );

  // Portable JSON roster for hosted environments where native SQLite may fail
  // Omit salary_band / manager_id / start_date from the shipped portable roster
  const rosterEmployees = db
    .prepare(
      `SELECT id, name, department, team, role, seniority, location, employment_type,
              weekly_capacity_hours, availability_pct, status, billable
       FROM employees WHERE status = 'Active' ORDER BY availability_pct DESC, name ASC`
    )
    .all() as Array<Record<string, unknown>>;
  const skillCount = (db.prepare(`SELECT COUNT(*) AS c FROM skills`).get() as { c: number }).c;
  const skillRows = db
    .prepare(
      `SELECT es.employee_id, es.skill_id, s.name AS skill_name, s.category AS skill_category,
              es.proficiency, es.years_experience, es.certified
       FROM employee_skills es
       JOIN skills s ON s.id = es.skill_id
       ORDER BY es.proficiency DESC`
    )
    .all() as Array<{
    employee_id: string;
    skill_id: string;
    skill_name: string;
    skill_category: string;
    proficiency: number;
    years_experience: number;
    certified: number;
  }>;

  const byEmployee = new Map<string, Array<Record<string, unknown>>>();
  for (const row of skillRows) {
    const list = byEmployee.get(row.employee_id) ?? [];
    list.push({
      skillId: row.skill_id,
      skillName: row.skill_name,
      category: row.skill_category,
      proficiency: row.proficiency,
      yearsExperience: row.years_experience,
      certified: Boolean(row.certified),
    });
    byEmployee.set(row.employee_id, list);
  }

  const anonymizedEmployees = rosterEmployees.map((e) => {
    const id = String(e.id);
    return {
      id,
      name: `Teammate ${id.replace(/^EMP/, "")}`,
      department: e.department,
      team: e.team,
      role: e.role,
      seniority: e.seniority,
      location: e.location,
      employment_type: e.employment_type,
      weekly_capacity_hours: e.weekly_capacity_hours,
      availability_pct: e.availability_pct,
      status: e.status,
      billable: e.billable,
      skills: byEmployee.get(id) ?? [],
    };
  });
  const roster = {
    source: "bundled-sample",
    skillCount,
    employees: anonymizedEmployees,
  };
  const modulePath = path.join(ROOT, "lib", "roster-data.ts");
  fs.writeFileSync(
    modulePath,
    `import "server-only";\n\n/** Anonymized sample org roster for server staffing match. No salary, rates, managers, dates, or real names. */\nexport const BUNDLED_ROSTER = ${JSON.stringify(roster)};\n`
  );
  console.log(
    `Wrote anonymized bundled roster to lib/roster-data.ts (${anonymizedEmployees.length} employees)`
  );

  db.close();
}

main();
