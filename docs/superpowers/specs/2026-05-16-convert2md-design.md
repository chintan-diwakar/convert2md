# convert2md — Design Spec

**Date:** 2026-05-16
**Status:** Approved
**Repo:** https://github.com/chintan-diwakar/convert2md

## 1. Purpose

A Google Chrome (MV3) extension that converts any website's fully rendered
content into a `CLAUDE.md` markdown file, so it can be passed to Claude as
context. Fully client-side; no backend, no API keys, no network calls.

## 2. User-facing decisions (locked)

- **Capture modes (all selectable in the extension UI):**
  1. Main article content — Reader-style extraction (strips nav/ads/sidebars).
  2. Full rendered page — entire rendered DOM.
  3. Smart extraction + fallback — try article extraction; if result is too
     thin, fall back to full rendered page.
  4. User-selected region — convert only a user-highlighted selection.
- **Output options (all available):** editable preview panel → download `.md`,
  copy to clipboard, append to a running context file.
- **Dynamic load policy:** capture after `load` event + network/DOM idle +
  short settle delay. Optional advanced toggles (default OFF): auto-scroll
  (lazy-load/infinite-scroll) and auto-expand (accordions / "show more").
- **Images:** preserved as `![alt](absolute-url)` with resolved absolute URLs.
- **Header:** rich metadata block (title, source URL, author/byline, publish
  date, capture timestamp, one-line description).

## 3. Architecture

- **Chrome MV3 extension, fully client-side.**
- **UI surface: Chrome Side Panel** (`chrome.sidePanel`). Chosen over a popup
  because a popup closes on focus loss, breaking the preview/edit and append
  workflow.
- **Toolbar action** opens the side panel.
- **Context-menu entry** ("Convert selection to Claude.md") drives region mode.
- **Vendored libraries** (no CDN, bundled in the extension):
  - Mozilla `Readability.js` — article extraction.
  - `Turndown.js` — HTML → Markdown.
  - `turndown-plugin-gfm` — tables, strikethrough, task lists.

## 4. Components (isolated units)

| Unit | Responsibility | Depends on |
|---|---|---|
| `manifest.json` | MV3 config; permissions: `activeTab`, `scripting`, `storage`, `contextMenus`, `downloads`, `sidePanel` | — |
| `background.js` (service worker) | Open side panel on action click; register context menu; route messages between side panel and content script | chrome APIs |
| `content/extract.js` (injected) | Readiness wait → mode-based DOM extraction → sanitize → collect metadata → return serializable payload | Readability (article/smart modes) |
| `lib/convert.js` | HTML fragment → Markdown via Turndown + GFM + custom rules | Turndown, gfm plugin |
| `lib/header.js` | Metadata → rich markdown header block | — |
| `lib/store.js` | Settings + appended-docs persistence | `chrome.storage.local` |
| `sidepanel/` (html/js/css) | Mode + option controls, Convert button, editable preview, token/size estimate, action buttons, append-list manager | `convert.js`, `header.js`, `store.js` |

**Interface contracts:**

- Content script returns:
  `{ ok, mode, html, metadata: { title, url, author, publishedDate, capturedAt, description }, warnings: string[] }`
  or `{ ok: false, reason }` for restricted pages.
- `convert.js`: `(htmlString, options) -> markdownString` (pure, testable).
- `header.js`: `(metadata) -> markdownHeaderString` (pure, testable).

## 5. Data flow

1. User opens side panel, picks capture mode + optional toggles.
2. Click **Convert** → service worker injects `content/extract.js` into the
   active tab via `chrome.scripting.executeScript`.
3. Content script: wait for readiness (`load` → network/MutationObserver
   quiescence → settle delay) → optional scroll/expand if enabled → clone DOM →
   run chosen extractor → gather metadata (meta tags, JSON-LD, OpenGraph) →
   return sanitized HTML fragment + metadata.
4. Side panel runs `convert.js` → markdown, prepends `header.js` output,
   renders an **editable preview** with token estimate (~chars/4) and size
   warning.
5. User optionally edits, then: **Download** `.md` · **Copy** · **Append**.
6. Append mode persists entries in `chrome.storage.local`; "Export combined"
   emits one `CLAUDE.md` with `---` separators and per-source headers.

## 6. Edge cases & handling

- **SPA / dynamic content:** readiness heuristic (load + idle + settle delay);
  user may re-Convert after a view changes.
- **Restricted pages** (`chrome://`, Chrome Web Store, `view-source:`,
  `file://`, native PDF viewer): detected; show a clear "can't capture this
  page" message rather than failing silently.
- **Cross-origin iframes / closed Shadow DOM:** unreadable by any extension
  (browser security). Insert `> [content unavailable: cross-origin iframe]`
  placeholder. Open Shadow DOM **is** traversed and included.
- **Lazy images:** resolve `data-src` / `srcset` to the best candidate URL;
  convert all image and anchor URLs to absolute.
- **Code blocks:** preserve language from `class="language-*"`/`lang-*` as
  fenced code; handle `<pre>` without inner `<code>`.
- **Tables:** GFM conversion; deeply nested or irregular tables degrade to a
  simplified representation instead of breaking output.
- **Large pages:** size guard + token estimate + explicit truncation warning
  (never silent data loss).
- **Paywalled / logged-in content:** captures whatever the rendered DOM shows
  (user is already authenticated in their browser); warns if extracted content
  is suspiciously thin.
- **Noise stripping:** remove `<script>`, `<style>`, comments, tracking
  pixels, decorative SVGs; collapse excess blank lines; UTF-8 output
  (emoji/RTL safe).
- **Filenames:** sanitized page title; fallback `hostname-YYYYMMDD-HHmm.md`.

## 7. Testing

- **Unit tests** (vitest + happy-dom) for pure units:
  - `convert.js`: tables, fenced code with language, lazy images,
    relative→absolute links, open Shadow DOM, list nesting.
  - `header.js`: full metadata, missing fields, special characters.
  - Fixture HTML files under `test/fixtures/`.
- **Manual test matrix** (documented, run before release): news article,
  GitHub README, docs site, SPA dashboard, infinite-scroll feed, restricted
  page, paywalled article, page with code samples and tables.

## 8. Out of scope (YAGNI)

- Server-side processing or any network/API calls.
- LLM-based cleanup of content.
- Crawling beyond the active tab / multi-page spidering.
- Inline base64 image embedding.
- Firefox/Safari ports (Chrome MV3 only for v1).
