# Roadkeeper's tools

Read this when setting up Roadkeeper's tools in a project: genesis's walking skeleton, adopt's tour, or the slice a session start asks for. The tools are the green, the merge guard, red-before, same-cases, reader-tests, the check at write, the test sweep's page, slice-runs, the retro's table of a slice's runs, and transcript-lines, the retro's transcript reader; each script's header in `${CLAUDE_PLUGIN_ROOT}/scripts/` says its command. All but slice-runs and transcript-lines read the project's `docs/roadkeeper/commands.json`; until it exists, the hooks let everything pass.

Take the steps in order.

1. **Commands file.** Write `docs/roadkeeper/commands.json` from the commands the project already runs, its CI's first:

   ```json
   { "stack": "js-ts",
     "green": [["npm", "run", "build"], ["{tests}"], ["npm", "run", "lint"]],
     "tests": "tests/**/*.test.ts",
     "runTests": ["npx", "vitest", "run", "--reporter=junit", "--outputFile={out}", "{files}"],
     "beforeTests": [["npm", "run", "build"]],
     "lintFile": ["npx", "eslint", "--format", "json", "{file}"],
     "readByNothing": ["docs/**"] }
   ```

   - `stack`: `js-ts`, `python` or `csharp` (Stacks).
   - `green`: the steps, run in order from the root; the first red one stops it. A step `["{tests}"]` runs every test file through `runTests`, and only through it can a red test file be rerun alone; with `runTests` set and no such step, the green says so before its steps run.
   - `tests`: the test files' pattern; the stack's own when left out.
   - `runTests`: one run of named test files writing a per-case report: `{files}` becomes the files, each its own argument (`csharp`: one filter of their classes), `{out}` the report's path (`csharp`: a results folder).
   - `runCases` (optional): `runTests` choosing cases, for the test sweep's runs of one file without some of its cases: `{files}` becomes the file, and an argument holding `{case}` is repeated once per case kept, `{case}` its id as the stack's adapter reads it from the report (`csharp`: written once, one filter of every kept case). Without `runCases`, the sweep runs no test file and each card says it was not read for coverage.
   - `beforeTests` (optional): what the tests need built first on an older tree.
   - `lintFile` (optional): the linter on one file, `{file}` its path: the check at write.
   - `suppressionRecords` (optional): suppression records in ESLint's shape (`{ path: { rule: { count } } }`) that ESLint does not find itself, their paths from the root. Beside a refusal, the check at write names a rule past a record's count and rows left under a moved file's old path; it finds ESLint's own record as ESLint does.
   - `readByNothing` (optional): files no step reads, as the CI's ignored paths; `docs/roadkeeper/**` when left out. A tree differing from a green one only in these runs the doc tests alone.
   - `readByStepsOnly` (optional): the step-read files, files only the green's own steps read, never a test (a plugin manifest a step checks), as the patterns `readByNothing` takes. A tree differing from a green one only in these and `readByNothing`'s, a step-read file among them, runs every step but `["{tests}"]`, then the doc tests, and is stamped green; it never lands unstamped.
   - `docTests` (optional, with `runTests`): the doc tests, the test files that read a `readByNothing` or `readByStepsOnly` file; a test reading files it does not name (a sweep) goes here too. Once it names a test, a document-only commit lands only on its own green stamp; empty or absent, it lands on a nearby one. Once declared, `[]` included, a test naming a listed path, or reaching one through a test helper it imports where `structure.json` records the edge, in neither this list nor `notDocTests` turns the green red; until then the green prints a line for it.
   - `notDocTests` (optional): test files that name a listed path, themselves or through a helper, but read none, such as one writing a fixture copy.
   - An entry of either list naming no file turns the green red.
   - `runLists` (optional): the run lists, files listing commands a test runs (a hooks file, git hooks, package scripts), as paths or the patterns `readByNothing` takes. Where `structure.json` records the edges, `reader-tests` lists a test naming a run list for each script the run list names by its path, and for what that script imports; the green's `--rerun-failed` and same-cases' suite records read the same reach.
   - `install` (optional): the folder holding the installed packages, its path from the root; the stack's when left out. While it is missing and a lockfile beside it pins packages, the green refuses with nothing run, its first line the step that installs it. Never `.venv`: its editable install points at the main checkout's source, so a copy's tests would import the main checkout's code.
   - `filesPerRun` (optional): how many test files one run of `runTests` takes; the stack's when left out.

   Each command is an argument list, its program a bare name on the PATH, run with no shell: a step that needs `&&` or a pipe becomes a package script.

