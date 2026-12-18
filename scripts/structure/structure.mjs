// @level main
// Roadkeeper — the structure module's entry, its one interface (ADR 0005): the structure report, the edges structure.json
// records, the paths the map covers, the stamp, the graph and its parsers, the Architecture tab's part of The Road's page, the plan's drawing,
// check and page, and its file patterns' match. It wires the module's
// disk readers and parsers (infrastructure), its use cases and rules (application, domain) and its drawing
// (presentation); everything under lib/ is private.
//
// What the module reads, under the project root: docs/roadkeeper/dependency-rules.md and structure.json, plain files under
// the cap with no link on the way (lib/disk-reads.mjs), and the files under the declared modules and the source files
// no module holds (lib/disk-facts.mjs, lib/source-files.mjs); the parsers read the code (parsers/parsers.mjs). The
// tracker snapshot and today are the caller's to read. Writes nothing.

import { structureModel } from "./lib/structure-model.mjs";
import { GRAPH, readStructureFiles } from "./lib/disk-reads.mjs";
import { diskFacts } from "./lib/disk-facts.mjs";
import { stampFile, stampedText } from "./lib/stamp-file.mjs";
import { sourceFiles } from "./lib/source-files.mjs";
import { dependencyGraph, failure } from "./lib/dependency-graph.mjs";
import { foundNowhereLine, graphLine } from "./lib/graph-lines.mjs";
import { parsersFrom } from "./parsers/parsers.mjs";
import { structureReport, undeclaredReport } from "./lib/structure-report.mjs";
import { architectureTab } from "./architecture-tab/architecture-tab.mjs";
import { readBaseline } from "./lib/inner-levels-pure.mjs";
import { STRUCTURE_UNREAD, diskLines, reportLines } from "./lib/report-lines.mjs";
import { grouped } from "./lib/cut-lines.mjs";
import { SOURCE, isCsharpBuildFile } from "./lib/source-paths.mjs";

// The structure report of the project at `root`: { declared, model, check, unread, lines, atop, diskUnread, failed }
// (lib/structure-report.mjs). `snapshot`, the tracker snapshot or null, makes an exception due by its closed
// milestones' versions; `today` by its day; `stamping`, the version a stamp is about to write, adds the coming and open
// lines; `snapshotOptional` makes a version exception with no snapshot a note line, not an unread one. A project with no
// plain docs/roadkeeper, or neither structure file in it, declares none.
export function report(root, options = {}) {
  const files = declaredFiles(root);
  if (!files) return undeclaredReport(REPORT_WORDS);
  const sm = structureModel(files.md || "", files.js || "");
  return structureReport({ sm, words: REPORT_WORDS }, { md: files.md, js: files.js, facts: diskFacts(root, sm) }, options);
}

// The words the report's use case says its lines in (lib/structure-report.mjs, lib/report-lines.mjs).
const REPORT_WORDS = { reportLines, structureUnread: STRUCTURE_UNREAD };

// The structure files of the project at `root` (lib/disk-reads.mjs), or null where it declares no structure: no plain
// docs/roadkeeper, or neither file in it.
function declaredFiles(root) {
  const files = readStructureFiles(root);
  return files.why || !files.present ? null : files;
}

// The edges structure.json records at `root`, as its file stands, not drawn again: { recorded, edges, levelled, unread }.
// `recorded`: whether its edges were read; `edges` each { from, to }, none when not recorded; `levelled` the files it
// gives a level, by path; `unread` the line saying what was not read, or null: structure.json missing, a link, over the
// cap, or not an object with `modules` and `edges` arrays, where the project declares a structure (either structure
// file); or the edges it could not read, left out.
export function recordedEdges(root) {
  const files = declaredFiles(root);
  const none = (unread) => ({ recorded: false, edges: [], levelled: [], unread });
  if (!files) return none(null);
  if (files.js === null) return none(`${GRAPH} is missing, a link or over the cap`);
  const sm = structureModel(files.md || "", files.js);
  if (sm.malformed.some((m) => m.where === "structure.json")) {
    return none(`${GRAPH} is not an object with \`modules\` and \`edges\` arrays`);
  }
  const lost = sm.malformed.filter((m) => m.where.startsWith("structure.json edges[")).length;
  const edges = sm.edges.map(({ from, to }) => ({ from, to }));
  const levelled = Object.keys(sm.fileLevels).filter((f) => sm.fileLevels[f]);
  return { recorded: true, edges, levelled, unread: lost ? `edges of ${GRAPH} not read: ${lost}; structure-check.mjs names them` : null };
}

