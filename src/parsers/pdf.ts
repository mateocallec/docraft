import { promises as fs } from 'node:fs';
import { createRequire } from 'node:module';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { detectFields, replaceFields } from '../core/fields.js';
import type { Delimiters } from '../core/fields.js';
import type { DocumentHandler, RenderWarning } from './types.js';

const require = createRequire(import.meta.url);

// pdfjs-dist ships as an ESM module with a separate worker file. We resolve
// the worker's on-disk path via `require.resolve` (rather than a plain URL)
// so it works whether docraft is installed flat, hoisted, or in a monorepo.
type PdfJsModule = typeof import('pdfjs-dist/legacy/build/pdf.mjs');

let pdfjsModulePromise: Promise<PdfJsModule> | undefined;

async function loadPdfJs(): Promise<PdfJsModule> {
  if (!pdfjsModulePromise) {
    pdfjsModulePromise = import('pdfjs-dist/legacy/build/pdf.mjs').then((pdfjs) => {
      pdfjs.GlobalWorkerOptions.workerSrc =
        require.resolve('pdfjs-dist/legacy/build/pdf.worker.mjs');
      return pdfjs;
    });
  }
  return pdfjsModulePromise;
}

type Matrix6 = [number, number, number, number, number, number];

interface PageTextItem {
  str: string;
  transform: Matrix6;
  width: number;
}

async function extractPages(filePath: string): Promise<PageTextItem[][]> {
  const pdfjs = await loadPdfJs();
  const data = new Uint8Array(await fs.readFile(filePath));
  const doc = await pdfjs.getDocument({ data, isEvalSupported: false }).promise;

  const pages: PageTextItem[][] = [];
  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    const page = await doc.getPage(pageNumber);
    const content = await page.getTextContent();
    const items: PageTextItem[] = [];
    for (const raw of content.items) {
      if ('str' in raw && raw.str) {
        items.push({ str: raw.str, transform: raw.transform as Matrix6, width: raw.width });
      }
    }
    pages.push(items);
  }
  return pages;
}

export const pdfHandler: DocumentHandler = {
  extensions: ['pdf'],
  label: 'PDF (experimental)',

  async detect(filePath, delimiters) {
    const pages = await extractPages(filePath);
    const fullText = pages.map((items) => items.map((item) => item.str).join('')).join('\n');
    return detectFields(fullText, delimiters);
  },

  /**
   * Best-effort PDF rendering: a placeholder is only replaced when it is
   * fully contained within a single PDF text run (the common case for
   * placeholders typed directly into an exported PDF). The original run is
   * masked with a white rectangle and the resolved text is drawn in its
   * place using Helvetica, so styling (font family, bold/italic, colored
   * text) is not preserved. Placeholders split across multiple text runs by
   * the source application are reported back as a warning instead of being
   * silently skipped.
   */
  async render(filePath, outputPath, delimiters, values): Promise<RenderWarning[]> {
    const pages = await extractPages(filePath);
    const pdfDoc = await PDFDocument.load(await fs.readFile(filePath));
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

    const resolvedFieldNames = new Set<string>();

    pages.forEach((items, pageIndex) => {
      const pdfPage = pdfDoc.getPage(pageIndex);

      for (const item of items) {
        const matches = detectFields(item.str, delimiters);
        if (matches.length === 0) {
          continue;
        }
        const hasResolvableMatch = matches.some((match) =>
          Object.prototype.hasOwnProperty.call(values, match.name),
        );
        if (!hasResolvableMatch) {
          continue;
        }

        for (const match of matches) {
          if (Object.prototype.hasOwnProperty.call(values, match.name)) {
            resolvedFieldNames.add(match.name);
          }
        }

        const newText = replaceFields(item.str, delimiters, values);
        const [a, b, , , e, f] = item.transform;
        const fontSize = Math.hypot(a, b) || 12;
        const x = e;
        const yBaseline = f;
        const descent = fontSize * 0.25;
        const ascent = fontSize * 0.85;
        const width = Math.max(item.width, font.widthOfTextAtSize(newText, fontSize));

        pdfPage.drawRectangle({
          x: x - 1,
          y: yBaseline - descent,
          width: width + 2,
          height: ascent + descent,
          color: rgb(1, 1, 1),
        });
        pdfPage.drawText(newText, {
          x,
          y: yBaseline,
          size: fontSize,
          font,
          color: rgb(0, 0, 0),
        });
      }
    });

    const warnings: RenderWarning[] = [];
    const fullText = pages.map((items) => items.map((item) => item.str).join('')).join('\n');
    for (const field of detectFields(fullText, delimiters)) {
      const hasValue = Object.prototype.hasOwnProperty.call(values, field.name);
      if (hasValue && !resolvedFieldNames.has(field.name)) {
        warnings.push({
          message:
            `Field "${field.name}" spans multiple text fragments in the PDF and could not be ` +
            'replaced automatically. Please check the output file and edit it manually if needed.',
        });
      }
    }

    const output = await pdfDoc.save();
    await fs.writeFile(outputPath, output);
    return warnings;
  },
};