2. **Lint rules.** With no ESLint yet, install it (and `typescript-eslint` for TypeScript); the suppressions below need 9.24 or later. Run `node ${CLAUDE_PLUGIN_ROOT}/scripts/copy-lint-rules.mjs` at the root: it writes the plugin's rules into `roadkeeper-lint/`, committed. Load them in `eslint.config.mjs`:

   ```js
   import { readFileSync } from "node:fs";
   import { preset } from "./roadkeeper-lint/lint.mjs";

   const ceilings = JSON.parse(readFileSync("docs/roadkeeper/ceilings.json", "utf8"));
   export default [{ ignores: ["roadkeeper-lint/", ".run/"] }, ...preset({ ceilings })];
   ```

   The preset takes the place of the config's own shape limits. A TypeScript project keeps its parser's config and hands the preset its files: `preset({ ceilings, files: ["src/**/*.ts"] })`; after the preset, it turns ESLint's `no-unused-vars` off and typescript-eslint's `@typescript-eslint/no-unused-vars` on, since the core rule misreads types. The linter joins `green`, and `lintFile` names it. The green turns red while the copy differs from the plugin's, naming this command. When the copy's last line names `npx eslint --suppress-rule roadkeeper/inner-levels-pure .` (the first copy carrying that rule, which holds kernel, domain and application files pure), run it in the same step: it records the rule's existing breaches in `eslint-suppressions.json`, committed, so nothing goes red.

3. **Ceilings.** Write `docs/roadkeeper/ceilings.json` as `{}` and run the linter over the project (`npx eslint --format json .`). Each file `max-lines` refuses gets a row with the count ESLint names, its path from the config's folder: `{ "src/route.ts": { "lines": 2342 } }`. The file cannot grow past it; once within 400 lines, `roadkeeper/ceiling-paid-off` refuses it until its row goes.

4. **Suppressions.** With the Ceilings in, `npx eslint --suppress-all .` records every other breach in `eslint-suppressions.json`, committed. A file's count of a rule cannot grow; `npx eslint --prune-suppressions .` drops the ones paid off.

