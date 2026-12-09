import Database from "better-sqlite3";
import fs from "fs";
import path from "path";

const DB_PATH = path.join(process.cwd(), "data", "planforge.db");

let dbInstance: Database.Database | null = null;

export function getDb(): Database.Database {
  if (dbInstance) return dbInstance;

  if (!fs.existsSync(DB_PATH)) {
    throw new Error(
      "SQLite database not found. Run `npm run db:seed` to create data/planforge.db from the synthetic seed CSVs."
    );
  }

  dbInstance = new Database(DB_PATH, { readonly: false, fileMustExist: true });
  dbInstance.pragma("journal_mode = WAL");
  dbInstance.pragma("foreign_keys = ON");
  return dbInstance;
}

export type EmployeeRow = {
  id: string;
  name: string;
  department: string;
  team: string;
  role: string;
  seniority: string;
  location: string;
  employment_type: string;
  weekly_capacity_hours: number;
  availability_pct: number;
  status: string;
  billable: number;
};

export type SkillRow = {
  id: string;
  name: string;
  category: string;
  type: string;
  scarcity: string;
  importance: string;
};

export type EmployeeSkillRow = {
  employee_id: string;
  skill_id: string;
  skill_name: string;
  skill_category: string;
  proficiency: number;
  years_experience: number;
  certified: number;
};

export type EmployeeWithSkills = EmployeeRow & {
  skills: Array<{
    skillId: string;
    skillName: string;
    category: string;
    proficiency: number;
    yearsExperience: number;
    certified: boolean;
  }>;
};

export function listEmployees(opts?: {
  q?: string;
  role?: string;
  availableOnly?: boolean;
  limit?: number;
}): EmployeeWithSkills[] {
  const db = getDb();
  const limit = opts?.limit ?? 100;
  const clauses: string[] = ["e.status = 'Active'"];
  const params: Record<string, string | number> = { limit };

  if (opts?.availableOnly) {
    clauses.push("e.availability_pct >= 20");
  }
  if (opts?.role) {
    clauses.push("LOWER(e.role) LIKE LOWER(@role)");
    params.role = `%${opts.role}%`;
  }
  if (opts?.q) {
    clauses.push("(LOWER(e.name) LIKE LOWER(@q) OR LOWER(e.role) LIKE LOWER(@q) OR LOWER(e.team) LIKE LOWER(@q))");
    params.q = `%${opts.q}%`;
  }

  const employees = db
    .prepare(
      `SELECT e.* FROM employees e
       WHERE ${clauses.join(" AND ")}
       ORDER BY e.availability_pct DESC, e.name ASC
       LIMIT @limit`
    )
    .all(params) as EmployeeRow[];

  return attachSkills(employees);
}

function attachSkills(employees: EmployeeRow[]): EmployeeWithSkills[] {
  if (employees.length === 0) return [];
  const db = getDb();
  const placeholders = employees.map(() => "?").join(",");
  const skillRows = db
    .prepare(
      `SELECT es.employee_id, es.skill_id, s.name AS skill_name, s.category AS skill_category,
              es.proficiency, es.years_experience, es.certified
       FROM employee_skills es
       JOIN skills s ON s.id = es.skill_id
       WHERE es.employee_id IN (${placeholders})
       ORDER BY es.proficiency DESC`
    )
    .all(...employees.map((e) => e.id)) as EmployeeSkillRow[];

  const byEmployee = new Map<string, EmployeeSkillRow[]>();
  for (const row of skillRows) {
    const list = byEmployee.get(row.employee_id) ?? [];
    list.push(row);
    byEmployee.set(row.employee_id, list);
  }

  return employees.map((e) => ({
    ...e,
    skills: (byEmployee.get(e.id) ?? []).map((s) => ({
      skillId: s.skill_id,
      skillName: s.skill_name,
      category: s.skill_category,
      proficiency: s.proficiency,
      yearsExperience: s.years_experience,
      certified: Boolean(s.certified),
    })),
  }));
}

export function getOrgStats() {
  const db = getDb();
  const totals = db
    .prepare(
      `SELECT
         COUNT(*) AS total_employees,
         SUM(CASE WHEN availability_pct >= 50 THEN 1 ELSE 0 END) AS mostly_available,
         SUM(CASE WHEN availability_pct < 20 THEN 1 ELSE 0 END) AS fully_allocated,
         ROUND(AVG(availability_pct), 1) AS avg_availability
       FROM employees WHERE status = 'Active'`
    )
    .get() as {
    total_employees: number;
    mostly_available: number;
    fully_allocated: number;
    avg_availability: number;
  };

  const byRole = db
    .prepare(
      `SELECT role, COUNT(*) AS count,
              ROUND(AVG(availability_pct), 1) AS avg_availability
       FROM employees WHERE status = 'Active'
       GROUP BY role ORDER BY count DESC`
    )
    .all() as Array<{ role: string; count: number; avg_availability: number }>;

  const skillCount = db.prepare(`SELECT COUNT(*) AS c FROM skills`).get() as { c: number };

  return { ...totals, skill_count: skillCount.c, by_role: byRole };
}

