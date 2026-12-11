"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  ArrowUp,
  ClipboardList,
  HelpCircle,
  History,
  Loader2,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Users,
  Wrench,
} from "lucide-react";
import { ProjectInput, ProjectPlan } from "@/types/plan";
import { cn } from "@/lib/utils";
import PlanBriefTemplate from "@/components/studio/PlanBriefTemplate";
import ModelPicker from "@/components/studio/ModelPicker";
import { getPlanModelOption, type PlanModelId } from "@/lib/plan-models";

type ChatRole = "user" | "assistant" | "system";

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
};

type SlashCommand = {
  id: string;
  label: string;
  description: string;
  icon: typeof HelpCircle;
  needsPlan?: boolean;
};

const SLASH_COMMANDS: SlashCommand[] = [
  {
    id: "revise",
    label: "/revise",
    description: "Reopen this project’s brief to edit and regenerate",
    icon: RefreshCw,
    needsPlan: true,
  },
  {
    id: "new",
    label: "/new",
    description: "Start a blank plan brief",
    icon: Plus,
  },
  {
    id: "team",
    label: "/team",
    description: "Summarize recommended roles and headcount",
    icon: Users,
    needsPlan: true,
  },
  {
    id: "phases",
    label: "/phases",
    description: "Show the phased delivery timeline",
    icon: ClipboardList,
    needsPlan: true,
  },
  {
    id: "tech",
    label: "/tech",
    description: "List the recommended tech stack",
    icon: Wrench,
    needsPlan: true,
  },
  {
    id: "skills",
    label: "/skills",
    description: "List critical skills for staffing",
    icon: Sparkles,
    needsPlan: true,
  },
  {
    id: "risks",
    label: "/risks",
    description: "Show risk level, cost, and key risks",
    icon: ShieldAlert,
    needsPlan: true,
  },
  {
    id: "help",
    label: "/help",
    description: "List available slash commands",
    icon: HelpCircle,
  },
];

function answerFromPlan(question: string, plan: ProjectPlan): string {
  const q = question.toLowerCase();
  if (/team|role|headcount|people|staff/.test(q)) {
    const lines = plan.teamRoles
      .slice(0, 8)
      .map((r) => `• ${r.title} — ${r.count}× ${r.level}${r.critical ? " (critical)" : ""}`)
      .join("\n");
    return `Suggested team for **${plan.projectName}** (${plan.totalTeamSize} people):\n\n${lines}\n\nOpen **Staff** on the right and click Match Roster, or use **/revise** to change the brief.`;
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
  return `I can help with this plan’s team, tech, phases, skills, or risks. Type **/** for commands like \`/revise\`, \`/team\`, or \`/phases\`.`;
}

function helpText(hasPlan: boolean): string {
  const lines = SLASH_COMMANDS.filter((c) => !c.needsPlan || hasPlan)
    .map((c) => `• **${c.label}** — ${c.description}`)
    .join("\n");
  return `Slash commands:\n\n${lines}\n\nTip: **/revise** reopens the brief for this project so you can change scope before regenerating.`;
}

const DEFAULT_WELCOME: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Use the plan brief below, or type **/** for commands. After a plan exists, **/revise** (or Revise brief) reopens the form with your current details so you can edit before regenerating. Open history to resume earlier chats.",
};

interface Props {
  plan: ProjectPlan | null;
  loading: boolean;
  onGenerate: (input: ProjectInput, model?: PlanModelId) => Promise<void>;
  notebookTitle: string;
  onNewPlan?: () => void;
  /** Current brief values used to prefill /revise and Revise brief. */
  currentInput?: ProjectInput | null;
  /** Bump from the parent to open a revise form (Regenerate / Revise brief). */
  reviseRequestId?: number;
  model: PlanModelId;
  onModelChange: (id: PlanModelId) => void;
  seedMessages?: ChatMessage[];
  onMessagesChange?: (messages: ChatMessage[]) => void;
  onOpenHistory?: () => void;
}

