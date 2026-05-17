const SETTINGS_KEY = "settings";
const DOCS_KEY = "appendedDocs";
const DEFAULT_SETTINGS = { mode: "smart", autoScroll: false, autoExpand: false };

export async function getSettings() {
  const r = await chrome.storage.local.get(SETTINGS_KEY);
  return { ...DEFAULT_SETTINGS, ...(r[SETTINGS_KEY] || {}) };
}

export async function saveSettings(settings) {
  await chrome.storage.local.set({ [SETTINGS_KEY]: settings });
}

export async function getDocs() {
  const r = await chrome.storage.local.get(DOCS_KEY);
  return r[DOCS_KEY] || [];
}

export async function appendDoc(doc) {
  const docs = await getDocs();
  docs.push(doc);
  await chrome.storage.local.set({ [DOCS_KEY]: docs });
  return docs;
}

export async function clearDocs() {
  await chrome.storage.local.set({ [DOCS_KEY]: [] });
}

export function combineDocs(docs) {
  return docs.map((d) => (d.markdown || "").trim()).join("\n\n---\n\n") + "\n";
}
