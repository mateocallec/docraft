import { detectFieldsInZipXml, renderZipXml } from './zipXml.js';
import type { DocumentHandler } from './types.js';

const DOCUMENT_XML = 'word/document.xml';

export const docxHandler: DocumentHandler = {
  extensions: ['docx'],
  label: 'Word (docx)',

  async detect(filePath, delimiters) {
    return detectFieldsInZipXml(filePath, DOCUMENT_XML, delimiters);
  },

  async render(filePath, outputPath, delimiters, values) {
    return renderZipXml(filePath, outputPath, DOCUMENT_XML, delimiters, values);
  },
};
