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

// Side panel asks the worker to run extraction in the active tab.
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type !== "EXTRACT") return;
  (async () => {
    const t0 = Date.now();
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    console.debug("[c2m:" + (Date.now() - t0) + "ms] EXTRACT for", tab && tab.url);
    if (!tab || !tab.url || RESTRICTED.test(tab.url)) {
      sendResponse({ ok: false, reason: "This page cannot be captured (restricted or internal page)." });
      return;
    }
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["vendor/Readability.js", "content/extract.js"],
      });
      console.debug("[c2m:" + (Date.now() - t0) + "ms] executeScript ok; sending DO_EXTRACT");

      // Watchdog: convert Chrome's vague "message channel closed" into an
      // actionable reason and never hang the UI.
      const SEND_TIMEOUT_MS = 25000;
      const result = await Promise.race([
        chrome.tabs.sendMessage(tab.id, {
          type: "DO_EXTRACT",
          mode: msg.mode,
          options: msg.options || {},
        }),
        new Promise((resolve) =>
          setTimeout(
            () =>
              resolve({
                ok: false,
                reason:
                  "Content script did not respond within 25s on " +
                  tab.url +
                  ". Open that page's DevTools Console and look for [c2m] logs to see which stage stalled.",
              }),
            SEND_TIMEOUT_MS
          )
        ),
      ]);
      console.debug("[c2m:" + (Date.now() - t0) + "ms] DO_EXTRACT result ok=", result && result.ok);
      sendResponse(result);
    } catch (e) {
      console.debug("[c2m:" + (Date.now() - t0) + "ms] EXTRACT threw:", e && e.message);
      sendResponse({ ok: false, reason: "Could not access this page: " + (e && e.message) });
    }
  })();
  return true; // async response
});
