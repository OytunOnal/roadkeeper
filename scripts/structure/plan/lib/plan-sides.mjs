// @level domain
// Roadkeeper — a slice's plan laid on the structure for the plan page: the boxes the page draws, and the two structures
// it draws them from, before and after, each in structure.json's shape, built in memory from the one read of the
// project's structure.json, and a side's model made flat, every module a box of its own. Pure: the plan (slice-plan.mjs), the model read from structure.json and its parsed value in,
// data out; the drawing is plan-page.mjs's.

import { pathAndParents } from "../../lib/path-match.mjs";
import { SOURCE, isCodeEdge } from "../../lib/source-paths.mjs";
import { edgeEnds, pairsOf, partLevels, placed } from "../../lib/structure-model.mjs";
import { structurePath } from "../../lib/structure-path.mjs";
import { MAX_DRAWN, planEdges } from "./slice-plan.mjs";

// a module the plan adds has no file yet: the after side gives it root and private files of this ending, so the
// drawing reads them as code; no box shows a file's name
const NEW_FILE_ENDING = ".js";

// The plan laid on the structure: { before, after, words, leftOut, changes, seams, marks, kept, named, cut }. `before`
// is structure.json cut to the boxes, every box the plan names and up to MAX_DRAWN boxes in all;
// `after` is `before` with the plan laid on it. `words`, by a module the plan adds, its line's words; `leftOut`, by a
// drawn module, its dependencies on the files no module holds that the page does not draw; `changes`, how many modules,
// files and arrows the plan adds or moves; `seams`, how many seams it names; `marks`, what the after side marks
// planned: { boxes, the modules and files it adds or moves; arrows, the edges it adds, each [from, to] box; seams, the
// boxes its seams name }; `kept`, what a drawing's cut keeps first: { arrows, every edge the plan names, each [from,
// to] box }; `named`, how many boxes the plan names; `cut`, how many neighbours the MAX_DRAWN boxes leave out. `head` is the model of the structure files,
// `graph` structure.json's parsed value.
export function planSides(plan, head, graph) {
  const { pairs: planned, resolve } = planEdges(plan, head);
  const boxes = chooseBoxes(plan, head, { planned, resolve });
  const before = cutGraph(graph, head, boxes);
  const laid = layPlan(before, plan, head);
  const newEdges = listPlannedEdges(laid.after, { planned, existing: pairsOf(head), head });
  const after = { ...laid.after, loose: [...laid.after.loose, ...newEdges.loose], edges: [...laid.after.edges, ...newEdges.edges] };
  const added = [...laid.added, ...newEdges.loose], seams = plan.seams.map((s) => resolve(s.path));
  return {
    before, after, words: laid.words, leftOut: countLeftOut(head, boxes),
    changes: added.length + laid.moved.length + newEdges.arrows.length, seams: plan.seams.length,
    marks: { boxes: [...added, ...laid.moved], arrows: newEdges.arrows, seams },
    kept: { arrows: [...planned.values()].map((e) => [e.from, e.to]) }, named: boxes.named.size, cut: boxes.cut,
  };
}

// the deepest module whose path is a whole-segment prefix of `p`, among `paths`
function ownerIn(paths, p) {
  for (const q of pathAndParents(p)) if (paths.has(q)) return q;
  return null;
}

// The model of one side with every module a box of its own: no parent, and its levels its own files' alone, innermost
// first, none of its nested modules' (the model folds those into a parent), so a nested module the plan moves leaves
// its parent's box where it was.
export function flattenModules(model) {
  const paths = listModulePaths(model), order = new Map(model.rings.flat().map((n, i) => [n, i])), own = new Map();
  for (const [file, level] of Object.entries(model.fileLevels)) {
    const owner = level === null ? null : ownerIn(paths, file);
    if (owner) for (const l of model.mixed[file] || [level]) (own.get(owner) || own.set(owner, new Set()).get(owner)).add(l);
  }
  const levelsOf = (p) => [...(own.get(p) || [])].sort((a, b) => order.get(a) - order.get(b));
  return { ...model, modules: model.modules.map((m) => ({ ...m, parent: null, levels: levelsOf(m.path) })) };
}

