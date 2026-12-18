// @level infrastructure
// Roadkeeper — the exit watch's record, as its writer (exit-watch.mjs) and its reader (early-stops.mjs) share it: the
// variable naming its file, and the characters of a frame it holds. Importing it wraps nothing.

export const EXIT_RECORD = "ROADKEEPER_EXIT_RECORD"; // the variable naming the record file: early-stops.mjs sets it
export const FRAME_SHOWN = 1000; // characters of a frame recorded
