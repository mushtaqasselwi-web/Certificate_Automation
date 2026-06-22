// Spatial Analysis Engine — reconstructs lines, columns, rows, and regions
// from raw OCR word boxes. Pure function, no I/O.

import type { LineModel, OcrResult, RegionModel, SpatialGraphModel, WordModel } from "../core/types";
import { center, height, uid, union, vGap, vOverlap, width } from "../core/geometry";

const LINE_V_TOLERANCE_FACTOR = 0.6; // times median word height
const PARAGRAPH_GAP_FACTOR = 2.2; // times line height
const COL_TOLERANCE_FACTOR = 0.5;

// 1. Group words into lines: words whose vertical centers are within
//    `tol` of each other (and horizontally adjacent) belong together.
export function groupWordsIntoLines(words: WordModel[]): LineModel[] {
  if (words.length === 0) return [];
  const heights = words.map((w) => height(w.bbox)).sort((a, b) => a - b);
  const medianH = heights[Math.floor(heights.length / 2)] || 10;
  const tol = medianH * LINE_V_TOLERANCE_FACTOR;

  const sorted = [...words].sort((a, b) => {
    const ay = (a.bbox.y0 + a.bbox.y1) / 2;
    const by = (b.bbox.y0 + b.bbox.y1) / 2;
    if (Math.abs(ay - by) <= tol) return a.bbox.x0 - b.bbox.x0;
    return ay - by;
  });

  const lines: WordModel[][] = [];
  for (const w of sorted) {
    const existing = lines[lines.length - 1];
    if (existing) {
      const candLineH = height(union(...existing.map((x) => x.bbox)));
      const last = existing[existing.length - 1];
      const vDist = Math.abs(
        center(w.bbox).y - center(last.bbox).y
      );
      if (vDist <= Math.max(tol, candLineH * 0.55)) {
        existing.push(w);
        continue;
      }
    }
    lines.push([w]);
  }

  const lineModels: LineModel[] = lines.map((ws, idx) => {
    const bbox = union(...ws.map((w) => w.bbox));
    const text = ws.map((w) => w.text).join(" ");
    const lineId = uid(`line_${idx}`);
    const lineWords: WordModel[] = ws.map((w) => ({ ...w, lineId }));
    const avgConf =
      lineWords.reduce((s, w) => s + w.confidence, 0) / lineWords.length;
    return { id: lineId, words: lineWords, text, bbox, confidence: avgConf };
  });

  return lineModels;
}

// 2. Group adjacent lines into paragraphs/regions by vertical proximity
//    and horizontal alignment.
export function groupLinesIntoRegions(lines: LineModel[]): RegionModel[] {
  if (lines.length === 0) return [];
  const sorted = [...lines].sort((a, b) => a.bbox.y0 - b.bbox.y0);
  const regions: LineModel[][] = [];
  for (const line of sorted) {
    const last = regions[regions.length - 1];
    if (last && last.length > 0) {
      const prev = last[last.length - 1];
      const gap = vGap(prev.bbox, line.bbox);
      const lh = Math.max(height(prev.bbox), height(line.bbox));
      // horizontal overlap test: same visual column?
      if (gap <= lh * PARAGRAPH_GAP_FACTOR) {
        last.push(line);
        continue;
      }
    }
    regions.push([line]);
  }
  return regions.map((ls, i) => {
    const bbox = union(...ls.map((l) => l.bbox));
    return {
      id: uid(`region_${i}`),
      lines: ls,
      text: ls.map((l) => l.text).join("\n"),
      bbox,
    };
  });
}

// 3. Detect columns: lines whose x-ranges largely overlap form a column.
export function detectColumns(lines: LineModel[]): LineModel[][] {
  const cols: LineModel[][] = [];
  const sortedX = [...lines].sort((a, b) => a.bbox.x0 - b.bbox.x0);
  for (const line of sortedX) {
    let placed = false;
    const lh = width(line.bbox);
    for (const col of cols) {
      const rep = col[0];
      if (Math.abs(rep.bbox.x0 - line.bbox.x0) <= lh * COL_TOLERANCE_FACTOR) {
        col.push(line);
        placed = true;
        break;
      }
    }
    if (!placed) cols.push([line]);
  }
  return cols;
}

// 4. Detect rows: lines whose y-ranges largely overlap.
export function detectRows(lines: LineModel[]): LineModel[][] {
  if (lines.length === 0) return [];
  const sorted = [...lines].sort((a, b) => a.bbox.y0 - b.bbox.y0);
  const rows: LineModel[][] = [];
  for (const line of sorted) {
    const last = rows[rows.length - 1];
    if (last && vOverlap(last[0].bbox, line.bbox)) {
      last.push(line);
    } else {
      rows.push([line]);
    }
  }
  // sort each row by x
  return rows.map((r) => r.sort((a, b) => a.bbox.x0 - b.bbox.x0));
}

export function buildSpatialGraph(ocr: OcrResult): SpatialGraphModel {
  const lines = groupWordsIntoLines(ocr.words);
  const regions = groupLinesIntoRegions(lines);
  const columns = detectColumns(lines);
  const rows = detectRows(lines);
  return { lines, regions, columns, rows };
}
