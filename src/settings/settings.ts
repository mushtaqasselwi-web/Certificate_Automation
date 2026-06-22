// Settings Engine — default settings + helpers to update.

import type { Settings, FieldDefinition } from "../core/types";

export function defaultSettings(fields: FieldDefinition[] = []): Settings {
  const visibility: Record<string, boolean> = {};
  for (const f of fields) visibility[f.id] = true;
  return {
    numberSystem: "auto",
    numberToWords: { enabled: false, lang: "disabled" },
    emptyValueMode: "blank",
    fieldVisibility: visibility,
    fieldFormatting: {},
  };
}

export function toggleFieldVisibility(
  settings: Settings,
  fieldId: string,
  visible: boolean
): Settings {
  return {
    ...settings,
    fieldVisibility: { ...settings.fieldVisibility, [fieldId]: visible },
  };
}

export function setFieldFormatting(
  settings: Settings,
  fieldId: string,
  fmt: { prefix?: string; suffix?: string }
): Settings {
  return {
    ...settings,
    fieldFormatting: { ...settings.fieldFormatting, [fieldId]: fmt },
  };
}

export function reconcileSettingsWithFields(
  settings: Settings,
  fields: FieldDefinition[]
): Settings {
  const visibility: Record<string, boolean> = {};
  for (const f of fields) {
    visibility[f.id] = settings.fieldVisibility[f.id] ?? true;
  }
  return { ...settings, fieldVisibility: visibility };
}