// a path from structure.json as the model reads it, or null when it does not read
const readPath = (v) => structurePath(v).path;

// the paths of the modules the structure files hold
const listModulePaths = (head) => new Set(head.modules.map((m) => m.path));

// the module of structure.json's shape `graph` at `path`, or undefined
const findModuleOrUndefined = (graph, path) => graph.modules.find((m) => readPath(m.path) === path);

// The boxes: { modules, loose, named, cut }, modules and loose each a Set of paths, `named` the Set of those a plan line
// names, `cut` how many neighbours the cap leaves out. Every module and file a plan line names; then, up to MAX_DRAWN
// boxes in all, the modules one existing edge away from a named module, never from a named file, in the structure's
// order of its edges; a file no module holds that is only a neighbour is left out.
function chooseBoxes(plan, head, { planned, resolve }) {
  const headModules = listModulePaths(head);
  const known = new Set([...headModules, ...plan.modules.map((m) => m.path)]);
  const named = new Set([...plan.modules.map((m) => m.path), ...[...planned.values()].flatMap((e) => [e.from, e.to]), ...plan.seams.map((s) => resolve(s.path))]);
  const namedModules = new Set([...named].filter((p) => known.has(p)));
  const loose = new Set([...named].filter((p) => !known.has(p))), neighbours = new Set();
  // a module the structure has that no plan line names
  const isOther = (p) => headModules.has(p) && !namedModules.has(p);
  for (const e of pairsOf(head).values()) {
    if (namedModules.has(e.from) && isOther(e.to)) neighbours.add(e.to);
    if (namedModules.has(e.to) && isOther(e.from)) neighbours.add(e.from);
  }
  const room = Math.max(0, MAX_DRAWN - named.size), kept = [...neighbours].slice(0, room);
  return { modules: new Set([...namedModules, ...kept]), loose, named, cut: neighbours.size - kept.length };
}

// structure.json cut to the boxes: their modules and files, the levels and declarations of their files, and the edges
// with both ends in them. A file is in a box when its module, the deepest holding it, is one, or it is a box itself.
function cutGraph(graph, head, boxes) {
  const headModules = listModulePaths(head);
  const keeps = (v) => {
    const p = readPath(v), owner = p === null ? null : ownerIn(headModules, p);
    return p !== null && (owner ? boxes.modules.has(owner) : boxes.loose.has(p));
  };
  return {
    modules: graph.modules.filter((m) => m && boxes.modules.has(readPath(m.path))),
    loose: (Array.isArray(graph.loose) ? graph.loose : []).filter((f) => boxes.loose.has(readPath(f))),
    levels: pickFiles(graph.levels, keeps), declarations: pickFiles(graph.declarations, keeps),
    edges: graph.edges.filter((e) => e && keeps(e.from) && keeps(e.to)),
  };
}

// a structure.json map of file → value cut to the files `keeps` keeps, with no prototype; an empty one for a value
// that is no map, which the model reads as none
function pickFiles(map, keeps) {
  const isMap = map && typeof map === "object" && !Array.isArray(map);
  return Object.assign(Object.create(null), Object.fromEntries(isMap ? Object.entries(map).filter(([f]) => keeps(f)) : []));
}

