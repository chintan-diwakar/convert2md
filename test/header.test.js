import { describe, it, expect } from "vitest";
import { buildHeader } from "../lib/header.js";

describe("buildHeader", () => {
  it("renders all provided fields", () => {
    const h = buildHeader({
      title: "Hello World",
      url: "https://x.com/p",
      author: "Jane",
      publishedDate: "2026-01-01",
      capturedAt: "2026-05-16T10:00:00Z",
      description: "A short desc",
    });
    expect(h).toContain("# Hello World");
    expect(h).toContain("**Source:** https://x.com/p");
    expect(h).toContain("**Author:** Jane");
    expect(h).toContain("**Published:** 2026-01-01");
    expect(h).toContain("**Captured:** 2026-05-16T10:00:00Z");
    expect(h).toContain("**Description:** A short desc");
    expect(h.trim().endsWith("---")).toBe(true);
  });
  it("omits missing optional fields and falls back the title", () => {
    const h = buildHeader({ url: "https://x.com" });
    expect(h).toContain("# Untitled");
    expect(h).not.toContain("**Author:**");
    expect(h).not.toContain("**Published:**");
  });
  it("collapses newlines in field values to keep the blockquote intact", () => {
    const h = buildHeader({ title: "T", description: "line one\nline two" });
    expect(h).toContain("> - **Description:** line one line two");
    expect(h).not.toMatch(/\n(?!>|#|-|$).*line two/);
  });
});
