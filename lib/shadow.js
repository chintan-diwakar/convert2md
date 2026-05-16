// Deep-clones a live DOM node into a DETACHED tree, expanding OPEN shadow
// roots inline so serialization (innerHTML) includes web-component content.
// Reads shadowRoot from the LIVE nodes (cloneNode does NOT copy shadow roots).
// Closed shadow roots are inaccessible by design and are skipped.
// keep in sync with the inlined copy in content/extract.js
export function cloneWithShadow(node) {
  const doc = node.ownerDocument || document;
  // text (3) and comment (8): leaf clone
  if (node.nodeType === 3 || node.nodeType === 8) return node.cloneNode(false);
  // non-element (e.g. fragment): shallow + recurse children
  if (node.nodeType !== 1) {
    const frag = node.cloneNode(false);
    Array.from(node.childNodes).forEach((c) => frag.appendChild(cloneWithShadow(c)));
    return frag;
  }
  const clone = node.cloneNode(false); // element: attributes only
  const sr = node.shadowRoot; // non-null only for OPEN shadow roots
  if (sr) {
    const holder = doc.createElement("div");
    holder.setAttribute("data-shadow-content", "");
    Array.from(sr.childNodes).forEach((c) => holder.appendChild(cloneWithShadow(c)));
    clone.appendChild(holder);
  }
  Array.from(node.childNodes).forEach((c) => clone.appendChild(cloneWithShadow(c)));
  return clone;
}
