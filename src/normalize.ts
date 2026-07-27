export type NormalizeOptions = {
  lineEndings: boolean;
  trimTrailing: boolean;
  collapse: boolean;
  lowercase: boolean;
  stripBom: boolean;
};

export const DEFAULT_OPTIONS: NormalizeOptions = {
  lineEndings: true,
  trimTrailing: true,
  collapse: false,
  lowercase: false,
  stripBom: true,
};

const SPEC_KEYS: Record<string, keyof NormalizeOptions> = {
  "line-endings": "lineEndings",
  "trim-trailing": "trimTrailing",
  collapse: "collapse",
  lowercase: "lowercase",
  bom: "stripBom",
};

export class NormalizeSpecError extends Error {}

function allKeys(): (keyof NormalizeOptions)[] {
  return Object.keys(SPEC_KEYS).map((token) => SPEC_KEYS[token]);
}

export function parseNormalizeSpec(spec: string): NormalizeOptions {
  const tokens = spec
    .split(",")
    .map((token) => token.trim())
    .filter((token) => token.length > 0);
  if (tokens.length === 0) throw new NormalizeSpecError("empty normalize spec");

  const options: NormalizeOptions = { ...DEFAULT_OPTIONS };
  for (const token of tokens) {
    if (token === "none") {
      for (const key of allKeys()) options[key] = false;
      continue;
    }
    if (token === "default") {
      Object.assign(options, DEFAULT_OPTIONS);
      continue;
    }
    const key = SPEC_KEYS[token];
    if (key === undefined) throw new NormalizeSpecError(`unknown normalize token: ${token}`);
    options[key] = true;
  }
  return options;
}

export function normalizeText(input: string, options: NormalizeOptions = DEFAULT_OPTIONS): string {
  let text = input;
  if (options.stripBom && text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  if (options.lineEndings) text = text.replace(/\r\n?/g, "\n");
  if (options.trimTrailing) {
    text = text
      .split("\n")
      .map((line) => line.replace(/[ \t]+$/, ""))
      .join("\n");
  }
  if (options.collapse) {
    text = text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  }
  if (options.lowercase) text = text.toLowerCase();
  return text;
}

export function normalizeLabel(options: NormalizeOptions): string {
  const active = Object.keys(SPEC_KEYS).filter((token) => options[SPEC_KEYS[token]]);
  return active.length === 0 ? "none" : active.join("+");
}

export function countLines(text: string): number {
  if (text.length === 0) return 0;
  const lines = text.split("\n");
  if (lines[lines.length - 1] === "") lines.pop();
  return lines.length;
}
