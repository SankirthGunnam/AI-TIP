"use client";

import { Clock3, MessageSquareText, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type ChatListItem = {
  id: string;
  title: string;
  updatedAt: string;
  hasPlan: boolean;
};

interface Props {
  open: boolean;
  onClose: () => void;
  chats: ChatListItem[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  loading?: boolean;
}

function formatWhen(iso: string) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export default function ChatHistoryDrawer({
  open,
  onClose,
  chats,
  activeId,
  onSelect,
  onDelete,
  loading,
}: Props) {
  if (!open) return null;

  return (
    <div className="absolute inset-0 z-30 flex bg-slate-900/20 backdrop-blur-[1px]">
      <div className="flex h-full w-[min(100%,300px)] flex-col border-r border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-3 py-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Chat history</p>
            <p className="text-[11px] text-slate-500">Saved to your account database</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close history"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {loading && (
            <p className="px-2 py-6 text-center text-xs text-slate-400">Loading history…</p>
          )}
          {!loading && chats.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-200 px-3 py-8 text-center">
              <MessageSquareText className="mx-auto h-6 w-6 text-slate-300" />
              <p className="mt-2 text-xs text-slate-500">
                Conversations you start are saved here automatically.
              </p>
            </div>
          )}
          <ul className="space-y-1">
            {chats.map((chat) => (
              <li key={chat.id}>
                <div
                  className={cn(
                    "group flex items-stretch gap-1 rounded-xl border transition",
                    chat.id === activeId
                      ? "border-teal-200 bg-teal-50/70"
                      : "border-transparent hover:border-slate-200 hover:bg-slate-50"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onSelect(chat.id)}
                    className="min-w-0 flex-1 px-3 py-2.5 text-left"
                  >
                    <p className="truncate text-sm font-medium text-slate-900">{chat.title}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-400">
                      <Clock3 className="h-3 w-3" />
                      {formatWhen(chat.updatedAt)}
                      {chat.hasPlan ? " · has plan" : ""}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(chat.id)}
                    className="shrink-0 px-2 text-slate-300 opacity-0 transition group-hover:opacity-100 hover:text-rose-600"
                    aria-label={`Delete ${chat.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <button type="button" className="flex-1 cursor-default" aria-label="Dismiss" onClick={onClose} />
    </div>
  );
}
