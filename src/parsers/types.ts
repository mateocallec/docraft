import type { Delimiters, FieldMatch } from '../core/fields.js';

export interface DocumentHandler {
  /** Lower-case file extensions this handler supports, without the dot. */
  extensions: string[];
  /** Human readable name used in CLI messages. */
  label: string;
  /** Detects every unique placeholder field present in the document. */
  detect(filePath: string, delimiters: Delimiters): Promise<FieldMatch[]>;
  /**
   * Writes a new document to `outputPath` with every known field replaced by
   * its value. Fields missing from `values` are left untouched.
   */
  render(
    filePath: string,
    outputPath: string,
    delimiters: Delimiters,
    values: Record<string, string>,
  ): Promise<RenderWarning[]>;
}

export interface RenderWarning {
  message: string;
}
