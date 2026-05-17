import { describe, it, expect } from "vitest";
import { isNavigationTeardown } from "../lib/nav.js";

describe("isNavigationTeardown", () => {
  it("flags the message-channel-closed navigation error (the reported bug)", () => {
    expect(
      isNavigationTeardown(
        "A listener indicated an asynchronous response by returning true, but the message channel closed before a response was received"
      )
    ).toBe(true);
  });

  it("flags other context-teardown errors", () => {
    for (const m of [
      "Frame with ID 0 was removed.",
      "The frame was removed.",
      "Extension context invalidated.",
      "No tab with id: 42.",
      "Could not establish connection. Receiving end does not exist.",
      "The tab was closed.",
      "Cannot access contents of the page.",
    ]) {
      expect(isNavigationTeardown(m)).toBe(true);
    }
  });

  it("does not flag unrelated errors (so we don't retry pointlessly)", () => {
    expect(isNavigationTeardown("Readability failed: foo is not a function")).toBe(false);
    expect(isNavigationTeardown("Content script did not respond within 25s")).toBe(false);
    expect(isNavigationTeardown("")).toBe(false);
    expect(isNavigationTeardown(undefined)).toBe(false);
  });
});
