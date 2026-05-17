import { isNavigationTeardown } from "./lib/nav.js";

const RESTRICTED = /^(chrome|edge|about|view-source|chrome-extension|devtools):|^https:\/\/chromewebstore\.google\.com/;

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "convert-selection",
    title: "Convert selection to Claude.md",
    contexts: ["selection"],
  });
});

chrome.action.onClicked.addListener(async (tab) => {
  await chrome.sidePanel.open({ tabId: tab.id });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "convert-selection") {
    await chrome.storage.session.set({
      pendingConvert: { mode: "region", ts: Date.now() },
    });
    await chrome.sidePanel.open({ tabId: tab.id });
    chrome.runtime.sendMessage({ type: "REQUEST_CONVERT", mode: "region" });
  }
});

// Wait until the tab has finished loading AND its URL has been stable for a
// short debounce. Handles pages that auto-redirect or self-reload (e.g. Zoho
// PageSense / analytics personalization) so we inject into the settled page.
function waitForTabReady(tabId, timeoutMs = 15000, stableMs = 1200) {
  return new Promise((resolve) => {
    const start = Date.now();
    let lastUrl = null;
    let lastChange = Date.now();
    (function poll() {
      chrome.tabs.get(tabId).then(
        (tab) => {
          if (!tab) return resolve(null);
          if (tab.url !== lastUrl) {
            lastUrl = tab.url;
            lastChange = Date.now();
          }
          const stable = Date.now() - lastChange >= stableMs;
          const timedOut = Date.now() - start >= timeoutMs;
          if ((tab.status === "complete" && stable) || timedOut) {
            resolve(tab);
          } else {
            setTimeout(poll, 250);
          }
        },
        () => resolve(null)
      );
    })();
  });
}

// Side panel asks the worker to run extraction in the active tab.
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type !== "EXTRACT") return;
  (async () => {
    const t0 = Date.now();
    let [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) {
      sendResponse({ ok: false, reason: "No active tab to capture." });
      return;
    }

    const MAX_ATTEMPTS = 3;
    let lastReason = "unknown error";
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      // Let the page settle on its final URL before touching it.
      const settled = await waitForTabReady(tab.id);
      if (settled) tab = settled;
      if (!tab || !tab.url || RESTRICTED.test(tab.url)) {
        sendResponse({
          ok: false,
          reason: "This page cannot be captured (restricted or internal page).",
        });
        return;
      }
      console.debug(
        "[c2m:" + (Date.now() - t0) + "ms] attempt " + attempt + " on " + tab.url
      );
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ["vendor/Readability.js", "content/extract.js"],
        });
        const SEND_TIMEOUT_MS = 25000;
        const result = await Promise.race([
          chrome.tabs.sendMessage(tab.id, {
            type: "DO_EXTRACT",
            mode: msg.mode,
            options: msg.options || {},
          }),
          new Promise((resolve) =>
            setTimeout(() => resolve({ __timeout: true }), SEND_TIMEOUT_MS)
          ),
        ]);
        if (result && result.__timeout) {
          lastReason =
            "Content script did not respond within 25s on " +
            tab.url +
            " (open that page's DevTools console for [c2m] logs).";
          break; // a stall is not a navigation; retrying won't help
        }
        console.debug(
          "[c2m:" + (Date.now() - t0) + "ms] result ok=" + (result && result.ok)
        );
        sendResponse(result);
        return;
      } catch (e) {
        lastReason = (e && e.message) || String(e);
        console.debug(
          "[c2m:" + (Date.now() - t0) + "ms] attempt " + attempt + " failed: " + lastReason
        );
        if (isNavigationTeardown(lastReason) && attempt < MAX_ATTEMPTS) {
          continue; // page reloaded/redirected mid-capture; settle and retry
        }
        break;
      }
    }
    sendResponse({
      ok: false,
      reason:
        "Could not capture this page — it keeps navigating or reloading " +
        "(auto-redirect or analytics personalization). Last error: " +
        lastReason,
    });
  })();
  return true; // async response
});
