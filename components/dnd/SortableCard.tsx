"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  id: string;
  children: React.ReactNode;
  className?: string;
}

export function SortableCard({ id, children, className }: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 100 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "relative group transition-shadow duration-200",
        isDragging && "z-20 scale-[1.01] shadow-lg shadow-slate-900/10",
        className
      )}
    >
      <div
        {...attributes}
        {...listeners}
        className="absolute top-3 left-2 z-10 touch-none cursor-grab rounded-md p-1 text-slate-300 opacity-100 transition-colors hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing sm:opacity-0 sm:group-hover:opacity-100"
      >
        <GripVertical className="h-4 w-4" />
      </div>
      {children}
    </div>
  );
}
