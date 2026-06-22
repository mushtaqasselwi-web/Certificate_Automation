// Live certificate preview — overlays render fields on the source image,
// scaled to fit the container while preserving aspect ratio.

import { useEffect, useRef, useState } from "react";
import type { RenderModel, TemplateModel } from "../core/types";

interface Props {
  template: TemplateModel;
  render: RenderModel | null;
  imageUrl: string | null;
  orientation: "portrait" | "landscape";
  selectedFieldId?: string | null;
  onSelectField?: (fieldId: string | null) => void;
}

export function CertificatePreview({
  template,
  render,
  imageUrl,
  orientation,
  selectedFieldId,
  onSelectField,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    if (!containerRef.current) return;
    const ro = new ResizeObserver((entries) => {
      const cr = entries[0]?.contentRect;
      if (cr) setContainerSize({ w: cr.width, h: cr.height });
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  // A4 aspect ratio.
  const aspect =
    orientation === "portrait" ? 210 / 297 : 297 / 210;
  const fitW = Math.min(containerSize.w, containerSize.h * aspect);
  const fitH = fitW / aspect;
  if (fitW === 0 || fitH === 0) {
    return <div ref={containerRef} className="w-full h-full min-h-[400px]" />;
  }

  // Scale render coords (px @96dpi) to fit.
  const scaleX = fitW / (render?.width || template.imageWidth || 1);
  const scaleY = fitH / (render?.height || template.imageHeight || 1);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full min-h-[400px] flex items-center justify-center bg-slate-100 overflow-hidden"
      onClick={() => onSelectField?.(null)}
    >
      <div
        className="relative bg-white shadow-lg border border-slate-200 overflow-hidden"
        style={{ width: fitW, height: fitH }}
      >
        {imageUrl && (
          <img
            src={imageUrl}
            alt="certificate"
            className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none"
            draggable={false}
          />
        )}
        {render?.fields.map((f) => {
          const left = f.x * scaleX;
          const top = f.y * scaleY;
          const width = f.width * scaleX;
          const height = f.height * scaleY;
          const fontMm = Math.max(6, Math.min(24, height * 0.5));
          const isSelected = selectedFieldId === f.fieldId;
          return (
            <div
              key={f.fieldId}
              onClick={(e) => {
                e.stopPropagation();
                onSelectField?.(f.fieldId);
              }}
              data-dir={f.dir}
              className={`absolute overflow-hidden break-words transition-colors cursor-pointer ${
                isSelected
                  ? "ring-2 ring-blue-500 bg-blue-100/40"
                  : "hover:ring-1 hover:ring-blue-400/60 hover:bg-blue-50/30"
              }`}
              style={{
                left,
                top,
                width,
                height,
                lineHeight: `${height}px`,
                fontSize: fontMm,
                direction: f.dir === "auto" ? "ltr" : f.dir,
                textAlign: f.dir === "rtl" ? "right" : "left",
              }}
            >
              {f.value}
            </div>
          );
        })}
      </div>
    </div>
  );
}
