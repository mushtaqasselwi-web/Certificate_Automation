// Validation warnings panel — surfaces issues with the current certificate.

import { AlertTriangle, CheckCircle2, AlertCircle } from "lucide-react";
import type { ValidationReport } from "../core/types";

interface Props {
  report: ValidationReport | null;
}

export function ValidationPanel({ report }: Props) {
  if (!report) {
    return (
      <p className="text-xs text-slate-400 italic">
        Upload both an image and an Excel file to validate.
      </p>
    );
  }
  if (report.issues.length === 0) {
    return (
      <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 rounded p-2">
        <CheckCircle2 className="w-4 h-4" /> No issues detected.
      </div>
    );
  }
  const errors = report.issues.filter((i) => i.severity === "error");
  const warnings = report.issues.filter((i) => i.severity === "warning");
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3 text-xs">
        {errors.length > 0 && (
          <span className="flex items-center gap-1 text-rose-700 font-medium">
            <AlertCircle className="w-3.5 h-3.5" /> {errors.length} error{errors.length === 1 ? "" : "s"}
          </span>
        )}
        <span className="flex items-center gap-1 text-amber-700 font-medium">
          <AlertTriangle className="w-3.5 h-3.5" /> {warnings.length} warning{warnings.length === 1 ? "" : "s"}
        </span>
      </div>
      <ul className="space-y-1 max-h-44 overflow-y-auto">
        {report.issues.map((i, idx) => (
          <li
            key={idx}
            className={`text-xs flex items-start gap-1.5 rounded p-1.5 ${
              i.severity === "error" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800"
            }`}
          >
            {i.severity === "error" ? (
              <AlertCircle className="w-3 h-3 mt-0.5 flex-shrink-0" />
            ) : (
              <AlertTriangle className="w-3 h-3 mt-0.5 flex-shrink-0" />
            )}
            <span>{i.message}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
