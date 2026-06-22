// Excel + sheet + row navigator panel.

import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight } from "lucide-react";
import { FileSpreadsheet } from "lucide-react";
import { FileUpload } from "./FileUpload";
import type { WorkbookModel } from "../core/types";

interface Props {
  onFile: (file: File) => void;
  workbook: WorkbookModel | null;
  excelName: string;
  sheetName: string;
  rowIndex: number;
  busy: boolean;
  error?: string | null;
  onSheetChange: (sheetName: string) => void;
  onRowChange: (i: number) => void;
}

export function ExcelPanel({
  onFile,
  workbook,
  excelName,
  sheetName,
  rowIndex,
  busy,
  error,
  onSheetChange,
  onRowChange,
}: Props) {
  const sheet = workbook?.sheets.find((s) => s.name === sheetName);
  const rowCount = sheet?.rows.length ?? 0;
  const canNavigate = rowCount > 0;

  const go = (delta: number) => {
    if (!canNavigate) return;
    const next = Math.max(0, Math.min(rowCount - 1, rowIndex + delta));
    onRowChange(next);
  };

  return (
    <div className="space-y-3">
      <FileUpload
        label={excelName ? "Replace Excel" : "Upload Excel file"}
        accept=".xlsx,.xls,.csv"
        hint="XLSX, XLS, or CSV"
        icon={<FileSpreadsheet className="w-5 h-5" />}
        disabled={busy}
        fileName={excelName || undefined}
        onFile={onFile}
      />

      {workbook && workbook.sheets.length > 0 && (
        <>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Sheet
            </label>
            <select
              value={sheetName}
              onChange={(e) => {
                onSheetChange(e.target.value);
                onRowChange(0);
              }}
              className="w-full text-sm border border-slate-300 rounded px-2 py-1.5 bg-white"
            >
              {workbook.sheets.map((s, i) => (
                <option key={i} value={s.name}>
                  {s.name || `Sheet ${i + 1}`}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={!canNavigate}
                onClick={() => onRowChange(0)}
                className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30"
                title="First row"
              >
                <ChevronFirst className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={!canNavigate}
                onClick={() => go(-1)}
                className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30"
                title="Previous row"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
            <span className="text-xs text-slate-600 font-medium">
              {canNavigate ? `${rowIndex + 1} / ${rowCount}` : "No rows"}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={!canNavigate}
                onClick={() => go(1)}
                className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30"
                title="Next row"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={!canNavigate}
                onClick={() => onRowChange(rowCount - 1)}
                className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30"
                title="Last row"
              >
                <ChevronLast className="w-4 h-4" />
              </button>
            </div>
          </div>
        </>
      )}

      {error && (
        <div className="text-xs text-rose-700 bg-rose-50 rounded p-2">
          {error}
        </div>
      )}
    </div>
  );
}
