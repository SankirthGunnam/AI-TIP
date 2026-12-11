import { NextRequest, NextResponse } from "next/server";
import { privateJsonHeaders, requireAppCaller } from "@/lib/api-auth";
import { createChat, listChats } from "@/lib/chat-store";
import { resolvePlanModel } from "@/lib/plan-models";

export async function GET(req: NextRequest) {
  const identity = await requireAppCaller(req);
  if (identity instanceof NextResponse) return identity;

  try {
    const chats = await listChats(identity.sub);
    return NextResponse.json({ chats }, { headers: privateJsonHeaders });
  } catch (err) {
    console.error("List chats failed:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json(
      { error: "Failed to load chat history" },
      { status: 500, headers: privateJsonHeaders }
    );
  }
}

export async function POST(req: NextRequest) {
  const identity = await requireAppCaller(req);
  if (identity instanceof NextResponse) return identity;

  try {
    const body = await req.json().catch(() => ({}));
    const title =
      typeof body?.title === "string" && body.title.trim()
        ? body.title.trim().slice(0, 120)
        : "New plan";
    const model = resolvePlanModel(body?.model);
    const chat = await createChat(identity.sub, {
      title,
      model,
      messages: Array.isArray(body?.messages) ? body.messages.slice(0, 200) : [],
      projectInput: body?.projectInput ?? null,
      plan: body?.plan ?? null,
    });
    return NextResponse.json({ chat }, { status: 201, headers: privateJsonHeaders });
  } catch (err) {
    console.error("Create chat failed:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json(
      { error: "Failed to create chat" },
      { status: 500, headers: privateJsonHeaders }
    );
  }
}
