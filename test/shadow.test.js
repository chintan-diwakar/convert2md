import { describe, it, expect } from "vitest";
import { cloneWithShadow } from "../lib/shadow.js";
import { htmlToMarkdown } from "../lib/convert.js";

describe("cloneWithShadow", () => {
  it("includes open shadow content and light DOM, without mutating the live tree", () => {
    const doc = new DOMParser().parseFromString(
      "<div id=host><p>light</p></div>",
      "text/html"
    );
    const host = doc.getElementById("host");
    const sr = host.attachShadow({ mode: "open" });
    sr.innerHTML = "<span>shadow text</span>";
    const clone = cloneWithShadow(doc.body);
    expect(clone.textContent).toContain("shadow text");
    expect(clone.textContent).toContain("light");
    // live DOM must be untouched
    expect(doc.body.innerHTML).not.toContain("data-shadow-content");
    expect(doc.body.innerHTML).toContain('<div id="host"><p>light</p></div>');
  });

  it("expands nested open shadow roots", () => {
    const doc = new DOMParser().parseFromString("<div id=a></div>", "text/html");
    const sa = doc.getElementById("a").attachShadow({ mode: "open" });
    sa.innerHTML = "<div id=b></div>";
    const b = sa.getElementById("b");
    const sb = b.attachShadow({ mode: "open" });
    sb.innerHTML = "<span>deep</span>";
    const clone = cloneWithShadow(doc.body);
    expect(clone.textContent).toContain("deep");
  });

  it("skips closed shadow roots", () => {
    const doc = new DOMParser().parseFromString("<div id=h></div>", "text/html");
    const sr = doc.getElementById("h").attachShadow({ mode: "closed" });
    sr.innerHTML = "<i>secret</i>";
    const clone = cloneWithShadow(doc.body);
    expect(clone.textContent).not.toContain("secret");
  });

  it("clone-expanded shadow content survives markdown conversion", () => {
    const doc = new DOMParser().parseFromString("<div id=h></div>", "text/html");
    const sr = doc.getElementById("h").attachShadow({ mode: "open" });
    sr.innerHTML = "<h2>Shadow Heading</h2>";
    const clone = cloneWithShadow(doc.body);
    const md = htmlToMarkdown(clone.innerHTML, "https://x.com");
    expect(md).toContain("Shadow Heading");
  });
});
