import { describe, it, expect } from "vitest";
import { waitForReady } from "../lib/ready.js";

// Deterministic virtual clock + scheduler so tests are fast and non-flaky.
function makeHarness(readyStateFor) {
  let nowMs = 0;
  const timers = [];
  const now = () => nowMs;
  const setTimer = (fn, ms) => timers.push({ at: nowMs + ms, fn });
  const doc = {
    get readyState() {
      return readyStateFor(nowMs);
    },
    documentElement: {},
  };
  const makeObserver = () => ({ observe() {}, disconnect() {} });
  function advance(maxMs) {
    const limit = nowMs + maxMs;
    let guard = 0;
    while (timers.length && guard++ < 200000) {
      timers.sort((a, b) => a.at - b.at);
      if (timers[0].at > limit) break;
      const t = timers.shift();
      nowMs = t.at;
      t.fn();
    }
    nowMs = Math.max(nowMs, limit);
  }
  return { now, setTimer, doc, makeObserver, advance };
}

// Real macrotask turn — flushes all pending promise microtasks deterministically.
const flush = () => new Promise((r) => setTimeout(r, 0));

describe("waitForReady", () => {
  it("resolves within the timeout even if readyState never becomes 'complete' (bug repro)", async () => {
    const h = makeHarness(() => "interactive"); // load event never fires
    let done = false;
    waitForReady({
      timeoutMs: 8000,
      pollMs: 200,
      now: h.now,
      setTimer: h.setTimer,
      doc: h.doc,
      makeObserver: h.makeObserver,
    }).then(() => {
      done = true;
    });
    h.advance(20000); // well past the 8s budget
    await flush();
    expect(done).toBe(true);
  });

  it("resolves after the settle window once readyState is 'complete'", async () => {
    const h = makeHarness(() => "complete");
    let done = false;
    waitForReady({
      timeoutMs: 8000,
      settleMs: 800,
      pollMs: 200,
      now: h.now,
      setTimer: h.setTimer,
      doc: h.doc,
      makeObserver: h.makeObserver,
    }).then(() => {
      done = true;
    });
    h.advance(5000);
    await flush();
    expect(done).toBe(true);
  });

  it("waits for a late 'complete' then still resolves", async () => {
    const h = makeHarness((t) => (t >= 1000 ? "complete" : "interactive"));
    let done = false;
    waitForReady({
      timeoutMs: 8000,
      settleMs: 800,
      pollMs: 200,
      now: h.now,
      setTimer: h.setTimer,
      doc: h.doc,
      makeObserver: h.makeObserver,
    }).then(() => {
      done = true;
    });
    h.advance(20000);
    await flush();
    expect(done).toBe(true);
  });
});
