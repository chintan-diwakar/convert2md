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
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.url || RESTRICTED.test(tab.url)) {
      sendResponse({ ok: false, reason: "This page cannot be captured (restricted or internal page)." });
      return;
    }
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["vendor/Readability.js", "content/extract.js"],
      });
      const result = await chrome.tabs.sendMessage(tab.id, {
        type: "DO_EXTRACT",
        mode: msg.mode,
        options: msg.options || {},
      });
      sendResponse(result);
    } catch (e) {
      sendResponse({ ok: false, reason: "Could not access this page: " + e.message });
    }
  })();
  return true; // async response
});
