// @level infrastructure
// Roadkeeper — the snapshot's one shape: a tracker as `gh` returns it, or a snapshot read back from a file anyone could
// have edited, cleaned into it, every field typed and cut. Reads `gh`'s field names and the snapshot's own; anything
// not of its type is dropped.

import { cutAt, isCalendarDate } from "../../_text.mjs";

// bounds on a stranger's tracker
export const MAX_ISSUES = 2000;        // issues read
export const MAX_MILESTONES = 1000;    // milestones read
const MAX_TITLE = 300;                 // characters of a title
const MAX_BODY = 20000;                // characters of an issue or milestone body
const MAX_COMMENTS = 20;               // the last comments of an issue
const MAX_COMMENT = 4000;              // characters of a comment

const readText = (x, n) => (typeof x === "string" ? cutAt(x, n) : "");
export const readPositiveInt = (x) => (Number.isInteger(x) && x > 0 ? x : null);
export const readIsoTime = (x) => (typeof x === "string" && /^\d{4}-\d{2}-\d{2}/.test(x) ? x.slice(0, 20) : null);
const readCalendarDay = (x) => (isCalendarDate(x) ? x : null);
const readHttpsUrl = (x) => (typeof x === "string" && /^https:\/\/[^\s"<>]+$/.test(x) ? cutAt(x, 500) : null);
export const readList = (x) => (Array.isArray(x) ? x : []);
const CLOSE_REASONS = ["COMPLETED", "NOT_PLANNED"]; // how a closed issue closed, as `gh` names it; any other reads as none
const readCloseReason = (i) => (i.state === "CLOSED" && CLOSE_REASONS.includes(i.stateReason) ? i.stateReason : null);

// The snapshot's one shape. Anything not of its type is dropped; `gh`'s field names and the snapshot's own both read.
export function cleanSnapshot(raw) {
  if (!raw || typeof raw !== "object") return null;
  const issues = readList(raw.issues).slice(0, MAX_ISSUES).map((i) => ({
    number: readPositiveInt(i && i.number),
    title: readText(i && i.title, MAX_TITLE),
    state: i && i.state === "CLOSED" ? "CLOSED" : "OPEN",
    stateReason: i ? readCloseReason(i) : null,
    labels: readList(i && i.labels).map((l) => readText(typeof l === "string" ? l : l && l.name, 100)).filter(Boolean),
    milestone: readPositiveInt(i && i.milestone && (typeof i.milestone === "object" ? i.milestone.number : i.milestone)),
    parent: readPositiveInt(i && i.parent),
    body: readText(i && i.body, MAX_BODY),
    url: readHttpsUrl(i && i.url),
    createdAt: readIsoTime(i && i.createdAt),
    seenAt: readCalendarDay(i && i.seenAt),
    waitingSince: readIsoTime(i && i.waitingSince),
    closedAt: readIsoTime(i && i.closedAt),
    comments: readList(i && i.comments).slice(-MAX_COMMENTS).map((c) => ({
      author: readText(readCommentAuthor(c), 100),
      body: readText(c && c.body, MAX_COMMENT),
      createdAt: readIsoTime(c && c.createdAt),
    })).filter((c) => c.body),
  })).filter((i) => i.number);
  const milestones = readList(raw.milestones).slice(0, MAX_MILESTONES).map((m) => ({
    number: readPositiveInt(m && m.number),
    title: readText(m && m.title, MAX_TITLE),
    description: readText(m && m.description, MAX_BODY),
    state: m && m.state === "closed" ? "closed" : "open",
    due: readIsoTime(m && (m.due_on || m.due)),
    closedAt: readIsoTime(m && (m.closed_at || m.closedAt)),
  })).filter((m) => m.number);
  return {
    fetched: readIsoTime(raw.fetched), repo: readText(raw.repo, 200), url: readHttpsUrl(raw.url), issues, milestones,
  };
}

// a comment's author as gh writes it, an object with its login, or as a snapshot keeps it, the login alone
function readCommentAuthor(comment) {
  const hasAuthorObject = comment && comment.author && typeof comment.author === "object";
  return hasAuthorObject ? comment.author.login : comment && comment.author;
}
