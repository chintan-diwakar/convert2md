(function () {
  if (window.__c2mInjected) return;
  window.__c2mInjected = true;

  function waitForReady(timeoutMs = 8000) {
    return new Promise((resolve) => {
      const start = Date.now();
      (function check() {
        if (document.readyState === "complete") {
          let last = Date.now();
          const obs = new MutationObserver(() => (last = Date.now()));
          obs.observe(document.documentElement, {
            subtree: true,
            childList: true,
            attributes: true,
          });
          (function settle() {
            if (Date.now() - last > 800 || Date.now() - start > timeoutMs) {
              obs.disconnect();
              resolve();
            } else {
              setTimeout(settle, 200);
            }
          })();
        } else {
          setTimeout(check, 200);
        }
      })();
    });
  }

  async function autoScroll() {
    const step = window.innerHeight;
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 250));
    }
    window.scrollTo(0, 0);
  }

  function autoExpand() {
    document
      .querySelectorAll("details:not([open])")
      .forEach((d) => (d.open = true));
    document
      .querySelectorAll(
        '[aria-expanded="false"], button.show-more, button.read-more'
      )
      .forEach((b) => {
        try {
          b.click();
        } catch {}
      });
  }

  // keep in sync with lib/shadow.js
  function flattenShadowRoots(root) {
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

  function buildPayload(mode) {
    const headHtml = document.head ? document.head.innerHTML : "";
    let contentHtml = "";
    const warnings = [];

    if (mode === "region") {
      const sel = window.getSelection();
      if (sel && sel.rangeCount && !sel.isCollapsed) {
        const div = document.createElement("div");
        div.appendChild(sel.getRangeAt(0).cloneContents());
        flattenShadowRoots(div);
        contentHtml = div.innerHTML;
      } else {
        warnings.push("No text selected; captured full page instead.");
        const bodyClone = document.body.cloneNode(true);
        flattenShadowRoots(bodyClone);
        contentHtml = bodyClone.innerHTML;
      }
    } else if (mode === "full") {
      const bodyClone = document.body.cloneNode(true);
      flattenShadowRoots(bodyClone);
      contentHtml = bodyClone.innerHTML;
    } else {
      // article or smart: try Readability on a clone
      let article = null;
      try {
        const docClone = document.cloneNode(true);
        flattenShadowRoots(docClone.body);
        article = new Readability(docClone).parse();
      } catch (e) {
        warnings.push("Readability failed: " + e.message);
      }
      const enough = article && (article.textContent || "").trim().length > 500;
      if (enough) {
        contentHtml = article.content;
      } else if (mode === "article") {
        warnings.push("Article extraction was thin; returned best-effort content.");
        contentHtml = article ? article.content : document.body.innerHTML;
      } else {
        warnings.push("Article extraction thin; fell back to full page.");
        const bodyClone = document.body.cloneNode(true);
        flattenShadowRoots(bodyClone);
        contentHtml = bodyClone.innerHTML;
      }
    }

    return {
      ok: true,
      mode,
      headHtml,
      contentHtml,
      baseUrl: location.href,
      warnings,
    };
  }

  chrome.runtime.onMessage.addListener((msg, _s, sendResponse) => {
    if (msg.type !== "DO_EXTRACT") return;
    (async () => {
      try {
        await waitForReady();
        if (msg.options && msg.options.autoScroll) await autoScroll();
        if (msg.options && msg.options.autoExpand) {
          autoExpand();
          await waitForReady(3000);
        }
        sendResponse(buildPayload(msg.mode));
      } catch (e) {
        sendResponse({ ok: false, reason: "Extraction error: " + e.message });
      }
    })();
    return true;
  });
})();
