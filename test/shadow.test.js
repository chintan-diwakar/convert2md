import { describe, it, expect } from "vitest";
import { flattenShadowRoots } from "../lib/shadow.js";
import { htmlToMarkdown } from "../lib/convert.js";

describe("flattenShadowRoots", () => {
  it("inlines open shadow root content into the light DOM", () => {
    const doc = new DOMParser().parseFromString("<div id=host></div>", "text/html");
    const host = doc.getElementById("host");
    const sr = host.attachShadow({ mode: "open" });
    sr.innerHTML = "<p>shadow text</p>";
    flattenShadowRoots(doc.body);
    expect(doc.body.textContent).toContain("shadow text");
  });

  it("handles nested shadow roots", () => {
    const doc = new DOMParser().parseFromString("<div id=a></div>", "text/html");
    const a = doc.getElementById("a");
    const sa = a.attachShadow({ mode: "open" });
    sa.innerHTML = "<div id=b></div>";
    const b = sa.getElementById("b");
    const sb = b.attachShadow({ mode: "open" });
    sb.innerHTML = "<span>deep</span>";
    flattenShadowRoots(doc.body);
    expect(doc.body.textContent).toContain("deep");
  });

  it("flattened shadow content survives markdown conversion", () => {
    const doc = new DOMParser().parseFromString("<div id=h></div>", "text/html");
    const sr = doc.getElementById("h").attachShadow({ mode: "open" });
    sr.innerHTML = "<h2>Shadow Heading</h2>";
    flattenShadowRoots(doc.body);
    const md = htmlToMarkdown(doc.body.innerHTML, "https://x.com");
    expect(md).toContain("Shadow Heading");
  });
});
