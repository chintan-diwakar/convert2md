import { htmlToMarkdown } from "../lib/convert.js";
import { sanitize } from "../lib/sanitize.js";
import { extractMetadata } from "../lib/metadata.js";
import { buildHeader } from "../lib/header.js";
import {
  getSettings,
  saveSettings,
  getDocs,
  appendDoc,
  clearDocs,
  combineDocs,
} from "../lib/store.js";

const $ = (id) => document.getElementById(id);
const state = { meta: null };

function setStatus(msg, isError = true) {
  const el = $("status");
  el.textContent = msg || "";
  el.style.color = isError ? "#b00" : "#070";
}

function updateEstimate() {
  const n = $("preview").value.length;
  $("estimate").textContent = `${n} chars · ~${Math.ceil(n / 4)} tokens`;
}

async function refreshAppendCount() {
  const docs = await getDocs();
  $("appendCount").textContent = `${docs.length} appended`;
}

function buildMarkdown(payload) {
  const doc = new DOMParser().parseFromString(
    `<head>${payload.headHtml}</head><body>${payload.contentHtml}</body>`,
    "text/html"
  );
  const meta = extractMetadata(doc, payload.baseUrl);
  sanitize(doc.body);
  const body = htmlToMarkdown(doc.body.innerHTML, payload.baseUrl);
  state.meta = meta;
  return buildHeader(meta) + body;
}

async function doConvert(modeOverride) {
  setStatus("Converting…", false);
  $("preview").value = "";
  const settings = {
    mode: modeOverride || $("mode").value,
    autoScroll: $("autoScroll").checked,
    autoExpand: $("autoExpand").checked,
  };
  await saveSettings(settings);

  const result = await chrome.runtime.sendMessage({
    type: "EXTRACT",
    mode: settings.mode,
    options: { autoScroll: settings.autoScroll, autoExpand: settings.autoExpand },
  });

  if (!result || !result.ok) {
    setStatus(result ? result.reason : "Extraction failed.");
    return;
  }
  try {
    const md = buildMarkdown(result);
    $("preview").value = md;
    updateEstimate();
    const warnings = result.warnings || [];
    if (md.length > 200000) {
      const approxTokens = Math.ceil(md.length / 4);
      warnings.push(
        `Large capture (~${approxTokens} tokens) — may exceed model context.`
      );
    }
    const w = warnings.join(" ");
    $("meta").textContent = state.meta
      ? `${state.meta.title} — ${state.meta.url}`
      : "";
    setStatus(w || "Done.", Boolean(warnings.length));
  } catch (e) {
    setStatus("Conversion error: " + e.message);
  }
}

function safeFilename() {
  const t = (state.meta && state.meta.title) || "";
  const slug = t.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-").slice(0, 60);
  if (slug) return slug + ".md";
  const d = new Date();
  const pad = (x) => String(x).padStart(2, "0");
  const ts = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
  let hostname = "capture";
  try {
    const u = new URL((state.meta && state.meta.url) || "");
    if (u.hostname) hostname = u.hostname;
  } catch {}
  return `${hostname}-${ts}.md`;
}

function downloadText(text, filename) {
  const blob = new Blob([text], { type: "text/markdown" });
  const url = URL.createObjectURL(blob);
  chrome.downloads.download({ url, filename, saveAs: true }, () => {
    if (chrome.runtime.lastError) {
      setStatus("Download failed: " + chrome.runtime.lastError.message);
    }
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  });
}

async function init() {
  const s = await getSettings();
  $("mode").value = s.mode;
  $("autoScroll").checked = s.autoScroll;
  $("autoExpand").checked = s.autoExpand;
  await refreshAppendCount();

  $("convert").addEventListener("click", () => doConvert());
  $("preview").addEventListener("input", updateEstimate);

  $("download").addEventListener("click", () => {
    if (!$("preview").value) return setStatus("Nothing to download.");
    downloadText($("preview").value, safeFilename());
    setStatus("Downloaded.", false);
  });

  $("copy").addEventListener("click", async () => {
    if (!$("preview").value) return setStatus("Nothing to copy.");
    await navigator.clipboard.writeText($("preview").value);
    setStatus("Copied to clipboard.", false);
  });

  // Modification B: wrap appendDoc in try/catch for storage quota errors
  $("append").addEventListener("click", async () => {
    if (!$("preview").value) return setStatus("Nothing to append.");
    try {
      await appendDoc({
        title: (state.meta && state.meta.title) || "capture",
        markdown: $("preview").value,
      });
      await refreshAppendCount();
      setStatus("Appended to context file.", false);
    } catch (e) {
      setStatus(
        "Append failed (storage limit reached?). Export and clear, then retry. " +
          (e && e.message ? e.message : "")
      );
    }
  });

  $("export").addEventListener("click", async () => {
    const docs = await getDocs();
    if (!docs.length) return setStatus("No appended documents.");
    downloadText(combineDocs(docs), "CLAUDE.md");
    setStatus("Exported combined CLAUDE.md.", false);
  });

  $("clear").addEventListener("click", async () => {
    await clearDocs();
    await refreshAppendCount();
    setStatus("Cleared appended documents.", false);
  });

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === "REQUEST_CONVERT") doConvert(msg.mode);
  });

  // Modification A2: pull any freshly-stashed pending request (handles the
  // case where the panel was not yet open when background.js sent the message)
  const { pendingConvert } = await chrome.storage.session.get("pendingConvert");
  if (pendingConvert && Date.now() - pendingConvert.ts < 15000) {
    await chrome.storage.session.remove("pendingConvert");
    doConvert(pendingConvert.mode);
  }
}

init();
