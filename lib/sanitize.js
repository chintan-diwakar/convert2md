const REMOVE = [
  "script",
  "style",
  "noscript",
  "template",
  "svg",
  "canvas",
  "object",
  "embed",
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
  (function collectComments(node) {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === 8 /* COMMENT_NODE */) {
        comments.push(child);
      } else {
        collectComments(child);
      }
    }
  })(root);
  comments.forEach((c) => c.remove());

  root.querySelectorAll("img").forEach((img) => {
    if (img.getAttribute("width") === "1" && img.getAttribute("height") === "1") {
      img.remove();
    }
  });

  return root;
}
