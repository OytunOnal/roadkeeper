// @level kernel
// Roadkeeper — the walk over a C# file's tokens (code-text.mjs): its namespaces, file-scoped or block; its type
// declarations (class, struct, record, interface, enum, delegate; nested ones under their outer type) with their base
// types; its `using` directives; and the dotted names it mentions. A `class` or `struct` after `:` or `,` is a generic
// constraint, no declaration; a type keyword inside a method's body declares nothing. Bounded by the tokens: a
// declaration's header is read at most HEADER_TOKENS ahead, a dotted name at most NAME_PARTS parts.

const IDENTIFIER = /^[\p{L}_][\p{L}\p{N}_]*$/u; // a bare identifier: a name, never an escaped keyword's `@`
const TYPE_KEYWORDS = new Set(["class", "struct", "record", "interface", "enum", "delegate"]); // what declares a type
const NOT_BEFORE_DECLARATION = new Set([":", ","]); // a token before `class` in a generic constraint, never a declaration's
const HEADER_ENDS = new Set(["{", ";", "where", "=>"]); // what ends a declaration's base list
const MODIFIERS = new Set(["public", "internal", "protected", "private", "static", "sealed", "abstract", "partial",
  "readonly", "ref", "unsafe", "new", "file"]); // the words before a type keyword, `file` among them
const HEADER_TOKENS = 1024; // tokens a declaration's header is read over: far past a hand-written one
const NAME_PARTS = 16; // parts a dotted name is read over: far past a namespace and its nested types
const OPENS = new Set(["<", "(", "["]), CLOSES = new Set([">", ")", "]"]); // the brackets a header's depth counts
const SCOPE_MARKS = new Set(["{", "}", ";"]); // the tokens opening, closing or ending a declaration's scope

// The dotted name from `tokens[at]`, past a `global::`: { name, next }, `next` the index past it; "" and `at` when no
// name starts there.
function readDottedName(tokens, at) {
  const isGlobalAlias = tokens[at] === "global" && tokens[at + 1] === ":" && tokens[at + 2] === ":";
  const start = isGlobalAlias ? at + 3 : at;
  if (!IDENTIFIER.test(tokens[start] ?? "")) return { name: "", next: at };
  const parts = [tokens[start]];
  let k = start;
  while (parts.length < NAME_PARTS && isNextPart(tokens, k)) {
    k += 2;
    parts.push(tokens[k]);
  }
  return { name: parts.join("."), next: k + 1 };
}

// Whether a dotted name's part follows the token at `at`: a dot, then an identifier.
const isNextPart = (tokens, at) => tokens[at + 1] === "." && IDENTIFIER.test(tokens[at + 2] ?? "");

// The namespace the walk is in: the file's, then each block namespace open, joined by ".".
const joinCurrentNamespace = (walk) => [walk.fileNamespace, ...walk.scopes.filter((s) => s.kind === "namespace").map((s) => s.name)]
  .filter(Boolean).join(".");
// The namespace blocks the walk is in, each by its number in the file, joined by "/": "" outside any.
const joinCurrentBlock = (walk) => walk.scopes.filter((s) => s.kind === "namespace").map((s) => s.block).join("/");
// Whether the walk is outside any method's or initializer's braces: where a type or a directive is declared.
const isDeclarationPlace = (walk) => walk.scopes.every((s) => s.kind !== "other");

// A `namespace` at `at`: a file-scoped one named, or a block one, numbered, waiting for its brace. The index past
// its name.
function onNamespace(walk, tokens, at) {
  const { name, next } = readDottedName(tokens, at + 1);
  if (tokens[next] === ";") walk.fileNamespace = name;
  else walk.pending = { kind: "namespace", name, block: walk.blocks++ };
  return next;
}

// The using directive at `at`, `using` its token: { form, target, alias, next }, or null for a using statement.
function readUsing(tokens, at) {
  const isStatic = tokens[at + 1] === "static";
  const from = at + (isStatic ? 2 : 1);
  const isAlias = !isStatic && IDENTIFIER.test(tokens[from] ?? "") && tokens[from + 1] === "=";
  const { name, next } = readDottedName(tokens, isAlias ? from + 2 : from);
  const endsDirective = tokens[next] === ";" || (isStatic && tokens[next] === "<");
  if (name === "" || !(isAlias || endsDirective)) return null;
  return { form: nameUsingForm({ isAlias, isStatic }), target: name, alias: isAlias ? tokens[from] : null, next };
}

// A using directive's form: "alias", "static" or "namespace".
export function nameUsingForm({ isAlias, isStatic }) {
  if (isAlias) return "alias";
  return isStatic ? "static" : "namespace";
}

// A `using` at `at`: a directive kept with whether `global` marks it and the namespace it sits in; the index past
// its target, or past `using` for a statement.
function onUsing(walk, tokens, at) {
  const directive = isDeclarationPlace(walk) ? readUsing(tokens, at) : null;
  if (!directive) return at + 1;
  const { next, ...using } = directive;
  walk.usings.push({ ...using, isGlobal: tokens[at - 1] === "global", namespace: joinCurrentNamespace(walk), block: joinCurrentBlock(walk),
    line: walk.lines[at] });
  return next;
}

// The index past the bracketed run opening at `at`, its `<`, `(` or `[` matched; `at` when none opens there.
function skipBrackets(tokens, at) {
  if (!OPENS.has(tokens[at])) return at;
  let depth = 0;
  for (let k = at; k < Math.min(tokens.length, at + HEADER_TOKENS); k += 1) {
    if (OPENS.has(tokens[k])) depth += 1;
    if (CLOSES.has(tokens[k])) depth -= 1;
    if (depth === 0) return k + 1;
  }
  return at;
}

