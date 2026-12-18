// @level infrastructure
// Roadkeeper — the tracker's calls: a read started within its time, each `gh` call made through the runner it is given
// and given what is left of that time, at most GH_TIMEOUT; each try of a page adds the read's allowance to its time
// before it is made, and a page whose call fails as its caller says a second read may clear is read once more within that time. Reads
// the repository `gh` names, REST lists page by page, and the issues in GraphQL pages by cursor, each up to the cap its
// caller gives. Refuses a call once the read's time is spent (ETIMEDOUT) and a repository name not of the `owner/repo`
// shape; a REST page that is not a list ends that list; a GraphQL page not of its shape fails the read as incomplete.

import { cutAt } from "../../_text.mjs";
import { FAILURE_KIND, makeIncompleteError } from "../../_tracker-failure-kinds.mjs";

export const GH_TIMEOUT = 60000; // milliseconds one `gh` call may take
const PER_PAGE = 100; // the most a REST list or a GraphQL connection gives in one page
const MAX_CURSOR = 200; // characters of a GraphQL page's cursor: GitHub's run under 100
const EXTRA_PAGES = 1; // pages read past those the cap needs: issues met twice, when an issue opened mid-read shifts the pages, fill no place
// the issues' fields the snapshot keeps, its last 20 comments among them, newest first after the cursor $after: a
// tracker past the cap keeps its newest issues, as the REST list, newest first too, does
const ISSUES_QUERY = "query($owner: String!, $name: String!, $after: String) { repository(owner: $owner, name: $name) { "
  + `issues(first: ${PER_PAGE}, after: $after, orderBy: {field: CREATED_AT, direction: DESC}) { pageInfo { hasNextPage endCursor } `
  + "nodes { number title state stateReason body url createdAt closedAt labels(first: 100) { nodes { name } } "
  + "milestone { number } comments(last: 20) { nodes { author { login } body createdAt } } } } } }";

// A read started within `terms.until`, each try of a page adding `terms.allowance` milliseconds before it is made (none
// by default), a page
// whose call fails as `terms.isClearedByReadingAgain(error)` says read once more within the read's time (none by
// default): { fetched, name, url, call, upTo, issuePages }, its time, the repository `gh` names and its address,
// `call(args)`, one `gh` call given what is left of the read's time, `upTo(endpoint, cap, isEnough)`, a REST list read
// page by page until a short page, the cap, or a page `isEnough(page)` says ends the read, { items, capped }, and
// `issuePages(cap)`, the issues read in GraphQL pages (readIssuePages): a tracker larger than the snapshot is never
// fetched whole.
export function startTrackerRead(root, { until, allowance = 0, isClearedByReadingAgain = () => false }, run) {
  // the read's time is its start: a read started later saw every write before it
  const fetched = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  let deadline = until;
  const call = (args) => {
    const left = Math.min(GH_TIMEOUT, deadline - Date.now());
    if (left <= 0) throw Object.assign(new Error("gh took too long"), { code: "ETIMEDOUT" });
    return run(args, root, left);
  };
  // one try of a page: the read's time gains its allowance first, so a try after one that spent its time has some
  const callWithAllowance = (args) => {
    deadline += allowance;
    return call(args);
  };
  const callPageReadingAgainOnce = (args) => callReadingAgainOnce(callWithAllowance, args, isClearedByReadingAgain);
  const repo = JSON.parse(call(["repo", "view", "--json", "nameWithOwner,url"]));
  const name = String(repo.nameWithOwner || "");
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(name)) throw new Error(`gh named no repository: ${cutAt(name, 80)}`);
  const upTo = (endpoint, cap, isEnough = () => false) => {
    const items = [];
    for (let page = 1; items.length < cap; page++) {
      const query = `${endpoint.includes("?") ? "&" : "?"}per_page=${PER_PAGE}&page=${page}`;
      const got = JSON.parse(callPageReadingAgainOnce(["api", endpoint + query]));
      if (!Array.isArray(got)) break;
      items.push(...got);
      if (got.length < PER_PAGE) break;
      if (isEnough(got)) return { items: items.slice(0, cap), capped: false };
    }
    return cutToCap(items, cap);
  };
  return { fetched, name, url: repo.url, call, upTo, issuePages: (cap) => readIssuePages(callPageReadingAgainOnce, name, cap) };
}

// a list read up to `cap`: { items, capped }, its first `cap` items and whether it reached the cap
const cutToCap = (items, cap) => ({ items: items.slice(0, cap), capped: items.length >= cap });

// `call(args)`'s answer, the call made once more when its first failure is one `isClearedByReadingAgain` names; a
// second failure, or any other, is thrown
function callReadingAgainOnce(call, args, isClearedByReadingAgain) {
  try {
    return call(args);
  } catch (e) {
    if (!isClearedByReadingAgain(e)) throw e;
    return call(args);
  }
}

// whether a GraphQL page says whether another follows, and names a string under its cap for it when one does
const isPageInfoShaped = ({ hasNextPage, endCursor }) =>
  hasNextPage === false || (hasNextPage === true && typeof endCursor === "string" && endCursor.length <= MAX_CURSOR);

// whether `page` is a GraphQL page of issues: a list of at most PER_PAGE nodes, and the next page's terms (isPageInfoShaped)
const isIssuePage = (page) =>
  Boolean(page && Array.isArray(page.nodes) && page.nodes.length <= PER_PAGE && page.pageInfo) && isPageInfoShaped(page.pageInfo);

// a GraphQL connection's nodes, none when it holds no list
const listNodes = (connection) => (connection && Array.isArray(connection.nodes) ? connection.nodes : []);

// a GraphQL issue with its labels and comments as lists, as `gh issue list` gives them
const flattenIssue = (node) => (node && typeof node === "object"
  ? { ...node, labels: listNodes(node.labels), comments: listNodes(node.comments) } : node);

// the issues of `nodes` whose number is not among `numbers`, the numbers already kept
const dropKeptIssues = (nodes, numbers) => nodes.filter((node) => !numbers.has(node && node.number));

// The repository `name`'s issues, read in GraphQL pages of PER_PAGE newest first by `callPageReadingAgainOnce`, each
// after the last one's cursor, until a page says none follows, the cap is reached, or the cap's pages and EXTRA_PAGES
// are read: { items, capped }. An issue met on two pages is kept once. A page not of its shape (isIssuePage) fails the
// read as incomplete.
function readIssuePages(callPageReadingAgainOnce, name, cap) {
  const [owner, repository] = name.split("/");
  const items = [];
  const numbers = new Set();
  let after = null;
  for (let page = 1; items.length < cap && page <= Math.ceil(cap / PER_PAGE) + EXTRA_PAGES; page++) {
    const cursor = after === null ? [] : ["-f", `after=${after}`];
    const answer = JSON.parse(callPageReadingAgainOnce(["api", "graphql", "-f", `query=${ISSUES_QUERY}`, "-f", `owner=${owner}`, "-f", `name=${repository}`, ...cursor]));
    const issues = answer?.data?.repository?.issues;
    if (!isIssuePage(issues)) throw makeIncompleteError(FAILURE_KIND.incompleteIssues, `GitHub's page ${page} of issues is not a page of issues`);
    const unkept = dropKeptIssues(issues.nodes, numbers).map(flattenIssue);
    unkept.forEach((issue) => numbers.add(issue && issue.number));
    items.push(...unkept);
    if (!issues.pageInfo.hasNextPage) break;
    after = issues.pageInfo.endCursor;
  }
  return cutToCap(items, cap);
}
