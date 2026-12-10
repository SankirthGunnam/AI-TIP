import { NextRequest, NextResponse } from "next/server";
import { matchStaffToRoles, RoleRequirement } from "@/lib/db";
import { privateJsonHeaders, requireAppCaller } from "@/lib/api-auth";

const MAX_ROLES = 12;
const MAX_COUNT = 10;
const MAX_SKILLS = 12;
const MAX_BODY_BYTES = 32_768;

export async function POST(req: NextRequest) {
  const identity = await requireAppCaller(req);
  if (identity instanceof NextResponse) return identity;

  try {
    const contentLength = Number(req.headers.get("content-length") ?? 0);
    if (contentLength > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: "Request body too large" },
        { status: 413, headers: privateJsonHeaders }
      );
    }

    const raw = await req.text();
    if (raw.length > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: "Request body too large" },
        { status: 413, headers: privateJsonHeaders }
      );
    }

    const body = JSON.parse(raw || "{}");
    const incoming = Array.isArray(body.roles) ? body.roles.slice(0, MAX_ROLES) : [];
    const roles: RoleRequirement[] = incoming.map((r: any) => ({
      title: String(r.title ?? r.roleTitle ?? "").slice(0, 80),
      count: Math.min(MAX_COUNT, Math.max(1, Number(r.count ?? 1) || 1)),
      level: r.level ? String(r.level).slice(0, 20) : undefined,
      skills: Array.isArray(r.skills)
        ? r.skills.slice(0, MAX_SKILLS).map((s: unknown) => String(s).slice(0, 60))
        : [],
    }));

    if (!roles.length) {
      return NextResponse.json(
        { error: "roles array is required" },
        { status: 400, headers: privateJsonHeaders }
      );
    }

    const matches = matchStaffToRoles(roles);
    const filled = matches.filter((m) => m.status === "filled").length;
    const partial = matches.filter((m) => m.status === "partial").length;
    const unfilled = matches.filter((m) => m.status === "unfilled").length;
    const totalNeeded = matches.reduce((s, m) => s + m.needed, 0);
    const totalMatched = matches.reduce((s, m) => s + m.matched.length, 0);

    return NextResponse.json(
      {
        source: "roster",
        summary: {
          rolesRequested: matches.length,
          filled,
          partial,
          unfilled,
          totalNeeded,
          totalMatched,
          hiringGap: Math.max(0, totalNeeded - totalMatched),
        },
        matches,
      },
      { headers: privateJsonHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to match staff" },
      { status: 500, headers: privateJsonHeaders }
    );
  }
}
