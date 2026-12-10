"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp, Loader2, Plus, ThumbsDown, ThumbsUp } from "lucide-react";
import { ProjectInput, ProjectPlan } from "@/types/plan";
import { cn } from "@/lib/utils";
import PlanBriefTemplate from "@/components/studio/PlanBriefTemplate";

type ChatRole = "user" | "assistant" | "system";

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
};

function answerFromPlan(question: string, plan: ProjectPlan): string {
  const q = question.toLowerCase();
  if (/team|role|headcount|people|staff/.test(q)) {
    const lines = plan.teamRoles
      .slice(0, 8)
      .map((r) => `• ${r.title} — ${r.count}× ${r.level}${r.critical ? " (critical)" : ""}`)
      .join("\n");
    return `Suggested team for **${plan.projectName}** (${plan.totalTeamSize} people):\n\n${lines}\n\nOpen the Staff widget on the right to match the anonymized roster.`;
  }
  if (/tech|stack|tool|language/.test(q)) {
    const lines = plan.techStack
      .slice(0, 10)
      .map((t) => `• ${t.name} (${t.category}, ${t.priority})`)
      .join("\n");
    return `Recommended tech stack:\n\n${lines}`;
  }
  if (/phase|timeline|schedule|milestone/.test(q)) {
    const lines = plan.phases
      .map((p, i) => `${i + 1}. ${p.name} — ${p.durationWeeks} weeks`)
      .join("\n");
    return `Phased plan:\n\n${lines}`;
  }
  if (/skill|competenc/.test(q)) {
    const lines = plan.skills
      .slice(0, 10)
      .map((s) => `• ${s.skill} (${s.level})`)
      .join("\n");
    return `Key skills:\n\n${lines}`;
  }
  if (/risk|cost|budget|summary/.test(q)) {
    return `${plan.summary}\n\nRisk: **${plan.riskLevel}** · Est. cost: ${plan.estimatedCost}\n\nKey risks:\n${plan.keyRisks.map((r) => `• ${r}`).join("\n")}`;
  }
  return `I can help with this plan’s team, staff match, tech, phases, skills, or risks. Try asking “Who’s on the team?” or “Show the phases.” You can also explore the mind map and widgets on the right.`;
}

interface Props {
  plan: ProjectPlan | null;
  loading: boolean;
  onGenerate: (input: ProjectInput) => Promise<void>;
  notebookTitle: string;
  onNewPlan?: () => void;
}

