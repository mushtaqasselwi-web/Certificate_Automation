// File upload drop zone — supports drag-and-drop + click.

import { useRef, useState, type ReactNode } from "react";
import { Upload, FileIcon } from "lucide-react";

interface Props {
  label: string;
  accept: string;
  hint?: string;
  icon?: ReactNode;
  disabled?: boolean;
  onFile: (file: File) => void;
  fileName?: string;
}

export function FileUpload({ label, accept, hint, icon, disabled, onFile, fileName }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const handle = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    onFile(file);
  };

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (disabled) return;
          handle(e.dataTransfer.files);
        }}
        className={`relative w-full rounded-lg border-2 border-dashed p-5 text-center transition-colors cursor-pointer ${
          disabled
            ? "border-slate-200 bg-slate-50 cursor-not-allowed"
            : dragOver
            ? "border-blue-500 bg-blue-50"
            : "border-slate-300 bg-slate-50 hover:border-blue-400 hover:bg-blue-50/50"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          disabled={disabled}
          onChange={(e) => handle(e.target.files)}
        />
        <div className="flex flex-col items-center gap-2">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center text-slate-500 ${disabled ? "" : "bg-white"}`}>
            {fileName ? <FileIcon className="w-5 h-5" /> : icon ?? <Upload className="w-5 h-5" />}
          </div>
          <p className="text-sm font-medium text-slate-700">{label}</p>
          {fileName && <p className="text-xs text-emerald-700 font-medium truncate max-w-full">{fileName}</p>}
          {hint && !fileName && <p className="text-xs text-slate-500">{hint}</p>}
        </div>
      </div>
    </div>
  );
}
