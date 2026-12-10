import { NextRequest, NextResponse } from "next/server";
import { requireIdentity } from "../cursor/identity";

type VerifiedIdentity = Exclude<Awaited<ReturnType<typeof requireIdentity>>, Response>;

const planHits = new Map<string, number[]>();

/** Require a signed-in Cursor viewer (simulated locally). Also keep Sec-Fetch-Site CSRF guard. */
export async function requireAppCaller(
  req: NextRequest
): Promise<VerifiedIdentity | NextResponse> {
  const identity = await requireIdentity(req);
  if (identity instanceof Response) {
    return NextResponse.json(
      { error: "Unauthorized", reason: "missing_or_invalid_identity" },
      { status: 401, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return identity;
}

/** Simple per-viewer sliding window for paid LLM calls. */
export function allowPlanGeneration(
  viewerKey: string,
  maxPerHour = 8
): { ok: true } | { ok: false; retryAfterSec: number } {
  const now = Date.now();
  const windowMs = 60 * 60 * 1000;
  const recent = (planHits.get(viewerKey) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= maxPerHour) {
    const retryAfterSec = Math.ceil((recent[0] + windowMs - now) / 1000);
    planHits.set(viewerKey, recent);
    return { ok: false, retryAfterSec: Math.max(1, retryAfterSec) };
  }
  recent.push(now);
  planHits.set(viewerKey, recent);
  return { ok: true };
}

export const privateJsonHeaders = { "Cache-Control": "private, no-store" };
