import { useMemo, useState } from 'react'
import { BookOpen, Download, Search } from 'lucide-react'

const guides = [
  ['Getting started', 'Create your first notebook from the Home screen. Choose a title, category, and cover, then open it from your library. InkBook saves changes automatically on this device.', 'Home, notebooks, autosave'],
  ['Pages and paper', 'Open a notebook and use Add a page in the page panel. Select a page thumbnail to switch pages. The Paper Style control changes the current page only; page size and orientation are below it.', 'Add page, paper, page size'],
  ['Writing and formatting', 'Click on the paper to write. Select text before changing its font so the change applies only to that selection. Use the toolbar for headings, bold, italic, lists, quotes, highlights, and code blocks.', 'fonts, typography, formatting, code'],
  ['Handwriting and normal fonts', 'Choose a font from the Handwriting or Normal group in the editor toolbar. The preview in the menu uses the font stack available on this computer. Some named fonts may fall back if they are not installed.', 'font, handwriting, normal, size'],
  ['Code notes', 'Place the cursor where code belongs and press the Code block button. InkBook keeps code editable as a separate block. Use the standard code block language-neutral style; InkBook does not execute code.', 'programming, code block, code'],
  ['Images', 'Choose Insert image, then select a local image. Click an image to select it; use the size and rotate controls shown in the toolbar. Images are stored in the page content and autosaved. Free positioning and crop controls are not yet available.', 'picture, image, move, resize, rotate, crop'],
  ['Drawing and stickers', 'Turn on the pen tool to draw over the page. Choose pen, highlighter, eraser, line, rectangle, ellipse, or arrow from the tool list. Open the sparkle menu to add a decorative sticker.', 'pen, drawing, shape, sticker'],
  ['Organizing notebooks', 'Use folders, tags, favorites, and the dashboard search to organize your library. Deleted notebooks go to Trash, where you can restore them or permanently remove them.', 'folders, tags, search, favorites, trash'],
  ['Import and export', 'Use the editor toolbar to import text or Markdown, import PDF pages, export the notebook to PDF, or export the current page as Markdown or plain text. PDF imports are rasterized page images.', 'PDF, Markdown, text, import, export'],
  ['Backup and restore', 'Use Back up in the lower left navigation to export a local library backup. Restore replaces the current library after a confirmation prompt; export a fresh backup first if you need a rollback.', 'backup, restore, library'],
  ['Desktop sticky notes', 'Choose Desktop notes from the navigation to create a separate always-on-top note. Notes save on this device and reopen with InkBook. Notebook-page sticky-note objects are not currently supported.', 'sticky, desktop note'],
  ['Note Builder', 'InkBook does not execute imported Python or JavaScript. Running user scripts inside the desktop app would expose the device to arbitrary code. Use the safe JSON Note Builder format to create editable notebooks from structured content.', 'python, script, builder, generated notes'],
  ['Keyboard shortcuts', 'Ctrl+K (or Cmd+K on macOS) opens command search. Standard editor shortcuts such as Ctrl+B, Ctrl+I, Ctrl+Z, and Ctrl+Y are available while writing.', 'shortcut, command palette, keyboard'],
  ['Cloud sync and troubleshooting', 'InkBook currently stores data locally and does not provide cloud sync. If changes appear missing, wait for the “All changes saved” status before closing, then check the notebook Trash and restore from a backup if needed.', 'cloud, sync, settings, missing, save'],
] as const

export default function HelpCenter() {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string>(guides[0][0])
  const filtered = useMemo(() => guides.filter(([title, body, keys]) => `${title} ${body} ${keys}`.toLowerCase().includes(query.toLowerCase())), [query])
  const current = guides.find(([title]) => title === selected) ?? guides[0]
  function exportManual() {
    const escape = (text: string) => text.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!)
    const chapters = guides.map(([title, body]) => `<section><h2>${escape(title)}</h2><p>${escape(body)}</p></section>`).join('')
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>body{font:12pt Arial,sans-serif;color:#334033;line-height:1.6}h1{font:26pt Georgia,serif;color:#52634f}h2{font:17pt Georgia,serif;color:#52634f}section{break-inside:avoid;margin:0 0 20pt}p{max-width:650px}</style></head><body><h1>InkBook User Guide</h1>${chapters}</body></html>`
    void window.inkbook?.exportPdf('InkBook User Guide.pdf', { html })
  }
  return <section className="help-workspace">
    <aside className="help-index"><span className="eyebrow">INKBOOK GUIDE</span><h2>Help & How to Use</h2><label className="help-search"><Search size={15}/><input placeholder="Search the guide" value={query} onChange={event => setQuery(event.target.value)}/></label><div className="help-index-list">{filtered.map(([title]) => <button key={title} className={selected === title ? 'help-index-active' : ''} onClick={() => setSelected(title)}><BookOpen size={14}/>{title}</button>)}{!filtered.length && <p>No matching guides.</p>}</div></aside>
    <article className="help-article"><button className="guide-export" onClick={exportManual}><Download size={14}/> Export full guide PDF</button><span className="eyebrow">USER MANUAL</span><h1>{current[0]}</h1><p>{current[1]}</p><h3>Related topics</h3><div className="help-topics">{current[2].split(', ').map(topic => <button key={topic} onClick={() => setQuery(topic)}>{topic}</button>)}</div><aside className="help-note">InkBook works offline. Your notebook content stays in the local library on this device.</aside></article>
  </section>
}
