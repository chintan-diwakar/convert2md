import { describe, it, expect } from "vitest";
import { sanitize } from "../lib/sanitize.js";

describe("sanitize", () => {
  it("removes scripts, styles and comments", () => {
    const doc = new DOMParser().parseFromString(
      `<div><script>x()</script><style>.a{}</style><!-- c --><p>keep</p></div>`,
      "text/html"
    );
    sanitize(doc.body);
    expect(doc.body.querySelector("script")).toBeNull();
    expect(doc.body.querySelector("style")).toBeNull();
    expect(doc.body.innerHTML).not.toContain("<!--");
    expect(doc.body.textContent).toContain("keep");
  });
  it("replaces iframes with an unavailable placeholder", () => {
    const doc = new DOMParser().parseFromString(
      `<div><iframe src="https://other.com"></iframe></div>`,
      "text/html"
    );
    sanitize(doc.body);
    expect(doc.body.querySelector("iframe")).toBeNull();
    expect(doc.body.textContent).toContain("content unavailable: cross-origin iframe");
  });
  it("drops 1x1 tracking pixels", () => {
    const doc = new DOMParser().parseFromString(
      `<div><img width="1" height="1" src="t.gif"><img src="real.png"></div>`,
      "text/html"
    );
    sanitize(doc.body);
    expect(doc.body.querySelectorAll("img").length).toBe(1);
  });
  it("removes comments nested inside child elements", () => {
    const doc = new DOMParser().parseFromString(
      `<div><section><p>text<!-- deep comment --></p></section></div>`,
      "text/html"
    );
    sanitize(doc.body);
    expect(doc.body.innerHTML).not.toContain("<!--");
    expect(doc.body.textContent).toContain("text");
  });

  it("strips noise attributes and drops colgroup/col", () => {
    const doc = new DOMParser().parseFromString(
      `<table dir="ltr"><colgroup><col width="100"></colgroup><tbody>` +
        `<tr><td data-sheets-value="{&quot;1&quot;:3}" aria-level="1" style="x">401</td></tr>` +
        `</tbody></table>`,
      "text/html"
    );
    sanitize(doc.body);
    const html = doc.body.innerHTML;
    expect(html).not.toContain("data-sheets-value");
    expect(html).not.toContain("aria-level");
    expect(html).not.toContain("colgroup");
    expect(html).not.toContain("<col");
    expect(html).not.toContain("dir=");
    expect(html).not.toContain("style=");
    expect(doc.body.textContent).toContain("401");
  });

  it("keeps class (needed for code language) and structural attrs", () => {
    const doc = new DOMParser().parseFromString(
      `<pre><code class="language-js">x</code></pre>` +
        `<td colspan="2"><a href="/p">L</a></td>`,
      "text/html"
    );
    sanitize(doc.body);
    const html = doc.body.innerHTML;
    expect(html).toContain('class="language-js"');
    expect(html).toContain('colspan="2"');
    expect(html).toContain('href="/p"');
  });
});
