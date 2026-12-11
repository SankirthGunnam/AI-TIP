import { NextRequest, NextResponse } from "next/server";
import { privateJsonHeaders, requireAppCaller } from "@/lib/api-auth";
import { deleteChat, getChat, updateChat } from "@/lib/chat-store";
import { resolvePlanModel } from "@/lib/plan-models";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  const identity = await requireAppCaller(req);
  if (identity instanceof NextResponse) return identity;
  const { id } = await ctx.params;

  try {
    const chat = await getChat(identity.sub, id);
    if (!chat) {
      return NextResponse.json({ error: "Not found" }, { status: 404, headers: privateJsonHeaders });
    }
    return NextResponse.json({ chat }, { headers: privateJsonHeaders });
  } catch (err) {
    console.error("Get chat failed:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json(
      { error: "Failed to load chat" },
      { status: 500, headers: privateJsonHeaders }
    );
  }
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  const identity = await requireAppCaller(req);
  if (identity instanceof NextResponse) return identity;
  const { id } = await ctx.params;

  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: privateJsonHeaders });
  }

  try {
    const body = await req.json();
    const chat = await updateChat(identity.sub, id, {
      title: typeof body?.title === "string" ? body.title : undefined,
      model: body?.model !== undefined ? resolvePlanModel(body.model) : undefined,
      messages: Array.isArray(body?.messages) ? body.messages.slice(0, 200) : undefined,
      projectInput: body?.projectInput,
      plan: body?.plan,
    });
    if (!chat) {
      return NextResponse.json({ error: "Not found" }, { status: 404, headers: privateJsonHeaders });
    }
    return NextResponse.json({ chat }, { headers: privateJsonHeaders });
  } catch (err) {
    console.error("Update chat failed:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json(
      { error: "Failed to save chat" },
      { status: 500, headers: privateJsonHeaders }
    );
  }
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const identity = await requireAppCaller(req);
  if (identity instanceof NextResponse) return identity;
  const { id } = await ctx.params;

  try {
    const ok = await deleteChat(identity.sub, id);
    if (!ok) {
      return NextResponse.json({ error: "Not found" }, { status: 404, headers: privateJsonHeaders });
    }
    return NextResponse.json({ ok: true }, { headers: privateJsonHeaders });
  } catch (err) {
    console.error("Delete chat failed:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json(
      { error: "Failed to delete chat" },
      { status: 500, headers: privateJsonHeaders }
    );
  }
}