5. **Structure.** Where `docs/roadkeeper/dependency-rules.md` exists, run `node ${CLAUDE_PLUGIN_ROOT}/scripts/structure-check.mjs`. Each hard, stale or unread line turns the green red: fix it, or write a hard line as an exception with its version (`structure.md`, Known debt). After adopt's tour, the structure command waits for the first slice (`structure.md`, Adopting), and the green is red until then. On a Python project the structure command counts the code's imports, tests aside, that it found neither in a search place (the importing file's folder, each folder above it, the root, `src/`) nor in the standard library: the map may be missing those imports' arrows.

6. <a id="ignored-files"></a>**Ignored files.** `.gitignore` names `.run/`, where the green's stamp and agents' scratch live, and `docs/roadkeeper/issues.json`, the tracker's snapshot the hooks and the `road` command rewrite.

7. **Standards.** `CODING_STANDARDS.md`'s Commands carry the line for Roadkeeper's tools as genesis's template has it (`${CLAUDE_PLUGIN_ROOT}/skills/genesis/references/coding-standards.md`): their commands live only in Roadkeeper's `briefing.md`.

8. **Green.** Run `node ${CLAUDE_PLUGIN_ROOT}/scripts/green.mjs` at the root. Done when it ends on `green: stamped <tree>`.

## Stacks

- **`js-ts`**: cases read from a JUnit report; the install is `node_modules`; the default tests `**/*.test.ts`.
  - Vitest: `["npx", "vitest", "run", "--reporter=junit", "--outputFile={out}", "{files}"]`.
  - Node's runner: `["node", "--import", "tsx", "--test", "--test-reporter=junit", "--test-reporter-destination={out}", "--test-reporter=spec", "--test-reporter-destination=stdout", "{files}"]`: the second reporter prints why a test file could not load, which the JUnit report leaves out.
  - ESLint for `lintFile`: `["npx", "eslint", "--format", "json", "{file}"]`.
- **`python`**: cases read from a JUnit report; lint read from the line `path:line:col: CODE message`; no install; the default tests `**/test_*.py` and `**/*_test.py`, all in one run. Run each tool through `uv run`, which builds every worktree's and copy's own environment from uv's cache; the install is never `.venv` (step 1).
  - pytest: `["uv", "run", "pytest", "--continue-on-collection-errors", "--junitxml={out}", "{files}"]`: a test file pytest cannot import fails as one case, and the other files' cases are still read.
  - ruff for `lintFile`: `["uv", "run", "ruff", "check", "--output-format=concise", "{file}"]`; flake8's default line reads the same, and pylint's as `["uv", "run", "pylint", "--msg-template={path}:{line}:{column}: {msg_id} {msg}", "{file}"]`.
  - Roadkeeper's lint rules reach a Python project at review; its own linter, at write.
- **`csharp`**: cases read from `dotnet test`'s TRX report, each in the test file declaring its class; lint read from MSBuild's line `path(line,col): severity CODE: message [project]`; no install (NuGet's cache serves every worktree); the default tests `**/*Tests.cs`, all in one run. Tried on `dotnet` 10.0.405 with NUnit, xUnit and MSTest; TRX is built into `dotnet test`, so no package needs adding. A Unity project names a tests pattern leaving out the editor's own tests, which `dotnet test` does not run.
  - `runTests`: `["dotnet", "test", "<test project or solution>", "--logger", "trx", "--results-directory", "{out}", "--filter", "{files}"]`: each test project writes its own TRX into `{out}`, and `{files}` becomes one filter of the classes the run's files declare, so a red file reruns alone.
  - `runCases`: `["dotnet", "test", "<test project or solution>", "--logger", "trx", "--results-directory", "{out}", "--filter", "{case}"]`: `{case}` becomes one filter of the kept cases' methods, so an xUnit or MSTest data row runs with its method's other rows. The test sweep adds coverlet's collector, `--collect "XPlat Code Coverage"`, before a `--` and the run settings after it, and reads its Cobertura file from `{out}`: the test project keeps the `coverlet.collector` package .NET's test templates ship.
  - `lintFile`: `["dotnet", "format", "<solution>", "--verify-no-changes", "--include", "{file}"]`: a file in no project of the solution passes unchecked. About 4 s a write; a file that is not C# passes in about 2.7 s. A file that does not parse passes too, with no line, so the check at write cannot see it; the green's `dotnet test` build catches it. The IDE unused-name codes, left to the commit, and the analyzers' codes print only where the project's `.editorconfig` raises them.

A linked worktree with no install of its own gets the main checkout's linked in while its `package-lock.json` beside the install matches the main checkout's byte for byte; otherwise each tool says to install in the worktree, or in the main checkout when it has none. The borrow reads npm's `package-lock.json` alone: a project pinning with another package manager installs in each worktree. `node ${CLAUDE_PLUGIN_ROOT}/scripts/borrow-install.mjs` lays that link alone, before a suite run through the project's own runner.

## Another stack

A stack no adapter reads gets its own in the plugin, once: `scripts/project-tools/adapters/stacks/<stack>.mjs`, registered in `adapters.mjs`, whose header says what an adapter gives. Add its recipe under Stacks.
