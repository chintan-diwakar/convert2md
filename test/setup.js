import TurndownService from "turndown";
import { gfm } from "turndown-plugin-gfm";
import WindowErrorUtility from "happy-dom/lib/window/WindowErrorUtility.js";
import * as PropertySymbol from "happy-dom/lib/PropertySymbol.js";

// Patch happy-dom's WindowErrorUtility.dispatchError to guard against documents
// created by DOMParser which have a null defaultView (happy-dom bug).
const _orig = WindowErrorUtility.dispatchError.bind(WindowErrorUtility);
WindowErrorUtility.dispatchError = function (elementOrWindow, error) {
  if (!elementOrWindow.console) {
    const view =
      elementOrWindow[PropertySymbol.ownerDocument]?.[
        PropertySymbol.defaultView
      ];
    if (!view) {
      console.warn(
        "[test] WindowErrorUtility.dispatchError: detached document, error swallowed:",
        (error && error.message) || error
      );
      return;
    }
  }
  _orig(elementOrWindow, error);
};

globalThis.TurndownService = TurndownService;
globalThis.turndownPluginGfm = { gfm };

// Minimal in-memory chrome.storage.local mock for store.js tests.
const memory = {};
globalThis.chrome = {
  storage: {
    local: {
      async get(key) {
        if (typeof key === "string") {
          return key in memory ? { [key]: memory[key] } : {};
        }
        return { ...memory };
      },
      async set(obj) {
        Object.assign(memory, obj);
      },
    },
  },
  __resetStorage() {
    for (const k of Object.keys(memory)) delete memory[k];
  },
};
