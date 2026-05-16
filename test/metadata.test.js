import { describe, it, expect } from "vitest";
import { extractMetadata } from "../lib/metadata.js";

describe("extractMetadata", () => {
  it("reads OpenGraph and meta tags", () => {
    const doc = new DOMParser().parseFromString(
      `<html><head>
        <title>Doc Title</title>
        <meta property="og:title" content="OG Title">
        <meta name="description" content="Desc here">
        <meta name="author" content="Sam">
        <meta property="article:published_time" content="2026-02-02">
      </head><body></body></html>`,
      "text/html"
    );
    const m = extractMetadata(doc, "https://x.com/a");
    expect(m.title).toBe("OG Title");
    expect(m.description).toBe("Desc here");
    expect(m.author).toBe("Sam");
    expect(m.publishedDate).toBe("2026-02-02");
    expect(m.url).toBe("https://x.com/a");
    expect(m.capturedAt).toMatch(/\d{4}-\d{2}-\d{2}T/);
  });
  it("falls back to JSON-LD and <title>", () => {
    const doc = new DOMParser().parseFromString(
      `<html><head><title>Only Title</title>
        <script type="application/ld+json">
        {"headline":"LD Head","author":{"name":"Lee"},"datePublished":"2026-03-03"}
        </script></head><body></body></html>`,
      "text/html"
    );
    const m = extractMetadata(doc, "");
    expect(m.title).toBe("Only Title");
    expect(m.author).toBe("Lee");
    expect(m.publishedDate).toBe("2026-03-03");
  });
});
