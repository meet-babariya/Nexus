import * as pdfjsLib from 'pdfjs-dist';
import type { TextItem } from 'pdfjs-dist/types/src/display/api';

let workerConfigured = false;

function ensureWorker(): void {
  if (workerConfigured) return;
  workerConfigured = true;

  if (typeof Worker !== 'undefined') {
    const workerUrl = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;
  }
}

function isTextItem(item: unknown): item is TextItem {
  return typeof item === 'object' && item !== null && 'str' in item;
}

export interface PdfExtractionResult {
  content: string;
  pageCount: number;
  isScanned: boolean;
}

export async function extractPdfText(file: File): Promise<PdfExtractionResult> {
  ensureWorker();

  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjsLib.getDocument({
    data,
    isEvalSupported: false,
    useWorkerFetch: false,
  });

  const pdf = await loadingTask.promise;
  try {
    const pages: string[] = [];

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .filter(isTextItem)
        .map((item) => (item.hasEOL ? `${item.str}\n` : `${item.str} `))
        .join('')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/ {2,}/g, ' ')
        .trim();

      if (pageText) {
        pages.push(`--- Page ${pageNum} ---\n${pageText}`);
      }
    }

    const content = pages.join('\n\n').trim();
    return {
      content,
      pageCount: pdf.numPages,
      isScanned: content.length === 0,
    };
  } finally {
    await pdf.destroy();
  }
}
