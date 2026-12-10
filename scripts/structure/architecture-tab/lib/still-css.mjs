// @level presentation
// Roadkeeper — the Architecture drawing's style as a still drawing, the plan page's, laid over the tab's own
// (architecture-tab.mjs). Pure.

// The custom property holding the planned change's colour, the token file's, which the still drawing's key
// (still-key.mjs) draws in too
export const PLANNED_COLOUR_VAR = "--planned-change";
// The custom property holding the colour of a rule a plan breaks, the token file's bright red, the key's too
export const BREAK_COLOUR_VAR = "--bad-hot";
// A planned box's border, thicker than the tab's own so a plan's boxes stand out; the key's blue mark as thick
export const PLANNED_BOX_WIDTH = 4;
// A planned arrow's line, thicker than the tab's own so a plan's arrows stand out; the key's arrow as thick
export const PLANNED_ARROW_WIDTH = 3;

// A still drawing's style over the tab's: the drawing filling its frame, its stage all of it under the count line, no
// detail beside it;
// nothing to click, so the stage's grab over boxes and arrows, and no frame when a press gives it the wheel. The planned
// change's marks, from the token file's planned-change: a planned box's thick border, or, where the box breaks a rule,
// its red or orange border kept and a ring in it outside; a planned arrow's solid line, at full strength unless dimmed,
// in the planned colour, or in its rule's where it breaks one, the bright red for red; its head the tab's own open
// chevron in its line's colour. A box the plan turns red or orange, its border as thick as a planned box's, bright red
// or orange; one so before the plan too keeps the tab's.
export const STILL_CSS = `
  .sv.still { left: 0; transform: none; width: auto; margin: 0; height: 100vh; box-sizing: border-box; display: flex; flex-direction: column; }
  .sv.still .sv-main, .sv.still .sv-wrap { display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; }
  .sv.still .sv-stage { flex: 1 1 auto; height: auto; min-height: 0; }
  .sv.still .card, .sv.still .edge-hit { cursor: inherit; }
  .sv.still .sv-stage.held::after { content: none; }
  .sv .card.planned .body { stroke: var(${PLANNED_COLOUR_VAR}, currentColor); stroke-width: ${PLANNED_BOX_WIDTH}; }
  .sv .card.planned.bad .body { stroke: var(--bad, currentColor); } .sv .card.planned.exc .body { stroke: var(--warn, currentColor); }
  .sv .card .planned-ring { fill: none; stroke: var(${PLANNED_COLOUR_VAR}, currentColor); stroke-width: ${PLANNED_BOX_WIDTH}; }
  .sv .card .seam { fill: var(${PLANNED_COLOUR_VAR}, currentColor); font: 600 13.5px var(--body); }
  .sv .edge.planned, .sv .edge.planned-break { stroke-width: ${PLANNED_ARROW_WIDTH}; opacity: 1; }
  .sv .edge.planned { stroke: var(${PLANNED_COLOUR_VAR}, currentColor); }
  .sv .edge.planned.dim, .sv .edge.planned-break.dim { opacity: .25; }
  .sv marker.planned path { stroke: var(${PLANNED_COLOUR_VAR}, currentColor); }
  .sv .edge.bad.planned-break, .sv marker.planned-break path { stroke: var(${BREAK_COLOUR_VAR}, currentColor); }
  .sv .card.new-break .body { stroke-width: ${PLANNED_BOX_WIDTH}; }
  .sv .card.new-break.bad .body { stroke: var(${BREAK_COLOUR_VAR}, currentColor); } .sv .card.new-break.exc .body { stroke: var(--warn, currentColor); }
`;
