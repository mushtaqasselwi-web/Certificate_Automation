// Top-level pipeline orchestration state + effects.

import { useCallback, useMemo, useState } from "react";
import type {
  FieldDefinition,
  FieldMappings,
  OcrResult,
  Settings,
  SheetModel,
  SpatialGraphModel,
  TemplateModel,
  ValidationReport,
  WorkbookModel,
} from "./types";
import { runOcr, type OcrProgress } from "../ocr/ocr";
import { buildSpatialGraph } from "../spatial/spatial";
import { detectFields } from "../field-detection/field-detection";
import { readWorkbook } from "../excel/excel";
import { autoMapFields, applyManualOverride } from "../mapping/mapping";
import { defaultSettings, reconcileSettingsWithFields } from "../settings/settings";
import { renderCertificate } from "../rendering/rendering";
import { validate } from "../validation/validation";
import { uid } from "./geometry";

export interface AppState {
  // Inputs
  imageUrl: string | null;
  excelName: string;
  workbook: WorkbookModel | null;
  // OCR + detection
  ocrProgress: OcrProgress | null;
  ocrResult: OcrResult | null;
  spatial: SpatialGraphModel | null;
  fields: FieldDefinition[];
  template: TemplateModel | null;
  // Excel + mapping
  mappings: FieldMappings;
  settings: Settings;
  // Navigation
  sheetName: string;
  rowIndex: number;
  orientation: "portrait" | "landscape";
  // Status
  error: string | null;
  status: "idle" | "ocr" | "spatial" | "fields" | "excel" | "mapping" | "ready";
}

export function createInitialState(): AppState {
  return {
    imageUrl: null,
    excelName: "",
    workbook: null,
    ocrProgress: null,
    ocrResult: null,
    spatial: null,
    fields: [],
    template: null,
    mappings: { mappings: [] },
    settings: defaultSettings([]),
    sheetName: "",
    rowIndex: 0,
    orientation: "portrait",
    error: null,
    status: "idle",
  };
}

// Run the OCR + spatial + field-detection portion of the pipeline.
export async function runImagePipeline(
  image: File,
  languages: string[],
  setState: (updater: (s: AppState) => AppState) => void
): Promise<void> {
  setState((s) => ({ ...s, status: "ocr", error: null, ocrProgress: null }));
  try {
    const url = URL.createObjectURL(image);
    const ocr = await runOcr(url, {
      languages,
      onProgress: (p) => setState((s) => ({ ...s, ocrProgress: p })),
    });
    setState((s) => ({ ...s, imageUrl: url, ocrResult: ocr, status: "spatial" }));
    const spatial = buildSpatialGraph(ocr);
    const fields = detectFields(ocr, spatial);
    const template: TemplateModel = {
      id: uid("tpl"),
      name: image.name.replace(/\.[^.]+$/, "") || "Template",
      imageWidth: ocr.width,
      imageHeight: ocr.height,
      fields,
      language: ocr.language,
      createdAt: new Date().toISOString(),
      version: 1,
    };
    setState((s) => ({
      ...s,
      spatial,
      fields,
      template,
      settings: reconcileSettingsWithFields(s.settings, fields),
      status: "ready",
    }));
  } catch (e) {
    setState((s) => ({ ...s, status: "idle", error: (e as Error).message }));
  }
}

// Run the Excel portion of the pipeline (and re-run mapping).
export async function runExcelPipeline(
  file: File,
  template: TemplateModel | null,
  setState: (updater: (s: AppState) => AppState) => void
): Promise<void> {
  setState((s) => ({ ...s, status: "excel", error: null }));
  try {
    const { workbook } = await readWorkbook(file);
    const sheetName = workbook.activeSheet || workbook.sheets[0]?.name || "";
    setState((s) => ({ ...s, workbook, excelName: file.name, sheetName }));
    if (template) {
      runMapping(template, workbook, sheetName, setState);
    }
  } catch (e) {
    setState((s) => ({ ...s, status: "idle", error: (e as Error).message }));
  }
}

export function runMapping(
  template: TemplateModel,
  workbook: WorkbookModel,
  sheetName: string,
  setState: (updater: (s: AppState) => AppState) => void
): void {
  setState((s) => ({ ...s, status: "mapping" }));
  const sheet = workbook.sheets.find((x) => x.name === sheetName) ?? workbook.sheets[0];
  if (!sheet) {
    setState((s) => ({ ...s, status: "ready", mappings: { mappings: [] } }));
    return;
  }
  const mappings = autoMapFields(template.fields as FieldDefinition[], sheet as unknown as SheetModel);
  setState((s) => ({ ...s, mappings, status: "ready" }));
}

// Re-render the current certificate row.
export function useRenderedCertificate(state: AppState) {
  return useMemo(() => {
    if (!state.template || !state.workbook) return null;
    const sheet = state.workbook.sheets.find((s) => s.name === state.sheetName) ?? state.workbook.sheets[0];
    if (!sheet) return null;
    const row = sheet.rows[state.rowIndex] ?? {};
    return renderCertificate({
      templateWidth: state.template.imageWidth,
      templateHeight: state.template.imageHeight,
      fields: state.template.fields as FieldDefinition[],
      mappings: state.mappings,
      row,
      settings: state.settings,
      language: state.template.language,
      orientation: state.orientation,
    });
  }, [state]);
}

export function useValidationReport(state: AppState): ValidationReport | null {
  const rendered = useRenderedCertificate(state);
  return useMemo(() => {
    if (!state.template || !state.workbook || !rendered) return null;
    const sheet = state.workbook.sheets.find((s) => s.name === state.sheetName) ?? state.workbook.sheets[0];
    if (!sheet) return null;
    const row = sheet.rows[state.rowIndex] ?? {};
    return validate(state.template.fields as FieldDefinition[], state.mappings, rendered, row);
  }, [state, rendered]);
}

// Manual override of a field mapping.
export function overrideMapping(
  setState: (updater: (s: AppState) => AppState) => void,
  state: AppState,
  fieldId: string,
  column: string | null
) {
  const mappings = applyManualOverride(state.mappings, fieldId, column);
  setState((s) => ({ ...s, mappings }));
}

export function usePipeline() {
  const [state, setState] = useState<AppState>(createInitialState);
  const set = useCallback((updater: (s: AppState) => AppState) => setState(updater), []);
  return { state, setState: set };
}
