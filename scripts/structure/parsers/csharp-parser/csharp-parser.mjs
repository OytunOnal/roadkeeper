// @level infrastructure
// Roadkeeper — the C# part of the Parsers port (../parsers.mjs): the `.cs` files given, each read as a plain file inside
// the root with no link on the way and scanned as text (scripts/csharp-source), no package loaded and no program run;
// and the project files given (`.csproj`, `Directory.Build.props`), each read as lib/project-files.mjs reads it, its
// `<Using>` items read as `using`s of the files it compiles. A file's edges go to the files declaring each type it names, as
// lib/type-resolution.mjs resolves them; a base type is also an `implements` or `inheritance` edge; a type no file
// given declares draws none. A file's declarations are its top-level types, exported unless `file` marks them; its
// outside uses, for purity, are lib/outside-uses.mjs's, a project file's with them. A `.cs` file holding a comment or
// string that never closes stops the read, its step first, naming the file and the line it opens on; so does a file
// that is not read. Two misses, the scan reading text and not C#'s meaning: an extension method called as `x.Foo()`
// draws no edge to the file declaring it; a member named as a type (a property `Score` beside a type `Score`) draws an
// extra one.

import { join } from "node:path";
import { readPlainFileInside } from "../../../_files.mjs";
import { scanCsharp } from "../../../csharp-source/csharp-source.mjs";
import { printable } from "../../lib/printable.mjs";
import { SOURCE_MAX_BYTES } from "../lib/source-bounds.mjs";
import { findQualifiedRoots, listOutsideUses, listProjectUses } from "./lib/outside-uses.mjs";
import { readBuildFiles } from "./lib/project-files.mjs";
import { findEdges, indexTypes, makeTypeResolver } from "./lib/type-resolution.mjs";

const TOOL = "C# text scan"; // the reader structure.json's tool names: the scan, which has no version of its own
const DECLARATION_KINDS = new Map([["class", "class"], ["struct", "class"], ["record", "class"], ["interface", "type"],
  ["enum", "type"], ["delegate", "type"]]); // a C# type's kind as the port names declarations

// The stop for a file the read could not open, its step first.
const makeUnreadStop = (file) => ({ stop: `make ${printable(file)} a plain file inside the project, or name it under ## Ignore in `
  + "docs/roadkeeper/dependency-rules.md: it is not read" });

// The scan of the file `file` under `root`, with its `file`; or the stop for a file not read or not scanned.
function scanFile(root, file) {
  const text = readPlainFileInside(root, join(root, file), SOURCE_MAX_BYTES);
  if (text === null) return makeUnreadStop(file);
  const scanned = scanCsharp(text);
  if (scanned.unclosedAt !== null) {
    return { stop: `close the comment or string opening at line ${scanned.unclosedAt} of ${printable(file)}: it does not scan as C#` };
  }
  return { file, ...scanned };
}

// A scanned file's declarations as the port gives them: each top-level type once, { name, kind, exported }.
function listDeclarations(scan) {
  const topLevel = scan.types.filter((t) => !t.isNested);
  const byName = new Map(topLevel.map((t) => [t.name, { name: t.name, kind: DECLARATION_KINDS.get(t.kind), exported: !t.isFileLocal }]));
  return [...byName.values()];
}

// The `.cs` files `files` scanned under `root`: { scans }, or the first file's stop.
function scanFiles(root, files) {
  const scans = [];
  for (const file of files) {
    const scanned = scanFile(root, file);
    if (scanned.stop) return scanned;
    scans.push(scanned);
  }
  return { scans };
}

// Each scan with `projectUsings`, the `<Using>` items of every project file compiling it.
function addProjectUsings(scans, projects) {
  const compiling = projects.map((p) => ({ usings: p.usings, files: new Set(p.compiles) }));
  return scans.map((scan) => ({ ...scan, projectUsings: compiling.filter((p) => p.files.has(scan.file)).flatMap((p) => p.usings) }));
}

// What the scan reads of the `.cs` files given and their project files: { read, heritage, declarations, tool,
// foundNowhere, outsideUses }, as the port gives them, the declarations `declared`'s; or { stop }.
export function csharpParser(root, { files, declared, projects }) {
  const scanned = scanFiles(root, files);
  if (scanned.stop) return scanned;
  const projectFiles = readBuildFiles(root, projects, files);
  if (projectFiles.unread) return makeUnreadStop(projectFiles.unread);
  const scans = addProjectUsings(scanned.scans, projectFiles.read);
  const index = indexTypes(scans), wanted = new Set(declared), declarations = Object.create(null);
  const edges = scans.map((scan) => ({ file: scan.file, ...findEdges(scan, index) }));
  for (const scan of scans) if (wanted.has(scan.file)) declarations[scan.file] = listDeclarations(scan);
  const roots = findQualifiedRoots(scans, index);
  const fileUses = scans.flatMap((scan) => listOutsideUses(scan, { index, resolve: makeTypeResolver(scan, index), roots }));
  return {
    tool: TOOL, read: edges.map(({ file, imports }) => ({ file, imports })), heritage: edges.flatMap((e) => e.heritage),
    declarations, foundNowhere: [], outsideUses: [...fileUses, ...projectFiles.read.flatMap((p) => listProjectUses(p, index))],
  };
}
