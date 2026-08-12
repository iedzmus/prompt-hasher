import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

import {
  hashPrompt,
  isAlgorithm,
  setFingerprint,
  shortHash,
  type Algorithm,
  type PromptRecord,
} from "./hash.ts";
import {
  DEFAULT_OPTIONS,
  NormalizeSpecError,
  normalizeLabel,
  parseNormalizeSpec,
  type NormalizeOptions,
} from "./normalize.ts";

const USAGE = `phash - stable hashes for prompt bodies

usage: phash [options] <file...>

options:
  --algo <name>       sha256 (default), sha1, sha512
  --normalize <spec>  line-endings,trim-trailing,collapse,lowercase,bom,none
  --format <fmt>      csv (default), tsv, json
  --short             print 12 character hashes
  --fingerprint       print one fingerprint for the whole set
  --out <file>        write output to a file
  -h, --help          show this message
`;

export class UsageError extends Error {}

export type OutputFormat = "csv" | "tsv" | "json";

export type Config = {
  algorithm: Algorithm;
  options: NormalizeOptions;
  format: OutputFormat;
  short: boolean;
  fingerprint: boolean;
  out: string | null;
  files: string[];
};

export function parseArgs(argv: string[]): Config {
  const config: Config = {
    algorithm: "sha256",
    options: { ...DEFAULT_OPTIONS },
    format: "csv",
    short: false,
    fingerprint: false,
    out: null,
    files: [],
  };

  let index = 0;
  while (index < argv.length) {
    const arg = argv[index];
    if (arg === "-h" || arg === "--help") {
      throw new UsageError("help");
    } else if (arg === "--short") {
      config.short = true;
    } else if (arg === "--fingerprint") {
      config.fingerprint = true;
    } else if (arg === "--algo") {
      index += 1;
      const value = argv[index];
      if (value === undefined || !isAlgorithm(value)) {
        throw new UsageError(`unknown algorithm: ${value ?? ""}`);
      }
      config.algorithm = value;
    } else if (arg === "--normalize") {
      index += 1;
      const value = argv[index];
      if (value === undefined) throw new UsageError("missing normalize spec");
      try {
        config.options = parseNormalizeSpec(value);
      } catch (error) {
        if (error instanceof NormalizeSpecError) throw new UsageError(error.message);
        throw error;
      }
    } else if (arg === "--format") {
      index += 1;
      const value = argv[index];
      if (value !== "csv" && value !== "tsv" && value !== "json") {
        throw new UsageError(`unknown format: ${value ?? ""}`);
      }
      config.format = value;
    } else if (arg === "--out") {
      index += 1;
      const value = argv[index];
      if (value === undefined) throw new UsageError("missing output path");
      config.out = value;
    } else if (arg.startsWith("-")) {
      throw new UsageError(`unknown flag: ${arg}`);
    } else {
      config.files.push(arg);
    }
    index += 1;
  }

  if (config.files.length === 0) throw new UsageError("no prompt files given");
  return config;
}

function csvField(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function renderRecords(records: PromptRecord[], config: Config): string {
  const rows = records.map((record) => ({
    ...record,
    hash: config.short ? shortHash(record.hash) : record.hash,
  }));

  if (config.format === "json") {
    const payload = {
      algo: config.algorithm,
      normalize: normalizeLabel(config.options),
      prompts: rows,
    };
    return `${JSON.stringify(payload, null, 2)}\n`;
  }

  if (config.format === "tsv") {
    const body = rows.map((row) => [row.path, row.hash, row.bytes, row.lines].join("\t"));
    return `path\thash\tbytes\tlines\n${body.join("\n")}\n`;
  }

  const body = rows.map((row) => [csvField(row.path), row.hash, row.bytes, row.lines].join(","));
  return `path,hash,bytes,lines\n${body.join("\n")}\n`;
}

export type Io = {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
};

const defaultIo: Io = {
  stdout: (text) => process.stdout.write(text),
  stderr: (text) => process.stderr.write(text),
};

export function run(argv: string[], io: Io = defaultIo): number {
  let config: Config;
  try {
    config = parseArgs(argv);
  } catch (error) {
    if (error instanceof UsageError) {
      if (error.message === "help") {
        io.stdout(USAGE);
        return 0;
      }
      io.stderr(`phash: ${error.message}\n\n${USAGE}`);
      return 2;
    }
    throw error;
  }

  const records: PromptRecord[] = [];
  for (const file of config.files) {
    let body: string;
    try {
      body = readFileSync(file, "utf8");
    } catch {
      io.stderr(`phash: cannot read ${file}\n`);
      return 1;
    }
    records.push(hashPrompt(file, body, config.algorithm, config.options));
  }

  const output = config.fingerprint ? `${setFingerprint(records)}\n` : renderRecords(records, config);
  if (config.out !== null) {
    writeFileSync(config.out, output, "utf8");
  } else {
    io.stdout(output);
  }
  return 0;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = run(process.argv.slice(2));
}
