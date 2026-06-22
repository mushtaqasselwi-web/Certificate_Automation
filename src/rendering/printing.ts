// Printing Engine — generates browser-print-ready markup/styles for an A4
// page. Uses CSS @page for precise mm sizing. Supports portrait + landscape,
// single + batch (multi-page) printing.

import type { RenderModel } from "../core/types";
import { A4_DIMENSIONS } from "../rendering/rendering";

export interface PrintPage {
  render: RenderModel;
  backgroundImageUrl?: string;
  templateWidth: number;
  templateHeight: number;
}

// Build the printable HTML document for either a single certificate or a
// batch (one A4 page per row).
export function buildPrintDocument(
  pages: PrintPage[],
  orientation: "portrait" | "landscape"
): string {
  const { w, h } = A4_DIMENSIONS[orientation];
  const pagesHtml = pages
    .map((page) => renderSinglePage(page, w, h, orientation))
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Smart Certificate Print</title>
<style>
  @page {
    size: A4 ${orientation};
    margin: 0;
  }
  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff;
  }
  * { box-sizing: border-box; }
  .page {
    width: ${w}mm;
    height: ${h}mm;
    page-break-after: always;
    position: relative;
    overflow: hidden;
    background: #ffffff;
  }
  .page:last-child { page-break-after: auto; }
  .bg {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    object-fit: fill;
    z-index: 0;
  }
  .field {
    position: absolute;
    overflow: hidden;
    word-break: break-word;
    z-index: 1;
    padding: 0;
  }
  .field[data-dir="rtl"] { direction: rtl; text-align: right; }
  .field[data-dir="ltr"] { direction: ltr; text-align: left; }
  @media print {
    .no-print { display: none !important; }
    body { background: #ffffff; }
  }
  .no-print {
    position: fixed;
    top: 10px;
    right: 10px;
    padding: 8px 14px;
    background: #1e293b;
    color: #fff;
    border: 0;
    border-radius: 6px;
    font: 14px system-ui;
    cursor: pointer;
    z-index: 100;
  }
</style>
</head>
<body>
  <button class="no-print" onclick="window.print()">Print</button>
  ${pagesHtml}
</body>
</html>`;
}

function renderSinglePage(
  page: PrintPage,
  wMm: number,
  hMm: number,
  _orientation: "portrait" | "landscape"
): string {
  // Scale render coords (px, 96dpi) to mm using the page render width/height.
  const pxPerMm = page.render.width / wMm;
  const pxPerMmY = page.render.height / hMm;
  const bg = page.backgroundImageUrl
    ? `<img class="bg" src="${escapeAttr(page.backgroundImageUrl)}" />`
    : "";

  const fields = page.render.fields
    .map((f) => {
      const left = f.x / pxPerMm;
      const top = f.y / pxPerMmY;
      const widthMm = f.width / pxPerMm;
      const heightMm = f.height / pxPerMmY;
      // Auto-fit font: roughly match height with a factor (so value fills its box).
      const fontMm = Math.max(6, Math.min(24, heightMm * 0.6));
      return `<div class="field" data-dir="${f.dir}" style="left:${left}mm; top:${top}mm; width:${widthMm}mm; height:${heightMm}mm; font-size:${fontMm}mm; line-height:${heightMm}mm;">${escapeHtml(f.value)}</div>`;
    })
    .join("\n");

  return `<div class="page">${bg}${fields}</div>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(s: string): string {
  return s.replace(/"/g, "&quot;");
}

// Open a print window. Returns true if opened.
export function openPrintWindow(html: string): boolean {
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return false;
  }
  doc.open();
  doc.write(html);
  doc.close();
  // Wait for images to load before triggering print.
  const trigger = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      // ignore
    }
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 2000);
  };
  // Images may take a moment to load.
  setTimeout(trigger, 600);
  return true;
}
