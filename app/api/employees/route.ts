import { NextRequest, NextResponse } from "next/server";
import { getOrgStats, listEmployees } from "@/lib/db";
import { privateJsonHeaders, requireAppCaller } from "@/lib/api-auth";

export async function GET(req: NextRequest) {
  const identity = await requireAppCaller(req);
  if (identity instanceof NextResponse) return identity;

  try {
    const { searchParams } = new URL(req.url);
    const statsOnly = searchParams.get("stats") === "1";

    if (statsOnly) {
      const stats = getOrgStats();
      return NextResponse.json(stats, { headers: privateJsonHeaders });
    }

    const rawLimit = Number(searchParams.get("limit") ?? 50);
    const limit = Number.isFinite(rawLimit) ? Math.min(50, Math.max(1, rawLimit)) : 50;

    const employees = listEmployees({
      q: searchParams.get("q")?.slice(0, 80) ?? undefined,
      role: searchParams.get("role")?.slice(0, 80) ?? undefined,
      availableOnly: searchParams.get("available") === "1",
      limit,
    });

    return NextResponse.json(
      {
        source: getOrgStats().source,
        count: employees.length,
        employees,
      },
      { headers: privateJsonHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to load employees" },
      { status: 500, headers: privateJsonHeaders }
    );
  }
}
