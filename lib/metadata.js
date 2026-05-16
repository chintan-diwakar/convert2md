function pick(doc, sel, attr = "content") {
  const el = doc.querySelector(sel);
  if (!el) return "";
  return (el.getAttribute(attr) || el.textContent || "").trim();
}

export function extractMetadata(doc, url) {
  let title = pick(doc, 'meta[property="og:title"]');
  const htmlTitle = (doc.querySelector("title")?.textContent || "").trim();
  let description =
    pick(doc, 'meta[name="description"]') ||
    pick(doc, 'meta[property="og:description"]');
  let author =
    pick(doc, 'meta[name="author"]') ||
    pick(doc, 'meta[property="article:author"]');
  let publishedDate =
    pick(doc, 'meta[property="article:published_time"]') ||
    pick(doc, 'meta[name="date"]');
  let graphTitle = "";

  doc.querySelectorAll('script[type="application/ld+json"]').forEach((s) => {
    try {
      const data = JSON.parse(s.textContent);
      const items = Array.isArray(data) ? data : [data];
      const fromGraph = items.some(
        (d) => d && Array.isArray(d["@graph"])
      );
      const arr = items.flatMap((d) =>
        d && Array.isArray(d["@graph"]) ? d["@graph"] : [d]
      );
      arr.forEach((d) => {
        if (!d || typeof d !== "object") return;
        if (fromGraph) {
          if (!graphTitle && d.headline) graphTitle = String(d.headline);
        } else {
          if (!title && !htmlTitle && d.headline) title = String(d.headline);
        }
        if (!description && d.description) description = String(d.description);
        if (!publishedDate && d.datePublished) publishedDate = String(d.datePublished);
        if (!author && d.author) {
          const a = Array.isArray(d.author) ? d.author[0] : d.author;
          author = typeof a === "string" ? a : (a && a.name) || "";
        }
      });
    } catch {
      /* ignore malformed JSON-LD */
    }
  });

  return {
    title: title || graphTitle || htmlTitle || "Untitled",
    url: url || "",
    author: author || "",
    publishedDate: publishedDate || "",
    description: description || "",
    capturedAt: new Date().toISOString(),
  };
}
