import { describe, it, expect } from "vitest";
import { absolutize, bestFromSrcset } from "../lib/url-utils.js";

describe("absolutize", () => {
  it("resolves a relative path against a base", () => {
    expect(absolutize("/a/b.png", "https://x.com/page")).toBe("https://x.com/a/b.png");
  });
  it("leaves absolute URLs unchanged", () => {
    expect(absolutize("https://y.com/z", "https://x.com")).toBe("https://y.com/z");
  });
  it("returns input unchanged when unparseable", () => {
    expect(absolutize("", "")).toBe("");
  });
  it("returns input unchanged when URL is unparseable", () => {
    expect(absolutize("not a valid url", "")).toBe("not a valid url");
  });
});

describe("bestFromSrcset", () => {
  it("picks the highest width candidate", () => {
    const s = "a.jpg 200w, b.jpg 800w, c.jpg 400w";
    expect(bestFromSrcset(s)).toBe("b.jpg");
  });
  it("handles density descriptors", () => {
    expect(bestFromSrcset("a.jpg 1x, b.jpg 2x")).toBe("b.jpg");
  });
  it("returns empty string for empty input", () => {
    expect(bestFromSrcset("")).toBe("");
  });
  it("returns the bare URL when a candidate has no descriptor", () => {
    expect(bestFromSrcset("a.jpg")).toBe("a.jpg");
  });
});
