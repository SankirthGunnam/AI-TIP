"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Home, MessageSquare, PanelRight } from "lucide-react";
import ChatPane, { type ChatMessage } from "@/components/studio/ChatPane";
import StudioPane from "@/components/studio/StudioPane";
import ChatHistoryDrawer from "@/components/studio/ChatHistoryDrawer";
import { ProjectInput, ProjectPlan } from "@/types/plan";
import { cn } from "@/lib/utils";
import {
  loadRecentProjects,
  saveRecentProject,
  type RecentProject,
} from "@/lib/recent-projects";
import {
  DEFAULT_PLAN_MODEL,
  loadSavedPlanModel,
  resolvePlanModel,
  savePlanModel,
  type PlanModelId,
} from "@/lib/plan-models";
import {
  createChatSession,
  fetchChat,
  fetchChatList,
  removeChatSession,
  saveChatSession,
  type ClientChatSummary,
} from "@/lib/chat-client";

type MobilePane = "chat" | "plan";

export default function HomePage() {
  const [plan, setPlan] = useState<ProjectPlan | null>(null);
  const [input, setInput] = useState<ProjectInput | null>(null);
  const [loading, setLoading] = useState(false);
  const [mobilePane, setMobilePane] = useState<MobilePane>("chat");
  const [chatResetKey, setChatResetKey] = useState(0);
  const [reviseRequestId, setReviseRequestId] = useState(0);
  const [recentProjects, setRecentProjects] = useState<RecentProject[]>([]);
  const [model, setModel] = useState<PlanModelId>(DEFAULT_PLAN_MODEL);
  const [chatId, setChatId] = useState<string | null>(null);
  const [chatList, setChatList] = useState<ClientChatSummary[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [seedMessages, setSeedMessages] = useState<ChatMessage[] | undefined>(undefined);
  const latestMessages = useRef<ChatMessage[]>([]);
  const saveInFlight = useRef<Promise<void> | null>(null);

  const refreshChatList = useCallback(async () => {
    try {
      setHistoryLoading(true);
      setChatList(await fetchChatList());
    } catch {
      // History may be unavailable before first DB migrate; keep UI usable.
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    setRecentProjects(loadRecentProjects());
    setModel(loadSavedPlanModel());
    void refreshChatList();
  }, [refreshChatList]);

  const handleModelChange = (next: PlanModelId) => {
    setModel(next);
    savePlanModel(next);
  };

  const ensureChat = useCallback(
    async (title: string, messages: ChatMessage[]) => {
      if (chatId) return chatId;
      const created = await createChatSession({
        title,
        model,
        messages,
        projectInput: input,
        plan,
      });
      setChatId(created.id);
      void refreshChatList();
      return created.id;
    },
    [chatId, model, input, plan, refreshChatList]
  );

  const persistSession = useCallback(
    async (messages: ChatMessage[], nextPlan = plan, nextInput = input) => {
      latestMessages.current = messages;
      const titleSource =
        nextPlan?.projectName ||
        nextInput?.name ||
        messages.find((m) => m.role === "user")?.content?.slice(0, 60) ||
        "New plan";
      const meaningful = messages.some((m) => m.id !== "welcome");
      if (!meaningful && !nextPlan) return;

      const run = async () => {
        try {
          const id = await ensureChat(titleSource, messages);
          await saveChatSession(id, {
            title: titleSource.slice(0, 120),
            model,
            messages,
            projectInput: nextInput,
            plan: nextPlan,
          });
          void refreshChatList();
        } catch {
          // Keep chatting even if persistence fails (e.g. local DB not ready).
        }
      };

      saveInFlight.current = (saveInFlight.current ?? Promise.resolve()).then(run, run);
      await saveInFlight.current;
    },
    [ensureChat, model, plan, input, refreshChatList]
  );

  const handleGenerate = async (formInput: ProjectInput, modelOverride?: PlanModelId) => {
    const modelToUse = modelOverride ?? model;
    setLoading(true);
    setInput(formInput);
    try {
      const res = await fetch("/api/generate-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...formInput, model: modelToUse }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate plan");
      const nextPlan = data as ProjectPlan;
      setPlan(nextPlan);
      setRecentProjects(saveRecentProject(nextPlan, formInput));
      setMobilePane("plan");
      await persistSession(latestMessages.current, nextPlan, formInput);
    } finally {
      setLoading(false);
    }
  };

  const openReviseBrief = () => {
    setMobilePane("chat");
    setReviseRequestId((n) => n + 1);
  };

  const startFreshChat = () => {
    setPlan(null);
    setInput(null);
    setLoading(false);
    setMobilePane("chat");
    setChatId(null);
    setSeedMessages(undefined);
    setChatResetKey((k) => k + 1);
    setReviseRequestId(0);
    latestMessages.current = [];
  };

  const openRecent = (project: RecentProject) => {
    setPlan(project.plan);
    setInput(project.input);
    setMobilePane("plan");
    setChatResetKey((k) => k + 1);
    setReviseRequestId(0);
  };

  const openChatFromHistory = async (id: string) => {
    try {
      const chat = await fetchChat(id);
      setChatId(chat.id);
      setPlan(chat.plan);
      setInput(chat.projectInput);
      setModel(resolvePlanModel(chat.model));
      setSeedMessages(chat.messages);
      latestMessages.current = chat.messages;
      setChatResetKey((k) => k + 1);
      setReviseRequestId(0);
      setHistoryOpen(false);
      setMobilePane(chat.plan ? "plan" : "chat");
    } catch {
      // ignore
    }
  };

  const deleteChatFromHistory = async (id: string) => {
    try {
      await removeChatSession(id);
      if (chatId === id) startFreshChat();
      await refreshChatList();
    } catch {
      // ignore
    }
  };

  const notebookTitle = plan?.projectName ?? input?.name ?? "New plan";

  return (
    <div className="flex h-[100dvh] flex-col bg-[#eef1f4]">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-slate-200/80 bg-white/90 px-3 backdrop-blur sm:px-4">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={startFreshChat}
            className="flex items-center gap-2.5 rounded-xl text-left transition hover:opacity-90"
            aria-label="Back to home"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-700 text-sm font-bold text-white">
              A
            </div>
            <div className="leading-tight">
              <p className="font-heading text-sm font-semibold text-slate-900">AI-TIP</p>
              <p className="hidden text-[10px] uppercase tracking-[0.12em] text-slate-400 sm:block">
                Talent intelligence
              </p>
            </div>
          </button>
          {(plan || input || chatId) && (
            <button
              type="button"
              onClick={startFreshChat}
              className="ml-1 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <Home className="h-3.5 w-3.5" />
              Home
            </button>
          )}
        </div>
        <div className="flex items-center gap-1 rounded-full bg-slate-100 p-1 lg:hidden">
          <button
            type="button"
            onClick={() => setMobilePane("chat")}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
              mobilePane === "chat" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
            )}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Chat
          </button>
          <button
            type="button"
            onClick={() => setMobilePane("plan")}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
              mobilePane === "plan" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
            )}
          >
            <PanelRight className="h-3.5 w-3.5" />
            Plan
          </button>
        </div>
      </header>

      <div className="mx-auto grid min-h-0 w-full max-w-[1600px] flex-1 grid-cols-1 gap-0 p-0 lg:grid-cols-[minmax(320px,38%)_minmax(0,1fr)] lg:gap-3 lg:p-3">
        <section
          className={cn(
            "relative min-h-0 overflow-hidden border-slate-200/80 bg-white lg:rounded-2xl lg:border lg:shadow-sm",
            mobilePane === "chat" ? "flex h-full flex-col" : "hidden lg:flex lg:h-full lg:flex-col"
          )}
        >
          <ChatPane
            key={chatResetKey}
            plan={plan}
            loading={loading}
            onGenerate={handleGenerate}
            notebookTitle={notebookTitle}
            onNewPlan={startFreshChat}
            currentInput={input}
            reviseRequestId={reviseRequestId}
            model={model}
            onModelChange={handleModelChange}
            seedMessages={seedMessages}
            onMessagesChange={(msgs) => {
              latestMessages.current = msgs;
              void persistSession(msgs);
            }}
            onOpenHistory={() => {
              setHistoryOpen(true);
              void refreshChatList();
            }}
          />
          <ChatHistoryDrawer
            open={historyOpen}
            onClose={() => setHistoryOpen(false)}
            chats={chatList}
            activeId={chatId}
            loading={historyLoading}
            onSelect={(id) => void openChatFromHistory(id)}
            onDelete={(id) => void deleteChatFromHistory(id)}
          />
        </section>

        <section
          className={cn(
            "min-h-0 overflow-hidden border-slate-200/80 bg-white lg:rounded-2xl lg:border lg:shadow-sm",
            mobilePane === "plan" ? "flex h-full flex-col" : "hidden lg:flex lg:h-full lg:flex-col"
          )}
        >
          <StudioPane
            plan={plan}
            loading={loading}
            onReviseBrief={openReviseBrief}
            recentProjects={recentProjects}
            onOpenRecent={openRecent}
            onRecentChanged={setRecentProjects}
          />
        </section>
      </div>
    </div>
  );
}
