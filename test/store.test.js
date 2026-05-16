import { describe, it, expect, beforeEach } from "vitest";
import {
  getSettings,
  saveSettings,
  getDocs,
  appendDoc,
  clearDocs,
  combineDocs,
} from "../lib/store.js";

beforeEach(() => globalThis.chrome.__resetStorage());

describe("store", () => {
  it("returns default settings then persists overrides", async () => {
    expect(await getSettings()).toEqual({
      mode: "smart",
      autoScroll: false,
      autoExpand: false,
    });
    await saveSettings({ mode: "full", autoScroll: true, autoExpand: false });
    expect((await getSettings()).mode).toBe("full");
  });

  it("appends and clears docs", async () => {
    expect(await getDocs()).toEqual([]);
    await appendDoc({ title: "A", markdown: "# A\n" });
    await appendDoc({ title: "B", markdown: "# B\n" });
    expect((await getDocs()).length).toBe(2);
    await clearDocs();
    expect(await getDocs()).toEqual([]);
  });

  it("combines docs with separators", () => {
    const out = combineDocs([{ markdown: "# A\n" }, { markdown: "# B\n" }]);
    expect(out).toBe("# A\n\n---\n\n# B\n");
  });
});
