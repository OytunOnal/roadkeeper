// @level infrastructure
// Roadkeeper — the coverage readers every test sweep run is started under, each { name, makeRunFolder(folder, project),
// read(folder, project) }: `makeRunFolder` makes `folder` where the reader reads the project's runs (the Cobertura
// reader's only for a stack that collects), laying there any file the reader needs, and returns the
// variables making a run write its data there, `read` that data read back as the lines of the project's code it
// reached, { reached, skipped, unread } (node-coverage.mjs's),
// `unread` what a card says when the reader could not read its code, a sentence or { language, unlisted }, its folder
// unlisted (format-card-lines.mjs words it), else absent or null. A reader for another
// language's code joins this list. `project`: { root, codeFile, collectsCoverage }, `collectsCoverage` whether the
// stack's adapter adds its own collector to a run, writing under the folder STACK_COLLECTOR_FOLDER names.

import { coberturaCoverage } from "./lib/cobertura-coverage.mjs";
import { nodeCoverage } from "./lib/node-coverage.mjs";
import { pythonCoverage } from "./lib/python-coverage.mjs";

// node processes, in either stack: every Roadkeeper project runs some; Python processes, read by the project's own
// coverage when its Python has one; a stack's own collector's Cobertura files, C#'s coverlet
export const COVERAGE_READERS = [nodeCoverage, pythonCoverage, coberturaCoverage];

// The folder, in a run's folder, a stack's own coverage collector writes under: the Cobertura reader's.
export const STACK_COLLECTOR_FOLDER = coberturaCoverage.name;
