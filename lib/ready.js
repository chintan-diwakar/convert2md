// Condition-based readiness wait with a HARD timeout cap on every branch.
// Resolves when the document is "complete" and mutations have settled, OR when
// the overall timeout budget is exhausted (best-effort; never hangs even if the
// page's load event never fires).
// keep in sync with the inlined copy in content/extract.js
export function waitForReady(options = {}) {
  const {
    timeoutMs = 8000,
    settleMs = 800,
    pollMs = 200,
    doc = typeof document !== "undefined" ? document : undefined,
    now = () => Date.now(),
    setTimer = (fn, ms) => setTimeout(fn, ms),
    makeObserver = (cb) =>
      typeof MutationObserver !== "undefined" ? new MutationObserver(cb) : null,
  } = options;

  return new Promise((resolve) => {
    const start = now();
    let obs = null;

    const check = () => {
      // Hard cap: honored whether or not the page ever reaches "complete".
      if (now() - start > timeoutMs) {
        if (obs) obs.disconnect();
        resolve();
        return;
      }
      if (doc && doc.readyState === "complete") {
        let last = now();
        obs = makeObserver(() => {
          last = now();
        });
        if (obs && doc.documentElement) {
          obs.observe(doc.documentElement, {
            subtree: true,
            childList: true,
            attributes: true,
          });
        }
        const settle = () => {
          if (now() - last > settleMs || now() - start > timeoutMs) {
            if (obs) obs.disconnect();
            resolve();
          } else {
            setTimer(settle, pollMs);
          }
        };
        settle();
      } else {
        setTimer(check, pollMs);
      }
    };

    check();
  });
}
