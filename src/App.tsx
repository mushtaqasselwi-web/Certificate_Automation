import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Award,
  Printer,
  Layers,
  Sparkles,
  PanelRightOpen,
  X,
} from "lucide-react";

import type {
  FieldDefinition,
  Settings,
  TemplateModel,
} from "./core/types";
import {
  createInitialState,
  runImagePipeline,
  runExcelPipeline,
  runMapping,
  useRenderedCertificate,
  useValidationReport,
  overrideMapping,
  type AppState,
} from "./core/pipeline";
import {
  toggleFieldVisibility,
  setFieldFormatting,
  reconcileSettingsWithFields,
} from "./settings/settings";

import { StepCard } from "./ui/StepCard";
import { ImagePanel } from "./ui/ImagePanel";
import { ExcelPanel } from "./ui/ExcelPanel";
import { MappingPanel } from "./ui/MappingPanel";
import { SettingsPanel } from "./ui/SettingsPanel";
import { ValidationPanel } from "./ui/ValidationPanel";
import { CertificatePreview } from "./ui/CertificatePreview";

import {
  listTemplates,
  saveTemplate,
  deleteTemplate,
  saveMappings,
  loadMappings,
  exportTemplate,
  importTemplate,
  type SavedTemplate,
} from "./template-repository/template-repository";
import { renderCertificate } from "./rendering/rendering";
import { buildPrintDocument, openPrintWindow } from "./rendering/printing";

interface SavedTemplateSummary {
  id: string;
  name: string;
  updated_at: string;
}

