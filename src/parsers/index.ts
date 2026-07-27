import path from 'node:path';
import { docxHandler } from './docx.js';
import { markdownHandler } from './markdown.js';
import { odtHandler } from './odt.js';
import { pagesHandler } from './pages.js';
import { pdfHandler } from './pdf.js';
import type { DocumentHandler } from './types.js';

export const handlers: DocumentHandler[] = [
  docxHandler,
  odtHandler,
  pagesHandler,
  pdfHandler,
  markdownHandler,
];

export function getHandlerForFile(filePath: string): DocumentHandler {
  const ext = path.extname(filePath).slice(1).toLowerCase();
  const handler = handlers.find((candidate) => candidate.extensions.includes(ext));
  if (!handler) {
    const supported = handlers.flatMap((h) => h.extensions).join(', ');
    throw new Error(`Unsupported file type ".${ext}". Supported extensions: ${supported}.`);
  }
  return handler;
}

export type { DocumentHandler, RenderWarning } from './types.js';
