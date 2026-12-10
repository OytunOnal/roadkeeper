// @level domain
// Roadkeeper — where the slice window opens in a session: at the owner's last typed message before the session's call
// adding the slice's first `active` label. Each entry comes as its facts (read-entry-facts.mjs's): { time, isTyped,
// calls }, a call's shell command its `command`.

import { findOptionValues } from "./find-option-values.mjs";

export const LABEL_SLACK = 1000; // milliseconds a label's call may come after the label's time: GitHub cuts it to the second
// milliseconds before the label searched for its call and the owner's message: step 0's first call adds the label
// seconds after the owner's message
export const LOOKBACK = 60 * 60 * 1000;
const ACTIVE = "active"; // the label marking the slice in progress
const COMMAND_PARTS = /&&|\|\||[;|\n]/; // what separates the commands of one shell command line
const ISSUE_EDIT = /\bgh\s+issue\s+edit\s+((?:#?\d{1,9}(?:\s+|$))+)/; // `gh issue edit` and the issues it names

// The issues, by number, a shell command line adds `active` to with `gh issue edit … --add-label`.
function findIssuesLabelled(command) {
  const issues = [];
  for (const part of command.split(COMMAND_PARTS)) {
    const edit = ISSUE_EDIT.exec(part);
    const labels = findOptionValues(part, "--add-label").flatMap((list) => list.split(","));
    if (edit && labels.some((label) => label.trim() === ACTIVE)) issues.push(...edit[1].match(/\d+/g).map(Number));
  }
  return issues;
}

// the times of the entries whose calls add `active` to an issue `isCounted` takes
const findLabelCalls = (facts, isCounted) => facts
  .filter((f) => f.calls.some((c) => c.command !== null && findIssuesLabelled(c.command).some(isCounted))).map((f) => f.time);

// The session's call adding the label at `label.time` to one of `label.issues`, the latest up to LABEL_SLACK after it,
// and the owner's last typed message before that call, after any call adding `active` to another issue: { called,
// opened }, `opened` null when no typed message comes between; null when the session holds no such call.
export function findOwnersMessage(facts, label) {
  const calls = findLabelCalls(facts, (n) => label.issues.includes(n)).filter((time) => time < label.time + LABEL_SLACK);
  if (!calls.length) return null;
  const called = Math.max(...calls);
  const others = findLabelCalls(facts, (n) => !label.issues.includes(n)).filter((time) => time <= called);
  const after = others.length ? Math.max(...others) : -Infinity;
  const typed = facts.filter((f) => f.isTyped && f.time > after && f.time <= called).map((f) => f.time);
  return { called, opened: typed.length ? Math.max(...typed) : null };
}
