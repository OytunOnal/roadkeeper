// @level infrastructure
// Roadkeeper — the test sweep's run folders on disk: each run's folder under the work folder, a folder in it for each
// coverage reader (coverage-readers.mjs), the run's results beside them, what the readers read there, and the folder
// removed once read. A stack with a collector of its own writes its results and its collector's files into one
// folder, the collector's reader's. The sweep's entry hands them to its runs (sweep-runs.mjs).

import { rmSync } from "node:fs";
import { join } from "node:path";
import { COVERAGE_READERS, STACK_COLLECTOR_FOLDER } from "../coverage-readers/coverage-readers.mjs";

// The run folders under `work`, the coverage read as `project` ({ root, codeFile, collectsCoverage }) names the
// project's code: `make({ file, keep, name })`, each reader's folder made under the run's folder `name` names, { run,
// folder }, `run` the run's { file, keep, addedEnv, out } as the project tools take it, `out` the collector's reader's
// folder for a stack that collects, else a results file; `read(folder)`, each reader's { name, reached, skipped,
// unread } of the run in `folder`; `remove(folder)`, the folder removed.
export function openRunFolders(work, project) {
  const make = ({ file, keep, name }) => {
    const folder = join(work, name);
    const addedEnv = Object.assign(Object.create(null), ...COVERAGE_READERS.map((r) => r.makeRunFolder(join(folder, r.name), project)));
    const out = join(folder, project.collectsCoverage ? STACK_COLLECTOR_FOLDER : "results.xml");
    return { run: { file, keep, addedEnv, out }, folder };
  };
  const read = (folder) => COVERAGE_READERS.map((r) => ({ name: r.name, ...r.read(join(folder, r.name), project) }));
  const remove = (folder) => rmSync(folder, { recursive: true, force: true });
  return { make, read, remove };
}
