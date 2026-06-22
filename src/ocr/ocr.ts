// OCR Engine — extracts words + bounding boxes from certificate images
// using tesseract.js. Language auto-detected based on user selection.

import Tesseract from "tesseract.js";
import type { OcrResult, WordModel } from "../core/types";

export interface OcrProgress {
  phase: "loading" | "recognizing" | "done";
  progress: number; // 0..1
}

export interface OcrOptions {
  languages: string[]; // e.g. ["eng"], ["ara"], ["eng+ara"]
  onProgress?: (p: OcrProgress) => void;
}

export async function runOcr(
  image: File | Blob | string,
  opts: OcrOptions
): Promise<OcrResult> {
  const lang = opts.languages.join("+");
  const { data } = await Tesseract.recognize(image, lang, {
    logger: (m: { status: string; progress: number }) => {
      if (!opts.onProgress) return;
      const phase =
        m.status === "recognizing text" ? "recognizing" : "loading";
      opts.onProgress({ phase, progress: m.progress ?? 0 });
    },
  });

  const words: WordModel[] = [];
  let imgW = 0;
  let imgH = 0;
  let totalConf = 0;
  let confCount = 0;

  // tesseract.js v5 exposes words block on data.words in some builds;
  // symbols are more reliably available. Prefer line/word-level boxes.
  const blocks = (data as unknown as {
    blocks?: Array<{
      paragraphs?: Array<{
        lines?: Array<{
          words?: Array<{
            text: string;
            bbox: { x0: number; y0: number; x1: number; y1: number };
            confidence: number;
          }>;
          bbox: { x0: number; y0: number; x1: number; y1: number };
        }>;
      }>;
      bbox: { x0: number; y0: number; x1: number; y1: number };
    }>;
    image?: { width?: number; height?: number } | null;
    confidence: number;
  });

  if (blocks.image?.width) imgW = blocks.image.width;
  if (blocks.image?.height) imgH = blocks.image.height;

  const bs = blocks.blocks ?? [];
  if (imgW === 0 && bs.length > 0) {
    imgW = Math.max(...bs.map((b) => b.bbox.x1));
  }
  if (imgH === 0 && bs.length > 0) {
    imgH = Math.max(...bs.map((b) => b.bbox.y1));
  }

  for (const block of bs) {
    for (const para of block.paragraphs ?? []) {
      for (const line of para.lines ?? []) {
        for (const w of line.words ?? []) {
          const text = (w.text ?? "").trim();
          if (!text) continue;
          words.push({
            text,
            bbox: w.bbox,
            confidence: w.confidence,
            lineId: undefined,
          });
          totalConf += w.confidence;
          confCount += 1;
        }
      }
    }
  }

  return {
    words,
    language: lang,
    width: imgW,
    height: imgH,
    confidence: confCount ? totalConf / confCount : 0,
  };
}

// Lightweight heuristic language guess from script ranges without
// requiring extra network calls. Used as a UI hint only.
export function detectScript(text: string):
  | "latin"
  | "arabic"
  | "cyrillic"
  | "cjk"
  | "mixed" {
  const arabic = /[\u0600-\u06FF\u0750-\u077F]/.test(text);
  const cyrillic = /[\u0400-\u04FF]/.test(text);
  const cjk = /[\u4E00-\u9FFF]/.test(text);
  const latin = /[A-Za-z]/.test(text);
  const flags = [arabic, cyrillic, cjk, latin].filter(Boolean).length;
  if (flags > 1) return "mixed";
  if (arabic) return "arabic";
  if (cyrillic) return "cyrillic";
  if (cjk) return "cjk";
  return "latin";
}

export const SUPPORTED_OCR_LANGUAGES: { code: string; label: string }[] = [
  { code: "eng", label: "English" },
  { code: "ara", label: "العربية (Arabic)" },
  { code: "fra", label: "Français" },
  { code: "chi_sim", label: "中文 (Simplified)" },
  { code: "chi_tra", label: "中文 (Traditional)" },
  { code: "rus", label: "Русский" },
  { code: "hin", label: "हिन्दी (Hindi)" },
  { code: "ben", label: "বাংলা (Bengali)" },
  { code: "fas", label: "فارسی (Persian)" },
  { code: "tha", label: "ภาษาไทย (Thai)" },
];
