# convert2md — Manual Test Matrix

Load unpacked: `chrome://extensions` → Developer mode → Load unpacked → select repo root.
Click the toolbar icon to open the side panel. For each case: pick the mode, click
Convert, verify the preview, then test Download / Copy / Append / Export.

| # | Page type | Mode | Expected |
|---|-----------|------|----------|
| 1 | News article (e.g. a long blog post) | Smart+fallback | Clean prose, no nav/ads, rich header with author/date |
| 2 | GitHub README | Main article | Headings, fenced code with language, tables intact |
| 3 | Docs site (framework docs) | Main article | Code blocks keep language; links absolute |
| 4 | SPA dashboard (app with little prose) | Smart+fallback | Falls back to full page; warning shown |
| 5 | Infinite-scroll feed | Full + Auto-scroll ON | More items captured than without scroll |
| 6 | Collapsible FAQ / accordions | Full + Auto-expand ON | Expanded answers present in output |
| 7 | Restricted page (chrome://settings) | any | Friendly "cannot be captured" message, no crash |
| 8 | Page with cross-origin iframe | Full | `[content unavailable: cross-origin iframe]` placeholder |
| 9 | Article with lazy images | Main article | `![alt](absolute-url)` with real resolved URLs |
| 10 | Select a paragraph → right-click → Convert selection | (region via menu) | Only the selection is converted |
| 11 | Paywalled article you are logged into | Smart+fallback | Visible content captured; thin-content warning if blocked |
| 12 | Append cases 1 + 2, then Export combined | n/a | One `CLAUDE.md` with `---` separators and both headers |

Record pass/fail and notes inline before any release.
