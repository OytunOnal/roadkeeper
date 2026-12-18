// @level infrastructure
// Roadkeeper — a C# project file (`.csproj`) read for what reaches the files it compiles unwritten: whether it sets
// `ImplicitUsings` to enable or true anywhere in it, its conditions not read, and the line it does; its `<Using
// Include>` items, each a `using` its compiled files are read under, `Alias` making an alias and `Static="true"` a
// `using static`, with its line; and the files it compiles: each `.cs` file given under its folder, and each one a
// `<Compile Include>` names, `;` splitting several, read from its folder with `\` as `/`, `*` and `**` as the
// dependency rules' patterns read. A `Directory.Build.props` is read the same for `ImplicitUsings` and `<Using>` items,
// and holds for every project file at or below its folder: it compiles what they compile. Each file is outside text:
// read only as a plain file inside the root with no link on the way, under PROJECT_CAP, walked by _xml-markup.mjs,
// bounded by its length. `EnableDefaultCompileItems` turned off is not read: a file under the folder counts as compiled.

import { join, posix } from "node:path";
import { readPlainFileInside } from "../../../../_files.mjs";
import { nameUsingForm } from "../../../../csharp-source/csharp-source.mjs";
import { toSlashes } from "../../../../_text.mjs";
import { walkMarkup } from "../../../../_xml-markup.mjs";
import { globMatch, underPath } from "../../../lib/path-match.mjs";
import { isBuildProps } from "../../../lib/source-paths.mjs";

const PROJECT_CAP = 8 * 1024 * 1024; // bytes of a project file: Unity's names every compiled file, far under this
const ENABLED = new Set(["enable", "true"]); // the values that turn ImplicitUsings on, in any case

// The line `at` sits on, counted on from the walk's last count (`state.counted`, the place and its line): tags come in
// order, so the text is counted once.
function countLine(state, at) {
  for (let k = state.counted.at; k < at; k += 1) if (state.text[k] === "\n") state.counted.line += 1;
  state.counted.at = at;
  return state.counted.line;
}

// An item's `Include`, split at its `;`s, each part trimmed; none empty.
const splitInclude = (attributes) => attributes.Include.split(";").map((part) => part.trim()).filter(Boolean);

// A `<Using Include>` item's attributes as a `using`'s marks: an `Alias` makes an alias, `Static="true"` a static one.
const readUsingMarks = (attributes) => ({ isAlias: Boolean(attributes.Alias), isStatic: (attributes.Static ?? "").toLowerCase() === "true" });

// A `<Using Include>` item as the `using`s it adds, each { form, target, alias, isGlobal, namespace, block, line }.
function readUsingItem(attributes, line) {
  const form = nameUsingForm(readUsingMarks(attributes));
  return splitInclude(attributes).map((target) => ({ form, target, alias: attributes.Alias ?? null, isGlobal: false,
    namespace: "", block: "", line }));
}

// An ImplicitUsings element opened, its line kept, or closed, its line held as the enabling one when its text enables
// it and none was held before.
function onImplicitUsings(state, { close, empty, at }) {
  if (!close && !empty) { state.reading = { line: countLine(state, at), value: "" }; return; }
  const isEnabling = state.reading !== null && ENABLED.has(state.reading.value.trim().toLowerCase());
  if (isEnabling && state.implicit === null) state.implicit = state.reading.line;
  state.reading = null;
}

// The reading's state moved by one tag: an ImplicitUsings opened or closed, a `<Using>` or `<Compile>` item kept.
function onTag(state, tag) {
  if (tag.name === "ImplicitUsings") { onImplicitUsings(state, tag); return; }
  if (tag.close || tag.attributes.Include === undefined) return;
  if (tag.name === "Using") state.usings.push(...readUsingItem(tag.attributes, countLine(state, tag.at)));
  if (tag.name === "Compile") state.includes.push(...splitInclude(tag.attributes).map(toSlashes));
}

// Text inside an ImplicitUsings element, kept.
function onText(state, text) {
  if (state.reading) state.reading.value += text;
}

// The `.cs` files among `files` (paths from the root) the project file `file` compiles, its Compile `includes` read
// from its folder.
function listCompiled(file, includes, files) {
  const folder = findFolder(file);
  const patterns = includes.map((p) => posix.normalize(posix.join(folder, p)));
  const named = new Set(patterns.filter((p) => !p.includes("*")));
  const wildcards = patterns.filter((p) => p.includes("*"));
  return files.filter((f) => isAtOrBelow(f, folder) || named.has(f) || wildcards.some((p) => globMatch(p, f)));
}

// The folder holding the file at `file` (a path from the root): "" for the root.
const findFolder = (file) => (posix.dirname(file) === "." ? "" : posix.dirname(file));

// Whether the path `path` lies in the folder `folder` or below it, "" the root.
const isAtOrBelow = (path, folder) => folder === "" || underPath(path, folder);

// The file `file` under `root` read as a project file for the `.cs` files `files`: { file, implicitUsingsLine, usings,
// compiles }, `implicitUsingsLine` the line enabling ImplicitUsings, null for none; or null when it is not read.
function readProjectFile(root, file, files) {
  const text = readPlainFileInside(root, join(root, file), PROJECT_CAP);
  if (text === null) return null;
  const start = { text, counted: { at: 0, line: 1 }, reading: null, implicit: null, usings: [], includes: [] };
  const state = walkMarkup(text, start, { onTag, onText });
  return { file, implicitUsingsLine: state.implicit, usings: state.usings, compiles: listCompiled(file, state.includes, files) };
}

// A `Directory.Build.props` read (readProjectFile's) as compiling what each project file at or below its folder
// compiles, `projects` those read.
function applyToProjects(props, projects) {
  const below = projects.filter((p) => isAtOrBelow(p.file, findFolder(props.file)));
  return { ...props, compiles: [...new Set(below.flatMap((p) => p.compiles))] };
}

// The C# project files and `Directory.Build.props` files `buildFiles` under `root` read for the `.cs` files `files`,
// each { file, implicitUsingsLine, usings, compiles }, a props file's compiles its projects': { read }, or { unread },
// the first file not read.
export function readBuildFiles(root, buildFiles, files) {
  const read = [];
  for (const file of buildFiles) {
    const buildFile = readProjectFile(root, file, isBuildProps(file) ? [] : files);
    if (!buildFile) return { unread: file };
    read.push(buildFile);
  }
  const projects = read.filter((r) => !isBuildProps(r.file));
  return { read: read.map((r) => (isBuildProps(r.file) ? applyToProjects(r, projects) : r)) };
}
