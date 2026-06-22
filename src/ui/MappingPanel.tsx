// Field mapping editor — lets the user manually override Excel column
// mappings and toggle field visibility + per-field formatting.

import { useState } from "react";
import { Eye, EyeOff, Sliders, ChevronUp, Wand2 } from "lucide-react";
import type { FieldDefinition, FieldMappings, Settings, SheetModel } from "../core/types";

interface Props {
  fields: FieldDefinition[];
  mappings: FieldMappings;
  settings: Settings;
  sheet: SheetModel | null;
  onOverride: (fieldId: string, column: string | null) => void;
  onToggleVisibility: (fieldId: string, visible: boolean) => void;
  onFormatting: (fieldId: string, fmt: { prefix?: string; suffix?: string }) => void;
  onRemap: () => void;
  selectedFieldId?: string | null;
  onSelect?: (id: string | null) => void;
}

export function MappingPanel({
  fields,
  mappings,
  settings,
  sheet,
  onOverride,
  onToggleVisibility,
  onFormatting,
  onRemap,
  selectedFieldId,
  onSelect,
}: Props) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const headers = sheet?.headers ?? [];

  const confidenceColor = (c: number) =>
    c >= 0.75 ? "bg-emerald-100 text-emerald-700" : c >= 0.5 ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-600";

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-700">
          {fields.length} fields · {mappings.mappings.filter(m => m.excelColumn).length} mapped
        </span>
        <button
          type="button"
          onClick={onRemap}
          className="text-xs text-blue-700 font-medium hover:underline flex items-center gap-1"
          title="Re-run automatic field mapping"
        >
          <Wand2 className="w-3 h-3" /> Auto-map
        </button>
      </div>
      <div className="max-h-[420px] overflow-y-auto space-y-2 pr-1">
        {fields.map((f) => {
          const m = mappings.mappings.find((x) => x.fieldId === f.id);
          const visible = settings.fieldVisibility[f.id] ?? true;
          const isExpanded = expanded[f.id];
          const isSelected = selectedFieldId === f.id;
          const fmt = settings.fieldFormatting[f.id] ?? {};
          return (
            <div
              key={f.id}
              className={`rounded-lg border p-2.5 transition-colors cursor-pointer ${
                isSelected ? "border-blue-400 bg-blue-50/30" : "border-slate-200 hover:border-slate-300 bg-white"
              }`}
              onClick={() => onSelect?.(isSelected ? null : f.id)}
            >
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleVisibility(f.id, !visible);
                  }}
                  className="p-1 rounded hover:bg-slate-100"
                  title={visible ? "Hide field" : "Show field"}
                >
                  {visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 text-slate-400" />}
                </button>
                <span className="text-xs font-medium text-slate-800 truncate flex-1">
                  {f.label || "(unnamed)"}
                </span>
                {m && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${confidenceColor(m.confidence)}`}>
                    {Math.round(m.confidence * 100)}%
                  </span>
                )}
                {m?.manual && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-700">manual</span>
                )}
              </div>
              <div className="mt-2 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                <select
                  value={m?.excelColumn ?? ""}
                  onChange={(e) =>
                    onOverride(f.id, e.target.value === "" ? null : e.target.value)
                  }
                  className="text-xs border border-slate-300 rounded px-1.5 py-1 bg-white flex-1 min-w-0"
                >
                  <option value="">— unmapped —</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setExpanded({ ...expanded, [f.id]: !isExpanded })}
                  className="p-1 text-slate-500 hover:bg-slate-100 rounded"
                  title="Format options"
                >
                  {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <Sliders className="w-3.5 h-3.5" />}
                </button>
              </div>
              {isExpanded && (
                <div className="mt-2 flex gap-2" onClick={(e) => e.stopPropagation()}>
                  <input
                    placeholder="prefix"
                    defaultValue={fmt.prefix}
                    onBlur={(e) => onFormatting(f.id, { ...fmt, prefix: e.target.value })}
                    className="text-xs border border-slate-300 rounded px-1.5 py-1 flex-1 min-w-0"
                  />
                  <input
                    placeholder="suffix"
                    defaultValue={fmt.suffix}
                    onBlur={(e) => onFormatting(f.id, { ...fmt, suffix: e.target.value })}
                    className="text-xs border border-slate-300 rounded px-1.5 py-1 flex-1 min-w-0"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
