# Roadkeeper

A Claude Code plugin that runs a project from an idea to a maintained product on top of Matt Pocock's skills, with the work on the project's issue tracker.

## Language

### The package

**Roadkeeper**:
The plugin (formerly Spine, until v3.0.0), and its contribution: which stage runs when, where the human decides, and what the work leaves on the tracker.
_Avoid_: pipeline (a run is a pipeline; the package is Roadkeeper), framework

**Workshop**:
The private repository where Roadkeeper is built, its tracker and records.
_Avoid_: source repository, monorepo

**Public copy**:
The public repository holding one release's plugin tree, updated at each release.
_Avoid_: mirror, fork

**Genesis**:
The run-once mode, idea to v1. Entry skill `/roadkeeper:genesis`.
_Avoid_: bootstrap, setup

**Steward**:
The run-forever mode: a report is classified, diagnosed against the promise it broke, offered as options, and fixed through a slice. Entry skill `/roadkeeper:steward`.
_Avoid_: maintenance mode

**Tidy-up**:
The run that lands a milestone's close's upkeep: the owner types it after the critique and leaves; it reads the project's upkeep sources fresh, fixes and lands each item a written rule takes, each its own merge, landed in a batch on a green, and revertable alone, and leaves a page saying what landed, what was skipped and why, the skipped asked of the owner right after. Entry skill `/roadkeeper:tidy-up`.
_Avoid_: night run, maintenance mode (Steward's), cleanup

**Batch**:
Up to 10 tidy-up items merged one by one on the run branch, each its own merge, and landed on the default branch together behind one green.
_Avoid_: wave, group

**Plan share**:
The share of the owner's plan's weekly limit used, as Claude Code's status line reports it; a tidy-up run's page gives it at the run's start and end.
_Avoid_: quota, usage percent

**Plan reading**:
One snapshot of the weekly limit window as Claude Code's status line reports it: its plan share and its reset time. A tidy-up run's record keeps one from its start and one from its end.
_Avoid_: usage snapshot, rate-limit reading

**Target project**:
The repository a Roadkeeper run works on. Its record lives there and on its tracker, never in the Roadkeeper repository.
_Avoid_: workspace, client project

**Records folder**:
A target project's `docs/roadkeeper/`, where Roadkeeper keeps what it writes there (the commands file, The Road's page, the structure file); a project without one, or with a link in its place, is not a Roadkeeper project.
_Avoid_: state folder, config folder

**Promise**:
What the project said it would do: a line in the one-pager, a user story in a spec, a rule in a skill, a metric's target. Steward diagnoses every report against one.
_Avoid_: requirement, contract

### Genesis

