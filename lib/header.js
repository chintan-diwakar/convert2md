export function buildHeader(meta = {}) {
  const {
    title = "",
    url = "",
    author = "",
    publishedDate = "",
    capturedAt = "",
    description = "",
  } = meta;

  const lines = [];
  lines.push(`# ${String(title).trim() || "Untitled"}`);
  lines.push("");
  lines.push("> **Captured web content for Claude context**");
  lines.push(">");
  if (url) lines.push(`> - **Source:** ${url}`);
  if (author) lines.push(`> - **Author:** ${author}`);
  if (publishedDate) lines.push(`> - **Published:** ${publishedDate}`);
  if (capturedAt) lines.push(`> - **Captured:** ${capturedAt}`);
  if (description) lines.push(`> - **Description:** ${description}`);
  lines.push("");
  lines.push("---");
  lines.push("");
  return lines.join("\n");
}
