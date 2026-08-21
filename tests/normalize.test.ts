import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_OPTIONS,
  NormalizeSpecError,
  countLines,
  normalizeText,
  parseNormalizeSpec,
} from "../src/normalize.ts";

test("crlf line endings become lf", () => {
  assert.equal(normalizeText("a\r\nb\rc"), "a\nb\nc");
});

test("trailing spaces and tabs are trimmed per line", () => {
  assert.equal(normalizeText("one  \ntwo\t\n"), "one\ntwo\n");
});

test("collapse squeezes runs and blank lines", () => {
  const options = { ...DEFAULT_OPTIONS, collapse: true };
  assert.equal(normalizeText("a   b\n\n\n\nc", options), "a b\n\nc");
});

test("byte order mark is stripped", () => {
  assert.equal(normalizeText("\ufeffhello"), "hello");
});

test("lowercase folds the body after trimming", () => {
  assert.equal(normalizeText("Hello World  "), "Hello World");
  const options = { ...DEFAULT_OPTIONS, lowercase: true };
  assert.equal(normalizeText("Hello World  ", options), "hello world");
});

test("spec tokens enable flags", () => {
  const options = parseNormalizeSpec("collapse,lowercase");
  assert.equal(options.collapse, true);
  assert.equal(options.lowercase, true);
  assert.equal(options.lineEndings, true);
});

test("none disables every flag", () => {
  const options = parseNormalizeSpec("none");
  for (const value of Object.values(options)) assert.equal(value, false);
});

test("unknown token raises a spec error", () => {
  assert.throws(() => parseNormalizeSpec("trim-trailing,shout"), NormalizeSpecError);
});

test("countLines treats empty text as zero lines", () => {
  assert.equal(countLines(""), 0);
  assert.equal(countLines("a\nb\n"), 2);
});