function App() {
  const [state, setStateRaw] = useState<AppState>(createInitialState);
  const [languages, setLanguages] = useState<string[]>(["eng"]);
  const [savedTemplates, setSavedTemplates] = useState<SavedTemplateSummary[]>([]);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const setState = useCallback((updater: (s: AppState) => AppState) => {
    setStateRaw((prev) => updater(prev));
  }, []);

  const render = useRenderedCertificate(state);
  const report = useValidationReport(state);

  // Refresh saved templates list on mount.
  const refreshTemplates = useCallback(async () => {
    try {
      const ts = await listTemplates();
      setSavedTemplates(
        ts.map((t) => ({ id: t.id, name: t.name, updated_at: t.updated_at }))
      );
    } catch (e) {
      console.warn("Failed to list templates", e);
    }
  }, []);
  useEffect(() => {
    refreshTemplates();
  }, [refreshTemplates]);

  // Handlers.
  const handleImageFile = useCallback(
    (file: File) => {
      runImagePipeline(file, languages, setState);
    },
    [languages, setState]
  );

  const handleExcelFile = useCallback(
    (file: File) => {
      runExcelPipeline(file, state.template, setState);
    },
    [state.template, setState]
  );

  const handleSheetChange = useCallback(
    (sheetName: string) => {
      setState((s) => ({ ...s, sheetName }));
      if (state.template && state.workbook) {
        runMapping(state.template, state.workbook, sheetName, setState);
      }
    },
    [setState, state.template, state.workbook]
  );

  const handleRowChange = useCallback(
    (i: number) => setState((s) => ({ ...s, rowIndex: i })),
    [setState]
  );

  const handleOverrideMapping = useCallback(
    (fieldId: string, column: string | null) => {
      overrideMapping(setState, state, fieldId, column);
    },
    [setState, state]
  );

  const handleRemap = useCallback(() => {
    if (!state.template || !state.workbook) return;
    runMapping(state.template, state.workbook, state.sheetName, setState);
  }, [state.template, state.workbook, state.sheetName, setState]);

  const handleToggleVisibility = useCallback(
    (fieldId: string, visible: boolean) => {
      setState((s) => ({
        ...s,
        settings: toggleFieldVisibility(s.settings, fieldId, visible),
      }));
    },
    [setState]
  );

  const handleFormatting = useCallback(
    (fieldId: string, fmt: { prefix?: string; suffix?: string }) => {
      setState((s) => ({
        ...s,
        settings: setFieldFormatting(s.settings, fieldId, fmt),
      }));
    },
    [setState]
  );

  // Print handlers — build print page(s) and open print window.
  const buildPages = useCallback(() => {
    if (!state.template || !state.workbook) return [];
    const sheet =
      state.workbook.sheets.find((s) => s.name === state.sheetName) ??
      state.workbook.sheets[0];
    if (!sheet) return [];
    return sheet.rows.map((row) => {
      const r = renderCertificate({
        templateWidth: state.template!.imageWidth,
        templateHeight: state.template!.imageHeight,
        fields: state.template!.fields as FieldDefinition[],
        mappings: state.mappings,
        row,
        settings: state.settings,
        language: state.template!.language,
        orientation: state.orientation,
      });
      return {
        render: r,
        backgroundImageUrl: state.imageUrl ?? undefined,
        templateWidth: state.template!.imageWidth,
        templateHeight: state.template!.imageHeight,
      };
    });
  }, [state]);

  const handlePrintCurrent = useCallback(() => {
    const pages = buildPages();
    if (pages.length === 0) return;
    const current = [pages[state.rowIndex] ?? pages[0]];
    const html = buildPrintDocument(current, state.orientation);
    openPrintWindow(html);
  }, [buildPages, state.rowIndex, state.orientation]);

  const handlePrintAll = useCallback(() => {
    const pages = buildPages();
    if (pages.length === 0) return;
    const html = buildPrintDocument(pages, state.orientation);
    openPrintWindow(html);
  }, [buildPages, state.orientation]);

  // Template save / load.
  const handleSaveTemplate = useCallback(async () => {
    if (!state.template) return;
    setSaving(true);
    try {
      const saved: SavedTemplate = await saveTemplate(state.template);
      if (state.workbook) {
        await saveMappings(saved.id, state.mappings);
      }
      await refreshTemplates();
      setState((s) => ({
        ...s,
        template: { ...s.template!, id: saved.id } as TemplateModel,
      }));
    } catch (e) {
      setState((s) => ({ ...s, error: (e as Error).message }));
    } finally {
      setSaving(false);
    }
  }, [state.template, state.workbook, state.mappings, refreshTemplates, setState]);

  const handleLoadTemplate = useCallback(
    async (id: string) => {
      try {
        const ts = await listTemplates();
        const t = ts.find((x) => x.id === id);
        if (!t) return;
        const template: TemplateModel = {
          id: t.id,
          name: t.name,
          language: t.language,
          imageWidth: t.image_width,
          imageHeight: t.image_height,
          fields: t.fields as FieldDefinition[],
          createdAt: t.created_at,
          version: t.version,
        };
        const mappings = await loadMappings(id);
        setState((s) => ({
          ...s,
          template,
          fields: template.fields,
          settings: reconcileSettingsWithFields(s.settings, template.fields),
          mappings: mappings ?? { mappings: [] },
        }));
      } catch (e) {
        setState((s) => ({ ...s, error: (e as Error).message }));
      }
    },
    [setState]
  );

  const handleDeleteTemplate = useCallback(
    async (id: string) => {
      try {
        await deleteTemplate(id);
        await refreshTemplates();
      } catch (e) {
        setState((s) => ({ ...s, error: (e as Error).message }));
      }
    },
    [refreshTemplates, setState]
  );

  const handleExportTemplate = useCallback(() => {
    if (!state.template) return;
    const blob = new Blob([exportTemplate(state.template)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${state.template.name}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [state.template]);

  const handleImportTemplate = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const template = importTemplate(text);
        setState((s) => ({
          ...s,
          template,
          fields: template.fields,
          settings: reconcileSettingsWithFields(s.settings, template.fields),
        }));
      } catch (e) {
        setState((s) => ({ ...s, error: (e as Error).message }));
      }
    },
    [setState]
  );

  const sheet = useMemo(() => {
    if (!state.workbook) return null;
    return state.workbook.sheets.find((s) => s.name === state.sheetName) ?? state.workbook.sheets[0] ?? null;
  }, [state.workbook, state.sheetName]);

  const ocrBusy = state.status === "ocr" || state.status === "spatial" || state.status === "fields";
  const excelBusy = state.status === "excel" || state.status === "mapping";

  const isTemplateReady = state.template !== null;
  const isExcelReady = state.workbook !== null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-600 to-emerald-500 flex items-center justify-center text-white">
              <Award className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-semibold text-slate-900 truncate">
                Smart Certificate
              </h1>
              <p className="text-[11px] text-slate-500 -mt-0.5 hidden sm:block">
                Universal document intelligence
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrintCurrent}
              disabled={!isTemplateReady}
              className="inline-flex items-center gap-1.5 text-sm bg-white border border-slate-300 text-slate-700 px-3 py-1.5 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Printer className="w-4 h-4" /> Print current
            </button>
            <button
              type="button"
              onClick={handlePrintAll}
              disabled={!isTemplateReady || !isExcelReady}
              className="inline-flex items-center gap-1.5 text-sm bg-blue-600 text-white px-3 py-1.5 rounded-lg hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Layers className="w-4 h-4" /> Print all
            </button>
            <button
              type="button"
              onClick={() => setMobilePanelOpen(true)}
              className="lg:hidden p-2 rounded-lg hover:bg-slate-100"
              title="Open panel"
            >
              <PanelRightOpen className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sidebar — pipeline steps */}
        <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 space-y-4">
          {renderSidebar()}
        </aside>

        {/* Mobile drawer */}
        {mobilePanelOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div
              className="absolute inset-0 bg-slate-900/40"
              onClick={() => setMobilePanelOpen(false)}
            />
            <div className="absolute right-0 top-0 h-full w-[90%] max-w-md bg-slate-50 shadow-xl overflow-y-auto p-4 space-y-4">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-sm font-semibold text-slate-900">Pipeline</h2>
                <button
                  onClick={() => setMobilePanelOpen(false)}
                  className="p-1.5 rounded hover:bg-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {renderSidebar()}
            </div>
          </div>
        )}

        {/* Live preview */}
        <section className="lg:col-span-8 xl:col-span-9">
          <div className="rounded-xl border bg-white shadow-sm overflow-hidden h-[calc(100vh-7rem)] min-h-[480px] sticky top-[4.5rem]">
            {isTemplateReady ? (
              <CertificatePreview
                template={state.template!}
                render={render}
                imageUrl={state.imageUrl}
                orientation={state.orientation}
                selectedFieldId={selectedFieldId}
                onSelectField={setSelectedFieldId}
              />
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-500">
                <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mb-4">
                  <Sparkles className="w-7 h-7 text-slate-400" />
                </div>
                <p className="text-sm font-medium text-slate-700">
                  Live preview will appear here
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-sm">
                  Upload a certificate image to start the pipeline. OCR runs in your
                  browser &mdash; nothing is uploaded to a server.
                </p>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );

  function renderSidebar() {
    return (
      <>
        <StepCard
          stepNumber={1}
          title="Certificate image"
          description="Upload image & run OCR"
          status={ocrBusy ? "loading" : isTemplateReady ? "done" : "idle"}
        >
          <ImagePanel
            onFile={handleImageFile}
            imageUrl={state.imageUrl}
            progress={state.ocrProgress}
            ocrResult={state.ocrResult}
            template={state.template}
            busy={ocrBusy}
            error={state.error}
            languages={languages}
            onLanguagesChange={setLanguages}
          />
        </StepCard>

        <StepCard
          stepNumber={2}
          title="Excel data"
          description="Upload student data"
          status={excelBusy ? "loading" : isExcelReady ? "done" : "idle"}
          disabled={!isTemplateReady}
        >
          <ExcelPanel
            onFile={handleExcelFile}
            workbook={state.workbook}
            excelName={state.excelName}
            sheetName={state.sheetName}
            rowIndex={state.rowIndex}
            busy={excelBusy}
            onSheetChange={handleSheetChange}
            onRowChange={handleRowChange}
          />
        </StepCard>

        <StepCard
          stepNumber={3}
          title="Field mapping"
          description="Map fields to Excel columns"
          status={
            !isTemplateReady ? "idle" : state.mappings.mappings.length > 0 ? "done" : "idle"
          }
          disabled={!isTemplateReady}
        >
          {isTemplateReady && (
            <MappingPanel
              fields={state.template!.fields as FieldDefinition[]}
              mappings={state.mappings}
              settings={state.settings}
              sheet={sheet}
              onOverride={handleOverrideMapping}
              onToggleVisibility={handleToggleVisibility}
              onFormatting={handleFormatting}
              onRemap={handleRemap}
              selectedFieldId={selectedFieldId}
              onSelect={setSelectedFieldId}
            />
          )}
        </StepCard>

        <StepCard
          stepNumber={4}
          title="Settings & templates"
          description="Number system, language, save/load"
          status={isTemplateReady ? "done" : "idle"}
          disabled={!isTemplateReady}
        >
          <SettingsPanel
            settings={state.settings}
            onSettings={(s: Settings) => setState((prev) => ({ ...prev, settings: s }))}
            orientation={state.orientation}
            onOrientation={(o) => setState((prev) => ({ ...prev, orientation: o }))}
            template={state.template}
            savedTemplates={savedTemplates}
            onSaveTemplate={handleSaveTemplate}
            onLoadTemplate={handleLoadTemplate}
            onDeleteTemplate={handleDeleteTemplate}
            onExportTemplate={handleExportTemplate}
            onImportTemplate={handleImportTemplate}
          />
        </StepCard>

        <StepCard
          stepNumber={5}
          title="Validation"
          description="Check for missing/invalid values"
          status={report ? "done" : "idle"}
          disabled={!isTemplateReady || !isExcelReady}
        >
          <ValidationPanel report={report} />
        </StepCard>

        {saving && (
          <p className="text-xs text-blue-700 text-center">Saving template...</p>
        )}
      </>
    );
  }
}

export default App;
