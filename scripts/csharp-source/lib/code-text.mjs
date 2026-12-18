// @level kernel
// Roadkeeper — a C# text's code and its tokens: each comment, preprocessor line, character literal and string (regular,
// verbatim, interpolated, raw) blanked to spaces, line breaks kept, an interpolated string's holes, a raw one's too,
// kept as code. Bounded by the text's length; a comment or string that never closes, and strings nested in
// holes past STRING_DEPTH, end the code where it opens.

const STRING_DEPTH = 32; // interpolated strings nested in each other's holes: far past what code writes
const TOKEN = /@?[\p{L}_][\p{L}\p{N}_]*|\S/gu; // an identifier, `@` escaping a keyword, or one other character
const STRING_START = /(\$*)(@?)(\$*)("+)/y; // a string's opening: its `$`s, its `@`, its quotes
const RAW_QUOTES = 3; // the quotes a raw string opens with, at least
const UNCLOSED = Infinity; // where a literal that never closes ends: past any text
const NO_LITERAL = -1; // where skipLiteral says a place starts no literal or comment: before any text

// Where the line holding `at` ends: its line break, or the text's end.
const findLineEnd = (text, at) => { const end = text.indexOf("\n", at); return end < 0 ? text.length : end; };
// Where the first `closing` from `from` ends; UNCLOSED when there is none.
const findEndAfter = (text, closing, from) => { const end = text.indexOf(closing, from); return end < 0 ? UNCLOSED : end + closing.length; };
// The line `at` sits on, from 1.
const countLineAt = (text, at) => text.slice(0, at).split("\n").length;

// `walk.blanks` takes the span from `from` to `to`, blanked in the code; `to` returned.
const blank = (walk, from, to) => { walk.blanks.push([from, to]); return to; };

// Where the literal or comment at `at` ends, blanked in `walk`, UNCLOSED when it never does; NO_LITERAL when none
// starts there.
function skipLiteral(text, at, walk) {
  if (text.startsWith("//", at)) return blank(walk, at, findLineEnd(text, at));
  if (text.startsWith("/*", at)) return blank(walk, at, findEndAfter(text, "*/", at + 2));
  if (text[at] === "'") return blank(walk, at, skipCharacter(text, at));
  STRING_START.lastIndex = at;
  const opening = STRING_START.exec(text);
  return opening ? skipString(text, at, { opening, walk }) : NO_LITERAL;
}

// Where a character literal at `at` ends: past its closing quote, or the line's end when it has none.
function skipCharacter(text, at) {
  const close = text.indexOf("'", at + (text[at + 1] === "\\" ? 3 : 2));
  const end = findLineEnd(text, at);
  return close < 0 || close > end ? end : close + 1;
}

// Where the string `opening` (STRING_START's match at `at`) ends: a raw one at its run of closing quotes, an empty
// one past its two quotes, another past its body.
function skipString(text, at, { opening, walk }) {
  const [whole, dollars, verbatimMark, moreDollars, quotes] = opening;
  const verbatim = verbatimMark === "@";
  if (quotes.length >= RAW_QUOTES && !verbatim) {
    return skipRawString(text, at, { bodyStart: at + whole.length, quotes, holeBraces: dollars.length + moreDollars.length, walk });
  }
  if (quotes.length === 2 && !verbatim) return blank(walk, at, at + whole.length);
  const bodyStart = at + whole.length - quotes.length + 1;
  return skipStringBody(text, { at, bodyStart }, { verbatim, interpolated: Boolean(dollars || moreDollars), walk });
}

// Where a string opened at `at`, its body from `bodyStart`, ends, past its closing quote: its text blanked, its holes
// walked as code; UNCLOSED when it never closes or nests past STRING_DEPTH.
function skipStringBody(text, { at, bodyStart }, { verbatim, interpolated, walk }) {
  if (walk.depth > STRING_DEPTH) return UNCLOSED;
  let piece = at;
  for (let k = bodyStart; k < text.length;) {
    const c = text[k];
    const isDoubledQuote = verbatim && c === '"' && text[k + 1] === '"';
    const isHole = interpolated && c === "{" && text[k + 1] !== "{";
    if (c === '"' && !isDoubledQuote) return blank(walk, piece, k + 1);
    if (isHole) [piece, k] = skipHoleKeepingBrace(text, blank(walk, piece, k + 1), walk);
    else k += stepInString(c, { isDoubledQuote, verbatim, interpolated });
  }
  return UNCLOSED;
}

// Where a raw string opened at `at`, its body from `bodyStart`, ends, past its run of closing `quotes`: its text
// blanked, each hole, opening with `holeBraces` braces (its `$`s), walked as code; UNCLOSED when it never closes or
// nests past STRING_DEPTH.
function skipRawString(text, at, { bodyStart, quotes, holeBraces, walk }) {
  if (walk.depth > STRING_DEPTH) return UNCLOSED;
  const opening = "{".repeat(holeBraces);
  let piece = at;
  for (let k = bodyStart; k < text.length;) {
    if (text.startsWith(quotes, k)) return blank(walk, piece, k + quotes.length);
    const isHole = holeBraces > 0 && text.startsWith(opening, k) && text[k + holeBraces] !== "{";
    if (isHole) [piece, k] = skipHoleKeepingBrace(text, blank(walk, piece, k + holeBraces), walk);
    else k += 1;
  }
  return UNCLOSED;
}

// The hole from `at` walked as code (skipHole): [where the string's next blanked piece starts, where its body goes on],
// the piece starting at the hole's closing brace, so the brace is blanked with the string's text and never read as
// code; both UNCLOSED when the hole never closes.
function skipHoleKeepingBrace(text, at, walk) {
  const end = skipHole(text, at, walk);
  return [end - 1, end];
}

// The characters a string's body steps over at `c`: an escape's two, a doubled quote's or brace's two, else one.
function stepInString(c, { isDoubledQuote, verbatim, interpolated }) {
  const isEscape = c === "\\" && !verbatim;
  const isDoubledBrace = c === "{" && interpolated;
  const isPair = isEscape || isDoubledQuote || isDoubledBrace;
  return isPair ? 2 : 1;
}

// Where an interpolated string's hole from `at` ends, past its closing brace; its literals blanked in `walk`, nested
// one string deeper; UNCLOSED when it never closes.
function skipHole(text, at, walk) {
  const inner = { blanks: walk.blanks, depth: walk.depth + 1 };
  let braces = 0;
  for (let k = at; k < text.length;) {
    const end = skipLiteral(text, k, inner);
    if (end === UNCLOSED) return UNCLOSED;
    if (end !== NO_LITERAL) { k = Math.max(end, k + 1); continue; }
    if (text[k] === "}" && braces === 0) return k + 1;
    if (text[k] === "{") braces += 1;
    if (text[k] === "}") braces -= 1;
    k += 1;
  }
  return UNCLOSED;
}

// Whether `at` starts a preprocessor line: a `#` with only spaces and tabs before it on its line.
function isDirective(text, at) {
  if (text[at] !== "#") return false;
  let k = at - 1;
  while (text[k] === " " || text[k] === "\t") k -= 1;
  return k < 0 || text[k] === "\n";
}

// The text with each span of `blanks`, in order, turned to spaces, its line breaks kept.
function blankOut(text, blanks) {
  const parts = [];
  let from = 0;
  for (const [start, end] of blanks) {
    const begin = Math.min(Math.max(start, from), text.length), to = Math.max(Math.min(end, text.length), begin);
    parts.push(text.slice(from, begin), text.slice(begin, to).replace(/[^\n]/g, " "));
    from = to;
  }
  parts.push(text.slice(from));
  return parts.join("");
}

// The code of the C# text: { code, unclosedAt }, `unclosedAt` the line a comment or string that never closes opens
// on, the code ending there; else null.
export function blankLiterals(text) {
  const walk = { blanks: [], depth: 0 };
  for (let k = 0; k < text.length;) {
    const end = isDirective(text, k) ? blank(walk, k, findLineEnd(text, k)) : skipLiteral(text, k, walk);
    if (end === UNCLOSED) return { code: blankOut(text, walk.blanks).slice(0, k), unclosedAt: countLineAt(text, k) };
    k = end === NO_LITERAL ? k + 1 : Math.max(end, k + 1);
  }
  return { code: blankOut(text, walk.blanks), unclosedAt: null };
}

// The code's tokens: { tokens, lines }, `tokens` its identifiers, `@` escaping a keyword, and each other character,
// `lines` each token's line, from 1.
export function splitTokens(code) {
  const tokens = [], lines = [];
  let line = 1, counted = 0;
  for (const match of code.matchAll(TOKEN)) {
    for (; counted < match.index; counted += 1) if (code[counted] === "\n") line += 1;
    tokens.push(match[0]);
    lines.push(line);
  }
  return { tokens, lines };
}
