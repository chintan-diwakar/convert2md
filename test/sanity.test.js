import { describe, it, expect } from "vitest";

describe("harness", () => {
  it("exposes Turndown global", () => {
    expect(typeof globalThis.TurndownService).toBe("function");
  });
  it("provides a DOMParser", () => {
    const doc = new DOMParser().parseFromString("<p>hi</p>", "text/html");
    expect(doc.querySelector("p").textContent).toBe("hi");
  });
});