// The before side with the plan's modules laid on it: { after, words, added, moved }. A module the plan adds gets a root
// file at its outermost level and a private file at each other one, its line's words kept; a file the plan names that
// no module holds is added at its outermost level; a module or file planned at other levels than it has moves whole,
// every file of it with a level taking the outermost planned one.
function layPlan(before, plan, head) {
  const after = { ...before, modules: before.modules.map((m) => ({ ...m, entries: (Array.isArray(m.entries) ? m.entries : []).map((e) => ({ ...e })) })),
    loose: [...before.loose], levels: Object.assign(Object.create(null), before.levels), edges: [...before.edges] };
  const words = Object.create(null), added = [], moved = [], had = partLevels(head);
  const outermost = (levels) => [...levels].sort((a, b) => (placed(head, a).ring ?? -1) - (placed(head, b).ring ?? -1)).at(-1);
  for (const m of plan.modules) {
    const level = outermost(m.levels), isNew = !had.has(m.path);
    if (!isNew && hasSameLevels(had.get(m.path), m.levels)) continue;
    const part = isNew ? makeNewPart(m, level) : moveWhole(after, { path: m.path, level, head });
    if (part.module) after.modules = isNew ? [...after.modules, part.module] : after.modules.map((x) => (readPath(x.path) === m.path ? part.module : x));
    if (part.loose) after.loose.push(part.loose);
    for (const [f, l] of part.levels) after.levels[f] = l;
    if (isNew) { words[m.path] = m.holds; added.push(m.path); } else moved.push(m.path);
  }
  return { after, words, added, moved };
}

// whether two level lists hold the same levels
const hasSameLevels = (a, b) => a.length === b.length && a.every((l) => b.includes(l));

// A part the plan adds, at `level`: { module, loose, levels }. A file no module holds: loose, its path, and its level
// (levels, each [file, level]); a module: its root file at `level` and a private file tagged at each other planned
// level.
function makeNewPart(m, level) {
  if (SOURCE.test(m.path)) return { module: null, loose: m.path, levels: [[m.path, level]] };
  const base = `${m.path}/${m.path.split("/").at(-1)}`, entry = base + NEW_FILE_ENDING;
  const others = m.levels.filter((l) => l !== level).map((l) => [`${base}.${l}${NEW_FILE_ENDING}`, l]);
  return { module: { path: m.path, entries: [{ file: entry, level }], files: [entry, ...others.map(([f]) => f)] }, loose: null, levels: others };
}

// A module or file of the side `after` the plan moves, moved whole to `level`: { module, loose, levels }, as
// makeNewPart's. A module: its root files at `level`, and every file of it its levels tag (levels); a file no module
// holds: its own tag, no module.
function moveWhole(after, { path, level, head }) {
  const module = findModuleOrUndefined(after, path);
  if (!module) return { module: null, loose: null, levels: [[path, level]] };
  const headModules = listModulePaths(head);
  const files = Object.keys(after.levels).filter((f) => ownerIn(headModules, readPath(f)) === path);
  return { module: { ...module, entries: module.entries.map((e) => ({ ...e, level })) }, loose: null, levels: files.map((f) => [f, level]) };
}

// The planned edges the side `after` does not hold: { edges, each from its end's root file, or the file itself where
// no module holds it; loose, the files no structure lists that they reach, to add with no level; arrows, each [from,
// to] by the boxes its ends resolve to }.
function listPlannedEdges(after, { planned, existing, head }) {
  const headLoose = new Set(head.loose), loose = [];
  const endFile = (p) => {
    const module = findModuleOrUndefined(after, p);
    if (module) return readPath(module.entries[0] && module.entries[0].file) || p;
    const isUnlisted = !headLoose.has(p) && !after.loose.includes(p) && !loose.includes(p);
    if (isUnlisted) loose.push(p);
    return p;
  };
  const edges = [], arrows = [];
  for (const [key, e] of planned) {
    if (existing.has(key)) continue;
    edges.push({ from: endFile(e.from), to: endFile(e.to), kind: e.kind });
    arrows.push([e.from, e.to]);
  }
  return { edges, loose, arrows };
}

// By each drawn module, its code dependencies, either way, on the files no module holds that the page leaves out; a
// module with none is not listed. No prototype.
function countLeftOut(head, boxes) {
  const out = Object.create(null);
  for (const e of head.edges) {
    if (!isCodeEdge(e)) continue;
    const [a, b] = edgeEnds(e);
    for (const [module, file] of [[a, b], [b, a]]) {
      const isDrawnModule = module.module && boxes.modules.has(module.module), isLeftOutFile = file.loose && !boxes.loose.has(file.file);
      if (isDrawnModule && isLeftOutFile) out[module.module] = (out[module.module] || 0) + 1;
    }
  }
  return out;
}
