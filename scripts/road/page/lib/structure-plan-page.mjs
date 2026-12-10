// @level presentation
// Roadkeeper — the structure plan's page: a slice's plan drawn before and after, each side the Architecture tab's still
// drawing the structure module drew, under a one-line key to its planned marks, in The Road's tokens and fonts, light
// or dark by the system's setting. Pure: the heading, the token file's text and the two drawings' parts in, the
// page's HTML out. The heading is the tracker's text, escaped here.
//
// The drawing's client finds its parts by fixed ids, so each side is a document of its own, an iframe's srcdoc; a frame
// takes the page's colour scheme from the system as the page does. The drawings' joint (the after side's `joint`) puts
// one bar of −, + and Fit above both and draws them as one picture, the after side setting the places.

import { plural } from "../../../_text.mjs";
import { escapeHtml } from "../../../_words.mjs";
import { FONTS_LINK, tokensUnreadLine } from "./page-head.mjs";
import { roadIcon } from "./road-icon.mjs";

// The frames' ids, by side, which the joint finds them by
const FRAME_IDS = { before: "plan-before", after: "plan-after" };
// The page's ground and its frames': no margin, the page's colours and body text
const GROUND_STYLE = `
  html, body { margin: 0; background: var(--ground); color: var(--ink); font: 14px/1.45 var(--body); }
`;
// The page's style: the page as tall as the window, never scrolling; the heading, the key and the joint's bar over the
// two sides, side by side, each frame as tall as the window leaves
const PAGE_STYLE = `${GROUND_STYLE}  main { padding: 12px 20px; height: 100vh; box-sizing: border-box; display: flex; flex-direction: column; }
  h1 { font: 600 20px var(--display); margin: 0 0 8px; }
  .unread { color: var(--warn); }
  .key { margin: 0 0 10px; color: var(--muted); }
  .sides { flex: 1 1 auto; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); gap: 16px; }
  .sides section { display: flex; flex-direction: column; min-height: 0; }
  .sides h2 { font: 600 13px var(--body); letter-spacing: .07em; text-transform: uppercase; color: var(--muted); margin: 0 0 6px; }
  .sides iframe { display: block; width: 100%; flex: 1 1 auto; min-height: 0; box-sizing: border-box; border: 1px solid var(--line); background: var(--ground); }
`;
// The key, one line above the drawings at 1280 px: the after side's key to its planned marks (`marks`, its html), then,
// when the box cap left neighbours out (`cut`: { neighbours, boxes }), how many
function writeKeyHtml(marks, cut) {
  const left = cut && cut.neighbours ? ` ${plural(cut.neighbours, "neighbouring module")} not drawn (${cut.boxes} boxes at most).` : "";
  return `<p class="key">${marks}${left}</p>`;
}

// One side's frame: a document of its own holding its drawing's part ({ html, css, js }) in the token file's colours.
function writeFrameHtml(part, tokenCss) {
  return [`<!doctype html>`, `<meta charset="utf-8">`, FONTS_LINK, `<style>${tokenCss}\n${GROUND_STYLE}${part.css}</style>`, part.html, `<script>${part.js}\n</script>`, ``].join("\n");
}

// The page: `heading`, the spec's number and title; `cut`, the neighbours the box cap left out ({ neighbours, boxes });
// `tokens`, the token file ({ path, css }, css null when unread); `before` and `after`, the two sides' drawings, the
// after side's joint joining them and its key placed above them. Its title and its heading name the spec.
export function structurePlanPageHtml({ heading, cut, tokens, before, after }) {
  const title = `Structure plan: ${heading}`, tokenCss = tokens.css == null ? "" : tokens.css, { joint, key } = after;
  const side = (name, id, part) => `<section><h2>${name}</h2><iframe id="${id}" title="${name}" srcdoc="${escapeHtml(writeFrameHtml(part, tokenCss))}"></iframe></section>`;
  return [
    `<!doctype html>`, `<meta charset="utf-8">`, `<meta name="viewport" content="width=device-width, initial-scale=1">`,
    `<title>${escapeHtml(title)}</title>`, roadIcon(tokens.css), FONTS_LINK, `<style>${tokenCss}\n${PAGE_STYLE}${key.css}${joint.css}</style>`,
    `<main lang="en">`,
    tokens.css == null ? tokensUnreadLine(tokens.path) : "",
    `<h1>${escapeHtml(title)}</h1>`,
    writeKeyHtml(key.html, cut),
    joint.html,
    `<div class="sides">${side("Before", FRAME_IDS.before, before)}${side("After", FRAME_IDS.after, after)}</div>`,
    `</main>`,
    `<script>${joint.js}(${JSON.stringify({ leading: FRAME_IDS.after, matching: FRAME_IDS.before })});\n</script>`,
  ].filter(Boolean).join("\n") + "\n";
}
