// Settings panel — number system, number-to-words, empty value handling,
// orientation, and save/load templates.

import { Save, FolderOpen, Trash2, Download, Upload } from "lucide-react";
import type { NumberSystem, NumberToWordsLang, Settings, TemplateModel } from "../core/types";
import { NUMERAL_SYSTEMS } from "../numbering/numbering";

interface SavedTemplateSummary {
  id: string;
  name: string;
  updated_at: string;
}

interface Props {
  settings: Settings;
  onSettings: (s: Settings) => void;
  orientation: "portrait" | "landscape";
  onOrientation: (o: "portrait" | "landscape") => void;
  template: TemplateModel | null;
  savedTemplates: SavedTemplateSummary[];
  onSaveTemplate: () => void;
  onLoadTemplate: (id: string) => void;
  onDeleteTemplate: (id: string) => void;
  onExportTemplate: () => void;
  onImportTemplate: (file: File) => void;
}

const WORDS_LANGS: { value: NumberToWordsLang; label: string }[] = [
  { value: "disabled", label: "Disabled" },
  { value: "en", label: "English" },
  { value: "ar", label: "العربية (Arabic)" },
  { value: "fr", label: "Français" },
  { value: "zh", label: "中文 (Chinese)" },
];

export function SettingsPanel({
  settings,
  onSettings,
  orientation,
  onOrientation,
  savedTemplates,
  onSaveTemplate,
  onLoadTemplate,
  onDeleteTemplate,
  onExportTemplate,
  onImportTemplate,
}: Props) {
  return (
    <div className="space-y-4 text-sm">
      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1">
          Number system
        </label>
        <select
          value={settings.numberSystem}
          onChange={(e) => onSettings({ ...settings, numberSystem: e.target.value as NumberSystem })}
          className="w-full text-sm border border-slate-300 rounded px-2 py-1.5 bg-white"
        >
          <option value="auto">Auto-detect</option>
          {NUMERAL_SYSTEMS.map((s) => (
            <option key={s.code} value={s.code}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1">
          Number-to-words language
        </label>
        <select
          value={settings.numberToWords.lang}
          onChange={(e) =>
            onSettings({
              ...settings,
              numberToWords: {
                enabled: e.target.value !== "disabled",
                lang: e.target.value as NumberToWordsLang,
              },
            })
          }
          className="w-full text-sm border border-slate-300 rounded px-2 py-1.5 bg-white"
        >
          {WORDS_LANGS.map((l) => (
            <option key={l.value} value={l.value}>
              {l.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1">
          Empty value handling
        </label>
        <select
          value={settings.emptyValueMode}
          onChange={(e) =>
            onSettings({ ...settings, emptyValueMode: e.target.value as "slash" | "blank" })
          }
          className="w-full text-sm border border-slate-300 rounded px-2 py-1.5 bg-white"
        >
          <option value="blank">Blank</option>
          <option value="slash">Slash ("/")</option>
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1">
          Page orientation
        </label>
        <select
          value={orientation}
          onChange={(e) => onOrientation(e.target.value as "portrait" | "landscape")}
          className="w-full text-sm border border-slate-300 rounded px-2 py-1.5 bg-white"
        >
          <option value="portrait">Portrait (A4)</option>
          <option value="landscape">Landscape (A4)</option>
        </select>
      </div>

      <div className="pt-2 border-t border-slate-200">
        <p className="text-xs font-medium text-slate-700 mb-2">Template repository</p>
        <div className="flex flex-wrap gap-1.5 mb-2">
          <button
            type="button"
            onClick={onSaveTemplate}
            className="flex-1 inline-flex items-center justify-center gap-1 text-xs bg-blue-600 text-white px-2 py-1.5 rounded hover:bg-blue-700"
          >
            <Save className="w-3 h-3" /> Save
          </button>
          <button
            type="button"
            onClick={onExportTemplate}
            className="inline-flex items-center justify-center gap-1 text-xs bg-slate-200 text-slate-700 px-2 py-1.5 rounded hover:bg-slate-300"
          >
            <Download className="w-3 h-3" />
          </button>
          <label className="inline-flex items-center justify-center gap-1 text-xs bg-slate-200 text-slate-700 px-2 py-1.5 rounded hover:bg-slate-300 cursor-pointer">
            <Upload className="w-3 h-3" />
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImportTemplate(f);
                e.target.value = "";
              }}
            />
          </label>
        </div>
        {savedTemplates.length === 0 ? (
          <p className="text-xs text-slate-500 italic">No saved templates yet</p>
        ) : (
          <div className="space-y-1 max-h-40 overflow-y-auto">
            {savedTemplates.map((t) => (
              <div
                key={t.id}
                className="flex items-center gap-2 text-xs bg-slate-50 rounded px-2 py-1.5"
              >
                <button
                  onClick={() => onLoadTemplate(t.id)}
                  className="text-slate-700 font-medium hover:text-blue-700 flex-1 text-left truncate"
                  title={t.name}
                >
                  <FolderOpen className="w-3 h-3 inline mr-1" />
                  {t.name}
                </button>
                <button
                  onClick={() => onDeleteTemplate(t.id)}
                  className="text-slate-400 hover:text-rose-600"
                  title="Delete template"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
