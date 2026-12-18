// @level domain
// Roadkeeper — the arguments of a test run, the commands file's `runTests` or `runCases` with their marks filled:
// `{files}`, an argument of its own, the run's files as the stack's adapter writes them (adapters.mjs' `writeFiles`);
// `{out}`, anywhere in an argument, the run's results path; `{case}`, its argument repeated once per value the adapter
// writes for the kept cases (`writeCases`); and the arguments a stack's own coverage collector adds, before any `--`.

export const FILES = "{files}"; // runTests' argument the test files take the place of
const OUT = "{out}";     // runTests' text the run's results path takes the place of
const CASE = "{case}";   // runCases' text a kept case's id takes the place of, its argument repeated for each
const SETTINGS_MARK = "--"; // the argument past which a runner reads its own settings, not options: dotnet test's

// runTests' arguments for a run of `files` in the tree at `root`: `{files}` as the stack's adapter writes them, `{out}`
// the results file.
export const expandArguments = (argv, { adapter, root, files, out }) =>
  argv.flatMap((a) => (a === FILES ? adapter.writeFiles({ root, files }) : [a.replaceAll(OUT, out)]));

// runCases' arguments for one test file in the tree at `root`: `{files}` the file and an argument holding `{case}`
// once per value `{case}` takes for the kept cases `keep`, both as the stack's adapter writes them, `{out}` the
// results path.
export const expandArgumentsForCases = (argv, { adapter, root, file, keep, out }) => argv.flatMap((argument) => {
  if (argument === FILES) return adapter.writeFiles({ root, files: [file] });
  const outFilled = argument.replaceAll(OUT, out);
  if (!outFilled.includes(CASE)) return [outFilled];
  return adapter.writeCases({ keep }).map((value) => outFilled.replaceAll(CASE, value));
});

// `argv` with `added` before its first SETTINGS_MARK argument, else at its end.
export function insertBeforeSettings(argv, added) {
  const at = argv.indexOf(SETTINGS_MARK);
  return at < 0 ? [...argv, ...added] : [...argv.slice(0, at), ...added, ...argv.slice(at)];
}
