# AGENTS.md

Static Markdown editor/previewer. No package manager, build, test, lint, or typecheck step — edit the files and reload the browser.

## Run and verify

- Open `index.html` directly, or serve it: `python3 -m http.server 8000`.
- Quick syntax check: `node --check app.js`.
- No test suite. Verify changes in a browser: preview renders, theme switch persists, file picker/drop loads a `.md`, copy link round-trips, reload restores the draft.
- Third-party code is vendored and pinned: `vendor/marked.min.js` (18.4.2) and `vendor/purify.min.js` (3.5.1). Do not swap these for CDN tags; update the matching `*.LICENSE` files when bumping.

## Structure

- `index.html` — app shell. The first-run sample is the inert `<script type="text/markdown" id="default-markdown">` block.
- `app.js` — all behavior: theme, rendering, URL sharing, files, drafts, shortcuts.
- `styles.css` — CSS variables under `:root` / `html[data-theme="dark"]`, layout, Markdown typography, mobile and print rules.
- `index_markdown_input_preview.html` — old standalone prototype; not used by the app, do not extend it.
- `README.md` — user-facing usage and deploy notes.

## Gotchas

- Render path is `marked.parse` → `DOMPurify.sanitize` → `innerHTML`. Never insert marked output directly: `?text=` content is untrusted and can contain HTML.
- Theme is applied by the inline `<head>` script before CSS loads to avoid a flash; `app.js` only syncs the switch. Keep both paths in agreement.
- `localStorage` keys: `md-theme`, `md-draft`, `md-file-name`. Shared-link content is deliberately not saved over the local draft.
- Share URLs use `?text=` with URLSearchParams encoding. A leading `#` is the fragment delimiter, so `readSharedText()` reconstructs unencoded `?text=# Title` and supports `# Heading`; keep that behavior when touching URL parsing.
- Changing the default sample will not show for users who already have a saved draft (clear `md-draft` to see it).
- File input is reset after each load so the same file can be reopened; drag-and-drop only reacts to file drags so text drops still work.
- The editor captures `Tab` / `Shift+Tab` (`preventDefault`) to indent/outdent by `INDENT` (four spaces). Edits go through `replaceRange()`, which uses `execCommand("insertText")` to keep native undo and falls back to `setRangeText` + a manual `input` event; the selection math in `outdentSelection()` must stay in sync with the replacement.
- `Ctrl/Cmd+O` and `Ctrl/Cmd+S` are overridden. Do not add conflicting shortcuts.
- Long share links are warned about above 8000 characters; do not silently truncate content to shorten them.

## Git

- This directory is its own local git repo (no remote configured). The parent `/home/flip` dotfiles repo ignores `projects/`, so do not expect to find these files there.
