<p align="center">
  <img src="icons/icon-128.png" width="96" height="96" alt="convert2md logo" />
</p>

<h1 align="center">convert2md</h1>

<p align="center">
  A Google Chrome (Manifest V3) extension that converts any rendered web page
  into a clean <code>CLAUDE.md</code> file you can hand to an LLM as context.
</p>

---

## Status

✅ **v0.1 implemented.** Load unpacked from the repo root (`chrome://extensions`
→ Developer mode → Load unpacked). Run `npm install && npm run vendor` once
before loading so `vendor/` is populated. See `docs/MANUAL-TESTS.md` for the QA
matrix and `docs/ROADMAP.md` for what's next.

## Features

- **Four capture modes**, selectable in the side panel:
  - Main article content (Readability extraction)
  - Full rendered page
  - Smart extraction with full-page fallback
  - User-selected region (via right-click context menu)
- Captures the **fully JS-rendered DOM** and survives pages that redirect or
  self-reload mid-capture (settle-then-retry).
- **Clean Markdown**: tables flattened to GFM pipe tables, page-noise
  attributes stripped, images kept as `![alt](absolute-url)`, open Shadow DOM
  inlined.
- **Rich metadata header** (title, source URL, author, dates, description).
- **Output**: editable preview, download `.md`, copy to clipboard, or append
  to a running combined context file.
- 100% client-side. No backend, no API keys, no telemetry.

## Install (developer / unpacked)

```bash
git clone https://github.com/chintan-diwakar/convert2md.git
cd convert2md
npm install
npm run vendor      # populates vendor/ with Readability + Turndown
```

Then in Chrome: `chrome://extensions` → enable **Developer mode** → **Load
unpacked** → select the repo root. Pin the toolbar icon and click it to open
the side panel.

## Usage

1. Open any page you want as context.
2. Click the convert2md toolbar icon → side panel opens.
3. Pick a capture mode, click **Convert page**.
4. Review/edit the Markdown, then **Download**, **Copy**, or **Append to
   context**. Use **Export combined** to merge appended pages into one
   `CLAUDE.md`.

## Development

```bash
npm test            # run the vitest suite (pure lib/ modules)
npm run icons       # regenerate the logo PNGs from scripts/make-icons.mjs
```

Architecture: small, individually-tested pure modules under `lib/`
(`convert`, `sanitize`, `metadata`, `header`, `store`, `shadow`, `ready`,
`url-utils`, `nav`); a content script (`content/extract.js`) that captures the
rendered DOM; a service worker (`background.js`); and a Side Panel UI
(`sidepanel/`). Design docs live in `docs/superpowers/`.

## How to Contribute

Contributions are welcome.

1. **Open an issue first** for anything non-trivial so the approach can be
   agreed on before code is written.
2. **Fork** the repo and create a topic branch: `git checkout -b fix/short-name`.
3. **Test-driven**: add or update tests under `test/` *before* the change.
   `npm test` must be green and the suite must not shrink.
4. Keep `lib/` modules pure and focused; the content script can't use ES
   modules, so any logic shared with it is duplicated with a
   `// keep in sync with …` comment — keep both copies identical.
5. Use clear, conventional commit subjects (`fix:`, `feat:`, `docs:`,
   `chore:`). One logical change per commit.
6. Open a **Pull Request** against `main` with a description of the problem,
   the fix, and how you verified it. CI/QA expectations are in
   `docs/MANUAL-TESTS.md`.
7. Be ready to iterate on review feedback.

By contributing you agree your contributions are licensed under the project's
MIT License.

## Roadmap

Next-phase plans are tracked in [`docs/ROADMAP.md`](docs/ROADMAP.md).

## License

[MIT](LICENSE) © chintan-diwakar
