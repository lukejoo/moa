import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { blank, checkDir } from "./check-core-purity.mjs";

const fixture = (name) => join(import.meta.dirname, "fixtures", name);

test("clean code passes: single quotes, aliases, as const, prose in comments and strings", () => {
  assert.deepEqual(checkDir(fixture("clean")), []);
});

test("every planted violation is reported, on the right line", () => {
  const found = checkDir(fixture("violations")).map((p) => `${p.line}: ${p.message}`);
  assert.deepEqual(found.toSorted(), [
    '1: disallowed import "node:fs"',
    '2: disallowed import "zod"',
    '3: disallowed import "react"',
    '4: disallowed import "pg"',
    "5: `as` cast outside src/support/",
    "6: `as` cast outside src/support/",
    "6: `as` cast outside src/support/",
    '7: hidden input "Date.now"',
    '8: hidden input "new Date"',
    '9: hidden input "process."',
    '10: hidden input "globalThis"',
    "11: `as` cast outside src/support/",
    '12: hidden input "Date.now"',
    '13: hidden input "Math.random"',
    '14: hidden input "Date.now"',
    '15: disallowed import "node:fs"',
    "16: `as` cast outside src/support/",
  ].toSorted());
});

test("blanking keeps length and line breaks", () => {
  const text = 'a // x\n"s" `t${b}u` /* c\n d */ e';
  const { noComments, code } = blank(text);
  assert.equal(noComments.length, text.length);
  assert.equal(code.split("\n").length, text.split("\n").length);
  assert.match(code, /\bb\b/); // template expressions stay visible as code
  assert.doesNotMatch(code, /[xstcd]/); // comment, string and template text are blanked
});