export type RoleRequirement = {
  title: string;
  count: number;
  level?: string;
  skills?: string[];
};

export type StaffMatch = {
  roleTitle: string;
  needed: number;
  matched: Array<{
    employeeId: string;
    name: string;
    role: string;
    seniority: string;
    location: string;
    availabilityPct: number;
    matchScore: number;
    matchedSkills: string[];
    missingSkills: string[];
  }>;
  gap: number;
  status: "filled" | "partial" | "unfilled";
};

function normalize(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9+.#]/g, " ").replace(/\s+/g, " ").trim();
}

function roleSimilarity(required: string, actual: string): number {
  const a = normalize(required);
  const b = normalize(actual);
  if (a === b) return 1;
  if (a.includes(b) || b.includes(a)) return 0.85;

  const aliases: Array<[RegExp, RegExp]> = [
    [/tech lead|technical lead|engineering lead/, /lead|principal|architect/],
    [/full.?stack/, /full.?stack/],
    [/front.?end|ui engineer/, /front.?end/],
    [/back.?end|api engineer/, /back.?end/],
    [/devops|sre|platform/, /devops|cloud|architect/],
    [/qa|quality|test/, /qa|test|quality/],
    [/product manager|pm\b/, /product manager/],
    [/project manager/, /project manager|scrum/],
    [/ui.?ux|ux|designer/, /ux|design/],
    [/data engineer|analytics/, /data engineer/],
    [/ml|machine learning|ai engineer/, /ai engineer|machine/],
    [/security/, /security/],
    [/cloud/, /cloud|devops/],
  ];

  for (const [need, have] of aliases) {
    if (need.test(a) && have.test(b)) return 0.8;
  }
  return 0;
}

function seniorityFit(required: string | undefined, actual: string): number {
  if (!required) return 0.7;
  const order = ["junior", "mid", "senior", "lead", "principal"];
  const want = order.indexOf(normalize(required).replace("mid-level", "mid"));
  const have = order.indexOf(normalize(actual));
  if (want < 0 || have < 0) return 0.6;
  if (have >= want) return 1;
  if (have === want - 1) return 0.7;
  return 0.4;
}

export function matchStaffToRoles(requirements: RoleRequirement[]): StaffMatch[] {
  const db = getDb();
  const employees = db
    .prepare(
      `SELECT * FROM employees
       WHERE status = 'Active' AND availability_pct >= 15
       ORDER BY availability_pct DESC`
    )
    .all() as EmployeeRow[];

  const withSkills = attachSkills(employees);
  const used = new Set<string>();

  return requirements.map((req) => {
    const neededSkills = (req.skills ?? []).map((s) => normalize(s));
    const scored = withSkills
      .filter((e) => !used.has(e.id))
      .map((e) => {
        const roleScore = roleSimilarity(req.title, e.role);
        const levelScore = seniorityFit(req.level, e.seniority);
        const empSkills = e.skills.map((s) => normalize(s.skillName));
        const matchedSkills = (req.skills ?? []).filter((s) =>
          empSkills.some((es) => es.includes(normalize(s)) || normalize(s).includes(es))
        );
        const missingSkills = (req.skills ?? []).filter((s) => !matchedSkills.includes(s));
        const skillScore =
          neededSkills.length === 0
            ? 0.6
            : matchedSkills.length / neededSkills.length;
        const availabilityScore = Math.min(1, e.availability_pct / 100);

        // Prefer role fit heavily, then skills, then seniority/availability
        const matchScore =
          roleScore * 0.45 + skillScore * 0.3 + levelScore * 0.15 + availabilityScore * 0.1;

        return {
          employee: e,
          matchScore,
          matchedSkills,
          missingSkills,
          roleScore,
        };
      })
      .filter((x) => x.roleScore >= 0.5 || x.matchScore >= 0.45)
      .sort((a, b) => b.matchScore - a.matchScore);

    const selected = scored.slice(0, req.count);
    for (const s of selected) used.add(s.employee.id);

    const matched = selected.map((s) => ({
      employeeId: s.employee.id,
      name: s.employee.name,
      role: s.employee.role,
      seniority: s.employee.seniority,
      location: s.employee.location,
      availabilityPct: s.employee.availability_pct,
      matchScore: Math.round(s.matchScore * 100),
      matchedSkills: s.matchedSkills,
      missingSkills: s.missingSkills,
    }));

    const gap = Math.max(0, req.count - matched.length);
    return {
      roleTitle: req.title,
      needed: req.count,
      matched,
      gap,
      status: gap === 0 ? "filled" : matched.length > 0 ? "partial" : "unfilled",
    };
  });
}