// The base types a declaration's header lists from `at`, its `:`: each base's dotted name, its arguments passed over.
function readBases(tokens, at) {
  if (tokens[at] !== ":") return [];
  const bases = [], end = Math.min(tokens.length, at + HEADER_TOKENS);
  for (let k = at + 1; k < end && !HEADER_ENDS.has(tokens[k]);) {
    const { name, next } = readDottedName(tokens, k);
    if (name) bases.push(name);
    k = next;
    while (k < end && isInsideBase(tokens[k])) k = Math.max(skipBrackets(tokens, k), k + 1);
    if (tokens[k] === ",") k += 1;
  }
  return bases;
}

// Whether a base list's token belongs to the base before it: neither the list's end nor the comma after the base.
const isInsideBase = (token) => token !== "," && !HEADER_ENDS.has(token);

// A delegate's name: the last identifier before its parameters' `(`, generic arguments and a tuple return type
// passed over; null for an anonymous method.
function readDelegateName(tokens, at) {
  let name = null;
  for (let k = at + 1; k < Math.min(tokens.length, at + HEADER_TOKENS);) {
    if (tokens[k] === "(" && name !== null) return name;
    if (tokens[k] === "{" || tokens[k] === ";") return null;
    if (IDENTIFIER.test(tokens[k])) name = tokens[k];
    k = Math.max(skipBrackets(tokens, k), k + 1);
  }
  return null;
}

// The name a type keyword at `at` declares, past `record class` and `record struct`: { name, next }, `next` the index
// past it; null when no name follows it.
function readDeclaredName(tokens, at) {
  if (tokens[at] === "delegate") return { name: readDelegateName(tokens, at), next: at + 1 };
  const isRecordKind = tokens[at] === "record" && (tokens[at + 1] === "class" || tokens[at + 1] === "struct");
  const next = at + (isRecordKind ? 2 : 1);
  const name = tokens[next] ?? "";
  return IDENTIFIER.test(name) && !TYPE_KEYWORDS.has(name) ? { name, next: next + 1 } : { name: null, next: at + 1 };
}

// Whether the modifiers before `at` mark the declaration `file`, local to its file.
function isFileLocal(tokens, at) {
  for (let k = at - 1; k >= 0 && MODIFIERS.has(tokens[k]); k -= 1) if (tokens[k] === "file") return true;
  return false;
}

// A type keyword at `at`: a declaration kept, with its full name and base types, its braces waiting to open; the
// index past its name.
function onTypeKeyword(walk, tokens, at) {
  const isConstraint = NOT_BEFORE_DECLARATION.has(tokens[at - 1]);
  const { name, next } = isConstraint || !isDeclarationPlace(walk) ? { name: null, next: at + 1 } : readDeclaredName(tokens, at);
  if (!name) return next;
  const outer = walk.scopes.filter((s) => s.kind === "type").map((s) => s.name);
  const namespace = joinCurrentNamespace(walk);
  const bases = tokens[at] === "delegate" ? [] : readBases(tokens, skipBrackets(tokens, skipBrackets(tokens, next)));
  walk.types.push({ name, fullName: [namespace, ...outer, name].filter(Boolean).join("."), namespace, block: joinCurrentBlock(walk),
    kind: tokens[at], isNested: outer.length > 0, isFileLocal: isFileLocal(tokens, at), bases });
  walk.pending = { kind: "type", name };
  return next;
}

// A brace or a semicolon: a scope opened (the namespace or type waiting for it, else a method's or initializer's),
// closed, or a waiting one dropped.
function onScopeMark(walk, token) {
  if (token === "{") walk.scopes.push(walk.pending ?? { kind: "other" });
  if (token === "}") walk.scopes.pop();
  walk.pending = null;
}

// A dotted name at `at`, not a member after a dot: kept once with the namespace and the namespace block it is
// mentioned in, and the line it is first mentioned on. The index past it.
function onName(walk, tokens, at) {
  const { name, next } = readDottedName(tokens, at);
  const namespace = joinCurrentNamespace(walk), block = joinCurrentBlock(walk);
  const key = `${name}\n${namespace}\n${block}`;
  if (!walk.names.has(key)) walk.names.set(key, { name, namespace, block, line: walk.lines[at] });
  return next;
}

// The walk's step at `at`: the index of the token it reads next.
function step(walk, tokens, at) {
  const token = tokens[at];
  if (token === "namespace") return onNamespace(walk, tokens, at);
  if (token === "using") return onUsing(walk, tokens, at);
  if (TYPE_KEYWORDS.has(token)) return onTypeKeyword(walk, tokens, at);
  if (SCOPE_MARKS.has(token)) onScopeMark(walk, token);
  else if (isNameStart(tokens, at)) return onName(walk, tokens, at);
  return at + 1;
}

// Whether a mentioned name starts at `at`: an identifier, not a member after a dot.
const isNameStart = (tokens, at) => IDENTIFIER.test(tokens[at]) && tokens[at - 1] !== ".";

// What the C# tokens declare and use, `lines` each token's line: { types, usings, names }. `types` each { name,
// fullName, namespace, block, kind, isNested, isFileLocal, bases }, in order; `usings` each { form: "namespace" |
// "static" | "alias", target, alias, isGlobal, namespace, block, line }; `names` each dotted name mentioned outside
// declarations' names, namespaces and directives, with its namespace, block and first line, once, in order. A `block`
// is the namespace blocks around a place, each by its number in the file, joined by "/", "" outside any: a block
// opened again is another number.
export function scanTokens(tokens, lines) {
  const walk = { fileNamespace: "", scopes: [], pending: null, blocks: 0, types: [], usings: [], names: new Map(), lines };
  for (let k = 0; k < tokens.length;) k = step(walk, tokens, k);
  return { types: walk.types, usings: walk.usings, names: [...walk.names.values()] };
}
