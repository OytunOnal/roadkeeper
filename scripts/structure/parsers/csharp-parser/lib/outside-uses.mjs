// @level infrastructure
// Roadkeeper — what a C# file uses from outside the project, for the inner levels' purity, which
// scripts/structure/lib/inner-levels-pure.mjs judges: each `using` whose target is no namespace or type of the project,
// kind "namespace" for a namespace's, "process" for a `using static` of System's `Console` or `Environment`, "type" for
// another `using static`'s or an alias's; each name mentioned fully qualified from outside, kind "qualified", an alias's
// name expanded to its target first; each clock read, kind "clock"; and each other use of System's `Console` or
// `Environment`, kind "io", a member named bare under a `using static` of its type among them. A project file's
// `<Using>` items are read as its compiled files' own `using`s, each outside one a use of the project file at its
// line, with the files it compiles; so is its `ImplicitUsings` enabled, kind "implicit". A name is fully qualified when
// its first part is a root of .NET's namespaces or of a namespace some `using` of the project names from outside. Two
// misses: a name under a root no `using` names (`UnityEngine.Debug` where no file has `using UnityEngine`); and a type
// written one part below a pure namespace with no member after it (`System.IO.Stream`), which the rule reads as a pure
// type's member.

import { listFileUsings, listQualifiedCandidates } from "./type-resolution.mjs";

const DOTNET_ROOTS = ["System", "Microsoft"]; // .NET's own namespaces' first parts: a name starting with one is qualified
const CLOCK_READS = [["DateTime", "Now"], ["DateTime", "UtcNow"], ["DateTime", "Today"], ["DateTimeOffset", "Now"],
  ["DateTimeOffset", "UtcNow"], ["Environment", "TickCount"], ["Environment", "TickCount64"], ["Stopwatch"]]; // what reads the clock, by its parts
// System's types reaching the process, its streams, variables and exit, each with its public static members in .NET
// 10: a name `using static` opens is one of these
const PROCESS_MEMBERS = new Map([
  ["Console", new Set(["BackgroundColor", "Beep", "BufferHeight", "BufferWidth", "CancelKeyPress", "CapsLock", "Clear",
    "CursorLeft", "CursorSize", "CursorTop", "CursorVisible", "Error", "ForegroundColor", "GetCursorPosition", "In",
    "InputEncoding", "IsErrorRedirected", "IsInputRedirected", "IsOutputRedirected", "KeyAvailable", "LargestWindowHeight",
    "LargestWindowWidth", "MoveBufferArea", "NumberLock", "OpenStandardError", "OpenStandardInput", "OpenStandardOutput",
    "Out", "OutputEncoding", "Read", "ReadKey", "ReadLine", "ResetColor", "SetBufferSize", "SetCursorPosition", "SetError",
    "SetIn", "SetOut", "SetWindowPosition", "SetWindowSize", "Title", "TreatControlCAsInput", "WindowHeight", "WindowLeft",
    "WindowTop", "WindowWidth", "Write", "WriteLine"])],
  ["Environment", new Set(["CommandLine", "CurrentDirectory", "CurrentManagedThreadId", "Exit", "ExitCode",
    "ExpandEnvironmentVariables", "FailFast", "GetCommandLineArgs", "GetEnvironmentVariable", "GetEnvironmentVariables",
    "GetFolderPath", "GetLogicalDrives", "HasShutdownStarted", "Is64BitOperatingSystem", "Is64BitProcess",
    "IsPrivilegedProcess", "MachineName", "NewLine", "OSVersion", "ProcessId", "ProcessPath", "ProcessorCount",
    "SetEnvironmentVariable", "StackTrace", "SystemDirectory", "SystemPageSize", "TickCount", "TickCount64",
    "UserDomainName", "UserInteractive", "UserName", "Version", "WorkingSet"])],
]);
const IMPLICIT_USINGS = "ImplicitUsings"; // the project file's property whose global usings no file shows

// Whether the using `directive` names a namespace or a type of the project (`index`, type-resolution.mjs's indexTypes).
const isOwnUsing = (directive, index) =>
  listQualifiedCandidates(directive.target, directive.namespace).some((c) => index.namespaces.has(c) || index.files.has(c));

// The PROCESS_MEMBERS type a `using static`'s target names, bare or under `System`; null for none.
function findProcessType(target) {
  const type = target.startsWith("System.") ? target.slice("System.".length) : target;
  return PROCESS_MEMBERS.has(type) ? type : null;
}

