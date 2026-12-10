import { NextRequest, NextResponse } from "next/server";
import { matchStaffToRoles, RoleRequirement } from "@/lib/db";

export async function POST(req: NextRequest) {
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const roles: RoleRequirement[] = (body.roles ?? []).map((r: any) => ({
      title: String(r.title ?? r.roleTitle ?? ""),
      count: Number(r.count ?? 1),
      level: r.level,
      skills: Array.isArray(r.skills) ? r.skills : [],
    }));

    if (!roles.length) {
      return NextResponse.json({ error: "roles array is required" }, { status: 400 });
    }

    const matches = matchStaffToRoles(roles);
    const filled = matches.filter((m) => m.status === "filled").length;
    const partial = matches.filter((m) => m.status === "partial").length;
    const unfilled = matches.filter((m) => m.status === "unfilled").length;
    const totalNeeded = matches.reduce((s, m) => s + m.needed, 0);
    const totalMatched = matches.reduce((s, m) => s + m.matched.length, 0);

    return NextResponse.json({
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
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to match staff" },
      { status: 500 }
    );
  }
}
