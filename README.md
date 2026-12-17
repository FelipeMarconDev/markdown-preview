# Markdown Preview

A small, build-free static app for editing and previewing Markdown in the browser.

- Live preview with GitHub-flavored Markdown
- Light and dark themes with a switch (remembered between visits)
- Open or drag and drop `.md` / `.markdown` files
- Paste or type directly in the editor
- Shareable links that carry the document in the URL
- Download the current document as Markdown
- Drafts survive a page reload (stored locally)

Everything runs client-side; content is never uploaded.

## Usage

Open `index.html` directly in a browser, or serve the directory:

```sh
python3 -m http.server 8000
```

Then visit <http://localhost:8000/>.

Keyboard: `Tab` inserts four spaces (or indents every selected line), `Shift+Tab` outdents, `Ctrl/Cmd+O` opens a file, and `Ctrl/Cmd+S` downloads the current Markdown.

## Share links

The **Copy link** button produces a URL such as:

```
https://md.example.com/?text=%23+Hello%0A%0A-+one%0A-+two
```

The `text` parameter is the URL-encoded Markdown (spaces may be `+` or `%20`). Because a raw `#` starts a URL fragment, hand-written links should encode it (`%23`). The app also accepts the friendlier unencoded form `?text=# Title` and a plain `# Heading` fragment.

Very long documents produce very long URLs. Browsers handle large URLs, but hosts and proxies often cap them (around 8 KB is a common limit); the app warns when a copied link exceeds 8000 characters.

## Deploying

There is no build step. Deploy these files as-is:

```
index.html
styles.css
app.js
vendor/
```

Point the `md.felipemarcon.dev` host at the directory. The app also works from `file://`.

## Structure

| Path | Purpose |
| --- | --- |
| `index.html` | App shell, toolbar, editor, preview, default sample |
| `styles.css` | Theme variables, layout, Markdown typography |
| `app.js` | Theme, rendering, file loading, URL sharing, drafts |
| `vendor/` | Pinned `marked` 18.4.2 and `DOMPurify` 3.5.1 (with licenses) |
| `index_markdown_input_preview.html` | Old standalone prototype, kept for reference |

Markdown is parsed with `marked` and sanitized with `DOMPurify` before being inserted into the page, since shared links are untrusted input.

## License

Third-party licenses are in `vendor/`. Application code is provided as-is.
