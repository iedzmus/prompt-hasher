import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { DEFAULT_OPTIONS } from "../src/normalize.ts";
import { hashPrompt, hashText, isAlgorithm, setFingerprint, shortHash } from "../src/hash.ts";
import { UsageError, parseArgs, renderRecords, run } from "../src/cli.ts";

const OPTIONS = { ...DEFAULT_OPTIONS };

test("hash is stable across crlf and lf", () => {
  const unix = hashPrompt("a.md", "hello\nworld\n", "sha256", OPTIONS);
  const windows = hashPrompt("b.md", "hello\r\nworld\r\n", "sha256", OPTIONS);
  assert.equal(unix.hash, windows.hash);
  assert.equal(unix.lines, 2);
});

test("lowercase normalization changes the digest", () => {
  const strict = hashPrompt("a.md", "Hello", "sha256", OPTIONS);
  const loose = hashPrompt("a.md", "Hello", "sha256", { ...OPTIONS, lowercase: true });
  assert.notEqual(strict.hash, loose.hash);
});

test("algorithms produce different digests", () => {
  assert.notEqual(hashText("x", "sha256"), hashText("x", "sha1"));
  assert.equal(hashText("x", "sha256").length, 64);
});

test("isAlgorithm rejects unknown names", () => {
  assert.equal(isAlgorithm("sha256"), true);
  assert.equal(isAlgorithm("md5"), false);
});

test("shortHash clamps the length", () => {
  assert.equal(shortHash("abcdef0123456789", 8), "abcdef01");
  assert.equal(shortHash("abcdef", 99).length, 6);
});

test("setFingerprint ignores input order", () => {
  const first = hashPrompt("a.md", "one", "sha256", OPTIONS);
  const second = hashPrompt("b.md", "two", "sha256", OPTIONS);
  assert.equal(setFingerprint([first, second]), setFingerprint([second, first]));
});

test("parseArgs collects files and flags", () => {
  const config = parseArgs(["--algo", "sha1", "--format", "json", "a.md", "b.md"]);
  assert.equal(config.algorithm, "sha1");
  assert.equal(config.format, "json");
  assert.deepEqual(config.files, ["a.md", "b.md"]);
});

test("parseArgs rejects an empty file list", () => {
  assert.throws(() => parseArgs(["--short"]), UsageError);
});

test("renderRecords emits a csv header and one row per file", () => {
  const record = hashPrompt("prompts/plan.md", "hello", "sha256", OPTIONS);
  const config = parseArgs(["prompts/plan.md"]);
  const lines = renderRecords([record], config).trimEnd().split("\n");
  assert.equal(lines[0], "path,hash,bytes,lines");
  assert.equal(lines.length, 2);
  assert.match(lines[1], /^prompts\/plan\.md,[0-9a-f]{64},5,1$/);
});

test("run hashes a file on disk", () => {
  const dir = mkdtempSync(join(tmpdir(), "phash-"));
  const file = join(dir, "prompt.md");
  writeFileSync(file, "hello\r\n", "utf8");
  let out = "";
  const code = run(["--format", "json", file], {
    stdout: (text) => {
      out += text;
    },
    stderr: () => {},
  });
  assert.equal(code, 0);
  assert.match(out, /"hash": "[0-9a-f]{64}"/);
});
