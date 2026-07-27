// Cross-platform copy of non-TypeScript assets (AppleScript automation
// scripts) into dist/ after compilation, since tsc only emits .ts sources.
import { cp, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(new URL('.', import.meta.url)));
const src = path.join(rootDir, 'src', 'parsers', 'applescript');
const dest = path.join(rootDir, 'dist', 'parsers', 'applescript');

await mkdir(dest, { recursive: true });
await cp(src, dest, { recursive: true });
