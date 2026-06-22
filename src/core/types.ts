// Shared domain models for the Smart Certificate pipeline.
// All engines emit/consume these types so the pipeline stays decoupled.

export interface BBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface WordModel {
  text: string;
  bbox: BBox;
  confidence: number;
  lineId?: string;
  paragraphId?: string;
}

export type OcrLanguage = string;

export interface OcrResult {
  words: WordModel[];
  language: OcrLanguage;
  width: number;
  height: number;
  confidence: number;
}

export interface LineModel {
  id: string;
  words: WordModel[];
  text: string;
  bbox: BBox;
  confidence: number;
}

export interface RegionModel {
  id: string;
  lines: LineModel[];
  text: string;
  bbox: BBox;
}

export interface SpatialGraphModel {
  lines: LineModel[];
  regions: RegionModel[];
  columns: LineModel[][];
  rows: LineModel[][];
}

export type FieldRole = "label" | "value" | "unknown";

export interface FieldDefinition {
  id: string;
  label: string;
  value: string;
  bbox: BBox;
  labelBBox?: BBox;
  valueBBox?: BBox;
  role: FieldRole;
  confidence: number;
  valueType?: "text" | "number" | "date" | "unknown";
}

export interface TemplateModel {
  id: string;
  name: string;
  imageWidth: number;
  imageHeight: number;
  fields: FieldDefinition[];
  language: OcrLanguage;
  createdAt: string;
  version: number;
}

export interface SheetModel {
  name: string;
  headers: string[];
  rows: Record<string, unknown>[];
}

export interface WorkbookModel {
  sheets: SheetModel[];
  activeSheet: string;
}

export type NumberSystem =
  | "auto"
  | "western"
  | "arabic-indic"
  | "eastern-arabic"
  | "persian"
  | "hindi"
  | "bengali"
  | "thai";

export type NumberToWordsLang = "ar" | "en" | "fr" | "zh" | "disabled";

export interface FieldMapping {
  fieldId: string;
  excelColumn: string | null;
  confidence: number;
  manual: boolean;
}

export interface FieldMappings {
  mappings: FieldMapping[];
}

export interface NumberToWordsSetting {
  enabled: boolean;
  lang: NumberToWordsLang;
}

export interface Settings {
  numberSystem: NumberSystem;
  numberToWords: NumberToWordsSetting;
  emptyValueMode: "slash" | "blank";
  fieldVisibility: Record<string, boolean>;
  fieldFormatting: Record<string, { prefix?: string; suffix?: string }>;
}

export interface ValidationIssue {
  fieldId: string;
  severity: "error" | "warning";
  message: string;
}

export interface ValidationReport {
  issues: ValidationIssue[];
  ok: boolean;
}

export interface RenderedField {
  fieldId: string;
  label: string;
  value: string;
  x: number;
  y: number;
  width: number;
  height: number;
  dir: "rtl" | "ltr" | "auto";
}

export interface RenderModel {
  fields: RenderedField[];
  width: number;
  height: number;
  language: OcrLanguage;
}

export interface FormattedNumberModel {
  original: string;
  western: string;
  formatted: string;
  system: Exclude<NumberSystem, "auto">;
  isRTL: boolean;
}
