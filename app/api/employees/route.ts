import { NextRequest, NextResponse } from "next/server";
import { getOrgStats, listEmployees } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const statsOnly = searchParams.get("stats") === "1";

    if (statsOnly) {
      const stats = getOrgStats();
      return NextResponse.json(stats);
    }

    const employees = listEmployees({
      q: searchParams.get("q") ?? undefined,
      role: searchParams.get("role") ?? undefined,
      availableOnly: searchParams.get("available") === "1",
      limit: Number(searchParams.get("limit") ?? 50),
    });

    return NextResponse.json({
      source: getOrgStats().source,
      count: employees.length,
      employees,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to load employees" },
      { status: 500 }
    );
  }
}
