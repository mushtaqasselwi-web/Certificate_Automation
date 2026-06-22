// Step card with status indicator.

import type { ReactNode } from "react";
import { Check, Loader2 } from "lucide-react";

export interface StepStatus {
  status: "idle" | "loading" | "done" | "error";
  label: string;
  sublabel?: string;
}

interface Props {
  stepNumber: number;
  title: string;
  status: StepStatus["status"];
  children?: ReactNode;
  description?: string;
  disabled?: boolean;
}

export function StepCard({ stepNumber, title, status, description, children, disabled }: Props) {
  return (
    <section
      className={`rounded-xl border bg-white p-5 shadow-sm transition-opacity ${
        disabled ? "opacity-50 pointer-events-none" : "opacity-100"
      }`}
    >
      <header className="flex items-start gap-3 mb-3">
        <div
          className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold ${
            status === "done"
              ? "bg-emerald-100 text-emerald-700"
              : status === "loading"
              ? "bg-blue-100 text-blue-700"
              : status === "error"
              ? "bg-rose-100 text-rose-700"
              : "bg-slate-100 text-slate-500"
          }`}
        >
          {status === "done" ? (
            <Check className="w-5 h-5" />
          ) : status === "loading" ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <span>{stepNumber}</span>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          {description && (
            <p className="text-xs text-slate-500 mt-0.5">{description}</p>
          )}
        </div>
      </header>
      {children && <div className="mt-2 space-y-3">{children}</div>}
    </section>
  );
}
