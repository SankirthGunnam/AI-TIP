import fs from "fs";
import path from "path";
import os from "os";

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

export type RosterData = {
  source: string;
  skillCount: number;
  employees: EmployeeWithSkills[];
};

let rosterCache: RosterData | null = null;

function publicEmployee(raw: Record<string, unknown>): EmployeeWithSkills {
  const skillsRaw = Array.isArray(raw.skills) ? raw.skills : [];
  return {
    id: String(raw.id ?? ""),
    name: String(raw.name ?? ""),
    department: String(raw.department ?? ""),
    team: String(raw.team ?? ""),
    role: String(raw.role ?? ""),
    seniority: String(raw.seniority ?? ""),
    location: String(raw.location ?? ""),
    employment_type: String(raw.employment_type ?? ""),
    weekly_capacity_hours: Number(raw.weekly_capacity_hours ?? 40),
    availability_pct: Number(raw.availability_pct ?? 0),
    status: String(raw.status ?? "Active"),
    billable: Number(raw.billable ?? 0),
    skills: skillsRaw.map((s: any) => ({
      skillId: String(s.skillId ?? s.skill_id ?? ""),
      skillName: String(s.skillName ?? s.skill_name ?? ""),
      category: String(s.category ?? s.skill_category ?? ""),
      proficiency: Number(s.proficiency ?? 0),
      yearsExperience: Number(s.yearsExperience ?? s.years_experience ?? 0),
      certified: Boolean(s.certified),
    })),
  };
}

function loadRoster(): RosterData {
  if (rosterCache) return rosterCache;

  const jsonPath = path.join(process.cwd(), "data", "roster.json");
  if (fs.existsSync(jsonPath)) {
    const parsed = JSON.parse(fs.readFileSync(jsonPath, "utf8")) as {
      source?: string;
      skillCount?: number;
      employees?: Record<string, unknown>[];
    };
    rosterCache = {
      source: parsed.source ?? "json",
      skillCount: parsed.skillCount ?? 0,
      // Never expose salary_band / manager_id / start_date even if present in file
      employees: (parsed.employees ?? []).map((e) => publicEmployee(e)),
    };
    return rosterCache;
  }

  // Hosted/runtime FS may be read-only — copy SQLite to /tmp and open there
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Database = require("better-sqlite3") as typeof import("better-sqlite3");
    const src = path.join(process.cwd(), "data", "planforge.db");
    if (!fs.existsSync(src)) {
      throw new Error("No roster.json or planforge.db found. Run npm run db:seed.");
    }
    const tmp = path.join(os.tmpdir(), "ai-tip-planforge.db");
    fs.copyFileSync(src, tmp);
    const db = new Database(tmp, { readonly: true, fileMustExist: true });
    const employees = db
      .prepare(
        `SELECT id, name, department, team, role, seniority, location, employment_type,
                weekly_capacity_hours, availability_pct, status, billable
         FROM employees WHERE status = 'Active' ORDER BY availability_pct DESC, name ASC`
      )
      .all() as EmployeeRow[];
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

    const byEmployee = new Map<string, EmployeeWithSkills["skills"]>();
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

    rosterCache = {
      source: "sqlite-tmp",
      skillCount,
      employees: employees.map((e) => ({ ...e, skills: byEmployee.get(e.id) ?? [] })),
    };
    db.close();
    return rosterCache;
  } catch (err: any) {
    throw new Error(
      err?.message?.includes("unable to open")
        ? "Org roster unavailable in this environment. Rebuild with npm run db:seed (writes data/roster.json)."
        : err?.message || "Failed to load org roster"
    );
  }
}

export function listEmployees(opts?: {
  q?: string;
  role?: string;
  availableOnly?: boolean;
  limit?: number;
}): EmployeeWithSkills[] {
  const { employees } = loadRoster();
  const limit = Math.min(50, Math.max(1, opts?.limit ?? 50));
  const q = opts?.q?.toLowerCase();
  const role = opts?.role?.toLowerCase();

  return employees
    .filter((e) => e.status === "Active")
    .filter((e) => (opts?.availableOnly ? e.availability_pct >= 20 : true))
    .filter((e) => (role ? e.role.toLowerCase().includes(role) : true))
    .filter((e) =>
      q
        ? e.name.toLowerCase().includes(q) ||
          e.role.toLowerCase().includes(q) ||
          e.team.toLowerCase().includes(q)
        : true
    )
    .sort((a, b) => b.availability_pct - a.availability_pct || a.name.localeCompare(b.name))
    .slice(0, limit);
}

export function getOrgStats() {
  const roster = loadRoster();
  const active = roster.employees.filter((e) => e.status === "Active");
  const byRoleMap = new Map<string, { count: number; availSum: number }>();
  for (const e of active) {
    const cur = byRoleMap.get(e.role) ?? { count: 0, availSum: 0 };
    cur.count += 1;
    cur.availSum += e.availability_pct;
    byRoleMap.set(e.role, cur);
  }

  const by_role = [...byRoleMap.entries()]
    .map(([role, v]) => ({
      role,
      count: v.count,
      avg_availability: Math.round((v.availSum / v.count) * 10) / 10,
    }))
    .sort((a, b) => b.count - a.count);

  return {
    total_employees: active.length,
    mostly_available: active.filter((e) => e.availability_pct >= 50).length,
    fully_allocated: active.filter((e) => e.availability_pct < 20).length,
    avg_availability:
      active.length === 0
        ? 0
        : Math.round((active.reduce((s, e) => s + e.availability_pct, 0) / active.length) * 10) / 10,
    skill_count: roster.skillCount,
    by_role,
    source: roster.source,
  };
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
    [/firmware|embedded|mcu|rffe/, /backend|full.?stack|ai engineer/],
    [/rtl|asic|fpga|hardware|lsi|modem/, /cloud architect|backend/],
    [/dv|uvm|verification/, /qa|test|backend/],
    [/rf systems|rf engineer|wireless/, /ai engineer|data engineer|backend/],
    [/systems architect|soc architect/, /cloud architect|lead/],
    [/program manager|project manager/, /project manager|scrum|product manager/],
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
  const withSkills = loadRoster().employees.filter(
    (e) => e.status === "Active" && e.availability_pct >= 15
  );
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
          neededSkills.length === 0 ? 0.6 : matchedSkills.length / neededSkills.length;
        const availabilityScore = Math.min(1, e.availability_pct / 100);
        const matchScore =
          roleScore * 0.45 + skillScore * 0.3 + levelScore * 0.15 + availabilityScore * 0.1;

        return { employee: e, matchScore, matchedSkills, missingSkills, roleScore };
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
