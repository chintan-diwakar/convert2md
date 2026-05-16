// Flattens OPEN shadow roots into the light DOM so serialization (innerHTML)
// includes web-component content. Closed shadow roots are inaccessible by design.
export function flattenShadowRoots(root) {
  const elements = root.querySelectorAll("*");
  elements.forEach((el) => {
    const sr = el.shadowRoot; // null for closed or no shadow root
    if (!sr) return;
    flattenShadowRoots(sr); // handle nested components first
    const holder = (root.ownerDocument || document).createElement("div");
    holder.setAttribute("data-shadow-content", "");
    Array.from(sr.childNodes).forEach((n) => holder.appendChild(n.cloneNode(true)));
    el.appendChild(holder);
  });
  return root;
}
