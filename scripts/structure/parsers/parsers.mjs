// @level infrastructure
// Roadkeeper — the Parsers port's adapter (../lib/dependency-graph.mjs), its one entry; everything in its folders is
// private. A list of the language parsers, each taking its files by their ending: the scripts'
// (script-parser/script-parser.mjs), the JavaScript, TypeScript and Astro files, then Python's
// (python-parser/python-parser.mjs), the `.py` files, then C#'s (csharp-parser/csharp-parser.mjs), the `.cs` files and
// the project files (`.csproj`, `Directory.Build.props`) given beside them.
// A parser with no files given is not run, so no package is loaded and no Python looked for when there are none; a parser's stop ends
// the read; the tool line names each parser that ran, in the list's order. A file given over 1 MB, the bound on a source file, stops the read before any parser opens one; each
// parser bounds its own walks.

import { statSync } from "node:fs";
import { join } from "node:path";
import { isCsharp, isPython, isScript } from "../lib/source-paths.mjs";
import { csharpParser } from "./csharp-parser/csharp-parser.mjs";
import { mergeResults } from "./lib/merge-results.mjs";
import { SOURCE_MAX_BYTES, sizeStop } from "./lib/source-bounds.mjs";
import { pythonParser } from "./python-parser/python-parser.mjs";
import { scriptParser } from "./script-parser/script-parser.mjs";

// The parsers that load from the folder `dir`: { parsers }, the packages loaded by the read that needs them, `borrow`
// run first when it is given; `given` the folder as named, `isTypedPath` whether the command line named it
// (script-parser/script-parser.mjs).
export function parsersFrom(dir, { given = null, isTypedPath = false, borrow = null } = {}) {
  const languageParsers = [
    { takes: isScript, read: (root, toRead) => scriptParser({ dir, given, isTypedPath, borrow }, root, toRead) },
    { takes: isPython, read: pythonParser },
    { takes: isCsharp, read: csharpParser },
  ];
  return { parsers: { read: (root, sources) => readCode(languageParsers, root, sources) } };
}

// what the port's `read` gives (dependency-graph.mjs), or the size gate's stop, or a parser's: each parser of the list
// reads the files it takes, the project files beside them, and their results merge (lib/merge-results.mjs)
async function readCode(languageParsers, root, { files, declared, projects }) {
  const oversizedFile = [...files, ...declared].find((f) => statSync(join(root, f)).size > SOURCE_MAX_BYTES);
  if (oversizedFile !== undefined) return sizeStop(oversizedFile);
  const results = [];
  for (const { takes, read } of languageParsers) {
    const taken = files.filter(takes);
    if (!taken.length) continue;
    const parsed = await read(root, { files: taken, declared: declared.filter(takes), projects });
    if (parsed.stop) return parsed;
    results.push(parsed);
  }
  return mergeResults(results);
}
