// @level presentation
// Roadkeeper — a still drawing's key to its planned marks, each drawn as the drawing draws it (still-css.mjs), then what
// it means. Pure.

import { BREAK_COLOUR_VAR, PLANNED_ARROW_WIDTH, PLANNED_BOX_WIDTH, PLANNED_COLOUR_VAR } from "./still-css.mjs";

// The key's marks: a planned box's blue border and a planned arrow's blue line, a broken rule's bright red arrow, the
// seam mark
const STILL_KEY_HTML = `<span class="still-key"><svg width="18" height="12" aria-hidden="true"><rect x="2" y="2" width="14" height="8" style="fill: none; stroke: var(${PLANNED_COLOUR_VAR}); stroke-width: ${PLANNED_BOX_WIDTH}"/></svg>`
  + `<svg width="34" height="12" aria-hidden="true"><line x1="0" y1="6" x2="32" y2="6" style="stroke: var(${PLANNED_COLOUR_VAR}); stroke-width: ${PLANNED_ARROW_WIDTH}"/><path d="M25,1 L32,6 L25,11" style="fill: none; stroke: var(${PLANNED_COLOUR_VAR}); stroke-width: 2"/></svg> `
  + `<b>Blue</b>: a box or arrow the plan adds, or a box it moves. `
  + `<svg width="34" height="12" aria-hidden="true"><line x1="0" y1="6" x2="32" y2="6" style="stroke: var(${BREAK_COLOUR_VAR}); stroke-width: ${PLANNED_ARROW_WIDTH}"/><path d="M25,1 L32,6 L25,11" style="fill: none; stroke: var(${BREAK_COLOUR_VAR}); stroke-width: 2"/></svg> `
  + `<b>Bright red or orange, thick</b>: an arrow or a box it makes break a rule. `
  + `<b>◇ seam</b>: a seam it names.</span>`;
// The key's style: its words in the planned colour, its marks on the words' middle, the blue box and arrow apart
const STILL_KEY_CSS = `
  .still-key b { color: var(${PLANNED_COLOUR_VAR}); font-weight: 600; }
  .still-key svg { vertical-align: middle; }
  .still-key svg + svg { margin-left: 4px; }
`;

// The key a page joining still drawings places on one line above them: { html, an inline element; css }
export const STILL_KEY = { html: STILL_KEY_HTML, css: STILL_KEY_CSS };
