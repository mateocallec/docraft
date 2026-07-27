export interface FieldMatch {
  /** The raw placeholder as it appears in the document, e.g. "{{NAME}}". */
  raw: string;
  /** The trimmed field name, e.g. "NAME". */
  name: string;
}

export interface Delimiters {
  open: string;
  close: string;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildFieldPattern(delimiters: Delimiters): RegExp {
  const open = escapeRegExp(delimiters.open);
  const close = escapeRegExp(delimiters.close);
  return new RegExp(`${open}\\s*([^{}]+?)\\s*${close}`, 'g');
}

/**
 * Finds every unique placeholder field in the given text using the configured
 * open/close delimiters. Order of first appearance is preserved.
 */
export function detectFields(text: string, delimiters: Delimiters): FieldMatch[] {
  const pattern = buildFieldPattern(delimiters);
  const found = new Map<string, FieldMatch>();

  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    const name = match[1]?.trim();
    if (!name) {
      continue;
    }
    if (!found.has(name)) {
      found.set(name, { raw: match[0], name });
    }
  }

  return [...found.values()];
}

/**
 * Replaces every occurrence of a known field with its provided value.
 * Placeholders whose name is not present in `values` are left untouched so
 * that partial/automation runs don't silently destroy unresolved fields.
 */
export function replaceFields(
  text: string,
  delimiters: Delimiters,
  values: Record<string, string>,
): string {
  const pattern = buildFieldPattern(delimiters);
  return text.replace(pattern, (full, rawName: string) => {
    const name = rawName.trim();
    const value = values[name];
    return value !== undefined ? value : full;
  });
}
