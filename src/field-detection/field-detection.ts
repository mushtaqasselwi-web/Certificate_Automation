// Field Detection Engine — extracts label/value pairs from the spatial graph.
// NO hardcoded field names. Uses spatial proximity + punctuation cues.
//
// Heuristics (in priority order):
//  1. Label-value within same line separated by ":" or "—" or "="
//  2. Label on one line, value on the line directly below it (same column)
//  3. Label on the left, value on the right in the same row (multi-column row)
//  4. Standalone text becomes an unparsed field the user can re-label later.

import type {
  FieldDefinition,
  LineModel,
  OcrResult,
  SpatialGraphModel,
} from "../core/types";
import { center, hGap, height, uid, vGap, width } from "../core/geometry";

// Common label separators across languages/scripts.
const SEPARATORS = [":", "：", "—", "–", "-", "="];

function splitLabelValue(text: string): { label: string; value: string } | null {
  for (const sep of SEPARATORS) {
    const idx = text.indexOf(sep);
    if (idx > 0 && idx < text.length - 1) {
      const label = text.slice(0, idx).trim();
      const value = text.slice(idx + sep.length).trim();
      if (label.length >= 2 && value.length >= 1) {
        return { label, value };
      }
    }
  }
  return null;
}

function isLikelyNumber(s: string): boolean {
  return /[0-9\u0660-\u0669\u06F0-\u06F9]/.test(s.replace(/\s/g, ""));
}

function detectValueType(value: string): "number" | "date" | "text" {
  const v = value.trim();
  if (/^[०-९۰-۹٠-٩0-9\s.,\-/]+$/.test(v) && isLikelyNumber(v)) {
    return "number";
  }
  if (/(19|20)\d{2}/.test(v) || /[\d]{1,2}[\/\-.][\d]{1,2}[\/\-.][\d]{2,4}/.test(v)) {
    return "date";
  }
  return "text";
}

// Heuristic 1: same-line split.
function detectSameLineFields(lines: LineModel[]): FieldDefinition[] {
  const out: FieldDefinition[] = [];
  for (const line of lines) {
    const split = splitLabelValue(line.text);
    if (!split) continue;
    out.push({
      id: uid("field"),
      label: split.label,
      value: split.value,
      bbox: line.bbox,
      labelBBox: line.bbox,
      role: "label",
      confidence: 0.7 + Math.min(0.25, line.confidence / 400),
      valueType: detectValueType(split.value),
    });
  }
  return out;
}

// Heuristic 2: label line + value line directly below (same column).
function detectStackedFields(lines: LineModel[]): FieldDefinition[] {
  const out: FieldDefinition[] = [];
  const used = new Set<string>();
  const sorted = [...lines].sort((a, b) => a.bbox.y0 - b.bbox.y0);
  for (let i = 0; i < sorted.length - 1; i++) {
    const cur = sorted[i];
    const next = sorted[i + 1];
    if (used.has(cur.id) || used.has(next.id)) continue;
    // must NOT itself contain separator (would already be detected).
    if (splitLabelValue(cur.text)) continue;
    const vg = vGap(cur.bbox, next.bbox);
    if (vg < 0 || vg > height(cur.bbox) * 2.5) continue;
    // same column?
    const cx1 = center(cur.bbox).x;
    const cx2 = center(next.bbox).x;
    const w = Math.max(width(cur.bbox), width(next.bbox));
    if (Math.abs(cx1 - cx2) > w * 0.5) continue;
    // label is typically shorter than value, or value begins with separator.
    if (cur.text.length > next.text.length * 2) continue;
    out.push({
      id: uid("field"),
      label: cur.text,
      value: next.text,
      bbox: cur.bbox,
      labelBBox: cur.bbox,
      valueBBox: next.bbox,
      role: "label",
      confidence: 0.55,
      valueType: detectValueType(next.text),
    });
    used.add(cur.id);
    used.add(next.id);
  }
  return out;
}

// Heuristic 3: side-by-side label/value within a row (multi-column layout).
function detectRowFields(rows: LineModel[][]): FieldDefinition[] {
  const out: FieldDefinition[] = [];
  for (const row of rows) {
    if (row.length !== 2) continue;
    const [a, b] = row;
    if (splitLabelValue(a.text) || splitLabelValue(b.text)) continue;
    // left side is the label if it's short and the right side is longer.
    if (a.text.length <= 40 && b.text.length > 0) {
      const hg = hGap(a.bbox, b.bbox);
      if (hg <= width(a.bbox) * 1.5) {
        out.push({
          id: uid("field"),
          label: a.text,
          value: b.text,
          bbox: a.bbox,
          labelBBox: a.bbox,
          valueBBox: b.bbox,
          role: "label",
          confidence: 0.5,
          valueType: detectValueType(b.text),
        });
      }
    }
  }
  return out;
}

// Heuristic 4: standalone lines become editable fields with empty value.
function detectStandaloneFields(
  lines: LineModel[],
  used: Set<string>
): FieldDefinition[] {
  const out: FieldDefinition[] = [];
  for (const line of lines) {
    if (used.has(line.id)) continue;
    if (line.text.trim().length < 2) continue;
    out.push({
      id: uid("field"),
      label: line.text,
      value: "",
      bbox: line.bbox,
      labelBBox: line.bbox,
      role: "unknown",
      confidence: 0.3,
      valueType: "unknown",
    });
  }
  return out;
}

export function detectFields(
  _ocr: OcrResult,
  spatial: SpatialGraphModel
): FieldDefinition[] {
  const sameLine = detectSameLineFields(spatial.lines);
  const usedIds = new Set<string>();
  for (const f of sameLine) {
    if (f.labelBBox) {
      const lineCt = center(f.labelBBox);
      const nearest = spatial.lines.find(
        (l) => Math.abs(center(l.bbox).y - lineCt.y) < 2
      );
      if (nearest) usedIds.add(nearest.id);
    }
  }
  const stacked = detectStackedFields(spatial.lines.filter((l) => !usedIds.has(l.id)));
  for (const f of stacked) {
    if (f.labelBBox) {
      const y = center(f.labelBBox).y;
      const nearest = spatial.lines.find((l) => Math.abs(center(l.bbox).y - y) < 2);
      if (nearest) usedIds.add(nearest.id);
    }
    if (f.valueBBox) {
      const y = center(f.valueBBox).y;
      const nearest = spatial.lines.find((l) => Math.abs(center(l.bbox).y - y) < 2);
      if (nearest) usedIds.add(nearest.id);
    }
  }
  const rowFields = detectRowFields(spatial.rows);
  const standalone = detectStandaloneFields(spatial.lines, usedIds);

  const all = [...sameLine, ...stacked, ...rowFields, ...standalone];
  // sort by reading order (top-to-bottom, left-to-right).
  all.sort((a, b) => {
    const y0 = a.labelBBox ? a.labelBBox.y0 : a.bbox.y0;
    const y1 = b.labelBBox ? b.labelBBox.y0 : b.bbox.y0;
    if (Math.abs(y0 - y1) > height(a.bbox)) return y0 - y1;
    const x0 = a.labelBBox ? a.labelBBox.x0 : a.bbox.x0;
    const x1 = b.labelBBox ? b.labelBBox.x0 : b.bbox.x0;
    return x0 - x1;
  });
  return all;
}
