import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { docxHandler } from './docx.js';
import type { DocumentHandler, RenderWarning } from './types.js';

const execFileAsync = promisify(execFile);
const APPLESCRIPT_DIR = fileURLToPath(new URL('./applescript', import.meta.url));

function assertMacOS(): void {
  if (process.platform !== 'darwin') {
    throw new Error(
      '".pages" files are only supported on macOS with Apple Pages installed, ' +
        'because docraft drives Pages itself to convert to/from its native format.',
    );
  }
}

async function runAppleScript(scriptName: string, args: string[]): Promise<void> {
  const scriptPath = path.join(APPLESCRIPT_DIR, scriptName);
  try {
    await execFileAsync('osascript', [scriptPath, ...args]);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Apple Pages automation failed while running "${scriptName}". Make sure Pages is ` +
        `installed and that Automation permissions are granted to your terminal. (${reason})`,
    );
  }
}

async function withTempDir<T>(fn: (tempDir: string) => Promise<T>): Promise<T> {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'docraft-pages-'));
  try {
    return await fn(tempDir);
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}

export const pagesHandler: DocumentHandler = {
  extensions: ['pages'],
  label: 'Apple Pages (experimental, macOS only)',

  async detect(filePath, delimiters) {
    assertMacOS();
    return withTempDir(async (tempDir) => {
      const tempDocx = path.join(tempDir, 'source.docx');
      await runAppleScript('pages-to-docx.applescript', [filePath, tempDocx]);
      return docxHandler.detect(tempDocx, delimiters);
    });
  },

  async render(filePath, outputPath, delimiters, values): Promise<RenderWarning[]> {
    assertMacOS();
    return withTempDir(async (tempDir) => {
      const tempSourceDocx = path.join(tempDir, 'source.docx');
      const tempFilledDocx = path.join(tempDir, 'filled.docx');

      await runAppleScript('pages-to-docx.applescript', [filePath, tempSourceDocx]);
      const warnings = await docxHandler.render(tempSourceDocx, tempFilledDocx, delimiters, values);
      await runAppleScript('docx-to-pages.applescript', [tempFilledDocx, outputPath]);

      return warnings;
    });
  },
};