// A using directive's kind as an outside use: "namespace", "process" for a `using static` of a PROCESS_MEMBERS type,
// else "type".
function nameDirectiveKind(directive) {
  if (directive.form === "namespace") return "namespace";
  return directive.form === "static" && findProcessType(directive.target) ? "process" : "type";
}

// The first parts of the names a dotted name may start with to be read as fully qualified: .NET's, and those of the
// namespaces the `scans`' `using`s name from outside the project.
export function findQualifiedRoots(scans, index) {
  const outside = scans.flatMap(listFileUsings).filter((u) => u.form === "namespace" && !isOwnUsing(u, index));
  return new Set([...DOTNET_ROOTS, ...outside.map((u) => u.target.split(".")[0])]);
}

// Whether `parts` hold the clock read `clock`'s parts in a row.
const holdsInRow = (parts, clock) => parts.some((_, k) => clock.every((part, j) => parts[k + j] === part));

// The process or console use a mention's `parts` hold: a PROCESS_MEMBERS type, named bare or under `System`, with the
// member after it; null for none.
function findProcessUse(parts) {
  const at = parts.findIndex((part, k) => PROCESS_MEMBERS.has(part) && (k === 0 || parts.slice(0, k).join(".") === "System"));
  return at < 0 ? null : { name: parts.slice(at, at + 2).join("."), kind: "io" };
}

// The uses of a mention's `parts`: the clock read it holds, else its process or console use, and the name itself
// when it is fully qualified.
function listMentionUses(parts, roots) {
  const clock = CLOCK_READS.find((c) => holdsInRow(parts, c));
  const call = clock ? { name: clock.join("."), kind: "clock" } : findProcessUse(parts);
  const uses = call ? [call] : [];
  return parts.length > 1 && roots.has(parts[0]) ? [...uses, { name: parts.join("."), kind: "qualified" }] : uses;
}

// A mention's parts as the file reads them, under its outside `usings`: an alias's name expanded to its target, a
// member of a PROCESS_MEMBERS type a `using static` opens named under its type.
function expandMention(name, usings) {
  const [first, ...rest] = name.split(".");
  const alias = usings.find((u) => u.form === "alias" && u.alias === first);
  if (alias) return [...alias.target.split("."), ...rest];
  const opened = usings.filter((u) => u.form === "static").map((u) => findProcessType(u.target)).filter(Boolean);
  const owner = opened.find((type) => PROCESS_MEMBERS.get(type).has(first));
  return owner ? [owner, first, ...rest] : [first, ...rest];
}

// The scanned file `scan`'s uses from outside the project, each { file, line, name, kind }: its own outside `using`s,
// then each name it mentions naming no project type (`resolve`, type-resolution.mjs's makeTypeResolver) that reads the
// clock, uses Console or Environment, or is fully qualified from one of `roots` (findQualifiedRoots's), read under its
// own and its project file's `using`s.
export function listOutsideUses(scan, { index, resolve, roots }) {
  const outsideUsings = listFileUsings(scan).filter((u) => !isOwnUsing(u, index));
  const fromUsings = scan.usings.filter((u) => !isOwnUsing(u, index))
    .map((u) => ({ file: scan.file, line: u.line, name: u.target, kind: nameDirectiveKind(u) }));
  const fromNames = scan.names.filter((m) => resolve(m) === null)
    .flatMap((m) => listMentionUses(expandMention(m.name, outsideUsings), roots).map((use) => ({ file: scan.file, line: m.line, ...use })));
  return [...fromUsings, ...fromNames];
}

// A project file's uses from outside the project (project-files.mjs's read), each { file, line, name, kind, compiles },
// `compiles` the files it compiles: its `ImplicitUsings` enabled, kind "implicit", then each outside `<Using>` item.
export function listProjectUses(project, index) {
  const { file, compiles } = project;
  const implicit = project.implicitUsingsLine === null ? []
    : [{ file, line: project.implicitUsingsLine, name: IMPLICIT_USINGS, kind: "implicit", compiles }];
  const items = project.usings.filter((u) => !isOwnUsing(u, index))
    .map((u) => ({ file, line: u.line, name: u.target, kind: nameDirectiveKind(u), compiles }));
  return [...implicit, ...items];
}
