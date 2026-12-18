// @level infrastructure
// Roadkeeper — the test results of a TRX text, the report `dotnet test --logger trx` writes: each <UnitTestResult>,
// joined by its testId to its <UnitTest>'s <TestMethod>, its className and its name ("" when none names them), its
// testName, its duration's seconds (null for none or one not written as hh:mm:ss), and its outcome: `Passed` PASS,
// `NotExecuted` SKIP, any other FAIL; a FAIL's detail is its <Message>, else its <StackTrace>, the stack trace kept
// beside as its text; a SKIP's reason is its <Message>. The text is walked by _xml-markup.mjs, bounded by its length; a
// message or stack trace is kept to DETAIL_KEPT characters, its line ends read as "\n". Reads no tag it cannot parse.

import { DETAIL_KEPT } from "./junit.mjs";
import { walkMarkup } from "../../../_xml-markup.mjs";

const DURATION = /^(\d{1,9}):(\d{2}):(\d{2}(?:\.\d{1,9})?)$/; // a TRX duration: "00:00:00.0001540"
// the elements of a result's <ErrorInfo> whose text is read, each to the field of the open result it fills
const KEPT_TEXTS = new Map([["Message", "message"], ["StackTrace", "stackTrace"]]);
const OUTCOMES = new Map([["Passed", "PASS"], ["NotExecuted", "SKIP"]]); // a TRX outcome as a case's; any other fails

// A duration attribute's seconds; null for none or one not written as hh:mm:ss.
function parseDuration(duration) {
  const said = DURATION.exec(duration ?? "");
  return said ? Number(said[1]) * 3600 + Number(said[2]) * 60 + Number(said[3]) : null;
}

// A <UnitTestResult> tag: one opened, or one closed and kept; an empty one kept at once.
function onResult(state, { close, empty, attributes }) {
  if (!close) {
    state.open = { testId: attributes.testId ?? "", testName: attributes.testName ?? "", time: parseDuration(attributes.duration),
      outcome: attributes.outcome ?? "", message: "", stackTrace: "" };
  }
  const isEnd = close || empty;
  if (isEnd && state.open) { state.results.push(state.open); state.open = null; }
}

// A <UnitTest> or its <TestMethod>: the test's id opened, and its method named, { className, name }.
function onDefinition(state, { name, close, empty, attributes }) {
  if (name === "UnitTest") state.testId = close || empty ? null : attributes.id ?? null;
  else if (state.testId !== null && !close) {
    state.methodOf.set(state.testId, { className: attributes.className ?? "", name: attributes.name ?? "" });
  }
}

// The reading's state moved by one tag: the result open, the text read inside it, the test definition open.
function onTag(state, tag) {
  if (tag.name === "UnitTestResult") onResult(state, tag);
  else if (state.open && KEPT_TEXTS.has(tag.name)) state.reading = tag.close || tag.empty ? null : KEPT_TEXTS.get(tag.name);
  else if (tag.name === "UnitTest" || tag.name === "TestMethod") onDefinition(state, tag);
}

// Text inside a result's message or stack trace, kept to DETAIL_KEPT characters.
function onText(state, text) {
  const field = state.open && state.reading;
  if (field && state.open[field].length < DETAIL_KEPT) state.open[field] = (state.open[field] + text).slice(0, DETAIL_KEPT);
}

// A text with its line ends read as "\n", trimmed.
const trimLines = (text) => text.replace(/\r\n?/g, "\n").trim();

// A result as a test result: { className, methodName, testName, time, outcome, detail, text, skipReason }.
function readResult(result, methodOf) {
  const outcome = OUTCOMES.get(result.outcome) ?? "FAIL";
  const [message, stack] = [trimLines(result.message), trimLines(result.stackTrace)];
  const isFailed = outcome === "FAIL";
  const method = methodOf.get(result.testId) ?? { className: "", name: "" };
  return { className: method.className, methodName: method.name, testName: result.testName, time: result.time, outcome,
    detail: isFailed ? message || stack : "", text: isFailed ? stack : "", skipReason: outcome === "SKIP" ? message : "" };
}

// The test results of the TRX text, in their order (readResult's); none when it holds no result it can read.
export function readTrxResults(text) {
  const state = walkMarkup(text, { results: [], open: null, reading: null, testId: null, methodOf: new Map() }, { onTag, onText });
  return state.results.map((r) => readResult(r, state.methodOf));
}
