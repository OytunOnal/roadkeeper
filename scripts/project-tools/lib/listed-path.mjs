// @level domain
// Roadkeeper — the listed-path match: whether a path is one a commands file's list of file patterns names
// (`readByNothing`, `readByStepsOnly`), the green's own inputs never among them. A pattern reads as the structure
// module's file patterns do, through the `matches` the entry hands in.

// The green's own inputs: its commands, the structure check's two files, and the Ceilings the project's lint config reads
export const GREEN_READS = Object.freeze(["docs/roadkeeper/commands.json", "docs/roadkeeper/dependency-rules.md",
  "docs/roadkeeper/structure.json", "docs/roadkeeper/ceilings.json"]);

// Whether one of the patterns names the path, a repository path with `/` between its folders, and the green does not
// read it itself. `matches(pattern, path)`: the file-pattern match.
export const isListedPath = (path, patterns, matches) => !GREEN_READS.includes(path) && patterns.some((pattern) => matches(pattern, path));
