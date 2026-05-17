import { absolutize, bestFromSrcset } from "./url-utils.js";

// Collapse a table cell's content into one clean line: block boundaries
// (</p>, </li>, <br>, </div>) become " ; ", remaining tags are stripped, and
// pipes are escaped so they don't break the GFM table.
function cellText(cell) {
  const doc = cell.ownerDocument;
  const html = cell.innerHTML.replace(
    /<\/(p|li|div|tr|h[1-6])>|<br\s*\/?>/gi,
    " ; "
  );
  const tmp = doc.createElement("div");
  tmp.innerHTML = html;
  let t = (tmp.textContent || "")
    .replace(/\s+/g, " ")
    .replace(/(?:\s*;\s*){2,}/g, " ; ")
    .trim()
    .replace(/^(?:\s*;\s*)+/, "")
    .replace(/(?:\s*;\s*)+$/, "");
  return t.replace(/\|/g, "\\|");
}

function tidyMarkdown(md) {
  const lines = md.split("\n");
  const out = [];
  let fence = null;
  let blankRun = 0;
  for (const line of lines) {
    const m = line.match(/^\s*(`{3,}|~{3,})/);
    if (fence) {
      out.push(line);
      if (m && m[1][0] === fence[0] && m[1].length >= fence.length) fence = null;
      continue;
    }
    if (m) {
      fence = m[1];
      out.push(line);
      blankRun = 0;
      continue;
    }
    if (line.trim() === "") {
      blankRun++;
      if (blankRun >= 2) continue;
    } else {
      blankRun = 0;
    }
    out.push(line);
  }
  return out.join("\n").replace(/\n+$/, "");
}

function getTurndown() {
  const TurndownService = globalThis.TurndownService;
  const gfm = globalThis.turndownPluginGfm && globalThis.turndownPluginGfm.gfm;
  const td = new TurndownService({
    headingStyle: "atx",
    codeBlockStyle: "fenced",
    bulletListMarker: "-",
    emDelimiter: "*",
    hr: "---",
  });
  if (gfm) td.use(gfm);

  // This output is context for an LLM, not a strict CommonMark document.
  // Turndown's aggressive escaping mangles identifiers (call\_sid) and shell
  // (curl \-X) for no benefit here, so disable it.
  td.escape = (s) => s;

  // Flatten EVERY table to a clean GFM pipe table. Turndown's GFM plugin only
  // handles simple tables and otherwise leaks raw HTML; complex cells (lists,
  // multiple paragraphs) are collapsed to readable text with "; " separators.
  td.addRule("c2mTable", {
    filter: "table",
    replacement(_content, node) {
      // Direct rows only (avoid descending into nested tables); :scope
      // selectors are unreliable in some DOM impls, so walk children.
      const rows = [];
      const collect = (parent) => {
        for (const ch of Array.from(parent.children)) {
          if (ch.nodeName === "TR") rows.push(ch);
          else if (
            ch.nodeName === "THEAD" ||
            ch.nodeName === "TBODY" ||
            ch.nodeName === "TFOOT"
          ) {
            for (const tr of Array.from(ch.children)) {
              if (tr.nodeName === "TR") rows.push(tr);
            }
          }
        }
      };
      collect(node);
      if (!rows.length) return "";
      const matrix = rows.map((tr) =>
        Array.from(tr.children)
          .filter((c) => c.nodeName === "TD" || c.nodeName === "TH")
          .map((c) => cellText(c))
      );
      const cols = Math.max(...matrix.map((r) => r.length));
      const pad = (r) => {
        const a = r.slice();
        while (a.length < cols) a.push("");
        return a;
      };
      const line = (cells) => "| " + cells.join(" | ") + " |";
      const header = pad(matrix[0]);
      const sep = header.map(() => "---");
      const body = matrix.slice(1).map(pad);
      return (
        "\n\n" +
        [line(header), line(sep), ...body.map(line)].join("\n") +
        "\n\n"
      );
    },
  });

  td.addRule("listItem", {
    filter: "li",
    replacement(content, node, options) {
      content = content
        .replace(/^\n+/, "")
        .replace(/\n+$/, "\n");
      let prefix = options.bulletListMarker + " ";
      const parent = node.parentNode;
      if (parent.nodeName === "OL") {
        const start = parent.getAttribute("start");
        const index = Array.prototype.indexOf.call(parent.children, node);
        prefix = (start ? Number(start) + index : index + 1) + ". ";
      }
      const indent = " ".repeat(prefix.length);
      content = content.replace(/\n(.+)/g, "\n" + indent + "$1").replace(/\n[ \t]+\n/g, "\n\n");
      return (
        prefix +
        content +
        (node.nextSibling && !/\n$/.test(content) ? "\n" : "")
      );
    },
  });

  td.addRule("fencedCodeWithLang", {
    filter(node) {
      return (
        node.nodeName === "PRE" &&
        node.firstChild &&
        node.firstChild.nodeName === "CODE"
      );
    },
    replacement(_content, node) {
      const code = node.firstChild;
      const cls = code.getAttribute("class") || "";
      const m = cls.match(/(?:language|lang)-([\w+-]+)/);
      const lang = m ? m[1] : "";
      const text = code.textContent.replace(/\n$/, "");
      let fenceLen = 3;
      const fenceRe = /^`{3,}/gm;
      let fm;
      while ((fm = fenceRe.exec(text))) {
        if (fm[0].length >= fenceLen) fenceLen = fm[0].length + 1;
      }
      const fence = "`".repeat(fenceLen);
      return "\n\n" + fence + lang + "\n" + text + "\n" + fence + "\n\n";
    },
  });

  return td;
}

export function preprocessDom(root, baseUrl) {
  root.querySelectorAll("img").forEach((img) => {
    let src = img.getAttribute("src") || "";
    const dataSrc =
      img.getAttribute("data-src") || img.getAttribute("data-original") || "";
    const srcset =
      img.getAttribute("srcset") || img.getAttribute("data-srcset") || "";
    if ((!src || src.startsWith("data:")) && dataSrc) src = dataSrc;
    if ((!src || src.startsWith("data:")) && srcset) src = bestFromSrcset(srcset);
    if (src) img.setAttribute("src", absolutize(src, baseUrl));
  });
  root.querySelectorAll("a[href]").forEach((a) => {
    a.setAttribute("href", absolutize(a.getAttribute("href"), baseUrl));
  });
  return root;
}

export function htmlToMarkdown(html, baseUrl) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  preprocessDom(doc.body, baseUrl || "");
  const td = getTurndown();
  let md = td.turndown(doc.body.innerHTML);
  md = tidyMarkdown(md);
  return md ? md + "\n" : "";
}
