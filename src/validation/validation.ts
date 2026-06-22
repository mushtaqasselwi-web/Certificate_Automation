// Validation Engine — checks a rendered certificate for common issues.
// Missing values, type mismatches, duplicates, and empty required fields.

import type {
  FieldDefinition,
  FieldMappings,
  RenderModel,
  ValidationIssue,
  ValidationReport,
} from "../core/types";

import { toWesternDigits } from "../numbering/numbering";

export function validate(
  fields: FieldDefinition[],
  mappings: FieldMappings,
  render: RenderModel,
  row: Record<string, unknown>
): ValidationReport {
  const issues: ValidationIssue[] = [];
  const seenValues = new Map<string, string>();

  for (const field of fields) {
    const mapping = mappings.mappings.find((m) => m.fieldId === field.id);
    const rendered = render.fields.find((f) => f.fieldId === field.id);
    if (!rendered) continue;

    // Missing value.
    if (rendered.value.trim() === "" || rendered.value === "/") {
      issues.push({
        fieldId: field.id,
        severity: "warning",
        message: `Field "${field.label}" has no value (row data empty)`,
      });
    }

    // Type mismatch: declared number but value contains non-numeric chars.
    if (field.valueType === "number") {
      const westernized = toWesternDigits(rendered.value).replace(/[^\d.\-]/g, "");
      if (westernized.length > 0 && !/^-?\d+(\.\d+)?$/.test(westernized)) {
        const lookup = mapping?.excelColumn;
        const raw = lookup ? row[lookup] : undefined;
        const rawStr = raw === undefined || raw === "" ? "(empty)" : String(raw);
        issues.push({
          fieldId: field.id,
          severity: "warning",
          message: `Field "${field.label}" expected a number, got "${rawStr}"`,
        });
      }
    }

    // Duplicate detection for number-typed fields.
    const key = field.valueType ?? "text";
    const dedupeKey = `${key}:${rendered.value.trim()}`;
    if (rendered.value.trim() && rendered.value.trim() !== "/") {
      const seen = seenValues.get(dedupeKey);
      if (seen) {
        issues.push({
          fieldId: field.id,
          severity: "warning",
          message: `Field "${field.label}" duplicates value "${rendered.value}" (also in "${seen}")`,
        });
      } else {
        seenValues.set(dedupeKey, field.label);
      }
    }
  }

  return {
    issues,
    ok: issues.every((i) => i.severity !== "error"),
  };
}
