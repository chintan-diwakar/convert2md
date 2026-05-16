# convert2md

A Google Chrome extension that converts any website's content into a `CLAUDE.md` file
so it can be passed to Claude as context.

## Status

✅ v0.1 implemented. Load unpacked from the repo root (`chrome://extensions` →
Developer mode → Load unpacked). Run `npm install && npm run vendor` once before
loading so `vendor/` is populated. See `docs/MANUAL-TESTS.md` for the QA matrix.

## Planned features

- Multiple capture modes, selectable in the extension:
  - Main article content (Reader-style extraction)
  - Full rendered page
  - Smart extraction with full-page fallback
  - User-selected region
- Captures the fully JS-rendered DOM (waits for page load + network idle)
- Output options: editable preview, download `.md`, copy to clipboard,
  append to a running context file
- Images preserved as `![alt](absolute-url)`
- Rich metadata header (title, source URL, author, dates, description)

## License

TBD
