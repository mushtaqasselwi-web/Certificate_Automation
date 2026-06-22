// Rendering Engine — produces renderable field positions for a certificate.
// Scales field bounding boxes from the OCR image coordinate space to a
// target page (A4) while preserving relative positions.

import type {
  FieldDefinition,
  FieldMappings,
  FieldMapping,
  RenderModel,
  RenderedField,
  Settings,
} from "../core/types";
import { convertDigitsInString, spellDigits } from "../numbering/numbering";

const A4_PORTRAIT_W_MM = 210;
const A4_PORTRAIT_H_MM = 297;
const A4_LANDSCAPE_W_MM = 297;
const A4_LANDSCAPE_H_MM = 210;

const MM_PER_PX = 0.264583333; // 96 dpi
const MM_TO_PX = 1 / MM_PER_PX;

export interface RenderContext {
  templateWidth: number; // image px
  templateHeight: number; // image px
  fields: FieldDefinition[];
  mappings: FieldMappings;
  row: Record<string, unknown>;
  settings: Settings;
  language: string;
  orientation: "portrait" | "landscape";
}

function isRTL(text: string): boolean {
  return /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F]/.test(text);
}

function resolveValue(
  field: FieldDefinition,
  mapping: FieldMapping,
  ctx: RenderContext
): { value: string; dir: "rtl" | "ltr" | "auto" } {
  if (!mapping.excelColumn) {
    const v = ctx.settings.emptyValueMode === "slash" ? "/" : field.value || "";
    return { value: v, dir: isRTL(field.label) ? "rtl" : "ltr" };
  }
  const raw = ctx.row[mapping.excelColumn];
  let value: string;
  if (raw === null || raw === undefined || raw === "") {
    value = ctx.settings.emptyValueMode === "slash" ? "/" : "";
  } else {
    value = String(raw);
  }
  // Apply numbering conversion.
  value = convertDigitsInString(value, ctx.settings.numberSystem, value);
  // Apply number-to-words if enabled.
  if (ctx.settings.numberToWords.enabled) {
    value = spellDigits(value, ctx.settings.numberToWords.lang);
  }
  // Per-field formatting.
  const fmt = ctx.settings.fieldFormatting[field.id];
  if (fmt) {
    if (fmt.prefix) value = fmt.prefix + value;
    if (fmt.suffix) value = value + fmt.suffix;
  }
  const dir = isRTL(value) ? "rtl" : "ltr";
  return { value, dir };
}

export function renderCertificate(ctx: RenderContext): RenderModel {
  const pageWmm =
    ctx.orientation === "portrait" ? A4_PORTRAIT_W_MM : A4_LANDSCAPE_W_MM;
  const pageHmm =
    ctx.orientation === "portrait" ? A4_PORTRAIT_H_MM : A4_LANDSCAPE_H_MM;

  // Render at 96dpi target.
  const targetWpx = pageWmm * MM_TO_PX;
  const targetHpx = pageHmm * MM_TO_PX;

  const sx = targetWpx / (ctx.templateWidth || 1);
  const sy = targetHpx / (ctx.templateHeight || 1);
  const s = Math.min(sx, sy); // uniform scale to preserve aspect.

  const offsetX = (targetWpx - ctx.templateWidth * s) / 2;
  const offsetY = (targetHpx - ctx.templateHeight * s) / 2;

  const fields: RenderedField[] = [];
  for (const field of ctx.fields) {
    if (ctx.settings.fieldVisibility[field.id] === false) continue;
    const mapping = ctx.mappings.mappings.find(
      (m) => m.fieldId === field.id
    );
    if (!mapping) continue;
    const resolved = resolveValue(field, mapping, ctx);

    const bbox = field.valueBBox ?? field.labelBBox ?? field.bbox;
    const x = offsetX + bbox.x0 * s;
    const y = offsetY + bbox.y0 * s;
    const w = (bbox.x1 - bbox.x0) * s;
    const h = (bbox.y1 - bbox.y0) * s;

    fields.push({
      fieldId: field.id,
      label: field.label,
      value: resolved.value,
      x,
      y,
      width: w,
      height: h,
      dir: resolved.dir,
    });
  }

  return {
    fields,
    width: targetWpx,
    height: targetHpx,
    language: ctx.language,
  };
}

export const A4_DIMENSIONS = {
  portrait: { w: A4_PORTRAIT_W_MM, h: A4_PORTRAIT_H_MM },
  landscape: { w: A4_LANDSCAPE_W_MM, h: A4_LANDSCAPE_H_MM },
};
