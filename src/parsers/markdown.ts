import { promises as fs } from 'node:fs';
import { detectFields, replaceFields } from '../core/fields.js';
import type { DocumentHandler, RenderWarning } from './types.js';

export const markdownHandler: DocumentHandler = {
  extensions: ['md', 'markdown'],
  label: 'Markdown',

  async detect(filePath, delimiters) {
    const text = await fs.readFile(filePath, 'utf8');
    return detectFields(text, delimiters);
  },

  async render(filePath, outputPath, delimiters, values): Promise<RenderWarning[]> {
    const text = await fs.readFile(filePath, 'utf8');
    const rendered = replaceFields(text, delimiters, values);
    await fs.writeFile(outputPath, rendered, 'utf8');
    return [];
  },
};
