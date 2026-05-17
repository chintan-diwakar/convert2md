# convert2md — Roadmap

Status legend: 🔵 planned · 🟡 in design · ✅ done

## Phase 1 — v0.1 (done)

- ✅ Four capture modes (article / full / smart / region)
- ✅ Rendered-DOM capture with load+idle readiness
- ✅ Redirect / self-reload survival (settle-then-retry)
- ✅ Open Shadow DOM flattening
- ✅ Clean tables (GFM flatten) + noise-attribute stripping
- ✅ Rich metadata header, preview/download/copy/append-export
- ✅ MIT license, logo, project metadata, contributing guide

## Phase 2 — Output fidelity

- 🔵 **Fenced code detection for docs widgets.** Many doc portals (e.g.
  ReadMe.io) render code samples in tabbed widgets, not `<pre><code>`, so
  they currently come out as escaped prose. Detect code-ish blocks
  (monospace font, language tab labels, leading `curl`/`import`/`package`)
  and emit fenced blocks with the right language.
- 🔵 **Smarter complex tables.** Two-column "parameter / description" tables
  are common; render them as definition lists or `**name** — desc` instead
  of wide pipe tables when that reads better.
- 🔵 **Token budget controls.** Configurable size cap, per-section
  truncation with explicit markers, and a token meter in the preview.

## Phase 3 — Interaction without breakage

- 🟡 **Safe auto-expand.** Re-introduce expanding collapsibles, but only
  toggle genuine disclosure widgets (`<details>`, ARIA disclosure buttons
  whose target is in-page) and never click anchors / navigation elements
  (the reason Auto-expand was removed in v0.1).
- 🔵 **Auto-scroll tuning.** Smarter lazy-load triggering with a settle
  check between scroll steps.

## Phase 4 — Hardening & cleanup

- 🔵 **Strip debug instrumentation.** Remove the verbose `[c2m]` console
  logging; keep the background watchdog + navigation retry.
- 🔵 **GitHub Actions CI.** Run `npm test` on every PR; block merge on red.
- 🔵 **Options page.** Persisted defaults (mode, output target, size cap).

## Phase 5 — Distribution

- 🔵 **Chrome Web Store listing.** Store icons/screenshots, privacy
  disclosure (no data leaves the device), packaged zip release flow.
- 🔵 **Firefox / Edge ports.** MV3 is broadly compatible; verify side
  panel + scripting differences.

## Known limitations (tracked, not yet scheduled)

- Closed Shadow DOM and cross-origin iframes are unreadable by any
  extension (browser security); rendered as placeholders.
- Selection (region) capture inside Shadow DOM is not expanded.
- `lib/*.js` logic shared with the content script is duplicated by hand
  (content scripts can't use ES modules); kept in sync via comments.
