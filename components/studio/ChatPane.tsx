"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp, Loader2, Sparkles, ThumbsDown, ThumbsUp } from "lucide-react";
import { ProjectInput, ProjectDomain, ProjectComplexity, ProjectPlan } from "@/types/plan";
import { cn } from "@/lib/utils";

type ChatRole = "user" | "assistant" | "system";

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
};

const EXAMPLES: Array<{
  name: string;
  description: string;
  domain: ProjectDomain;
  complexity: ProjectComplexity;
  durationMonths: number;
  existingTech: string;
}> = [
  {
    name: "5G NR RF Transceiver IP",
    description:
      "Smartphone cellular RF transceiver IP for Sub-6 GHz 5G NR. Covers RFFE control, TX/RX chain bring-up, AGC/AFC calibration firmware, carrier aggregation support, coexistence with Wi‑Fi/BT, and phone-level RF validation against 3GPP conformance.",
    domain: "embedded",
    complexity: "enterprise",
    durationMonths: 12,
    existingTech: "SystemVerilog, C firmware, MATLAB RF toolbox, Specman/UVM, R&S CMW, Spectrum analyzer",
  },
  {
    name: "Wi‑Fi 7 Connectivity SoC",
    description:
      "Next-gen Wi‑Fi 7 (802.11be) connectivity SoC for flagship smartphones. Includes MAC/PHY integration, multi-link operation, OFDMA/MU-MIMO features, host driver & firmware, RF calibration, and interoperability testing.",
    domain: "embedded",
    complexity: "enterprise",
    durationMonths: 14,
    existingTech: "SystemVerilog, UVM, C/C++ FW, Linux/Android HAL, Wi‑Fi sniffer",
  },
  {
    name: "System LSI Modem DV",
    description:
      "Design verification program for a smartphone cellular modem System LSI block. Build UVM/formal environments for L1 control and DSP datapaths, coverage closure, and regression farm automation before tapeout.",
    domain: "embedded",
    complexity: "high",
    durationMonths: 10,
    existingTech: "SystemVerilog, UVM, Verdi, VCS/Xcelium, Python regressions",
  },
];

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

function toInputFromText(text: string, example?: (typeof EXAMPLES)[0]): ProjectInput {
  if (example) {
    return {
      name: example.name,
      description: example.description,
      domain: example.domain,
      complexity: example.complexity,
      durationMonths: example.durationMonths,
      existingTech: example.existingTech,
    };
  }
  const firstLine = text.split("\n")[0].trim().slice(0, 80);
  return {
    name: firstLine.length > 8 ? firstLine : "New project plan",
    description: text.trim(),
    domain: "embedded",
    complexity: "medium",
    durationMonths: 6,
  };
}

interface Props {
  plan: ProjectPlan | null;
  loading: boolean;
  onGenerate: (input: ProjectInput) => Promise<void>;
  notebookTitle: string;
}

export default function ChatPane({ plan, loading, onGenerate, notebookTitle }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Describe a semiconductor, RF, or firmware program and I’ll draft a talent plan. Or pick an example below — the mind map and widgets will update on the right.",
    },
  ]);
  const [draft, setDraft] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    if (!plan) return;
    setMessages((prev) => {
      const already = prev.some((m) => m.id === `plan-${plan.id}`);
      if (already) return prev;
      return [
        ...prev,
        {
          id: `plan-${plan.id}`,
          role: "assistant",
          content: `Here’s a plan for **${plan.projectName}**.\n\n${plan.summary}\n\n• Team size: ${plan.totalTeamSize}\n• Risk: ${plan.riskLevel}\n• Cost: ${plan.estimatedCost}\n• Phases: ${plan.phases.length}\n\nExplore the mind map or widgets on the right, or ask me about team, tech, phases, skills, or staffing.`,
        },
      ];
    });
  }, [plan]);

  const send = async (text: string, example?: (typeof EXAMPLES)[0]) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
    };
    setMessages((m) => [...m, userMsg]);
    setDraft("");

    if (!plan || example) {
      const input = toInputFromText(trimmed, example);
      setMessages((m) => [
        ...m,
        {
          id: `s-${Date.now()}`,
          role: "system",
          content: "Generating plan — team, tech, phases, skills, and roster match…",
        },
      ]);
      try {
        await onGenerate(input);
      } catch {
        setMessages((m) => [
          ...m,
          {
            id: `e-${Date.now()}`,
            role: "assistant",
            content: "I couldn’t generate that plan. Try again or pick another example.",
          },
        ]);
      }
      return;
    }

    const reply = answerFromPlan(trimmed, plan);
    setMessages((m) => [
      ...m,
      { id: `a-${Date.now()}`, role: "assistant", content: reply },
    ]);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void send(draft);
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#f7f8fa]">
      <div className="flex items-center gap-2 border-b border-slate-200/80 px-4 py-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-700 text-xs font-bold text-white">
          A
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">{notebookTitle}</p>
          <p className="text-[11px] text-slate-500">Chat · plan briefing</p>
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
        {loading && (
          <div className="inline-flex items-center gap-2 rounded-2xl bg-white px-3.5 py-3 text-sm text-slate-600 shadow-sm ring-1 ring-slate-200/80">
            <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
            Drafting your plan…
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {!plan && !loading && (
        <div className="space-y-2 border-t border-slate-200/60 px-4 py-3">
          <p className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-slate-400">
            <Sparkles className="h-3 w-3" /> Examples
          </p>
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((ex) => (
              <button
                key={ex.name}
                type="button"
                onClick={() => void send(`Plan: ${ex.name}\n\n${ex.description}`, ex)}
                className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-left text-xs text-slate-700 transition hover:border-teal-300 hover:bg-teal-50"
              >
                {ex.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <form onSubmit={onSubmit} className="border-t border-slate-200/80 p-3">
        <div className="flex items-end gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 shadow-sm focus-within:border-teal-400 focus-within:ring-2 focus-within:ring-teal-100">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={1}
            placeholder={plan ? "Ask about team, tech, phases…" : "Describe a project or ask to create a plan…"}
            className="max-h-28 min-h-[28px] flex-1 resize-none bg-transparent py-1.5 text-sm text-slate-800 outline-none placeholder:text-slate-400"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send(draft);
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
          {plan ? "Follow-ups use this plan · regenerate with a new project description" : "Plans use sample data until an API key is bound"}
        </p>
      </form>
    </div>
  );
}
