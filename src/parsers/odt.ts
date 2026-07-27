import { detectFieldsInZipXml, renderZipXml } from './zipXml.js';
import type { DocumentHandler } from './types.js';

const CONTENT_XML = 'content.xml';

export const odtHandler: DocumentHandler = {
  extensions: ['odt'],
  label: 'OpenDocument Text (odt)',

  async detect(filePath, delimiters) {
    return detectFieldsInZipXml(filePath, CONTENT_XML, delimiters);
  },

  async render(filePath, outputPath, delimiters, values) {
    return renderZipXml(filePath, outputPath, CONTENT_XML, delimiters, values);
  },
};
