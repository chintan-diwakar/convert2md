# convert2md

A Google Chrome extension that converts any website's content into a `CLAUDE.md` file
so it can be passed to Claude as context.

## Status

🚧 Early design / scaffolding. The design spec is being finalized.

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
