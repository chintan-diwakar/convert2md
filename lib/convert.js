import { absolutize, bestFromSrcset } from "./url-utils.js";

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
        .replace(/\n+$/, "\n")
        .replace(/\n/gm, "\n    ");
      let prefix = options.bulletListMarker + " ";
      const parent = node.parentNode;
      if (parent.nodeName === "OL") {
        const start = parent.getAttribute("start");
        const index = Array.prototype.indexOf.call(parent.children, node);
        prefix = (start ? Number(start) + index : index + 1) + ". ";
      }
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
      return "\n\n```" + lang + "\n" + text + "\n```\n\n";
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
  md = md.replace(/\n{3,}/g, "\n\n").trim();
  return md ? md + "\n" : "";
}
