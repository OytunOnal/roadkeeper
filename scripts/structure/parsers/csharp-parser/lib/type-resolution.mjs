// @level infrastructure
// Roadkeeper — each name a C# file mentions resolved to the files declaring its type, as the file sees it: its
// namespace and each above it, then its `using` aliases, the namespaces its `using`s, its project file's `<Using>`
// items and the project's `global using`s bring, and the types its `using static`s open, the longest prefix of a
// dotted name that is a type winning; a name naming none is read again as an attribute's, its `Attribute` suffix added.
// A `using` written inside a namespace block holds in that block and the blocks inside it alone, its target read from
// that namespace too. A `using static` or an alias naming a type is an edge itself.

// Every type the scans declare, by full name: { files, kinds, namespaces, globalUsings }, `files` each type's declaring
// files (a partial type's several), `kinds` its kind, `namespaces` the namespaces holding a type and each above them,
// `globalUsings` the project's `global using` directives.
export function indexTypes(scans) {
  const files = new Map(), kinds = new Map(), namespaces = new Set();
  for (const { file, types } of scans) {
    for (const { fullName, kind, namespace } of types) {
      if (!files.has(fullName)) kinds.set(fullName, kind);
      files.set(fullName, [...new Set([...(files.get(fullName) ?? []), file])]);
      if (namespace) namespace.split(".").forEach((_, k, parts) => namespaces.add(parts.slice(0, k + 1).join(".")));
    }
  }
  return { files, kinds, namespaces, globalUsings: scans.flatMap((s) => s.usings.filter((u) => u.isGlobal)) };
}

// `name` qualified from the namespace `namespace` and each above it, innermost first, then on its own.
export function listQualifiedCandidates(name, namespace) {
  const parts = namespace ? namespace.split(".") : [];
  return [...parts.map((_, k) => `${parts.slice(0, parts.length - k).join(".")}.${name}`), name];
}

// What `usings` bring into sight: { namespaces, aliases, statics }, each target's candidate full names.
function gatherSight(usings) {
  const candidates = (u) => listQualifiedCandidates(u.target, u.namespace);
  const aliases = new Map(usings.filter((u) => u.form === "alias").map((u) => [u.alias, candidates(u)]));
  return {
    namespaces: usings.filter((u) => u.form === "namespace").flatMap(candidates),
    aliases,
    statics: usings.filter((u) => u.form === "static").flatMap(candidates),
  };
}

// The full names the dotted name of `parts`, mentioned in `namespace`, may stand for, in the order C# looks.
function listCandidates(parts, namespace, sight) {
  const name = parts.join("."), rest = parts.slice(1).join(".");
  const aliased = (sight.aliases.get(parts[0]) ?? []).map((target) => (rest ? `${target}.${rest}` : target));
  return [...listQualifiedCandidates(name, namespace), ...aliased, ...sight.namespaces.map((u) => `${u}.${name}`),
    ...sight.statics.map((s) => `${s}.${name}`)];
}

// The full name of the type the dotted name `dotted`, mentioned in `namespace` where `sight` holds, names: its longest
// prefix that is a project type; null for none.
function resolveDotted(dotted, namespace, { sight, index }) {
  const parts = dotted.split(".");
  for (let n = parts.length; n > 0; n -= 1) {
    const found = listCandidates(parts.slice(0, n), namespace, sight).find((c) => index.files.has(c));
    if (found) return found;
  }
  return null;
}

// The full name of the type the name `mention` ({ name, namespace, block }) names, as resolveDotted reads it, else as
// an attribute named without its `Attribute` suffix; null for none. `sightIn` gives what a block sees.
function resolveType(mention, { sightIn, index }) {
  const lookup = { sight: sightIn(mention.block), index };
  return resolveDotted(mention.name, mention.namespace, lookup) ?? resolveDotted(`${mention.name}Attribute`, mention.namespace, lookup);
}

// Whether the using `directive` holds in the namespace block `block`: a global one, one outside any block, or one
// written in that block or a block around it.
const holdsIn = (directive, block) =>
  directive.isGlobal || directive.block === "" || block === directive.block || block.startsWith(`${directive.block}/`);

// What each namespace block of a file sees, `usings` its own, its project file's and the project's global ones: a
// function of a block (a scan's `block`) to its sight, each gathered once.
function makeBlockSight(usings) {
  const seen = new Map();
  return (block) => {
    if (!seen.has(block)) seen.set(block, gatherSight(usings.filter((u) => holdsIn(u, block))));
    return seen.get(block);
  };
}

// The usings a scanned file is compiled under: its own, then its project file's `<Using>` items.
export const listFileUsings = (scan) => [...scan.usings, ...(scan.projectUsings ?? [])];

// The types a file's `using static` and alias directives name, by full name.
function findDirectiveTypes(usings, index) {
  const naming = usings.filter((u) => u.form !== "namespace");
  return naming.map((u) => listQualifiedCandidates(u.target, u.namespace).find((c) => index.files.has(c)) ?? null);
}

// A base type's edge kind: a class, struct or record's base interface `implements`, any other base `inheritance`.
const nameHeritageKind = (kind, baseKind) => (kind !== "interface" && baseKind === "interface" ? "implements" : "inheritance");

// The project type each name the scanned file `scan` mentions names, as the file sees it: a function of a mention
// ({ name, namespace, block }) to the type's full name, null for none.
export function makeTypeResolver(scan, index) {
  const lookup = { sightIn: makeBlockSight([...listFileUsings(scan), ...index.globalUsings]), index };
  return (mention) => resolveType(mention, lookup);
}

// The heritage edges of the type `declared` the scanned file `scan` declares: one to each file declaring a base it
// names, other than the file itself. `resolve` is the file's makeTypeResolver.
function findBaseEdges(scan, declared, { resolve, index }) {
  const bases = declared.bases.map((name) => resolve({ name, namespace: declared.namespace, block: declared.block })).filter(Boolean);
  return bases.flatMap((base) => index.files.get(base).filter((to) => to !== scan.file)
    .map((to) => ({ from: scan.file, to, kind: nameHeritageKind(declared.kind, index.kinds.get(base)) })));
}

// The edges of the scanned file `scan` (scripts/csharp-source's scan, with its `file`) into the project's types
// (`index`, indexTypes'): { imports, heritage }, `imports` each { name, to, typeOnly: false }, the type's full name and a
// file declaring it, `heritage` each { from, to, kind }; none to the file itself.
export function findEdges(scan, index) {
  const resolve = makeTypeResolver(scan, index);
  const elsewhere = (fullName) => index.files.get(fullName).filter((to) => to !== scan.file);
  const named = [...scan.names.map(resolve), ...findDirectiveTypes(listFileUsings(scan), index)];
  const imports = [...new Set(named.filter(Boolean))].flatMap((name) => elsewhere(name).map((to) => ({ name, to, typeOnly: false })));
  const heritage = scan.types.flatMap((declared) => findBaseEdges(scan, declared, { resolve, index }));
  return { imports, heritage };
}
