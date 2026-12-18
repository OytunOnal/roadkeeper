// @level kernel
// Roadkeeper — the C# text scan, its module's one entry; everything under lib/ is private. A scan of a C# file's text,
// bounded by its length: comments, preprocessor lines, character literals and strings (regular, verbatim, interpolated,
// raw) are passed over, an interpolated string's holes read as code (lib/code-text.mjs); then its namespaces, type
// declarations, base types, `using` directives and the names it mentions, these two with their lines, are read
// (lib/type-scan.mjs). A comment or
// string that never closes, or strings nested in holes past 32, end the scan where it opens. A word inside a comment
// or string declares and mentions nothing. A `using`'s form, "alias", "static" or "namespace", is named here
// (nameUsingForm) for a `using` written outside C# text too.

import { blankLiterals, splitTokens } from "./lib/code-text.mjs";
import { scanTokens } from "./lib/type-scan.mjs";

export { nameUsingForm } from "./lib/type-scan.mjs";

const CLASS_KINDS = new Set(["class", "struct", "record"]); // the kinds of type a test can live in

// What the C# text declares and uses: { types, usings, names, unclosedAt } (lib/type-scan.mjs's scanTokens), read up
// to a comment or string that never closes, `unclosedAt` the line it opens on, else null.
export function scanCsharp(text) {
  const { code, unclosedAt } = blankLiterals(text);
  const { tokens, lines } = splitTokens(code);
  return { ...scanTokens(tokens, lines), unclosedAt };
}

// The classes, structs and records the C# text declares outside any other type, in their order: { namespace, name },
// `namespace` "" for none.
export function listDeclaredClasses(text) {
  return scanCsharp(text).types.filter((t) => !t.isNested && CLASS_KINDS.has(t.kind)).map(({ namespace, name }) => ({ namespace, name }));
}
