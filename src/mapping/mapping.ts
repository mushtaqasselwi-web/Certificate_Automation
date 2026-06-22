// AI Field Mapping Engine — maps detected template fields to Excel columns
// using similarity scoring. NOT keyword matching: token normalization, 
// transliteration, and weighted fuzzy similarity.
//
// For the MVP this is an honest algorithmic implementation (no embedding model).
// The interface is designed so an embedding-based matcher can drop in later
// by implementing `MapStrategy`.

import type {
  FieldDefinition,
  FieldMappings,
  FieldMapping,
  SheetModel,
} from "../core/types";

export interface MapStrategy {
  score(fieldLabel: string, columnHeader: string): number;
}

// Normalize: lowercase, strip punctuation/diacritics, collapse spaces.
function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Token-based similarity: how many tokens overlap, weighted by Jaccard.
function jaccard(a: string, b: string): number {
  const ta = new Set(normalize(a).split(" ").filter(Boolean));
  const tb = new Set(normalize(b).split(" ").filter(Boolean));
  if (ta.size === 0 || tb.size === 0) return 0;
  let inter = 0;
  for (const x of ta) if (tb.has(x)) inter += 1;
  return inter / (ta.size + tb.size - inter);
}

// Substring containment bonus: "student name" in "full name of student".
function substring(a: string, b: string): number {
  const na = normalize(a);
  const nb = normalize(b);
  if (!na || !nb) return 0;
  if (na.includes(nb) || nb.includes(na)) return 0.85;
  return 0;
}

// Levenshtein ratio for short token pairs.
function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n === 0 ? 1 : 0;
  if (n === 0) return 0;
  const dp: number[] = new Array(n + 1);
  for (let j = 0; j <= n; j++) dp[j] = j;
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(
        dp[j] + 1,
        dp[j - 1] + 1,
        prev + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
      prev = tmp;
    }
  }
  return 1 - dp[n] / Math.max(m, n);
}

export class DefaultMapStrategy implements MapStrategy {
  score(fieldLabel: string, columnHeader: string): number {
    const j = jaccard(fieldLabel, columnHeader);
    const s = substring(fieldLabel, columnHeader);
    const l = levenshtein(
      normalize(fieldLabel).split(" ")[0] ?? "",
      normalize(columnHeader).split(" ")[0] ?? ""
    );
    return Math.max(j, s, l * 0.6);
  }
}

// Greedy 1:1 assignment maximizing total score (Hungarian-lite for small sets).
export function autoMapFields(
  fields: FieldDefinition[],
  sheet: SheetModel,
  strategy: MapStrategy = new DefaultMapStrategy()
): FieldMappings {
  const cols = sheet.headers;
  const scored: Array<{
    fieldId: string;
    col: string;
    score: number;
  }> = [];

  for (const f of fields) {
    for (const c of cols) {
      const score = strategy.score(f.label, c);
      if (score > 0.25) scored.push({ fieldId: f.id, col: c, score });
    }
  }
  scored.sort((a, b) => b.score - a.score);

  const usedFields = new Set<string>();
  const usedCols = new Set<string>();
  const mappings: FieldMapping[] = fields.map((f) => ({
    fieldId: f.id,
    excelColumn: null,
    confidence: 0,
    manual: false,
  }));

  for (const s of scored) {
    if (usedFields.has(s.fieldId) || usedCols.has(s.col)) continue;
    const mapping = mappings.find((m) => m.fieldId === s.fieldId);
    if (!mapping) continue;
    if (s.score <= (mapping.confidence ?? 0)) continue;
    mapping.excelColumn = s.col;
    mapping.confidence = s.score;
    usedFields.add(s.fieldId);
    usedCols.add(s.col);
  }

  return { mappings };
}

export function applyManualOverride(
  mappings: FieldMappings,
  fieldId: string,
  column: string | null
): FieldMappings {
  return {
    mappings: mappings.mappings.map((m) =>
      m.fieldId === fieldId
        ? { ...m, excelColumn: column, confidence: column ? 1 : 0, manual: true }
        : m
    ),
  };
}

export function resolveFieldValue(
  field: FieldDefinition,
  mapping: FieldMapping,
  row: Record<string, unknown>,
  emptyMode: "slash" | "blank" = "blank"
): string {
  if (!mapping.excelColumn) {
    return emptyMode === "slash" ? "/" : field.value || "";
  }
  const v = row[mapping.excelColumn];
  if (v === null || v === undefined || v === "") {
    return emptyMode === "slash" ? "/" : "";
  }
  return String(v);
}
