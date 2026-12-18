// @level infrastructure
// Roadkeeper — an XML text walked tag by tag, for the stacks' report readers (project-tools/adapters/stacks/junit.mjs,
// trx.mjs), the test sweep's Cobertura reader (test-sweep/coverage-readers/lib/cobertura-coverage.mjs) and the C#
// parser's project files (structure/parsers/csharp-parser/lib/project-files.mjs): a hand
// scanner over the text, bounded by its length. Comments, processing instructions and declarations are passed over;
// CDATA is handed on as text; text between tags is handed on decoded of the five named entities and the numeric ones,
// as are attribute values. A "<" opening no tag it can parse is passed over; text after the last tag is not handed on.

const NAME = /[A-Za-z_][\w.:-]*/y; // an element's or attribute's name, as report writers spell them
const ATTRIBUTE = /\s+([A-Za-z_][\w.:-]*)\s*=\s*("[^"]*"|'[^']*')/y; // a quoted value may hold ">": Node's runner leaves it
const TAG_END = /\s*(\/?)>/y; // a tag's end, "/" when it is empty
// a markup that is no element: its opening and its end
const PASSED_OVER = [["<!--", "-->"], ["<![CDATA[", "]]>"], ["<?", "?>"], ["<!", ">"]];
const NAMED = new Map([["lt", "<"], ["gt", ">"], ["amp", "&"], ["quot", "\""], ["apos", "'"]]); // XML's five entities
const MAX_CODE_POINT = 0x10ffff; // Unicode's last: a reference past it reads as "?"

const decodeCodePoint = (codePoint) => {
  const isCharacter = Number.isInteger(codePoint) && codePoint > 0 && codePoint <= MAX_CODE_POINT;
  return isCharacter ? String.fromCodePoint(codePoint) : "?";
};
const decodeReference = (entity) => (entity[1] === "x" ? decodeCodePoint(parseInt(entity.slice(2), 16)) : decodeCodePoint(parseInt(entity.slice(1), 10)));
const decodeEntities = (text) => text.replace(/&(#x[0-9a-fA-F]{1,6}|#[0-9]{1,7}|lt|gt|amp|quot|apos);/g, (_, e) => (e[0] === "#" ? decodeReference(e) : NAMED.get(e)));

// The element's attributes from `at`, a map with no prototype, and where they end.
function readAttributesAt(text, at) {
  const attributes = Object.create(null);
  let end = at;
  for (let match; (ATTRIBUTE.lastIndex = end, match = ATTRIBUTE.exec(text)); end = ATTRIBUTE.lastIndex) attributes[match[1]] = decodeEntities(match[2].slice(1, -1));
  return { attributes, end };
}

// The markup at `at`, a "<": { end, cdata } for one passed over, { end, name, close, empty, attributes } for a tag,
// { end } past a "<" that opens neither.
function readMarkupAt(text, at) {
  for (const [opening, closing] of PASSED_OVER) {
    if (!text.startsWith(opening, at)) continue;
    const stop = text.indexOf(closing, at + opening.length);
    const end = stop < 0 ? text.length : stop + closing.length;
    return { end, cdata: opening === "<![CDATA[" ? text.slice(at + opening.length, stop < 0 ? text.length : stop) : null };
  }
  const close = text[at + 1] === "/";
  NAME.lastIndex = at + (close ? 2 : 1);
  const name = NAME.exec(text);
  if (!name) return { end: at + 1 };
  const { attributes, end } = readAttributesAt(text, NAME.lastIndex);
  TAG_END.lastIndex = end;
  const tail = TAG_END.exec(text);
  return tail ? { end: TAG_END.lastIndex, name: name[0], close, empty: tail[1] === "/", attributes } : { end: at + 1 };
}

// The XML text walked in order, the reader's `state` moved by each step: `onText(state, text)` for each stretch of text
// and each CDATA, `onTag(state, tag)` for each tag, { name, close, empty, attributes, at }, `close` true for a closing
// tag, `empty` for one closed in itself, `at` where its "<" sits in the text. The state, moved.
export function walkMarkup(text, state, { onTag, onText }) {
  let at = 0;
  for (let next; (next = text.indexOf("<", at)) >= 0;) {
    if (next > at) onText(state, decodeEntities(text.slice(at, next)));
    const markup = readMarkupAt(text, next);
    if (markup.cdata != null) onText(state, markup.cdata);
    else if (markup.name) onTag(state, { ...markup, at: next });
    at = markup.end;
  }
  return state;
}
