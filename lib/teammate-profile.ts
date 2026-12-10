import "server-only";
import type { EmployeeWithSkills } from "./db";

export type TeammateSkill = {
  name: string;
  category: string;
  proficiency: number;
  yearsExperience: number;
};

export type TeammateProfile = {
  employeeId: string;
  name: string;
  role: string;
  seniority: string;
  location: string;
  team: string;
  department: string;
  availabilityPct: number;
  yearsExperience: number;
  bio: string;
  photoUrl: string;
  email: string;
  profilePath: string;
  managerName: string;
  managerRole: string;
  ladder: string[];
  currentLadderIndex: number;
  skills: TeammateSkill[];
};

const LADDER = ["Junior", "Mid", "Senior", "Lead", "Principal"];

const AVATAR_COLORS = ["0f766e", "0d9488", "0891b2", "0369a1", "4f46e5", "a16207"];

function avatarDataUri(id: string, name: string): string {
  const initials = name
    .replace(/^Teammate\s+/i, "T")
    .split(/\s+/)
    .map((w) => w[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase() || "T";
  const color = AVATAR_COLORS[Math.floor(hash01(id) * AVATAR_COLORS.length)];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect width="128" height="128" rx="28" fill="#${color}"/><text x="64" y="74" text-anchor="middle" font-family="system-ui,sans-serif" font-size="42" font-weight="700" fill="#f0fdfa">${initials}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function hash01(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return (h % 1000) / 1000;
}

function ladderIndex(seniority: string): number {
  const s = seniority.toLowerCase();
  if (s.includes("principal")) return 4;
  if (s.includes("lead")) return 3;
  if (s.includes("senior")) return 2;
  if (s.includes("junior")) return 0;
  return 1;
}

function pickManager(
  employee: EmployeeWithSkills,
  roster: EmployeeWithSkills[]
): { name: string; role: string } {
  const peers = roster.filter(
    (e) =>
      e.id !== employee.id &&
      (e.team === employee.team || e.department === employee.department) &&
      ladderIndex(e.seniority) >= Math.min(3, ladderIndex(employee.seniority) + 1)
  );
  const pool = peers.length
    ? peers
    : roster.filter((e) => e.id !== employee.id && ladderIndex(e.seniority) >= 3);
  if (!pool.length) {
    return { name: "Teammate Lead", role: `${employee.team} Lead` };
  }
  const idx = Math.floor(hash01(`mgr-${employee.id}`) * pool.length);
  const m = pool[idx];
  return { name: m.name, role: m.role };
}

export function buildTeammateProfile(
  employee: EmployeeWithSkills,
  roster: EmployeeWithSkills[]
): TeammateProfile {
  const num = employee.id.replace(/^EMP/i, "");
  const skills = [...employee.skills]
    .sort((a, b) => b.proficiency - a.proficiency || b.yearsExperience - a.yearsExperience)
    .slice(0, 6)
    .map((s) => ({
      name: s.skillName,
      category: s.category,
      proficiency: s.proficiency,
      yearsExperience: s.yearsExperience,
    }));

  const yearsExperience = Math.max(
    1,
    Math.round(
      skills.reduce((sum, s) => sum + s.yearsExperience, 0) / Math.max(1, skills.length) ||
        2 + hash01(employee.id) * 10
    )
  );

  const manager = pickManager(employee, roster);
  const idx = ladderIndex(employee.seniority);
  const topSkill = skills[0]?.name ?? employee.role;

  return {
    employeeId: employee.id,
    name: employee.name,
    role: employee.role,
    seniority: employee.seniority,
    location: employee.location,
    team: employee.team,
    department: employee.department,
    availabilityPct: employee.availability_pct,
    yearsExperience,
    bio: `${employee.seniority} ${employee.role} on ${employee.team} (${employee.department}). Focused on ${topSkill} with ~${yearsExperience} years hands-on experience. Currently ${employee.availability_pct}% available for new allocation.`,
    // Deterministic SVG avatar — no real photos or external image hosts
    photoUrl: avatarDataUri(employee.id, employee.name),
    email: `teammate${num}@sample.aitip.local`,
    profilePath: `#/teammate/${employee.id}`,
    managerName: manager.name,
    managerRole: manager.role,
    ladder: LADDER,
    currentLadderIndex: idx,
    skills,
  };
}
