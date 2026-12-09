#!/usr/bin/env node
// Layer-purity checks for @moa/core. Usage: node check-core-purity.mjs <src-dir>
//
// 1. Imports: only relative paths and decimal.js, temporal-polyfill, uuid.
// 2. Hidden inputs: no clock, randomness or environment reads.
// 3. Casts: `as` type assertions only under <src-dir>/support/ (`as const` and
//    import/export aliases are not casts).
//
// Comments and string contents are blanked before 2 and 3, so prose like
// "paid as agreed" can't trip them. Known gaps, acceptable for a guard rail:
// regex literals are not lexed, `<T>x` angle-bracket assertions are not
// detected (prefer `as`; the checker treats both the same), and line endings
// are assumed to be LF (`.gitattributes` normalizes the repo to LF).

import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";

const ALLOWED_PACKAGES = new Set(["decimal.js", "temporal-polyfill", "uuid"]);
// `\s*\??\.\s*` also matches `Date . now` and `Date?.now`; comments are already
// blank, so `Math /* x */ .random` is caught too.
const DOT = String.raw`\s*\??\.\s*`;
const HIDDEN_INPUTS = new RegExp(
  [
    String.raw`\bDate${DOT}now\b`,
    String.raw`\bnew\s+Date\b`,
    String.raw`\bTemporal${DOT}Now\b`,
    String.raw`\bMath${DOT}random\b`,
    String.raw`\bcrypto${DOT}randomUUID\b`,
    String.raw`\bprocess${DOT}`,
    String.raw`\bglobalThis\b`,
  ].join("|"),
  "g",
);

/**
 * Returns two same-length views of `text`: `noComments` (comments blanked,
 * strings kept) and `code` (comments and string contents blanked). Newlines are
 * kept, so offsets map to the same line numbers as the original.
 */
export function blank(text) {
  const noComments = text.split("");
  const code = text.split("");
  const blankAt = (view, i) => {
    if (view[i] !== "\n") view[i] = " ";
  };
  // A stack of template-literal brace depths: inside `${ … }` we lex as code.
  const templateDepths = [];
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    const next = text[i + 1];
    if (c === "/" && next === "/") {
      while (i < text.length && text[i] !== "\n") {
        blankAt(noComments, i);
        blankAt(code, i);
        i++;
      }
    } else if (c === "/" && next === "*") {
      const end = text.indexOf("*/", i + 2);
      const stop = end === -1 ? text.length : end + 2;
      for (; i < stop; i++) {
        blankAt(noComments, i);
        blankAt(code, i);
      }
    } else if (c === '"' || c === "'") {
      i++;
      while (i < text.length && text[i] !== c && text[i] !== "\n") {
        if (text[i] === "\\") blankAt(code, i++);
        blankAt(code, i++);
      }
      i++;
    } else if (c === "`" || (c === "}" && templateDepths.at(-1) === 0)) {
      if (c === "}") templateDepths.pop();
      i++;
      let interpolation = false;
      while (i < text.length && text[i] !== "`") {
        if (text[i] === "\\") {
          blankAt(code, i++);
          blankAt(code, i++);
        } else if (text[i] === "$" && text[i + 1] === "{") {
          templateDepths.push(0);
          i += 2;
          interpolation = true;
          break;
        } else {
          blankAt(code, i++);
        }
      }
      // After `${`, the next character is code (possibly an inner template's
      // opening backtick), so only a loop that reached the closing backtick
      // consumes it.
      if (!interpolation && text[i] === "`") i++;
    } else {
      if (templateDepths.length > 0) {
        if (c === "{") templateDepths[templateDepths.length - 1]++;
        if (c === "}") templateDepths[templateDepths.length - 1]--;
      }
      i++;
    }
  }
  return { noComments: noComments.join(""), code: code.join("") };
}

const lineOf = (text, index) => text.slice(0, index).split("\n").length;

/**
 * Module specifiers: static, side-effect, re-export and dynamic imports.
 * Matched in `code`, where string contents are blank, so text inside an
 * ordinary string ("paid from 'cash'") can't look like an import. The
 * specifier itself is then read from `noComments` at the same offsets.
 */
export function moduleSpecifiers(code, noComments) {
  const patterns = [
    /\b(?:import|export)\b[^;"'`]*?\bfrom\s*(["'])([^"'\n]*)\1/dg,
    /\bimport\s*(["'])([^"'\n]*)\1/dg,
    /\bimport\s*\(\s*(["'`])([^"'`\n]*)\1/dg,
    /\brequire\s*\(\s*(["'])([^"'\n]*)\1/dg,
  ];
  const found = [];
  for (const pattern of patterns) {
    for (const m of code.matchAll(pattern)) {
      const [start, end] = m.indices[2];
      found.push({ specifier: noComments.slice(start, end), index: m.index });
    }
  }
  return found;
}

/** `as` assertions in code with comments and strings already blanked. */
export function casts(code) {
  // Aliases in import/export lists and namespace imports aren't assertions.
  const withoutAliases = code
    // An optional default import may come first: `import Default, { A as B }`.
    .replace(/\b(?:import|export)\s+(?:type\s+)?(?:[\w$]+\s*,\s*)?\{[^}]*\}/g, (s) => s.replace(/[^\n]/g, " "))
    .replace(/\b(?:import|export)\s+(?:[\w$]+\s*,\s*)?\*\s+as\b/g, (s) => s.replace(/[^\n]/g, " "));
  return [...withoutAliases.matchAll(/\bas\s+(?!const\b)(?=[\w$({[<"'`])/g)].map((m) => m.index);
}

export function checkFile(path, text, { inSupport }) {
  const { noComments, code } = blank(text);
  const problems = [];
  for (const { specifier, index } of moduleSpecifiers(code, noComments)) {
    if (!specifier.startsWith(".") && !ALLOWED_PACKAGES.has(specifier)) {
      problems.push({ path, line: lineOf(text, index), message: `disallowed import "${specifier}"` });
    }
  }
  for (const m of code.matchAll(HIDDEN_INPUTS)) {
    const what = m[0].replace(/\s*(\??\.)\s*/g, "$1").replace(/\s+/g, " ");
    problems.push({ path, line: lineOf(text, m.index), message: `hidden input "${what}"` });
  }
  if (!inSupport) {
    for (const index of casts(code)) {
      problems.push({ path, line: lineOf(text, index), message: "`as` cast outside src/support/" });
    }
  }
  return problems;
}

function* sourceFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* sourceFiles(path);
    else if (/\.[cm]?ts$/.test(entry.name)) yield path;
  }
}

export function checkDir(srcDir) {
  const problems = [];
  for (const path of sourceFiles(srcDir)) {
    const inSupport = relative(srcDir, path).split(sep)[0] === "support";
    problems.push(...checkFile(path, readFileSync(path, "utf8"), { inSupport }));
  }
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const srcDir = process.argv[2];
  if (!srcDir) {
    console.error("usage: check-core-purity.mjs <src-dir>");
    process.exit(2);
  }
  const problems = checkDir(srcDir);
  for (const p of problems) console.log(`::error file=${p.path},line=${p.line}::${p.message}`);
  console.log(problems.length === 0 ? "layer purity: clean" : `layer purity: ${problems.length} problem(s)`);
  process.exit(problems.length === 0 ? 0 : 1);
}
