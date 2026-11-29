# CV Editor

A small local web app that reproduces the "CV 2026" design and lets you edit it live in the browser, save versions, and download it as a PDF.

## Features

- **Inline editing** — click any text on the CV to change it.
- **Structure controls** — add, reorder (drag `≡` or `↑`/`↓`), duplicate (`copy`), and delete experiences, education entries, contacts, bullets and languages.
- **Links** — clickable contact details and company names (recovered from the original PDF).
- **Versions** — named snapshots saved automatically into the `versions/` folder.
- **One-click PDF** — downloads immediately as `<NAME>_CV.pdf`.
- **Multi-page** — the sidebar column and divider continue on later pages.

## Requirements

- macOS (the one-click PDF uses Google Chrome; everything else works in any modern browser)
- Python 3 (ships with macOS)
- Google Chrome — only needed for the direct **Download PDF** button

## How to use

1. **Start the app** — double-click `run.command` (macOS), or run `python3 server.py` in this folder. It opens the editor at http://localhost:8765.
   > You can still double-click `index.html` to edit without the server, but then saved versions download to your Downloads folder instead of the project's `versions/` folder, and **Download PDF** falls back to the browser's print dialog.
2. **Edit anything** by clicking directly on the text on the CV page.
3. **Hover over an entry** (experience / education) to see controls:
   - `≡` — drag to reorder (also `↑` / `↓` to move up or down)
   - `copy` — duplicate the entry (a quick way to "copy-paste" an experience and then edit it)
   - `+ bullet` — add a bullet point to an experience
   - `🔗` / `✎` — set the company website URL / edit the company name (experiences)
   - `✕` — delete the entry (bullets and languages have their own `✕` on hover too)
4. **Toolbar buttons:**
   - `+ Experience` / `+ Education` / `+ Contact` — add new blocks
   - `💾 Save version` — snapshot the current CV under a name (written to the `versions/` folder with a timestamp)
   - `Load version…` / `🗑` — switch to a saved version or delete the selected one
   - `Download PDF` — downloads the PDF immediately (named from your CV header)
   - `Export JSON` — downloads your data as `cv_data_YYYYMMDD.json`
   - `Load JSON` — loads a CV data or version file from disk
   - `Reset` — restores the original CV content
5. **Autosave** — every change is saved in your browser (localStorage), so closing and reopening the page keeps your edits. Use *Export JSON* for a real file backup.

## Downloading the PDF

Click **Download PDF** and the file is downloaded straight away — no print dialog. The name comes from your CV header (e.g. `DAVIDE_LIU_CV.pdf`).

- Needs the local server running (`run.command` / `python3 server.py`) and Google Chrome installed.
- If Chrome isn't found or generation fails, it falls back to the browser's print dialog (choose **Save as PDF**, paper size A4, and uncheck **Headers and footers**).

If your CV grows beyond one page, it automatically spans multiple A4 pages. The left sidebar column and the divider continue on later pages (the sidebar stays empty), while the experience column flows. A faint horizontal line on screen marks where each page will break (it does not print).

## Links (contact items & company names)

- **Contact links** — the original links were recovered from your PDF and are prefilled: Personal website, Github, Google scholar, email and phone. Hover a contact item and use 🔗 to set/change its URL and ✎ to edit the text (for linked items). Clicking a linked contact opens it in a new tab.
- **Company names** — X-Tech, SenseTime and Genify link to their websites (recovered from your PDF). Use the 🔗 button on an experience to set/change the company URL, and ✎ to edit the company name. In the printed PDF links stay as plain underlined text, like the original.

## Versions

**💾 Save version** stores a named snapshot of the whole CV and writes it into the project's **`versions/` folder** automatically — no folder choosing needed. Files are named `cv_version_<name>_<YYYYMMDD_HHMMSS>.json`.

- **Load version…** lists exactly what's in the `versions/` folder (nothing else). Selecting one replaces the current CV with that version.
- Select a version and click **🗑** to delete it — the file is removed from `versions/` and disappears from the list.
- **Load JSON** opens any version file you exported or moved elsewhere.

> When the app is opened via the server (`run.command` / `python3 server.py`), versions live only in the `versions/` folder. If you open `index.html` directly (no server), versions download to your Downloads folder instead.

## Files

| File          | Purpose                                                        |
|---------------|----------------------------------------------------------------|
| `index.html`  | App shell (toolbar + CV page)                                  |
| `styles.css`  | CV design + editor chrome + A4 print rules                     |
| `app.js`      | Rendering, inline editing, links, copy/drag reorder, versions, PDF |
| `data.js`     | Seed data — the original CV content (skills section removed)   |
| `server.py`   | Local server: serves the app, saves versions, generates the PDF |
| `run.command` | Double-click launcher for macOS (starts server + browser)      |
| `versions/`   | Created automatically — holds your saved version files (gitignored) |

## Data model

The CV content is a JSON object: `header`, `contact`, `summary`, `experience`, `education`, `languages`.
Contact items have a `href` (link URL) and experience entries may have a `href` for the company website.
You can edit `data.js` by hand too, then click **Reset** (or clear the site data for this page) to load it — otherwise the editor uses the last saved state.
