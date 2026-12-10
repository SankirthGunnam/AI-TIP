import "server-only";
import { BUNDLED_ROSTER } from "./roster-data";
import { buildTeammateProfile, type TeammateProfile } from "./teammate-profile";

export type { TeammateProfile };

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

function loadRoster(): RosterData {
  if (rosterCache) return rosterCache;
  // Bundled anonymized sample only — no downloadable HR CSVs / JSON in the ship set
  rosterCache = BUNDLED_ROSTER as RosterData;
  return rosterCache;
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
    profile: TeammateProfile;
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
  const roster = loadRoster().employees;
  const withSkills = roster.filter((e) => e.status === "Active" && e.availability_pct >= 15);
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
      profile: buildTeammateProfile(s.employee, roster),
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

export function getTeammateProfile(employeeId: string): TeammateProfile | null {
  const roster = loadRoster().employees;
  const employee = roster.find((e) => e.id === employeeId);
  if (!employee) return null;
  return buildTeammateProfile(employee, roster);
}
