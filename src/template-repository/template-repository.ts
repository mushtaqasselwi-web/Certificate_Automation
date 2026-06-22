// Template Repository Engine — save/load templates as JSON in Supabase.
// Single-tenant: no user isolation, all templates visible to the local tool.

import { supabase } from "../core/supabase";
import type { Settings, TemplateModel, FieldMappings } from "../core/types";

export interface SavedTemplate {
  id: string;
  name: string;
  language: string;
  image_width: number;
  image_height: number;
  fields: TemplateModel["fields"];
  version: number;
  created_at: string;
  updated_at: string;
}

export async function listTemplates(): Promise<SavedTemplate[]> {
  const { data, error } = await supabase
    .from("templates")
    .select("*")
    .order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as SavedTemplate[];
}

export async function saveTemplate(
  template: TemplateModel
): Promise<SavedTemplate> {
  // Upsert by id (if it exists); otherwise insert.
  const payload = {
    name: template.name,
    language: template.language,
    image_width: template.imageWidth,
    image_height: template.imageHeight,
    fields: template.fields,
    version: template.version,
  };
  const { data, error } = await supabase
    .from("templates")
    .insert(payload)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as SavedTemplate;
}

export async function deleteTemplate(id: string): Promise<void> {
  const { error } = await supabase.from("templates").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function saveMappings(
  templateId: string,
  mappings: FieldMappings
): Promise<void> {
  // Replace existing mappings for the template.
  await supabase.from("field_mappings").delete().eq("template_id", templateId);
  const { error } = await supabase
    .from("field_mappings")
    .insert({ template_id: templateId, mappings: mappings.mappings });
  if (error) throw new Error(error.message);
}

export async function loadMappings(
  templateId: string
): Promise<FieldMappings | null> {
  const { data, error } = await supabase
    .from("field_mappings")
    .select("mappings")
    .eq("template_id", templateId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return { mappings: (data.mappings as FieldMappings["mappings"]) ?? [] };
}

export async function saveSettings(
  templateId: string,
  settings: Settings
): Promise<void> {
  await supabase.from("settings").delete().eq("template_id", templateId);
  const { error } = await supabase
    .from("settings")
    .insert({ template_id: templateId, settings });
  if (error) throw new Error(error.message);
}

export async function loadSettings(
  templateId: string
): Promise<Settings | null> {
  const { data, error } = await supabase
    .from("settings")
    .select("settings")
    .eq("template_id", templateId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return data.settings as Settings;
}

export async function recordCorrection(
  templateId: string,
  fieldLabel: string,
  mappedColumn: string | null,
  confidence: number
): Promise<void> {
  const { error } = await supabase
    .from("learning_corrections")
    .insert({
      template_id: templateId,
      field_label: fieldLabel,
      mapped_column: mappedColumn,
      confidence,
    });
  if (error) throw new Error(error.message);
}

export async function loadCorrections(
  templateId: string
): Promise<{ field_label: string; mapped_column: string | null; confidence: number }[]> {
  const { data, error } = await supabase
    .from("learning_corrections")
    .select("field_label, mapped_column, confidence")
    .eq("template_id", templateId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

// Export/import helpers (JSON to file).
export function exportTemplate(template: TemplateModel): string {
  return JSON.stringify(template, null, 2);
}

export function importTemplate(json: string): TemplateModel {
  return JSON.parse(json) as TemplateModel;
}
