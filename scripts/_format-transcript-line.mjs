// @level presentation
// Roadkeeper — a transcript's message line as the transcript reader prints it (scripts/transcript-lines.mjs): its number,
// kind and time, then its text, a tool result or an attachment shown as its caller says.

const INDENT = "    "; // before each further line of a printed line's text, so a printed line's head starts a line

// a tool result's content joined into text: a string, or its blocks' text, any other block named by its type
function joinResultText(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return JSON.stringify(content ?? null);
  return content.map((block) => (block && typeof block.text === "string" ? block.text : `[${block && block.type}]`)).join("\n");
}

// one block of a message's content as text, a tool result's shown by `showResult`
function formatBlock(block, showResult) {
  if (!block || typeof block !== "object") return JSON.stringify(block ?? null);
  if (block.type === "text") return String(block.text);
  if (block.type === "thinking") return `[thinking] ${block.thinking ?? ""}`;
  if (block.type === "tool_use") return `[tool call ${block.name}] ${JSON.stringify(block.input ?? null)}`;
  if (block.type === "tool_result") {
    return `[tool result${block.is_error ? ", error" : ""}] ${showResult(joinResultText(block.content))}`;
  }
  return `[${block.type}]`;
}

// a message line's text: its content's text whole, its tool results shown by `showResult`
function formatMessage(entry, showResult) {
  const content = entry.message && entry.message.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) return content.map((block) => formatBlock(block, showResult)).join("\n");
  return "[no message]";
}

// A printed line's text: a message's, a system line's subtype and content, or an attachment's type and fields, a
// tool result or an attachment shown by `showResult`.
function formatText(entry, showResult) {
  if (entry.type === "system") {
    const content = typeof entry.content === "string" ? entry.content : JSON.stringify(entry.content ?? null);
    return `${entry.subtype ?? "system"}: ${content}`;
  }
  if (entry.type === "attachment") {
    const attachment = entry.attachment || {};
    return `[${attachment.type}] ${showResult(JSON.stringify(attachment))}`;
  }
  return formatMessage(entry, showResult);
}

// A printed line: its number, kind and time, then its text, each further line indented, a tool result or an
// attachment shown by `showResult`, a function of its text.
export function formatTranscriptLine(number, entry, showResult) {
  const time = typeof entry.timestamp === "string" ? entry.timestamp : "no time";
  const text = formatText(entry, showResult).split("\n").join("\n" + INDENT);
  return `${number} ${entry.type} ${time}  ${text}`;
}
