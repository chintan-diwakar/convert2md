import { describe, it, expect } from "vitest";
import { preprocessDom, htmlToMarkdown } from "../lib/convert.js";

describe("preprocessDom", () => {
  it("absolutizes links and resolves lazy images", () => {
    const doc = new DOMParser().parseFromString(
      `<div><a href="/x">L</a><img data-src="/i.png"></div>`,
      "text/html"
    );
    preprocessDom(doc.body, "https://x.com/p");
    expect(doc.querySelector("a").getAttribute("href")).toBe("https://x.com/x");
    expect(doc.querySelector("img").getAttribute("src")).toBe("https://x.com/i.png");
  });
  it("uses best srcset candidate when src is missing", () => {
    const doc = new DOMParser().parseFromString(
      `<img srcset="/s/a.jpg 200w, /s/b.jpg 800w">`,
      "text/html"
    );
    preprocessDom(doc.body, "https://x.com");
    expect(doc.querySelector("img").getAttribute("src")).toBe("https://x.com/s/b.jpg");
  });
});

describe("htmlToMarkdown", () => {
  it("converts headings, lists and links", () => {
    const md = htmlToMarkdown(`<h1>Title</h1><ul><li>one</li></ul><a href="/y">Y</a>`, "https://x.com");
    expect(md).toContain("# Title");
    expect(md).toContain("- one");
    expect(md).toContain("[Y](https://x.com/y)");
  });
  it("preserves code language in fenced blocks", () => {
    const md = htmlToMarkdown(`<pre><code class="language-js">const a=1;</code></pre>`, "");
    expect(md).toContain("```js");
    expect(md).toContain("const a=1;");
  });
  it("converts GFM tables and keeps images with alt + absolute url", () => {
    const md = htmlToMarkdown(
      `<table><thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>` +
        `<img src="/p.png" alt="pic">`,
      "https://x.com"
    );
    expect(md).toContain("| A |");
    expect(md).toContain("![pic](https://x.com/p.png)");
  });
});

describe("htmlToMarkdown edge cases", () => {
  it("widens the fence when code contains triple backticks", () => {
    const md = htmlToMarkdown(
      "<pre><code class=\"language-md\">a\n```\nb\n```\nc</code></pre>",
      ""
    );
    expect(md).toMatch(/````md\n/);
    expect(md).toContain("```\nb\n```");
    expect(md.trimEnd().endsWith("````")).toBe(true);
  });

  it("preserves multiple blank lines inside code blocks", () => {
    const md = htmlToMarkdown(
      "<pre><code>x = 1\n\n\ny = 2</code></pre>",
      ""
    );
    expect(md).toContain("x = 1\n\n\ny = 2");
  });

  it("collapses 3+ blank lines in prose", () => {
    const md = htmlToMarkdown("<p>a</p><p>b</p>", "");
    expect(md).not.toMatch(/\n{3,}/);
  });

  it("indents nested list items under their parent", () => {
    const md = htmlToMarkdown(
      "<ul><li>parent<ul><li>child</li></ul></li></ul>",
      ""
    );
    expect(md).toMatch(/- parent\n {2}- child/);
  });

  it("numbers ordered lists honoring start", () => {
    const md = htmlToMarkdown("<ol start=\"3\"><li>three</li><li>four</li></ol>", "");
    expect(md).toContain("3. three");
    expect(md).toContain("4. four");
  });
});
