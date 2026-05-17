(function () {
  var C2M = "[c2m]";
  if (window.__c2mInjected) {
    console.log(C2M, "re-injection skipped (listener already registered)", location.href);
    return;
  }
  window.__c2mInjected = true;
  console.log(C2M, "injected", location.href, "readyState=", document.readyState);
  window.addEventListener("error", function (e) {
    console.error(C2M, "window error:", e.message, e.filename + ":" + e.lineno);
  });
  window.addEventListener("unhandledrejection", function (e) {
    console.error(C2M, "unhandledrejection:", e.reason && (e.reason.message || e.reason));
  });

  // Condition-based readiness wait with a HARD timeout cap on every branch.
  // Resolves when the document is "complete" and mutations have settled, OR
  // when the timeout budget is exhausted (best-effort; never hangs even if the
  // page's load event never fires).
  // keep in sync with lib/ready.js
  function waitForReady(timeoutMs = 8000) {
    return new Promise((resolve) => {
      const start = Date.now();
      let obs = null;
      (function check() {
        // Hard cap: honored whether or not the page ever reaches "complete".
        if (Date.now() - start > timeoutMs) {
          if (obs) obs.disconnect();
          resolve();
          return;
        }
        if (document.readyState === "complete") {
          let last = Date.now();
          obs = new MutationObserver(() => (last = Date.now()));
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
  function cloneWithShadow(node) {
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

  function nodeCount(root) {
    return root ? root.getElementsByTagName("*").length : 0;
  }

  function buildPayload(mode) {
    console.log(
      C2M,
      "buildPayload start mode=",
      mode,
      "domNodes=",
      nodeCount(document.body),
      "url=",
      location.href
    );
    const tB = Date.now();
    const headHtml = document.head ? document.head.innerHTML : "";
    let contentHtml = "";
    const warnings = [];

    if (mode === "region") {
      const sel = window.getSelection();
      if (sel && sel.rangeCount && !sel.isCollapsed) {
        const div = document.createElement("div");
        div.appendChild(sel.getRangeAt(0).cloneContents());
        contentHtml = div.innerHTML;
      } else {
        warnings.push("No text selected; captured full page instead.");
        contentHtml = cloneWithShadow(document.body).innerHTML;
      }
    } else if (mode === "full") {
      contentHtml = cloneWithShadow(document.body).innerHTML;
    } else {
      // article or smart: try Readability on a shadow-expanded clone
      let article = null;
      try {
        const tc = Date.now();
        const docClone = document.cloneNode(true);
        console.log(C2M, "document.cloneNode done", Date.now() - tc, "ms");
        const expanded = cloneWithShadow(document.body).innerHTML;
        console.log(
          C2M,
          "cloneWithShadow+serialize done",
          Date.now() - tc,
          "ms; htmlLen=",
          expanded.length
        );
        docClone.body.innerHTML = expanded;
        const tr = Date.now();
        article = new Readability(docClone).parse();
        console.log(C2M, "Readability.parse done", Date.now() - tr, "ms");
      } catch (e) {
        console.error(C2M, "Readability path threw:", e && e.message);
        warnings.push("Readability failed: " + e.message);
      }
      const enough = article && (article.textContent || "").trim().length > 500;
      if (enough) {
        contentHtml = article.content;
      } else if (mode === "article") {
        warnings.push("Article extraction was thin; returned best-effort content.");
        contentHtml = article ? article.content : cloneWithShadow(document.body).innerHTML;
      } else {
        warnings.push("Article extraction thin; fell back to full page.");
        contentHtml = cloneWithShadow(document.body).innerHTML;
      }
    }

    console.log(
      C2M,
      "buildPayload done",
      Date.now() - tB,
      "ms; contentLen=",
      contentHtml.length
    );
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
    console.log(C2M, "DO_EXTRACT received", msg.mode, "readyState=", document.readyState);

    let stage = "init";
    let answered = false;
    const reply = (payload) => {
      if (answered) return;
      answered = true;
      clearTimeout(watchdog);
      console.log(C2M, "sendResponse (stage=" + stage + ") ok=", payload && payload.ok);
      try {
        sendResponse(payload);
      } catch (e) {
        console.error(C2M, "sendResponse failed:", e && e.message);
      }
    };

    // Content-side watchdog: always answers before the page/channel dies, with
    // the exact stage that stalled.
    const watchdog = setTimeout(() => {
      reply({
        ok: false,
        reason:
          "Extraction stalled at stage '" +
          stage +
          "' after 18s (readyState=" +
          document.readyState +
          ", url=" +
          location.href +
          ").",
      });
    }, 18000);

    (async () => {
      try {
        stage = "waitForReady";
        const tw = Date.now();
        await waitForReady();
        console.log(C2M, "waitForReady resolved", Date.now() - tw, "ms; readyState=", document.readyState);
        if (msg.options && msg.options.autoScroll) {
          stage = "autoScroll";
          await autoScroll();
        }
        if (msg.options && msg.options.autoExpand) {
          stage = "autoExpand";
          autoExpand();
          await waitForReady(3000);
        }
        stage = "buildPayload";
        const payload = buildPayload(msg.mode);
        reply(payload);
      } catch (e) {
        console.error(C2M, "extraction threw at stage", stage, ":", e && e.message);
        reply({ ok: false, reason: "Extraction error at " + stage + ": " + (e && e.message) });
      }
    })();
    return true;
  });
})();
