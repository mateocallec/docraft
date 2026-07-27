#!/usr/bin/env node
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { Command } from 'commander';
import prompts from 'prompts';
import {
  CONFIG_PATH,
  DEFAULT_CONFIG,
  loadConfig,
  saveConfig,
  toDelimiters,
} from './core/config.js';
import type { Delimiters } from './core/fields.js';
import { getHandlerForFile, handlers } from './parsers/index.js';

const program = new Command();

program
  .name('docraft')
  .description(
    'Detects {{PLACEHOLDER}} fields in docx, odt, pages, pdf and markdown documents ' +
      'and fills them in, interactively or via automation.',
  )
  .version(await readVersion());

program
  .argument('<file>', 'path to the document to fill')
  .option(
    '-o, --output <path>',
    'output file path (default: "<name>.filled.<ext>" next to the input)',
  )
  .option(
    '-f, --field <key=value>',
    'set a field value directly, skipping its prompt (repeatable)',
    collectField,
    {} as Record<string, string>,
  )
  .option('--data <path>', 'path to a JSON file of { "FIELD": "value" } pairs')
  .option('--non-interactive', 'never prompt; fail if a detected field has no value')
  .option('--open-delim <string>', 'override the configured opening delimiter for this run')
  .option('--close-delim <string>', 'override the configured closing delimiter for this run')
  .option('-y, --yes', 'overwrite the output file without asking for confirmation')
  .addHelpText(
    'after',
    `
Supported formats: ${[...new Set(handlers.flatMap((h) => h.extensions))].map((e) => `.${e}`).join(', ')}

Examples:
  $ docraft contract.docx
  $ docraft contract.docx -f NAME="Ada Lovelace" -f DATE=2026-07-27 --non-interactive
  $ docraft letter.md --data ./values.json -o letter.out.md
`,
  )
  .action(runFill);

const configCommand = program
  .command('config')
  .description('read or change the docraft configuration');

configCommand
  .command('path')
  .description('print the path to the configuration file')
  .action(() => {
    console.log(CONFIG_PATH);
  });

configCommand
  .command('get [key]')
  .description('print the current configuration, or a single key')
  .action(async (key?: string) => {
    const config = await loadConfig();
    if (key) {
      if (!(key in config)) {
        console.error(`Unknown configuration key "${key}".`);
        process.exitCode = 1;
        return;
      }
      console.log(config[key as keyof typeof config]);
      return;
    }
    console.log(JSON.stringify(config, null, 2));
  });

configCommand
  .command('set <key> <value>')
  .description('set a configuration value, e.g. "docraft config set openDelimiter [["')
  .action(async (key: string, value: string) => {
    const config = await loadConfig();
    if (!(key in config)) {
      console.error(
        `Unknown configuration key "${key}". Valid keys: ${Object.keys(DEFAULT_CONFIG).join(', ')}.`,
      );
      process.exitCode = 1;
      return;
    }
    const updated = { ...config, [key]: value };
    await saveConfig(updated);
    console.log(`Saved. ${key} = ${value}`);
  });

try {
  await program.parseAsync(process.argv);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Error: ${message}`);
  process.exitCode = 1;
}

async function readVersion(): Promise<string> {
  const pkgUrl = new URL('../package.json', import.meta.url);
  const raw = await fs.readFile(pkgUrl, 'utf8');
  return (JSON.parse(raw) as { version: string }).version;
}

function collectField(value: string, previous: Record<string, string>): Record<string, string> {
  const separatorIndex = value.indexOf('=');
  if (separatorIndex === -1) {
    throw new Error(`Invalid --field value "${value}". Expected the form KEY=VALUE.`);
  }
  const key = value.slice(0, separatorIndex).trim();
  const fieldValue = value.slice(separatorIndex + 1);
  return { ...previous, [key]: fieldValue };
}

interface FillOptions {
  output?: string;
  field: Record<string, string>;
  data?: string;
  nonInteractive?: boolean;
  openDelim?: string;
  closeDelim?: string;
  yes?: boolean;
}

async function runFill(file: string, options: FillOptions): Promise<void> {
  const inputPath = path.resolve(file);
  await fs.access(inputPath).catch(() => {
    throw new Error(`File not found: ${inputPath}`);
  });

  const config = await loadConfig();
  const delimiters: Delimiters = {
    open: options.openDelim ?? toDelimiters(config).open,
    close: options.closeDelim ?? toDelimiters(config).close,
  };

  const handler = getHandlerForFile(inputPath);
  const fields = await handler.detect(inputPath, delimiters);

  if (fields.length === 0) {
    console.log(`No ${delimiters.open}...${delimiters.close} fields found in ${file}.`);
    return;
  }

  const values: Record<string, string> = {
    ...(await loadDataFile(options.data)),
    ...options.field,
  };
  const missing = fields.filter((f) => !Object.prototype.hasOwnProperty.call(values, f.name));

  if (missing.length > 0) {
    if (options.nonInteractive) {
      const names = missing.map((f) => f.name).join(', ');
      throw new Error(`Missing value(s) for: ${names}. Pass --field KEY=VALUE or --data <file>.`);
    }

    console.log(`Found ${fields.length} field(s) in ${file}:\n`);
    for (const field of missing) {
      const answer = await prompts(
        {
          type: 'text',
          name: 'value',
          message: `Value for ${field.name}`,
        },
        { onCancel: () => process.exit(1) },
      );
      values[field.name] = answer.value ?? '';
    }
  }

  const outputPath = path.resolve(options.output ?? defaultOutputPath(inputPath));

  if (!options.yes && (await fileExists(outputPath))) {
    if (options.nonInteractive) {
      throw new Error(`Output file already exists: ${outputPath}. Pass --yes to overwrite.`);
    }
    const answer = await prompts({
      type: 'confirm',
      name: 'overwrite',
      message: `${outputPath} already exists. Overwrite?`,
      initial: false,
    });
    if (!answer.overwrite) {
      console.log('Aborted.');
      return;
    }
  }

  const warnings = await handler.render(inputPath, outputPath, delimiters, values);
  const filledCount = fields.filter((f) =>
    Object.prototype.hasOwnProperty.call(values, f.name),
  ).length;

  console.log(`\nWritten to ${outputPath} (${filledCount}/${fields.length} field(s) filled).`);
  for (const warning of warnings) {
    console.warn(`Warning: ${warning.message}`);
  }
}

async function loadDataFile(dataPath?: string): Promise<Record<string, string>> {
  if (!dataPath) {
    return {};
  }
  const raw = await fs.readFile(path.resolve(dataPath), 'utf8');
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  return Object.fromEntries(Object.entries(parsed).map(([key, value]) => [key, String(value)]));
}

function defaultOutputPath(inputPath: string): string {
  const ext = path.extname(inputPath);
  const base = inputPath.slice(0, -ext.length);
  return `${base}.filled${ext}`;
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}
