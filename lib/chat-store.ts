import "server-only";
import { sql } from "@/lib/app-sql";
import type { ProjectInput, ProjectPlan } from "@/types/plan";

export type StoredChatMessage = {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
};

export type ChatSummary = {
  id: string;
  title: string;
  model: string;
  updatedAt: string;
  createdAt: string;
  hasPlan: boolean;
};

export type ChatRecord = ChatSummary & {
  projectInput: ProjectInput | null;
  plan: ProjectPlan | null;
  messages: StoredChatMessage[];
};

type ChatRow = {
  id: string;
  title: string;
  model: string;
  project_input: ProjectInput | null;
  plan: ProjectPlan | null;
  messages: StoredChatMessage[] | string;
  created_at: string | Date;
  updated_at: string | Date;
};

function asIso(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

function parseMessages(raw: ChatRow["messages"]): StoredChatMessage[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function toSummary(row: ChatRow): ChatSummary {
  return {
    id: row.id,
    title: row.title,
    model: row.model,
    createdAt: asIso(row.created_at),
    updatedAt: asIso(row.updated_at),
    hasPlan: !!row.plan,
  };
}

function toRecord(row: ChatRow): ChatRecord {
  return {
    ...toSummary(row),
    projectInput: row.project_input ?? null,
    plan: row.plan ?? null,
    messages: parseMessages(row.messages),
  };
}

export async function listChats(ownerSub: string): Promise<ChatSummary[]> {
  const rows = await sql<ChatRow>(
    `select id, title, model, project_input, plan, messages, created_at, updated_at
     from chats
     where owner_sub = $1
     order by updated_at desc
     limit 50`,
    [ownerSub]
  );
  return rows.map(toSummary);
}

export async function getChat(ownerSub: string, id: string): Promise<ChatRecord | null> {
  const rows = await sql<ChatRow>(
    `select id, title, model, project_input, plan, messages, created_at, updated_at
     from chats
     where owner_sub = $1 and id = $2
     limit 1`,
    [ownerSub, id]
  );
  return rows[0] ? toRecord(rows[0]) : null;
}

export async function createChat(
  ownerSub: string,
  input: {
    id?: string;
    title: string;
    model: string;
    messages?: StoredChatMessage[];
    projectInput?: ProjectInput | null;
    plan?: ProjectPlan | null;
  }
): Promise<ChatRecord> {
  const id = input.id ?? crypto.randomUUID();
  const rows = await sql<ChatRow>(
    `insert into chats (id, owner_sub, title, model, project_input, plan, messages)
     values ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb)
     returning id, title, model, project_input, plan, messages, created_at, updated_at`,
    [
      id,
      ownerSub,
      input.title.slice(0, 120),
      input.model.slice(0, 64),
      JSON.stringify(input.projectInput ?? null),
      JSON.stringify(input.plan ?? null),
      JSON.stringify(input.messages ?? []),
    ]
  );
  return toRecord(rows[0]);
}

export async function updateChat(
  ownerSub: string,
  id: string,
  patch: {
    title?: string;
    model?: string;
    messages?: StoredChatMessage[];
    projectInput?: ProjectInput | null;
    plan?: ProjectPlan | null;
  }
): Promise<ChatRecord | null> {
  const existing = await getChat(ownerSub, id);
  if (!existing) return null;

  const title = patch.title?.slice(0, 120) ?? existing.title;
  const model = patch.model?.slice(0, 64) ?? existing.model;
  const messages = patch.messages ?? existing.messages;
  const projectInput = patch.projectInput !== undefined ? patch.projectInput : existing.projectInput;
  const plan = patch.plan !== undefined ? patch.plan : existing.plan;

  const rows = await sql<ChatRow>(
    `update chats
     set title = $3,
         model = $4,
         project_input = $5::jsonb,
         plan = $6::jsonb,
         messages = $7::jsonb,
         updated_at = now()
     where owner_sub = $1 and id = $2
     returning id, title, model, project_input, plan, messages, created_at, updated_at`,
    [
      ownerSub,
      id,
      title,
      model,
      JSON.stringify(projectInput),
      JSON.stringify(plan),
      JSON.stringify(messages),
    ]
  );
  return rows[0] ? toRecord(rows[0]) : null;
}

export async function deleteChat(ownerSub: string, id: string): Promise<boolean> {
  const rows = await sql<{ id: string }>(
    `delete from chats where owner_sub = $1 and id = $2 returning id`,
    [ownerSub, id]
  );
  return rows.length > 0;
}
