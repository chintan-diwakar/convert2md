import { absolutize, bestFromSrcset } from "./url-utils.js";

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
