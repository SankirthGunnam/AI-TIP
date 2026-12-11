import type { ProjectInput, ProjectPlan } from "@/types/plan";

export type ClientChatMessage = {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
};

export type ClientChatSummary = {
  id: string;
  title: string;
  model: string;
  updatedAt: string;
  createdAt: string;
  hasPlan: boolean;
};

export type ClientChat = ClientChatSummary & {
  projectInput: ProjectInput | null;
  plan: ProjectPlan | null;
  messages: ClientChatMessage[];
};

export async function fetchChatList(): Promise<ClientChatSummary[]> {
  const res = await fetch("/api/chats", { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to load chats");
  const json = await res.json();
  return json.chats ?? [];
}

export async function fetchChat(id: string): Promise<ClientChat> {
  const res = await fetch(`/api/chats/${id}`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to load chat");
  const json = await res.json();
  return json.chat;
}

export async function createChatSession(input: {
  title: string;
  model: string;
  messages?: ClientChatMessage[];
  projectInput?: ProjectInput | null;
  plan?: ProjectPlan | null;
}): Promise<ClientChat> {
  const res = await fetch("/api/chats", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error("Failed to create chat");
  const json = await res.json();
  return json.chat;
}

export async function saveChatSession(
  id: string,
  patch: {
    title?: string;
    model?: string;
    messages?: ClientChatMessage[];
    projectInput?: ProjectInput | null;
    plan?: ProjectPlan | null;
  }
): Promise<ClientChat> {
  const res = await fetch(`/api/chats/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error("Failed to save chat");
  const json = await res.json();
  return json.chat;
}

export async function removeChatSession(id: string): Promise<void> {
  const res = await fetch(`/api/chats/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to delete chat");
}