// What the map at `root` covers, as its files stand: a test of a path from the root, with `/`, true for a source file
// (SOURCE), a C# project file or `Directory.Build.props`, or a file under a module structure.json records; none
// recorded when it cannot be read. Null where the project holds no plain dependency-rules.md, the rules a map is drawn
// by.
export function mapCoverage(root) {
  const files = readStructureFiles(root);
  if (files.why || files.md === null) return null;
  const modules = files.js === null ? [] : structureModel(files.md, files.js).modules.map((m) => `${m.path}/`);
  return (path) => SOURCE.test(path) || isCsharpBuildFile(path) || modules.some((m) => path.startsWith(m));
}

// The structure files' paths from a project's root: the dependency rules and the map.
export { GRAPH as MAP_FILE, RULES as RULES_FILE } from "./lib/disk-reads.mjs";

// What the stamp calls (lib/stamp-file.mjs), at `root`: the structure files and the disk's facts, and the disk-unread
// lines refusing it, cut as the check cuts a group.
const stampAdapters = (root) => ({
  structureFiles: () => readStructureFiles(root), facts: (sm) => diskFacts(root, sm), refusedLines: (sm, facts) => grouped(diskLines(sm, facts).disk),
});

// structure.json at `root` stamped from its disk: { text, files, digest }, the text to write in its place; or
// { refused, why }, the lines that refused it, or why it was not read.
export const stamp = (root) => stampFile(stampAdapters(root));

// The graph of the project at `root`, read by `parsers` (the Parsers port, lib/dependency-graph.mjs), stamped, its
// baseline of impure inner-level Python files carried from the structure.json there (lib/inner-levels-pure.mjs): a
// promise of { text, line, nowhereLine }, structure.json's text to write, the line saying what it holds and the line
// counting the Python imports found nowhere, null for none; or { stop, refused }, why nothing is to be written, after the
// stamp's refused lines when it refused.
export async function graph(root, parsers) {
  try {
    const sources = sourceFiles(root);
    if (sources.stop) return sources;
    const read = await dependencyGraph(sources, parsers, readBaseline(readStructureFiles(root).js));
    if (read.stop) return read;
    const stamped = stampedText(read.data, sources.md, stampAdapters(root));
    if (stamped.refused) return { stop: "the stamp refuses the lines above", refused: stamped.refused };
    return { text: stamped.text, line: graphLine(read.data, stamped.files), nowhereLine: foundNowhereLine(read.foundNowhere) };
  } catch (e) { return failure(e); }
}

// The real parsers, dependency-cruiser and TypeScript, and the Astro compiler for an `.astro` file, loaded from the
// node_modules in `packagesDir` by the read that needs them, and the PATH's Python 3 for a `.py` file: { parsers }, a
// missing install the read's stop. `given`, the folder --packages or the commands file names, as named, or null for
// the project root's; `isTypedPath`, true when the command line named it, printed then with a path's `:` and `\` kept;
// `borrow`, run before the scripts' packages load: null, or { stop } (the caller's install borrow), never run for no
// script.
export const parsers = (packagesDir, options = {}) => parsersFrom(packagesDir, options);

// The Architecture tab's part of the page, from a declared structure's report (the tab's module,
// architecture-tab/architecture-tab.mjs): { atop, html, css, js, leftOut }. `options`, handed on as they came:
// { sizeStep, linkBase, cap, sizeSteps }: drawn at `sizeStep`, from `sizeSteps` or the tab's own; past the last step
// the drawing is left out under the page's `cap`. `linkBase` starts file links.
export const architecture = (declared, options) => architectureTab(declared, options);

// Whether a path from a project's root, with forward slashes, matches a file pattern: `*` within a segment, `**` across
// whole segments, as dependency-rules.md's patterns read.
export { globMatch } from "./lib/path-match.mjs";

// What a source file's path ends with, the files the structure reads: scripts/tools/write-structure.py restamps
// them, its own copy held to this one.
export { SOURCE } from "./lib/source-paths.mjs";

// The plan's drawing, check and page, from the plan's module (plan/plan.mjs): `planDraw(root, specPath)` and
// `planCheck(root, specPath, basePath)`, each { lines, failed }, and `planPage(root, specPath, cap)`, { page, lines,
// failed }, its drawings under the page's `cap`.
export { planCheck, planDraw, planPage } from "./plan/plan.mjs";
