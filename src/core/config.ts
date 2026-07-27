import { promises as fs } from 'node:fs';
import path from 'node:path';
import envPaths from 'env-paths';
import type { Delimiters } from './fields.js';

export interface DocraftConfig {
  openDelimiter: string;
  closeDelimiter: string;
}

export const DEFAULT_CONFIG: DocraftConfig = {
  openDelimiter: '{{',
  closeDelimiter: '}}',
};

const paths = envPaths('docraft', { suffix: '' });
export const CONFIG_DIR = paths.config;
export const CONFIG_PATH = path.join(CONFIG_DIR, 'config.json');

export async function loadConfig(): Promise<DocraftConfig> {
  try {
    const raw = await fs.readFile(CONFIG_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DocraftConfig>;
    return { ...DEFAULT_CONFIG, ...parsed };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return { ...DEFAULT_CONFIG };
    }
    throw error;
  }
}

export async function saveConfig(config: DocraftConfig): Promise<void> {
  await fs.mkdir(CONFIG_DIR, { recursive: true });
  await fs.writeFile(CONFIG_PATH, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
}

export function toDelimiters(config: DocraftConfig): Delimiters {
  return { open: config.openDelimiter, close: config.closeDelimiter };
}
