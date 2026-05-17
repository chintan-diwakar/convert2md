function oneLine(value) {
  return String(value).replace(/\s*\r?\n\s*/g, " ").trim();
}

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
  lines.push(`# ${oneLine(title) || "Untitled"}`);
  lines.push("");
  lines.push("> **Captured web content for Claude context**");
  lines.push(">");
  if (url) lines.push(`> - **Source:** ${oneLine(url)}`);
  if (author) lines.push(`> - **Author:** ${oneLine(author)}`);
  if (publishedDate) lines.push(`> - **Published:** ${oneLine(publishedDate)}`);
  if (capturedAt) lines.push(`> - **Captured:** ${oneLine(capturedAt)}`);
  if (description) lines.push(`> - **Description:** ${oneLine(description)}`);
  lines.push("");
  lines.push("---");
  lines.push("");
  return lines.join("\n");
}