export default function ChatPane({ plan, loading, onGenerate, notebookTitle, onNewPlan }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Use the plan brief below to describe your program — name, scope, domain, and duration. Prefill an example if you want a head start. Recent plans appear on the right.",
    },
  ]);
  const [draft, setDraft] = useState("");
  const [showTemplate, setShowTemplate] = useState(!plan);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, showTemplate]);

  useEffect(() => {
    if (!plan) {
      setShowTemplate(true);
      return;
    }
    setShowTemplate(false);
    setMessages((prev) => {
      const already = prev.some((m) => m.id === `plan-${plan.id}`);
      if (already) return prev;
      return [
        ...prev,
        {
          id: `plan-${plan.id}`,
          role: "assistant",
          content: `Here’s a plan for **${plan.projectName}**.\n\n${plan.summary}\n\n• Team size: ${plan.totalTeamSize}\n• Risk: ${plan.riskLevel}\n• Cost: ${plan.estimatedCost}\n• Phases: ${plan.phases.length}\n\nExplore the mind map or widgets on the right, or ask me about team, tech, phases, skills, or staffing. Tap + to start another brief.`,
        },
      ];
    });
  }, [plan]);

  const submitBrief = async (input: ProjectInput) => {
    setMessages((m) => [
      ...m,
      {
        id: `u-${Date.now()}`,
        role: "user",
        content: `Create a plan for **${input.name}**\n\n${input.description}`,
      },
      {
        id: `s-${Date.now()}`,
        role: "system",
        content: "Generating plan — team, tech, phases, and skills…",
      },
    ]);
    setShowTemplate(false);
    try {
      await onGenerate(input);
    } catch {
      setShowTemplate(true);
      setMessages((m) => [
        ...m,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          content: "I couldn’t generate that plan. Check the brief and try again.",
        },
      ]);
    }
  };

  const sendFollowUp = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setMessages((m) => [...m, { id: `u-${Date.now()}`, role: "user", content: trimmed }]);
    setDraft("");

    if (!plan) {
      setShowTemplate(true);
      setMessages((m) => [
        ...m,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: "Fill in the plan brief (or tap +) so I know the project scope, then generate.",
        },
      ]);
      return;
    }

    const reply = answerFromPlan(trimmed, plan);
    setMessages((m) => [...m, { id: `a-${Date.now()}`, role: "assistant", content: reply }]);
  };

  const openNewBrief = () => {
    onNewPlan?.();
    setShowTemplate(true);
    setMessages((m) => [
      ...m,
      {
        id: `a-new-${Date.now()}`,
        role: "assistant",
        content: "Starting a new plan brief. Fill the fields below, or prefill an example.",
      },
    ]);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendFollowUp(draft);
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#f7f8fa]">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-700 text-xs font-bold text-white">
            A
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{notebookTitle}</p>
            <p className="text-[11px] text-slate-500">Chat · plan briefing</p>
          </div>
        </div>
        <button
          type="button"
          onClick={openNewBrief}
          disabled={loading}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm hover:border-teal-300 hover:bg-teal-50 disabled:opacity-40"
          aria-label="New plan brief"
          title="New plan brief"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={cn(
              "max-w-[95%] rounded-2xl px-3.5 py-3 text-sm leading-relaxed",
              msg.role === "user" && "ml-auto bg-teal-700 text-white",
              msg.role === "assistant" && "bg-white text-slate-800 shadow-sm ring-1 ring-slate-200/80",
              msg.role === "system" && "bg-slate-100 text-slate-600"
            )}
          >
            <div className="whitespace-pre-wrap">
              {msg.content.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
                part.startsWith("**") && part.endsWith("**") ? (
                  <strong key={i}>{part.slice(2, -2)}</strong>
                ) : (
                  <span key={i}>{part}</span>
                )
              )}
            </div>
            {msg.role === "assistant" && msg.id !== "welcome" && (
              <div className="mt-2 flex gap-1 text-slate-400">
                <ThumbsUp className="h-3.5 w-3.5" />
                <ThumbsDown className="h-3.5 w-3.5" />
              </div>
            )}
          </div>
        ))}

        {showTemplate && !loading && (
          <PlanBriefTemplate loading={loading} onSubmit={submitBrief} />
        )}

        {loading && (
          <div className="inline-flex items-center gap-2 rounded-2xl bg-white px-3.5 py-3 text-sm text-slate-600 shadow-sm ring-1 ring-slate-200/80">
            <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
            Drafting your plan…
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={onSubmit} className="border-t border-slate-200/80 p-3">
        <div className="flex items-end gap-2 rounded-full border border-slate-200 bg-white px-2 py-2 shadow-sm focus-within:border-teal-400 focus-within:ring-2 focus-within:ring-teal-100">
          <button
            type="button"
            onClick={openNewBrief}
            disabled={loading}
            className="mb-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-teal-800 disabled:opacity-40"
            aria-label="New plan brief"
            title="New plan brief"
          >
            <Plus className="h-4 w-4" />
          </button>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={1}
            placeholder={
              plan
                ? "Ask about team, tech, phases…"
                : showTemplate
                  ? "Or ask a question after you fill the brief…"
                  : "Ask a question or tap + for a new brief…"
            }
            className="max-h-28 min-h-[28px] flex-1 resize-none bg-transparent py-1.5 text-sm text-slate-800 outline-none placeholder:text-slate-400"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void sendFollowUp(draft);
              }
            }}
          />
          <button
            type="submit"
            disabled={loading || !draft.trim()}
            className="mb-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-700 text-white disabled:opacity-40"
            aria-label="Send"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
          </button>
        </div>
        <p className="mt-1.5 text-center text-[10px] text-slate-400">
          {plan
            ? "Follow-ups use this plan · tap + for a new brief"
            : "Plans use sample data until an API key is bound"}
        </p>
      </form>
    </div>
  );
}
