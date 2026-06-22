// Image + OCR panel.

import { useState } from "react";
import { ImageIcon } from "lucide-react";
import { FileUpload } from "./FileUpload";
import { SUPPORTED_OCR_LANGUAGES } from "../ocr/ocr";
import type { OcrProgress } from "../ocr/ocr";
import type { OcrResult, TemplateModel } from "../core/types";

interface Props {
  onFile: (file: File) => void;
  imageUrl: string | null;
  progress: OcrProgress | null;
  ocrResult: OcrResult | null;
  template: TemplateModel | null;
  busy: boolean;
  error?: string | null;
  languages: string[];
  onLanguagesChange: (langs: string[]) => void;
}

export function ImagePanel({
  onFile,
  imageUrl,
  progress,
  ocrResult,
  template,
  busy,
  error,
  languages,
  onLanguagesChange,
}: Props) {
  const [showLangPicker, setShowLangPicker] = useState(false);

  const toggleLang = (code: string) => {
    if (languages.includes(code)) {
      onLanguagesChange(languages.filter((l) => l !== code));
    } else {
      onLanguagesChange([...languages, code]);
    }
  };

  return (
    <div className="space-y-3">
      <FileUpload
        label={imageUrl ? "Replace image" : "Upload certificate image"}
        accept="image/*"
        hint="PNG, JPG, or WebP"
        icon={<ImageIcon className="w-5 h-5" />}
        disabled={busy}
        fileName={template?.name ? `${template.name} (${template.fields.length} fields)` : undefined}
        onFile={onFile}
      />

      <div>
        <button
          type="button"
          onClick={() => setShowLangPicker((v) => !v)}
          className="text-xs text-blue-700 font-medium hover:underline"
        >
          {showLangPicker ? "Hide" : "Choose"} OCR languages ({languages.length})
        </button>
        {showLangPicker && (
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {SUPPORTED_OCR_LANGUAGES.map((l) => (
              <label
                key={l.code}
                className="flex items-center gap-1.5 text-xs text-slate-700"
              >
                <input
                  type="checkbox"
                  checked={languages.includes(l.code)}
                  onChange={() => toggleLang(l.code)}
                  className="rounded border-slate-300"
                />
                <span>{l.label}</span>
              </label>
            ))}
          </div>
        )}
      </div>

      {progress && busy && (
        <div className="text-xs text-slate-600">
          <div className="flex items-center justify-between mb-1">
            <span className="capitalize">{progress.phase}...</span>
            <span>{Math.round(progress.progress * 100)}%</span>
          </div>
          <div className="h-1.5 bg-slate-200 rounded overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-all"
              style={{ width: `${progress.progress * 100}%` }}
            />
          </div>
        </div>
      )}

      {ocrResult && !busy && (
        <div className="text-xs text-emerald-700 bg-emerald-50 rounded p-2">
          OCR done: {ocrResult.words.length} words · {template?.fields.length ?? 0} fields detected ·
          confidence {Math.round(ocrResult.confidence)}%
        </div>
      )}

      {error && (
        <div className="text-xs text-rose-700 bg-rose-50 rounded p-2">
          {error}
        </div>
      )}
    </div>
  );
}
