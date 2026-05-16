import TurndownService from "turndown";
import { gfm } from "turndown-plugin-gfm";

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
