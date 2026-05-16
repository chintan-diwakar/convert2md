function pick(doc, sel, attr = "content") {
  const el = doc.querySelector(sel);
  if (!el) return "";
  return (el.getAttribute(attr) || el.textContent || "").trim();
}

export function extractMetadata(doc, url) {
  let title =
    pick(doc, 'meta[property="og:title"]') ||
    (doc.querySelector("title")?.textContent || "").trim();
  let description =
    pick(doc, 'meta[name="description"]') ||
    pick(doc, 'meta[property="og:description"]');
  let author =
    pick(doc, 'meta[name="author"]') ||
    pick(doc, 'meta[property="article:author"]');
  let publishedDate =
    pick(doc, 'meta[property="article:published_time"]') ||
    pick(doc, 'meta[name="date"]');

  doc.querySelectorAll('script[type="application/ld+json"]').forEach((s) => {
    try {
      const data = JSON.parse(s.textContent);
      const arr = Array.isArray(data) ? data : [data];
      arr.forEach((d) => {
        if (!title && d.headline) title = String(d.headline);
        if (!description && d.description) description = String(d.description);
        if (!publishedDate && d.datePublished) publishedDate = String(d.datePublished);
        if (!author && d.author) {
          author = typeof d.author === "string" ? d.author : d.author.name || "";
        }
      });
    } catch {
      /* ignore malformed JSON-LD */
    }
  });

  return {
    title: title || "Untitled",
    url: url || "",
    author: author || "",
    publishedDate: publishedDate || "",
    description: description || "",
    capturedAt: new Date().toISOString(),
  };
}