**Scale**:
Genesis's first stage: the idea's level, Sketch, Build or Product.
_Avoid_: triage (Pocock's skill of that name sorts issues)

**Brainstorm**:
The skill that turns an idea into a one-pager: variations, then directions stress-tested and researched, then the chosen one grilled until dry.
_Avoid_: ideation, discovery phase

**Persona**:
A user the one-pager names; every product-critique walk plays one.
_Avoid_: user type, audience

**Dry**:
A grill is dry when a round changes nothing: no new answer, no new assumption.

**Walking skeleton**:
The first slice of a Build or Product project: the thinnest end-to-end path.

**Adopt**:
Genesis run on existing material instead of a bare idea.
_Avoid_: migration, import, onboarding

**Inventory**:
The evidence-graded account of an adopted project: stack, running state, a verdict per module (keep / keep-but-fix / port / rebuild), implied decisions, domain terms, open questions.
_Avoid_: audit, assessment

**Tour**:
The walk through an inventory with the human, module by module, taking their corrections.
_Avoid_: onboarding doc

### The work on the tracker

**Slice**:
An issue on a milestone, named by what becomes possible once it lands; it goes from grill to real use through the `slice` skill. Once specced, the spec carries it: the issue and its spec are one slice.
_Avoid_: sprint, ticket (Pocock's word for the parts a spec is cut into)

**Slice window**:
The time from the owner's last message before a slice's first `active` label, in the session that added it, to the later of the spec's close (the merge of the pull request closing it) and the slice giving the label up, or, while the spec is open and the slice holds the label, to now; another issue taking `active` inside it does not end it, and the window's line names that issue; every transcript of the project in that time belongs to the slice.
_Avoid_: range, span

**Hook refusal**:
A hook stopping a call before it runs; the call never happens. Check-at-write's message after a write is a lint fix, not a refusal.
_Avoid_: block, lint message

**Fold**:
An issue taken into a slice that shares its files or its concern, closed as `duplicate`; the slice carries its text.
_Avoid_: merge, epic

**mock-green / real-green**:
Board labels on a slice, or on the issue carrying its real use: merged, not yet tried in real use; tried in real use and working. `active` comes before both.
_Avoid_: done, verified

**Milestone**:
A version, `vX.Y.Z`, named by what the product can do; it holds at most five slices. Its number is a forecast until its release. Ready to close when it is still open, counts at least one slice, and every slice is closed; a real-use issue still open does not hold it.
_Avoid_: changelog, sprint

**Bump**:
What a slice does to the version number: a slice the user must act on to keep working, or one the human names as opening a new era, raises X; a new promise Y; a fix, internal work or polish Z. A milestone takes its slices' largest bump.
_Avoid_: increment, raise

**Polish**:
An enhancement that adds no promise.
_Avoid_: tweak, chore

**Re-plan**:
The moment a milestone closes, when every open milestone and every candidate are read together: folded, merged, placed, ordered and renumbered. Between re-plans an open milestone keeps its scope.
_Avoid_: grooming, backlog refinement

**Current milestone**:
The first open milestone, by version. The largest version closed is the last version.
_Avoid_: current version

**Ticket**:
A part a spec is cut into, a sub-issue of the spec. It closes when it is merged into the spec's integration branch; the spec stands for it on The Road, which draws and counts it nowhere else.
_Avoid_: task, subtask

**In flight**:
An open issue labelled `active` or `mock-green`: the work The Road's Now holds.
_Avoid_: in progress, current

**Release**:
A milestone closed from v1 on, published to real users; `launch` runs before it.
_Avoid_: deploy, ship

**Candidate**:
An issue with no milestone: what becomes possible, why, and the bet it rests on. Placed on a milestone at the next re-plan, or when three slices' worth gather; it waits longer only with a reason written on it.
_Avoid_: feature request, wishlist

**De-mock debt**:
An issue opened on the current milestone the moment a build leaves a mock: replace it with the real thing.
_Avoid_: TODO, tech debt

**waiting-on-you**:
An issue only the human can act on.
_Avoid_: action item, reminder

**Set aside**:
A waiting-on-you issue that waits on something else first, named on its last line; The Road counts it apart until that line goes.
_Avoid_: blocked, deferred, on hold

**Today's**:
A waiting-on-you issue not set aside: the human can act on it now. The Road's badge, counter, late strip and orange count today's alone.
_Avoid_: actionable

**The Road**:
The page drawn from the tracker (`docs/roadkeeper/road.html`), in three tabs: progress (the current milestone's share of slices done; done, by closed milestone; now, the work in flight; next, the current milestone; ahead, by milestone); waiting on you; architecture. A view, never a record.
_Avoid_: dashboard, board; "The Road" for its progress tab

**Rail**:
The line down The Road's progress tab that its groups (Done, Now, Next, Ahead) hang on, each issue a marker on it.
_Avoid_: axis; timeline, which is an issue's events on the tracker

**Summary**:
An issue's first paragraph, under its title (a spec's: the first paragraph under its Problem Statement): why it matters and to whom, in plain words; The Road shows it on the issue's card.
_Avoid_: description, excerpt, first line

**Size step**:
How far The Road shrinks its Architecture drawing to fit the page: the first step draws it whole; past the last, the drawing is left out and said.
_Avoid_: fold, level

**Corridor**:
A candidate line of the Architecture drawing's routing: just outside a box's edge, through its middle, or out from a port on its side to the next box; an arrow or a declared relation runs along corridors, turning where two meet outside every box, never through a box.
_Avoid_: channel, track, grid

**Lane**:
A line's own place across a corridor of the Architecture drawing: the runs that overlap along one corridor each take a lane, a fixed spacing apart about the corridor's line, so no two lines lie on one another; a gap between boxes widens to the lanes it carries, and one an earlier pass widened can stay wider.
_Avoid_: track, slot, offset

**Still drawing**:
The Architecture drawing's mode on a slice's plan page: every arrow among its boxes shown, pan and zoom kept; nothing opens, selects or toggles, and an arrow's tip names its two ends only. The Road's tab keeps the explorable drawing.
_Avoid_: static view, read-only mode

**Joint**:
The plan page's two still drawings joined as one picture: the after side laid out first and the before side drawn at its places, one size and one view for both, one bar of −, + and Fit above them, and a drag or a zoom on either moving both.
_Avoid_: sync, link, pair

### Structure

**Structured project**:
A project that declares its levels and exceptions in `docs/roadkeeper/dependency-rules.md`; the structure check runs on it.
_Avoid_: leveled project, project with rules

**Module**:
Anything with an interface and an implementation, at any scale: a function, a file, a folder. Deep or shallow.
_Avoid_: component, service

**Deep module**:
A module with much behaviour behind a small interface; the modules under it may be deep themselves. One that spans files has a folder: its entry is the interface, the rest is private. Seen from outside, it has its entry's level.
_Avoid_: package, feature

**Entry**:
The one file at a deep module's folder root; code outside the module depends on it or runs it, and on nothing else in the folder. Its first comment names its level: the outermost level it wires.
_Avoid_: public file, index, interface file

**Seam**:
Where code outside a module calls it: a command or a hook run as a program, a deep module's entry, a top-level module's exports (a file in no deep module), a page's embedded entry. Two cases at different seams checking one behaviour are weighed as unneeded, not as a repeat.
_Avoid_: test surface, touchpoint

**Root file**:
A source file directly in a deep module's folder, tests aside. With more than one, the module has no entry, and the check reports them.
_Avoid_: top-level file, interface file

**Kernel**:
The innermost level: generic computation that knows nothing of the project (text, paths, dates), which anyone depends on as on the language's own library.
_Avoid_: utils, common, shared

**Inner levels**:
Kernel, domain and application, the levels purity bounds: no disk, clock, network or process. Purity bounds them; it never places code in them.
_Avoid_: pure levels, core

**Mixed levels**:
Of a file: it names more than one level. A violation; a deep module whose files hold different levels is not.
_Avoid_: multi-level file, spanning file

**Tests mirror**:
A line of a structured project's rules saying a tests folder holds a code folder's suites at the same paths; the structure check rules a test there as inside the module at its path.
_Avoid_: test root, test tree (the green's word is Tested tree); "mirror" for the public copy

**Ruling**:
What the structure check says about one dependency between two files; its kinds are the rulings the structure check prints.
_Avoid_: verdict (the inventory's), judgement (a grade), mark

**Exception**:
A line of `docs/roadkeeper/dependency-rules.md` that lets a dependency break the rules until a day or a version. A line naming one path covers only what is wrong with that path itself, never its edges or a cycle: a file's mixed levels or missing level, a module's root files or missing level.
_Avoid_: waiver, allowlist entry

**Due**:
Of an exception: its day has come, or its version or a later one is closed on the tracker.
_Avoid_: expired, lapsed

**Debt**:
A violation an exception still covers, its review point not yet come.
_Avoid_: tech debt, known issue

**Review point**:
The day or the version an exception names; it is due when that day comes or that version closes.
_Avoid_: expiry, deadline

**Structure report**:
What the structure check says about a project's structure as a whole: its violations, its debt, what it could not read (unread), and whether the graph is older than the code (stale). The check prints it, the stamp refuses by it, The Road draws it.
_Avoid_: verdict (the inventory's), result

### Evidence

**Grounded**:
Of a research claim: backed by a fetched URL or a quoted source, with found and inferred marked apart. Ungrounded claims do not survive into documents.
_Avoid_: verified, sourced

**Evaluate**:
Roadkeeper's measurement of a skill or agent file on a golden set.
_Avoid_: eval suite, benchmark

**Shell block**:
The rules every brief opens with on how a shell call is written: one command per call, literal arguments, and files written by the editor or a script file. In the session and in every agent, Roadkeeper refuses the commonest breaks: commands chained together (a chain that sleeps, a wait polling a run, told to wait for the run's notice instead), a program given inline or through a heredoc, a file rewritten in place, and a file at a revision saved the way that leaves it empty. Each refusal names the form that works.
_Avoid_: shell rules, one-command rule

**Green**:
The project's whole check passing on one tree: every suite, the check command and the plugin check, in one run or after one rerun; a tree differing from a stamped one only in files no step reads runs its doc tests alone; one differing only in those and step-read files, a step-read file among them, runs every step but the suites, then its doc tests, and is stamped (the stepped mode). Nothing is merged that is not green.
_Avoid_: CI, test run

**Check after the merges**:
What proves the merged tree once the builders' branches are merged: `same-cases` over the suites reading each file the builders moved or deleted, then the whole green, run by the session on the integration branch's tip.
_Avoid_: final green, post-merge check

**Red run**:
The record a green that went red keeps for its tree: the test files it failed, or the step that went red, and whether the tree's one rerun has run.
_Avoid_: red record, failed green

**Rerun**:
The test files of a tree's red run, run again alone, once, when none reaches what the change touched; when they pass, the tree is green and its green stamp names them.
_Avoid_: retry, second green

**Green stamp**:
The record of a tree that ran green, shared by every worktree of a clone, so neither a green run nor a merge tests a stamped tree again.
_Avoid_: stamp alone (the structure stamp's word)

**Shape run**:
A green a review runs on a scratch project it laid under `.run/` to see a rule fire; never the slice's green.
_Avoid_: fake green, test green

**Tested tree**:
The tree a green runs on: the last commit's with nothing uncommitted, else the one committing all of it would make. Its green stamp is named by it. The newest are kept, so a later comparison can read one never committed.
_Avoid_: working tree (git's word for the files on disk)

**Suite record**:
The record a suite's run keeps for its tree when every case passed or skipped: each case's name and outcome, and how long the suite took. A refactor's proof reads it for the old code in place of running the suite, on that tree or on one where nothing the suite reaches has changed; the next run of the suites starts the slowest first by them.
_Avoid_: outcome cache, case record

**Doc test**:
A test file that reads one of the project's documents, a file the green otherwise skips; it runs when only such files changed.
_Avoid_: docs check, document test

**Step-read file**:
A file only the green's own steps read, never a test; a change to such files alone runs the steps without the suites. The commands file lists them under `readByStepsOnly`.
_Avoid_: step file, manifest file

**Reader test**:
A test file that reads a changed file: its run loads it as code or opens it, in its own process or a child it starts. Found by reaching the file, directly or through the files, test helpers and run lists that import or name it: the tests a change touches, run before its commit; the full green still decides.
_Avoid_: guard suite, related test

**Run list**:
A file the commands file declares as listing commands a test runs, such as a hooks file or a git hook: a test naming it reads each script it names by its path, and what those import.
_Avoid_: command file (the commands file is Roadkeeper's), manifest, script list

**Test helper**:
A file only test files and other test helpers import: a fixture, a shared case printer; the code under test, which other code imports too, is none.
_Avoid_: test util, support file

**Naming text**:
A file's text with what names nothing dropped, the text a reader test is found by: a Python or JS/TS file's comments, and a Python docstring. A plain string stays: a path in it names the file.
_Avoid_: stripped text, clean text

**Top-level definition**:
A test helper's top-level statement that defines one name or a few (a function, a class, a constant), read so that naming a file in it reaches only the test files using that name. A top-level statement defining nothing runs on import, so naming a file there reaches every importer.
_Avoid_: top-level symbol, export (a Python helper exports nothing)

**Sibling**:
A folder outside a project's root that its manifest names as a dependency by its path; a run on an older commit finds it beside the main checkout.
_Avoid_: neighbour, external package, local dependency

**Borrowed install**:
The main checkout's installed packages, linked into a linked worktree that has none while both pin the same packages, so the worktree runs without installing again. Not ADR 0003's sense of borrowing, where the structure command uses the project's packages instead of shipping its own.
_Avoid_: shared install, linked node_modules

**Stack**:
The word a project's commands file names, saying which formats Roadkeeper reads its test runs and linter in, and which defaults it starts from.
_Avoid_: language, tech stack

**General lint line**:
The line `path:line:col: CODE message` a linter prints for one finding, the column optional: ruff's, flake8's, pylint's by its template and Roadkeeper's check's. The `python` stack reads it.

**Case id**:
A test case's handle, the first word of its name, saying what it checks: named in a command, a review or a threat's row, and kept when the rest of the name is reworded.
_Avoid_: case number, test code

**Test sweep**:
The milestone close's read of a project's suite for cases of the five kinds, written as cards, each with the lines only its cases reach, for tidy-up's builders.
_Avoid_: test audit, suite cleanup

**Card** (test sweep):
One finding of the test sweep: a test file's cases, their kind, the reason, and the change it proposes, a deletion or a move to the entry, given with its lines. The cards of one sweep, together, are its cards file.
_Avoid_: finding row, ticket

**Reach**:
The lines of the project's code a run of tests reached, file by file, a line counting only when every non-blank character on it ran. A card's coverage line is the reach only its cases have in the whole suite.
_Avoid_: hits, coverage set

**Probe**:
A named piece of a test's script, run in node on a case's data, whose printed result the test reads.
_Avoid_: runner (the helper that starts it), snippet, inline script

**Unknown case**:
A case of a test run that also reported a failure belonging to no file it ran, in a file that failure's text names, or in any file of the run when it names none of the files holding cases; or a case of a run that ended in failure, by its exit or its time limit, though every case it reported passed or was skipped; or a case of a file whose own run, alone, reported such a failure; or a case of a test file whose run met an early stop: nothing proves its outcome, so it is neither red nor green.
_Avoid_: crashed case, skipped

**Early stop**:
A test file's run ended before its last case by the program's own exit call: its process ran `process.exit`, or a Roadkeeper suite called `sys.exit` before `finish()`. The cases read from that run are unknown.
_Avoid_: early exit, partial run

**Exit watch**:
The module Roadkeeper loads into each Node process of a test run it starts, through `NODE_OPTIONS`, beside the project's own: it records each `process.exit` call in a file of the run, so an early stop is found and named by its test file's line.
_Avoid_: exit hook, exit wrapper

**Ceiling**:
Of a code file past the size limits: its lines and characters as recorded when the limits came. The file may not pass either, and leaves the record once under both limits.
_Avoid_: debt (the structure's word), allowance

**Suppression**:
Of a lint rule: the count of its breaches recorded for one file. The count may not grow; once the file has fewer breaches, the count is lowered (pruned), and the row leaves when it reaches none.
_Avoid_: debt (the structure's word), waiver

**Suppression record**:
A file holding a project's Suppressions, by file and rule, in ESLint's bulk-suppressions shape (`{ path: { rule: { count } } }`): ESLint's own, or one ESLint does not read that a project's commands file lists.
_Avoid_: debt record, suppressions file

### Coding standards

**General rule**:
A coding rule that holds in every Roadkeeper project, kept once in the plugin's `ROADKEEPER_STANDARDS.md`; a project's `CODING_STANDARDS.md` names that file and holds only its own lines.
_Avoid_: template rule, default rule, Roadkeeper rule (Roadkeeper's own lines are a project's)

**Departure**:
A line in a project's `CODING_STANDARDS.md`, under `## Departures`, that names a general rule, gives the project's version and why. It wins over the general rule in that project.
_Avoid_: exception (the structure's word), override
