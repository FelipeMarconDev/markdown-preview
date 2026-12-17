(() => {
    "use strict";

    const THEME_KEY = "md-theme";
    const DRAFT_KEY = "md-draft";
    const NAME_KEY = "md-file-name";
    const DEFAULT_NAME = "untitled.md";
    const SHARE_NAME = "shared.md";
    const SHARE_WARN_LENGTH = 8000;
    const MARKDOWN_FILE = /\.(md|markdown)$/i;

    const root = document.documentElement;
    const editor = document.querySelector("#editor");
    const preview = document.querySelector("#preview");
    const previewScroll = document.querySelector(".preview-scroll");
    const editorPane = document.querySelector(".editor-pane");
    const fileInput = document.querySelector("#file-input");
    const fileNameLabel = document.querySelector("#file-name");
    const themeToggle = document.querySelector("#theme-toggle");
    const openButton = document.querySelector("#open-file");
    const copyLinkButton = document.querySelector("#copy-link");
    const downloadButton = document.querySelector("#download");
    const toast = document.querySelector("#toast");
    const defaultMarkdown = document.querySelector("#default-markdown").textContent.trim();
    const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");

    let fileName = DEFAULT_NAME;
    let draftEnabled = true;
    let draftTimer = null;
    let toastTimer = null;

    const storage = {
        get(key) {
            try {
                return localStorage.getItem(key);
            } catch (error) {
                return null;
            }
        },
        set(key, value) {
            try {
                localStorage.setItem(key, value);
            } catch (error) {
                // Storage can be unavailable or full; the editor still works.
            }
        }
    };

    // Theme

    function applyTheme(theme, persist) {
        root.dataset.theme = theme;
        themeToggle.checked = theme === "dark";
        if (persist) {
            storage.set(THEME_KEY, theme);
        }
    }

    themeToggle.addEventListener("change", () => {
        applyTheme(themeToggle.checked ? "dark" : "light", true);
    });

    function followSystemTheme(event) {
        if (!storage.get(THEME_KEY)) {
            applyTheme(event.matches ? "dark" : "light", false);
        }
    }

    if (typeof systemTheme.addEventListener === "function") {
        systemTheme.addEventListener("change", followSystemTheme);
    } else {
        systemTheme.addListener(followSystemTheme);
    }

    applyTheme(root.dataset.theme === "dark" ? "dark" : "light", false);

    // Markdown rendering

    marked.use({
        gfm: true,
        breaks: false
    });

    function renderPreview() {
        try {
            const html = marked.parse(editor.value);
            preview.innerHTML = DOMPurify.sanitize(html, {
                USE_PROFILES: { html: true },
                FORBID_TAGS: ["style"],
                FORBID_ATTR: ["style"]
            });
            preview.querySelectorAll("a[href]").forEach((link) => {
                link.target = "_blank";
                link.rel = "noopener noreferrer";
            });
        } catch (error) {
            preview.textContent = `Could not render Markdown: ${error.message}`;
        }
    }

    // Content and draft persistence

    function updateFileName() {
        fileNameLabel.textContent = fileName;
        document.title = fileName === DEFAULT_NAME
            ? "Markdown Preview"
            : `${fileName} — Markdown Preview`;
    }

    function saveDraft() {
        if (!draftEnabled) {
            return;
        }
        storage.set(DRAFT_KEY, editor.value);
        storage.set(NAME_KEY, fileName);
    }

    function scheduleDraftSave() {
        window.clearTimeout(draftTimer);
        draftTimer = window.setTimeout(saveDraft, 400);
    }

    function setContent(text, name, save) {
        editor.value = text;
        fileName = name || DEFAULT_NAME;
        draftEnabled = save !== false;
        updateFileName();
        renderPreview();
        if (draftEnabled) {
            saveDraft();
        }
    }

    editor.addEventListener("input", () => {
        draftEnabled = true;
        renderPreview();
        scheduleDraftSave();
    });

    window.addEventListener("pagehide", saveDraft);

    // Tab indentation

    const INDENT = "    ";

    function replaceRange(text, start, end, selectionStart, selectionEnd) {
        editor.focus();
        editor.setSelectionRange(start, end);
        let handled = false;
        try {
            handled = text === ""
                ? document.execCommand("delete", false)
                : document.execCommand("insertText", false, text);
        } catch (error) {
            handled = false;
        }
        if (!handled) {
            editor.setRangeText(text, start, end, "end");
            editor.dispatchEvent(new Event("input", { bubbles: true }));
        }
        editor.setSelectionRange(selectionStart, selectionEnd);
    }

    function selectedLineBlock(value, start, end) {
        const blockStart = value.lastIndexOf("\n", start - 1) + 1;
        const endLineStart = value.lastIndexOf("\n", end - 1) + 1;
        let blockEnd;
        if (end > start && end === endLineStart) {
            // A selection ending at column 0 does not include that line.
            blockEnd = end - 1;
        } else {
            blockEnd = value.indexOf("\n", end);
            if (blockEnd === -1) {
                blockEnd = value.length;
            }
        }
        return { blockStart, blockEnd };
    }

    function indentSelection(value, start, end) {
        const { blockStart, blockEnd } = selectedLineBlock(value, start, end);
        const lines = value.slice(blockStart, blockEnd).split("\n");
        const replacement = lines.map((line) => INDENT + line).join("\n");
        const added = INDENT.length * lines.length;
        replaceRange(replacement, blockStart, blockEnd, start + INDENT.length, end + added);
    }

    function outdentSelection(value, start, end) {
        const { blockStart, blockEnd } = selectedLineBlock(value, start, end);
        const lines = value.slice(blockStart, blockEnd).split("\n");
        const removals = [];
        const outdented = lines.map((line) => {
            const match = line.match(/^(?: {1,4}|\t)/);
            const removed = match ? match[0].length : 0;
            removals.push(removed);
            return line.slice(removed);
        });
        if (removals.every((removed) => removed === 0)) {
            return;
        }

        const replacement = outdented.join("\n");
        const removedTotal = removals.reduce((total, removed) => total + removed, 0);

        function mapPosition(position) {
            if (position > blockEnd) {
                return position - removedTotal;
            }
            const relative = position - blockStart;
            let lineOffset = 0;
            for (let index = 0; index < lines.length; index += 1) {
                const lineEndOffset = lineOffset + lines[index].length;
                if (relative <= lineEndOffset || index === lines.length - 1) {
                    const removedBefore = removals
                        .slice(0, index)
                        .reduce((total, removed) => total + removed, 0);
                    const offsetInLine = relative - lineOffset;
                    return position - removedBefore - Math.min(offsetInLine, removals[index]);
                }
                lineOffset = lineEndOffset + 1;
            }
            return position - removedTotal;
        }

        replaceRange(replacement, blockStart, blockEnd, mapPosition(start), mapPosition(end));
    }

    editor.addEventListener("keydown", (event) => {
        if (event.key !== "Tab" || event.ctrlKey || event.metaKey || event.altKey) {
            return;
        }
        event.preventDefault();

        const value = editor.value;
        const start = editor.selectionStart;
        const end = editor.selectionEnd;

        if (event.shiftKey) {
            outdentSelection(value, start, end);
            return;
        }

        if (start === end) {
            replaceRange(INDENT, start, end, start + INDENT.length, start + INDENT.length);
            return;
        }

        indentSelection(value, start, end);
    });

    // Share links

    function decodeHash(hash) {
        try {
            return decodeURIComponent(hash.slice(1));
        } catch (error) {
            return hash.slice(1);
        }
    }

    function readSharedText() {
        const params = new URLSearchParams(window.location.search);
        const hash = window.location.hash;
        if (params.has("text")) {
            const text = params.get("text");
            if (text) {
                return text;
            }
            // Support hand-written links such as ?text=# Title: the browser
            // treats the leading # as the fragment delimiter, so put it back.
            return hash ? `#${decodeHash(hash)}` : "";
        }
        if (hash) {
            return `#${decodeHash(hash)}`;
        }
        return null;
    }

    function buildShareUrl() {
        const url = new URL(window.location.href);
        url.search = "";
        url.hash = "";
        url.searchParams.set("text", editor.value);
        return url.toString();
    }

    async function copyToClipboard(text) {
        if (navigator.clipboard && window.isSecureContext) {
            try {
                await navigator.clipboard.writeText(text);
                return true;
            } catch (error) {
                // Fall back to execCommand below.
            }
        }

        const helper = document.createElement("textarea");
        helper.value = text;
        helper.setAttribute("readonly", "");
        helper.style.position = "fixed";
        helper.style.top = "-1000px";
        helper.style.opacity = "0";
        document.body.appendChild(helper);
        helper.select();
        helper.setSelectionRange(0, helper.value.length);
        let copied = false;
        try {
            copied = document.execCommand("copy");
        } catch (error) {
            copied = false;
        }
        helper.remove();
        return copied;
    }

    copyLinkButton.addEventListener("click", async () => {
        const shareUrl = buildShareUrl();
        if (!(await copyToClipboard(shareUrl))) {
            window.prompt("Copy this link:", shareUrl);
            return;
        }
        showToast(shareUrl.length > SHARE_WARN_LENGTH
            ? "Link copied. It is very long and may not work everywhere."
            : "Link copied to clipboard.");
    });

    // File loading

    async function loadFile(file) {
        if (!file) {
            return;
        }
        if (!MARKDOWN_FILE.test(file.name)) {
            showToast("Choose a .md or .markdown file.");
            return;
        }
        try {
            setContent(await file.text(), file.name);
            showToast(`Loaded ${file.name}`);
        } catch (error) {
            showToast(`Could not read ${file.name}: ${error.message}`);
        }
    }

    openButton.addEventListener("click", () => {
        fileInput.click();
    });

    fileInput.addEventListener("change", () => {
        loadFile(fileInput.files[0]);
        fileInput.value = "";
    });

    function isFileDrag(event) {
        return Array.from(event.dataTransfer?.types || []).includes("Files");
    }

    ["dragenter", "dragover"].forEach((type) => {
        editorPane.addEventListener(type, (event) => {
            if (!isFileDrag(event)) {
                return;
            }
            event.preventDefault();
            editorPane.classList.add("dragging");
        });
    });

    ["dragleave", "dragend"].forEach((type) => {
        editorPane.addEventListener(type, () => {
            editorPane.classList.remove("dragging");
        });
    });

    editorPane.addEventListener("drop", (event) => {
        if (!isFileDrag(event)) {
            return;
        }
        event.preventDefault();
        editorPane.classList.remove("dragging");
        loadFile(event.dataTransfer.files[0]);
    });

    window.addEventListener("dragover", (event) => {
        if (isFileDrag(event)) {
            event.preventDefault();
        }
    });

    window.addEventListener("drop", (event) => {
        if (isFileDrag(event)) {
            event.preventDefault();
        }
    });

    // Download

    function downloadMarkdown() {
        const blob = new Blob([editor.value], { type: "text/markdown;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = MARKDOWN_FILE.test(fileName) ? fileName : DEFAULT_NAME;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    downloadButton.addEventListener("click", downloadMarkdown);

    // Keyboard shortcuts

    document.addEventListener("keydown", (event) => {
        if (!(event.ctrlKey || event.metaKey) || event.altKey) {
            return;
        }
        const key = event.key.toLowerCase();
        if (key === "o") {
            event.preventDefault();
            fileInput.click();
        } else if (key === "s") {
            event.preventDefault();
            downloadMarkdown();
        }
    });

    // Toast

    function showToast(message) {
        toast.textContent = message;
        toast.classList.add("show");
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => {
            toast.classList.remove("show");
        }, 2600);
    }

    // Initial content

    function loadInitialContent() {
        const shared = readSharedText();
        if (shared !== null) {
            setContent(shared, SHARE_NAME, false);
            previewScroll.scrollTop = 0;
            return;
        }

        const draft = storage.get(DRAFT_KEY);
        if (draft !== null) {
            setContent(draft, storage.get(NAME_KEY) || DEFAULT_NAME);
            return;
        }

        setContent(defaultMarkdown, DEFAULT_NAME);
    }

    loadInitialContent();
})();
