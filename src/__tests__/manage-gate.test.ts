/**
 * Security proof: saveLinkedInOAuthConnectionAction calls
 * requireExtensionAction(PACKAGE_NAME, "manage") as its FIRST executable
 * statement. It writes the workspace-wide LinkedIn OAuth credentials, so an
 * unprivileged caller must not be able to overwrite them.
 *
 * Where it runs: this repository's own CI skips its tests (it declares host
 * packages as optional peers), and the host's extension suites run them at the
 * commit the host pins.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** This package's own `src/`, relative to this test file. */
const SRC = join(dirname(fileURLToPath(import.meta.url)), "..");

function extractFunctionBody(source: string, fnName: string): string {
  const marker = `export async function ${fnName}`;
  const start = source.indexOf(marker);
  if (start === -1) throw new Error(`fn ${fnName} not found`);
  let i = source.indexOf("{", start);
  const bodyStart = i;
  let depth = 0;
  for (; i < source.length; i++) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}") {
      depth--;
      if (depth === 0) break;
    }
  }
  // strip the wrapping braces → just the statements between them
  return source.slice(bodyStart + 1, i);
}

/**
 * Return the body with leading whitespace + line/block comments stripped, so the
 * remainder begins at the first EXECUTABLE statement. Asserting against THIS
 * (not merely the first `await`) closes the hole where a synchronous statement
 * (e.g. a getLinkedInDeps() read or a credential write) is slipped in before the
 * gate — which would still pass a first-`await` check.
 */
function firstExecutableStatement(body: string): string {
  let s = body;
  for (;;) {
    const before = s;
    s = s.replace(/^\s+/, "");
    if (s.startsWith("//")) {
      const nl = s.indexOf("\n");
      s = nl === -1 ? "" : s.slice(nl + 1);
    } else if (s.startsWith("/*")) {
      const end = s.indexOf("*/");
      s = end === -1 ? "" : s.slice(end + 2);
    }
    if (s === before) break;
  }
  return s;
}

const SOURCE = readFileSync(
  join(SRC, "actions.ts"),
  "utf-8",
);
const GATE = `requireExtensionAction(PACKAGE_NAME, "manage")`;

describe("linkedin oauth connection action — extension manage gate", () => {
  for (const fnName of ["saveLinkedInOAuthConnectionAction"]) {
    it(`${fnName}: the FIRST executable statement is the requireExtensionAction manage gate`, () => {
      const body = extractFunctionBody(SOURCE, fnName);
      // The very first executable statement (after any comments) must be exactly
      // the awaited manage gate — nothing may run before it. The action gates on
      // the inlined PACKAGE_NAME constant (= "@cinatra-ai/linkedin-oauth-connector").
      expect(firstExecutableStatement(body).startsWith(`await ${GATE};`)).toBe(true);
    });
  }
});
