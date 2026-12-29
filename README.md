# Notepad App

A clean, fast, offline-first Notepad web app built with **HTML, Vanilla CSS, and Vanilla JavaScript**.

## Download Android APK

- **[Download notepad-app.apk (v1.0.0 — 122 KB)](https://raw.githubusercontent.com/devrajmahato/notepad-app/main/download/notepad-app.apk)**
- Package: `com.devrajmahato.notepad` (Android 7.0+)
- SHA-256: `de5c480164b2ea9c8c4219a6894ea66f7f9c8e39849d8deec89c9843ffbfbbe2`
- Signature: Verified APK Signature Scheme v2 & v3

## Features

- **Multiple Notes & Auto-Save** — Automatically saves every keystroke to `localStorage`.
- **Search & Categories** — Instant search (`Ctrl/Cmd + K`), pinned notes, and category filters (`Personal`, `Work`, `Ideas`).
- **Write & Preview Modes** — Clean distraction-free writing with optional safe Markdown preview (`Ctrl/Cmd + E`) and interactive checkboxes.
- **Formatting Toolbar** — Quick insert buttons for headings, bold, italic, code, lists, checklists, quotes, and timestamps.
- **Typography & Theme** — Switch between Sans, Serif, and Mono fonts, adjust text size, and toggle light/dark mode.
- **Export, Print & Backup** — Copy notes, download as `.txt` or `.md`, print, or export/import full JSON backups.
- **Undo Delete** — Deleted notes can be restored from the undo toast.
- **Responsive** — Works smoothly on desktop and mobile screens.

## Run Locally

Open `index.html` directly in any modern browser—no build step or dependencies required.

## Install on Phone (PWA)

Host the folder on any HTTPS URL (such as **GitHub Pages**):

- **Android (Chrome):** Open the URL and tap **Install** inside the app footer (or menu **⋮ → Add to Home screen / Install app**).
- **iPhone (Safari):** Open the URL, tap **Share**, then tap **Add to Home Screen**.

Once installed, Notepad opens full-screen and works offline using its service worker.

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl/Cmd + K` | Focus search |
| `Ctrl/Cmd + E` | Toggle Write / Preview |
| `Ctrl/Cmd + S` | Force save |
| `Alt + N` | New note |
| `Esc` | Close menus / mobile sidebar |