export default function ChatPane({
  plan,
  loading,
  onGenerate,
  notebookTitle,
  onNewPlan,
  currentInput,
  reviseRequestId = 0,
  model,
  onModelChange,
  seedMessages,
  onMessagesChange,
  onOpenHistory,
}: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>(
    seedMessages && seedMessages.length > 0 ? seedMessages : [DEFAULT_WELCOME]
  );
  const [draft, setDraft] = useState("");
  const [showTemplate, setShowTemplate] = useState(!plan);
  const [briefMode, setBriefMode] = useState<"create" | "revise">("create");
  const [briefInitial, setBriefInitial] = useState<ProjectInput | null>(null);
  const [slashIndex, setSlashIndex] = useState(0);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastReviseHandled = useRef(0);
  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (persistTimer.current) clearTimeout(persistTimer.current);
    persistTimer.current = setTimeout(() => {
      onMessagesChange?.(messages);
    }, 400);
    return () => {
      if (persistTimer.current) clearTimeout(persistTimer.current);
    };
  }, [messages, onMessagesChange]);

  const slashQuery = draft.startsWith("/") ? draft.slice(1).toLowerCase() : null;
  const slashMatches = useMemo(() => {
    if (slashQuery === null) return [];
    return SLASH_COMMANDS.filter((c) => {
      if (c.needsPlan && !plan) return false;
      const q = slashQuery.trim();
      if (!q) return true;
      return c.id.includes(q) || c.label.slice(1).includes(q);
    });
  }, [slashQuery, plan]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, showTemplate]);

  useEffect(() => {
    setSlashIndex(0);
  }, [slashQuery]);

  useEffect(() => {
    if (!plan) {
      setShowTemplate(true);
      setBriefMode("create");
      setBriefInitial(null);
      return;
    }
    setMessages((prev) => {
      const already = prev.some((m) => m.id === `plan-${plan.id}`);
      if (already) return prev;
      return [
        ...prev,
        {
          id: `plan-${plan.id}`,
          role: "assistant",
          content: `Here’s a plan for **${plan.projectName}**.\n\n${plan.summary}\n\n• Team size: ${plan.totalTeamSize}\n• Risk: ${plan.riskLevel}\n• Cost: ${plan.estimatedCost}\n• Phases: ${plan.phases.length}\n\nExplore the mind map on the right. Type **/revise** to edit the brief, or **/help** for commands.`,
        },
      ];
    });
  }, [plan]);

  useEffect(() => {
    if (!reviseRequestId || reviseRequestId === lastReviseHandled.current) return;
    lastReviseHandled.current = reviseRequestId;
    openReviseBrief(currentInput ?? null, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviseRequestId]);

  const openReviseBrief = (input: ProjectInput | null, announce = true) => {
    if (!input && !currentInput) {
      setShowTemplate(true);
      setBriefMode("create");
      setBriefInitial(null);
      if (announce) {
        setMessages((m) => [
          ...m,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            content: "No saved brief yet — fill a new plan brief below.",
          },
        ]);
      }
      return;
    }
    setBriefMode("revise");
    setBriefInitial(input ?? currentInput ?? null);
    setShowTemplate(true);
    if (announce) {
      setMessages((m) => [
        ...m,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content:
            "Here’s the current brief — edit anything you need, then **Regenerate with edits**. Your existing plan stays on the right until the new one arrives.",
        },
      ]);
    }
  };

  const openNewBrief = () => {
    onNewPlan?.();
    setBriefMode("create");
    setBriefInitial(null);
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

  const submitBrief = async (input: ProjectInput) => {
    const revising = briefMode === "revise";
    setMessages((m) => [
      ...m,
      {
        id: `u-${Date.now()}`,
        role: "user",
        content: revising
          ? `Regenerate plan with edits for **${input.name}**\n\n${input.description}`
          : `Create a plan for **${input.name}**\n\n${input.description}`,
      },
      {
        id: `s-${Date.now()}`,
        role: "system",
        content: revising
          ? `Regenerating with **${getPlanModelOption(model).label}** from the updated brief…`
          : `Generating with **${getPlanModelOption(model).label}** — team, tech, phases, and skills…`,
      },
    ]);
    setShowTemplate(false);
    try {
      await onGenerate(input, model);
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

  const runSlash = (cmd: SlashCommand) => {
    setDraft("");
    setMessages((m) => [...m, { id: `u-${Date.now()}`, role: "user", content: cmd.label }]);

    if (cmd.id === "help") {
      setMessages((m) => [
        ...m,
        { id: `a-${Date.now()}`, role: "assistant", content: helpText(!!plan) },
      ]);
      return;
    }

    if (cmd.id === "new") {
      openNewBrief();
      return;
    }

    if (cmd.id === "revise") {
      if (!plan) {
        setMessages((m) => [
          ...m,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            content: "Create a plan first, then **/revise** will reopen its brief.",
          },
        ]);
        return;
      }
      openReviseBrief(currentInput ?? null);
      return;
    }

    if (!plan) {
      setShowTemplate(true);
      setMessages((m) => [
        ...m,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: "Generate a plan first — then that command can summarize it.",
        },
      ]);
      return;
    }

    const prompts: Record<string, string> = {
      team: "team",
      phases: "phases",
      tech: "tech",
      skills: "skills",
      risks: "risks",
    };
    const reply = answerFromPlan(prompts[cmd.id] ?? cmd.id, plan);
    setMessages((m) => [...m, { id: `a-${Date.now()}`, role: "assistant", content: reply }]);
  };

  const sendFollowUp = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    if (trimmed.startsWith("/")) {
      const id = trimmed.slice(1).split(/\s+/)[0].toLowerCase();
      const cmd = SLASH_COMMANDS.find((c) => c.id === id);
      if (cmd) {
        runSlash(cmd);
        return;
      }
      setMessages((m) => [
        ...m,
        { id: `u-${Date.now()}`, role: "user", content: trimmed },
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: `Unknown command. Try **/help** for the list.`,
        },
      ]);
      setDraft("");
      return;
    }

    setMessages((m) => [...m, { id: `u-${Date.now()}`, role: "user", content: trimmed }]);
    setDraft("");

    if (!plan) {
      setShowTemplate(true);
      setMessages((m) => [
        ...m,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: "Fill in the plan brief (or type **/new**) so I know the project scope, then generate.",
        },
      ]);
      return;
    }

    const reply = answerFromPlan(trimmed, plan);
    setMessages((m) => [...m, { id: `a-${Date.now()}`, role: "assistant", content: reply }]);
  };

  const onComposerKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (slashMatches.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSlashIndex((i) => (i + 1) % slashMatches.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSlashIndex((i) => (i - 1 + slashMatches.length) % slashMatches.length);
        return;
      }
      if (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey)) {
        e.preventDefault();
        runSlash(slashMatches[slashIndex] ?? slashMatches[0]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setDraft("");
        return;
      }
    }

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendFollowUp(draft);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (slashMatches.length > 0) {
      runSlash(slashMatches[slashIndex] ?? slashMatches[0]);
      return;
    }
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
            <p className="text-[11px] text-slate-500">Chat · type / for commands</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <ModelPicker value={model} onChange={onModelChange} disabled={loading} />
          {onOpenHistory && (
            <button
              type="button"
              onClick={onOpenHistory}
              disabled={loading}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm hover:border-teal-300 hover:bg-teal-50 disabled:opacity-40"
              aria-label="Chat history"
              title="Chat history"
            >
              <History className="h-4 w-4" />
            </button>
          )}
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
              {msg.content.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) => {
                if (part.startsWith("**") && part.endsWith("**")) {
                  return <strong key={i}>{part.slice(2, -2)}</strong>;
                }
                if (part.startsWith("`") && part.endsWith("`")) {
                  return (
                    <code key={i} className="rounded bg-slate-100 px-1 py-0.5 text-[12px] text-teal-800">
                      {part.slice(1, -1)}
                    </code>
                  );
                }
                return <span key={i}>{part}</span>;
              })}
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
          <PlanBriefTemplate
            key={`${briefMode}-${briefInitial?.name ?? "blank"}-${reviseRequestId}`}
            loading={loading}
            onSubmit={submitBrief}
            initial={briefMode === "revise" ? briefInitial : null}
            mode={briefMode}
            onCancel={
              plan
                ? () => {
                    setShowTemplate(false);
                    setBriefMode("create");
                  }
                : undefined
            }
          />
        )}

        {loading && (
          <div className="inline-flex items-center gap-2 rounded-2xl bg-white px-3.5 py-3 text-sm text-slate-600 shadow-sm ring-1 ring-slate-200/80">
            <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
            Drafting your plan…
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={onSubmit} className="relative border-t border-slate-200/80 p-3">
        {slashMatches.length > 0 && (
          <div className="absolute bottom-full left-3 right-3 mb-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
            <p className="border-b border-slate-100 px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Commands
            </p>
            <ul className="max-h-56 overflow-y-auto py-1">
              {slashMatches.map((cmd, i) => {
                const Icon = cmd.icon;
                return (
                  <li key={cmd.id}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => runSlash(cmd)}
                      className={cn(
                        "flex w-full items-start gap-2.5 px-3 py-2 text-left text-sm",
                        i === slashIndex ? "bg-teal-50 text-teal-950" : "hover:bg-slate-50"
                      )}
                    >
                      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                      <span className="min-w-0">
                        <span className="font-semibold">{cmd.label}</span>
                        <span className="mt-0.5 block text-xs text-slate-500">{cmd.description}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div className="flex items-end gap-2 rounded-full border border-slate-200 bg-white px-2 py-2 shadow-sm focus-within:border-teal-400 focus-within:ring-2 focus-within:ring-teal-100">
          <button
            type="button"
            onClick={() => setDraft("/")}
            disabled={loading}
            className="mb-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-teal-800 disabled:opacity-40"
            aria-label="Slash commands"
            title="Slash commands"
          >
            <span className="text-sm font-semibold">/</span>
          </button>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={1}
            placeholder={
              plan
                ? "Ask about the plan, or type /revise…"
                : showTemplate
                  ? "Type / for commands, or fill the brief…"
                  : "Type / for commands…"
            }
            className="max-h-28 min-h-[28px] flex-1 resize-none bg-transparent py-1.5 text-sm text-slate-800 outline-none placeholder:text-slate-400"
            onKeyDown={onComposerKeyDown}
          />
          <button
            type="submit"
            disabled={loading || (!draft.trim() && slashMatches.length === 0)}
            className="mb-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-700 text-white disabled:opacity-40"
            aria-label="Send"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
          </button>
        </div>
        <p className="mt-1.5 text-center text-[10px] text-slate-400">
          {plan
            ? `Model: ${getPlanModelOption(model).label} · /revise to edit · /help for commands`
            : `Model: ${getPlanModelOption(model).label} · sample data until an API key is bound`}
        </p>
      </form>
    </div>
  );
}
