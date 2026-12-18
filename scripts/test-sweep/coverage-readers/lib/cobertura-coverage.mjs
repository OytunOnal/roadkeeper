// @level infrastructure
// Roadkeeper — a stack's own coverage collector, read for the test sweep from the Cobertura files it writes: in a C#
// project coverlet's, which `dotnet test --collect "XPlat Code Coverage"` writes at <folder>/<guid>/coverage.cobertura.xml,
// <folder> the run's results folder (`--results-directory {out}`), the stack's adapter adding the collector's arguments
// to the run (project-tools' `collectsCoverage`). Reads only that file in each plain folder of the run's folder, the
// results files beside them left alone, at most MAX_DATA_FILES, each a
// plain file under DATA_CAP, walked by _xml-markup.mjs: each <class>'s `filename` under each <source>, the first that
// `codeFile` names as the project's code, and each of its <line>s whose `hits` is a whole number above 0. A class's file
// outside the root, or in no <source>, is passed over; one that is not a plain file with no link on the way from the
// root, and a Cobertura file past its cap, are skipped and counted, never read. A run writing none is said as code not
// read; a stack with no collector reads nothing and says nothing.

import { mkdirSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { lexists, noLinkOnTheWay, readPlainFile, readPlainFileStats } from "../../../_files.mjs";
import { walkMarkup } from "../../../_xml-markup.mjs";
import { MAX_DATA_FILES } from "./data-files.mjs";
import { joinReaches, Reach } from "../../lib/reached-lines.mjs";

const COBERTURA_FILE = "coverage.cobertura.xml"; // the name coverlet's collector gives its file in its GUID folder
const DATA_CAP = 64 * 1024 * 1024; // bytes of one Cobertura file: a line element for each line of every class
const HITS = /^\d{1,15}$/; // a line's `hits`, a count of times it ran
// what a card says when its file's run wrote no Cobertura file
const NOT_READ = "Its C# code was not read for coverage: add the `coverlet.collector` package to the test project; "
  + "its run wrote no coverage.cobertura.xml.";

// The run's folder made, for the collector to write under, only when the stack collects (`project.collectsCoverage`):
// no variable, the stack's adapter naming it in the run's arguments.
function makeRunFolder(folder, project) {
  if (project.collectsCoverage) mkdirSync(folder, { recursive: true });
  return {};
}

// The Cobertura files under `folder`, one in each plain folder in it: { paths } or { paths: [], unlisted }, the
// error's code, when it cannot be listed.
function listCoberturaFiles(folder) {
  try {
    const folders = readdirSync(folder, { withFileTypes: true }).filter((e) => e.isDirectory());
    return { paths: folders.map((e) => join(folder, e.name, COBERTURA_FILE)) };
  } catch (e) { return { paths: [], unlisted: String(e.code ?? "an error") }; }
}

// Whether a <line>'s attributes say it ran: its `hits` a whole number above 0.
const hasRun = ({ hits }) => HITS.test(hits ?? "") && Number(hits) > 0;

// The reading's state moved by one tag: a <source> opened or closed, a <class> opened or closed, a <line> that ran
// kept on the class open.
function onTag(state, { name, close, empty, attributes }) {
  const isOpening = !close && !empty;
  const isRunLine = name === "line" && state.open !== null && hasRun(attributes);
  if (name === "source") state.isInSource = isOpening;
  else if (name === "class") state.open = isOpening ? { filename: attributes.filename ?? "", lines: [] } : null;
  else if (isRunLine) state.open.lines.push(Number(attributes.number));
  if (name === "class" && state.open) state.classes.push(state.open);
}

// Text inside a <source>, kept as a source.
function onText(state, said) {
  if (state.isInSource) state.sources.push(said.trim());
}

// The Cobertura text's sources and classes: { sources, classes }, each class { filename, lines }, its lines' numbers
// with hits above 0.
function readSourcesAndClasses(text) {
  const { sources, classes } = walkMarkup(text, { sources: [], classes: [], isInSource: false, open: null }, { onTag, onText });
  return { sources, classes };
}

// A class's file as the project's code: { code, path }, its path from the root and its absolute path, from the first
// source under which `codeFile` names it; null when none does.
function placeClassFile(filename, sources, codeFile) {
  for (const source of sources) {
    const path = resolve(source, filename);
    const code = codeFile(path);
    if (code !== null) return { code, path };
  }
  return null;
}

// The lines one Cobertura text reached in the project's code: { reach, skipped }, `skipped` its classes' files that are
// not plain files with no link on the way. `project`: { root, codeFile }.
function readCoberturaReach(text, { root, codeFile }) {
  const { sources, classes } = readSourcesAndClasses(text);
  const reach = new Reach();
  let skipped = 0;
  for (const { filename, lines } of classes) {
    const placed = filename ? placeClassFile(filename, sources, codeFile) : null;
    if (!placed) continue;
    if (!isPlainFileIn(root, placed.path)) { skipped += 1; continue; }
    reach.add(placed.code, lines.filter((n) => Number.isSafeInteger(n) && n > 0));
  }
  return { reach, skipped };
}

// Whether the file at `path` is a plain file with no link on the way from `root`.
function isPlainFileIn(root, path) {
  try { return noLinkOnTheWay(root, path) && Boolean(readPlainFileStats(path)); } catch { return false; }
}

// What the collector of one run wrote into `folder`: { reached, skipped, unread }, `reached` the lines of the project's
// code it reached (a reach), `skipped` the Cobertura files and classes' files not read, `unread` { language, unlisted }
// when the folder could not be listed, else NOT_READ when the run wrote no Cobertura file, else null. A stack with no
// collector (`project.collectsCoverage` false) reads nothing. `project`: { root, codeFile, collectsCoverage }.
function read(folder, project) {
  if (!project.collectsCoverage) return { reached: new Reach(), skipped: 0, unread: null };
  const { paths, unlisted } = listCoberturaFiles(folder);
  const found = paths.filter(lexists);
  const texts = found.slice(0, MAX_DATA_FILES).map((path) => readPlainFile(path, DATA_CAP)).filter((t) => t !== null);
  const readings = texts.map((text) => readCoberturaReach(text, project));
  const reached = joinReaches(readings.map((r) => r.reach));
  const skipped = found.length - texts.length + readings.reduce((n, r) => n + r.skipped, 0);
  if (unlisted) return { reached, skipped, unread: { language: "C#", unlisted } };
  return { reached, skipped, unread: found.length ? null : NOT_READ };
}

// The Cobertura reader: its name, its run's folder made, and its read.
export const coberturaCoverage = { name: "cobertura", makeRunFolder, read };
