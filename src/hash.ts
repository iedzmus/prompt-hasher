import { createHash } from "node:crypto";

import { countLines, normalizeText, type NormalizeOptions } from "./normalize.ts";

export type Algorithm = "sha256" | "sha1" | "sha512";

export const ALGORITHMS: Algorithm[] = ["sha256", "sha1", "sha512"];

export type PromptRecord = {
  path: string;
  hash: string;
  bytes: number;
  lines: number;
};

export function isAlgorithm(value: string): value is Algorithm {
  return (ALGORITHMS as string[]).includes(value);
}

export function hashText(text: string, algorithm: Algorithm = "sha256"): string {
  return createHash(algorithm).update(text, "utf8").digest("hex");
}

export function shortHash(hex: string, length = 12): string {
  return hex.slice(0, Math.max(4, Math.min(hex.length, length)));
}

export function hashPrompt(
  path: string,
  body: string,
  algorithm: Algorithm,
  options: NormalizeOptions,
): PromptRecord {
  const normalized = normalizeText(body, options);
  return {
    path,
    hash: hashText(normalized, algorithm),
    bytes: Buffer.byteLength(normalized, "utf8"),
    lines: countLines(normalized),
  };
}

export function setFingerprint(records: PromptRecord[]): string {
  const lines = [...records]
    .sort((left, right) => left.path.localeCompare(right.path))
    .map((record) => `${record.path}\t${record.hash}`);
  return hashText(lines.join("\n"));
}
