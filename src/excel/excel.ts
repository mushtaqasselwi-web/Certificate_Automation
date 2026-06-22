// Excel Engine — reads XLSX/XLS/CSV files using SheetJS.
// Supports multiple sheets, header detection, and row normalization.

import * as XLSX from "xlsx";
import type { SheetModel, WorkbookModel } from "../core/types";

export interface ParsedWorkbook {
  workbook: WorkbookModel;
}

// Read a workbook from a File/Blob.
export async function readWorkbook(file: File | Blob): Promise<ParsedWorkbook> {
  const arrayBuffer = await file.arrayBuffer();
  const wb = XLSX.read(arrayBuffer, { type: "array", cellDates: true });
  const sheets: SheetModel[] = wb.SheetNames.map((name) => {
    const ws = wb.Sheets[name];
    return parseSheet(ws);
  });
  const activeSheet = wb.SheetNames[0] ?? "";
  return { workbook: { sheets, activeSheet } };
}

function parseSheet(ws: XLSX.WorkSheet): SheetModel {
  const arr: unknown[][] = XLSX.utils.sheet_to_json(ws, {
    header: 1,
    raw: true,
    defval: "",
  });
  if (arr.length === 0) {
    return { name: "", headers: [], rows: [] };
  }
  // find header row: first row where most cells are non-empty strings.
  let headerIdx = 0;
  let bestScore = -1;
  for (let i = 0; i < Math.min(10, arr.length); i++) {
    const row = arr[i] ?? [];
    const score = row.filter(
      (c) => typeof c === "string" && c.trim().length > 0
    ).length;
    if (score > bestScore) {
      bestScore = score;
      headerIdx = i;
    }
  }
  const headersRaw = (arr[headerIdx] ?? []) as unknown[];
  const headers = headersRaw.map((h, i) => {
    if (h === null || h === undefined || h === "") return `column_${i + 1}`;
    return String(h).trim();
  });
  // ensure uniqueness
  const seen = new Map<string, number>();
  const uniqueHeaders = headers.map((h) => {
    const n = (seen.get(h) ?? 0) + 1;
    seen.set(h, n);
    return n > 1 ? `${h}_${n}` : h;
  });

  const rows: Record<string, unknown>[] = [];
  for (let i = headerIdx + 1; i < arr.length; i++) {
    const row = (arr[i] ?? []) as unknown[];
    if (row.every((c) => c === null || c === undefined || c === "")) continue;
    const obj: Record<string, unknown> = {};
    uniqueHeaders.forEach((h, colIdx) => {
      let val = row[colIdx];
      if (val instanceof Date) {
        val = val.toISOString().slice(0, 10);
      }
      obj[h] = val ?? "";
    });
    rows.push(obj);
  }
  return { name: "", headers: uniqueHeaders, rows };
}

export function setSheetName(sheet: SheetModel, name: string): SheetModel {
  return { ...sheet, name };
}
