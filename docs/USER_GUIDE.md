# InkBook User Guide

InkBook is an offline-first notebook. Your library is stored on this device and is saved automatically; Optional Google Drive sync is available after the desktop OAuth client is configured.

## Getting started

Choose **New notebook** on Home, enter a name, choose a category and cover, then create it. Open a notebook card to start writing. The save indicator in the editor toolbar reports local save status.

## Dashboard and organization

Use Home, My notebooks, Favorites, Recent, Folders, Templates, Desktop notes, and Trash in the left navigation. Use the search field to find notebook or page text. The notebook options menu renames, tags, trashes, or restores a notebook. Trash keeps deleted notebooks until you permanently delete or restore them.

## Pages and paper

Open a notebook and use **Add a page** in the page panel. Select page thumbnails to switch pages; the arrows reorder pages. Duplicate or delete the current page from the footer. Paper style, page size, and orientation apply to the selected page.

## Writing and fonts

Click the page and type. Select text before applying a font, size, or color; controls operate on selected text and do not restyle other passages. The handwriting catalog and most normal fonts are bundled and work offline. Arial, Georgia, Times New Roman, and Consolas use Windows' installed system fonts. Choose **New writing style** and set the notebook's handwriting, normal, heading, code, and size defaults in the page panel; these defaults affect new text and leave existing passages unchanged. Use the toolbar for heading, bold, italic, strike, highlight, lists, quote, and code block. Standard undo/redo and find/replace are also available.

## Programming notes

Place the cursor and select the code block control to create editable code. InkBook stores source text and does not run it. Syntax highlighting themes, language-aware editor panels, execution, resize handles, and code-specific settings are not included yet.

## Images, drawing, and stickers

Use the image control to import a local picture. Select an image for the size and rotate controls. Free canvas positioning, crop tools, wrapping, and layer controls are not available yet. The drawing switch enables pen, highlighter, eraser, line, rectangle, ellipse, and arrow strokes on a separate page canvas. The sparkle menu inserts a small built-in sticker.

## Note Builder

Select **Note Builder** in the sidebar. You can edit the example structured JSON, preview it, import a `.json` or `.inkbook-notes` file, and create a regular editable notebook. The optional Python SDK in `desktop/python/inkbook` writes this format; run `desktop/examples/python_programming_notes.py` with Python after placing `desktop/python` on `PYTHONPATH`. Import the resulting `.inkbook-notes` file in the app. InkBook intentionally does not execute imported scripts. The v1 format supports headings, paragraphs, bullet/numbered lists, code blocks, quotes, and dividers. It does not yet support tables, images, or notebook-page sticky-note objects.

## Command search

Press **Ctrl+K** to search tools and actions. Type to filter, use Up/Down to move, Enter to run, and Esc to close. Commands include font selectors, paper, pages, image insertion, drawing, PDF export, Help, and Note Builder.

## Import, export, and backup

The editor toolbar imports text/Markdown and PDF pages, exports a notebook PDF, and exports the current page as Markdown or plain text. PDF import rasterizes source pages. Use Back up to save a library backup and Restore to replace this device's library after confirmation. Keep a separate backup before restoring.

## Desktop sticky notes

Select Desktop notes to create a floating always-on-top note. Desktop sticky notes are separate from notebook pages and reopen with InkBook. Windows startup can be enabled in the sidebar.

## Help, shortcuts, and troubleshooting

Search this Help & How to Use section for feature instructions. Ctrl+K opens the command palette; Ctrl+B bolds, Ctrl+I italicizes, Ctrl+Z undoes, and Ctrl+Y redoes while writing. Wait for “All changes saved” before closing. Google Drive is optional and requires client configuration. If content is missing, check Trash and restore from a recent backup.
