// @level infrastructure
// Roadkeeper — a transcript's lines: an open file's bytes split on the newline byte (0x0a) alone, read a chunk at a
// time, so a file of any size is never held whole. It reads only the file it is handed; a line over the cap is
// refused, never held whole: it comes as null.

import { readSync } from "node:fs";

const CHUNK = 1024 * 1024; // bytes read at a time
export const LINE_BYTES_CAP = 64 * 1024 * 1024; // bytes of one line held: bounds the memory one line takes
const NEWLINE = 0x0a; // the byte ending a transcript's line

// A line's bytes gathered across chunks, up to LINE_BYTES_CAP: past it, its bytes are let go and the line is too long.
class LineGathered {
  constructor() { this.parts = []; this.length = 0; this.isTooLong = false; }

  add(bytes) {
    this.length += bytes.length;
    if (this.length > LINE_BYTES_CAP) { this.parts = []; this.isTooLong = true; } else this.parts.push(Buffer.from(bytes));
  }

  // the line ending with `bytes`, or null when it is too long; a view into `bytes` when nothing came before
  close(bytes) {
    const isTooLong = this.isTooLong || this.length + bytes.length > LINE_BYTES_CAP;
    let line = null;
    if (!isTooLong) line = this.parts.length ? Buffer.concat([...this.parts, bytes]) : bytes;
    this.parts = []; this.length = 0; this.isTooLong = false;
    return line;
  }
}

// Each line of the open file `fd`, as `grep -n` counts them, as bytes, its newline left out, or null for a line over
// LINE_BYTES_CAP; a line is valid until the next is asked for. A final newline ends the last line: nothing follows it.
export function* readLines(fd) {
  const buffer = Buffer.alloc(CHUNK);
  const gathered = new LineGathered();
  for (let read = readSync(fd, buffer, 0, CHUNK, null); read > 0; read = readSync(fd, buffer, 0, CHUNK, null)) {
    let from = 0;
    for (let end = buffer.indexOf(NEWLINE, 0); end >= 0 && end < read; end = buffer.indexOf(NEWLINE, from)) {
      yield gathered.close(buffer.subarray(from, end));
      from = end + 1;
    }
    gathered.add(buffer.subarray(from, read));
  }
  if (gathered.length > 0) yield gathered.close(Buffer.alloc(0));
}
