const REMOVE = [
  "script",
  "style",
  "noscript",
  "template",
  "svg",
  "canvas",
  "object",
  "embed",
  "colgroup",
  "col",
];

// Pure-noise attributes that bloat the markdown without adding meaning.
// `class` is intentionally kept (the code-language rule reads it).
const NOISE_ATTRS = [
  "data-sheets-value",
  "aria-level",
  "style",
  "dir",
  "align",
  "valign",
  "bgcolor",
];

export function sanitize(root) {
  const ownerDoc = root.ownerDocument;

  REMOVE.forEach((sel) =>
    root.querySelectorAll(sel).forEach((n) => n.remove())
  );

  root.querySelectorAll("iframe").forEach((frame) => {
    const ph = ownerDoc.createElement("p");
    ph.textContent = "[content unavailable: cross-origin iframe]";
    frame.replaceWith(ph);
  });

  const comments = [];
  const stack = [root];
  while (stack.length) {
    const node = stack.pop();
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === 8 /* COMMENT_NODE */) comments.push(child);
      else stack.push(child);
    }
  }
  comments.forEach((c) => c.remove());

  root.querySelectorAll("img").forEach((img) => {
    if (img.getAttribute("width") === "1" && img.getAttribute("height") === "1") {
      img.remove();
    }
  });

  root.querySelectorAll("*").forEach((el) => {
    NOISE_ATTRS.forEach((a) => {
      if (el.hasAttribute(a)) el.removeAttribute(a);
    });
  });

  return root;
}
