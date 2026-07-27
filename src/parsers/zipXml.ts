import { promises as fs } from 'node:fs';
import JSZip from 'jszip';
import { detectFields, replaceFields } from '../core/fields.js';
import type { Delimiters, FieldMatch } from '../core/fields.js';
import type { RenderWarning } from './types.js';

/**
 * Escapes text so it can be safely inserted between XML tags. Docx/odt store
 * their body as XML, so any user-supplied value must be entity-escaped
 * before being spliced back into the archive.
 */
function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Detects fields by scanning the raw XML of the given entry inside the zip
 * archive. This covers the common case where a placeholder such as
 * "{{NAME}}" is typed as a single run of text. Word/LibreOffice autocorrect
 * can occasionally split a placeholder across multiple XML runs, in which
 * case it won't be detected here — disabling autocorrect before typing
 * placeholders avoids the issue.
 */
export async function detectFieldsInZipXml(
  filePath: string,
  xmlEntryPath: string,
  delimiters: Delimiters,
): Promise<FieldMatch[]> {
  const data = await fs.readFile(filePath);
  const zip = await JSZip.loadAsync(data);
  const entry = zip.file(xmlEntryPath);
  if (!entry) {
    throw new Error(`"${xmlEntryPath}" not found inside ${filePath}. Is this a valid file?`);
  }
  const xml = await entry.async('string');
  return detectFields(xml, delimiters);
}

/**
 * Replaces placeholder fields directly in the archive's XML entry and writes
 * the resulting archive to `outputPath`. Values are XML-escaped so that
 * special characters in the user's answer never break the document markup.
 */
export async function renderZipXml(
  filePath: string,
  outputPath: string,
  xmlEntryPath: string,
  delimiters: Delimiters,
  values: Record<string, string>,
): Promise<RenderWarning[]> {
  const data = await fs.readFile(filePath);
  const zip = await JSZip.loadAsync(data);
  const entry = zip.file(xmlEntryPath);
  if (!entry) {
    throw new Error(`"${xmlEntryPath}" not found inside ${filePath}. Is this a valid file?`);
  }
  const xml = await entry.async('string');

  const escapedValues = Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key, escapeXml(value)]),
  );
  const renderedXml = replaceFields(xml, delimiters, escapedValues);
  zip.file(xmlEntryPath, renderedXml);

  const output = await zip.generateAsync({ type: 'nodebuffer' });
  await fs.writeFile(outputPath, output);
  return [];
}
