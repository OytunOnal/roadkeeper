// @level infrastructure
// Roadkeeper — the test cases of a JUnit XML text: each <testcase>, with the names of the <testsuite> elements around it,
// its name, classname and file attributes, its time attribute's seconds (null for none or a malformed one), and its
// outcome: FAIL with a <failure> or <error> inside, else SKIP with a <skipped>, else PASS; a FAIL's detail is its failure's message, else its text, and its text is kept beside; a SKIP's
// reason is its skip's message. The text is walked by _xml-markup.mjs, bounded by its length; CDATA counts only inside a
// failure. Reads no tag it cannot parse.

import { walkMarkup } from "../../../_xml-markup.mjs";

export const DETAIL_KEPT = 2000; // characters of a failure's text kept: its message and the first lines of its stack
const SECONDS = /^\d+(?:\.\d+)?(?:[eE][-+]?\d+)?$/; // a time attribute as JUnit writers write it: "0.070840", "1e-3"

// A time attribute's seconds; null for none or one not written as seconds.
const parseSeconds = (time) => (time !== undefined && SECONDS.test(time.trim()) ? Number(time.trim()) : null);

// A <testsuite> tag: its name opened or closed around the cases inside it.
function onSuite(state, { close, empty, attributes }) {
  if (empty) return;
  if (close) state.suites.pop();
  else state.suites.push(attributes.name ?? "");
}

// A <testcase> tag: one opened, or one closed and kept.
function onCase(state, { close, empty, attributes }) {
  if (!close) {
    state.open = { suites: [...state.suites], name: attributes.name ?? "", classname: attributes.classname ?? "",
      file: attributes.file ?? "", time: parseSeconds(attributes.time), outcome: "PASS", detail: "", text: "", skipReason: "" };
  }
  const ends = close || empty;
  if (ends && state.open) { state.cases.push(state.open); state.open = null; }
}

// A tag inside the open case: a failure or an error fails it, its text read until it closes; a skip skips a passing one,
// its message the skip's reason.
function onOutcome(state, { name, close, empty, attributes }) {
  const isFailure = name === "failure" || name === "error";
  if (isFailure && !close) { state.open.outcome = "FAIL"; state.open.detail = attributes.message ?? ""; }
  if (isFailure) state.inFailure = !close && !empty;
  const skips = name === "skipped" && !close && state.open.outcome === "PASS";
  if (skips) { state.open.outcome = "SKIP"; state.open.skipReason = attributes.message ?? ""; }
}

// The reading's state moved by one tag: the suites open, the case open, whether a failure's text is being read.
function onTag(state, tag) {
  if (tag.name === "testsuite") onSuite(state, tag);
  else if (tag.name === "testcase") onCase(state, tag);
  else if (state.open) onOutcome(state, tag);
}

// Text inside a failure, kept toward its detail.
function onText(state, text) {
  const kept = state.inFailure && state.open && state.open.text.length < DETAIL_KEPT;
  if (kept) state.open.text = (state.open.text + text).slice(0, DETAIL_KEPT);
}

// The test cases of the JUnit text, in their order: { suites, name, classname, file, time, outcome, detail, text,
// skipReason }, `time` its seconds or null, `text` the failure's text, `skipReason` a SKIP's <skipped> message, each ""
// for none.
export function junitCases(text) {
  const state = walkMarkup(text, { suites: [], open: null, inFailure: false, cases: [] }, { onTag, onText });
  return state.cases.map((c) => ({ ...c, detail: (c.detail || c.text).trim(), text: c.text.trim(), skipReason: c.skipReason.trim() }));
}
