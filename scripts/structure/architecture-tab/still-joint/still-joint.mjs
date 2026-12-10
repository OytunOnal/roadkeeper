// @level presentation
// Roadkeeper — what a page joining two still drawings, each in a frame of its own, writes around them: the plan page's
// one bar of −, + and Fit, its style, and the script joining the two (lib/tab-joint.mjs), embedding each of its functions,
// and the client's pressZoomButton, by its own source. Pure.

import { functionSources } from "../../../_function-sources.mjs";
import { pressZoomButton } from "../lib/tab-dom.mjs";
import * as tabJointPart from "./lib/tab-joint.mjs";

// The joint's parts, from the drawing's zoom buttons' markup, their style and the focus frame's declarations
// ({ zoomHtml, buttonCss, focusFrame }): { html, the bar; css; js, a function's text the page calls with its frames'
// ids, { leading, matching }: the frame whose drawing sets the places, and the frame drawn at them }.
export function writeStillJoint({ zoomHtml, buttonCss, focusFrame }) {
  return {
    html: `<div class="sv-joint" id="sv-joint" role="group" aria-label="Both drawings">${zoomHtml}</div>`,
    css: `\n  .sv-joint { display: flex; gap: 8px; justify-content: flex-end; margin: 0 0 6px; }\n${buttonCss}\n  .sv-joint button:focus-visible { ${focusFrame} }\n`,
    js: `(function(ids){\n${functionSources(tabJointPart)}\n${pressZoomButton.toString()}\njoinStillDrawings(ids);\n})`,
  };
}
