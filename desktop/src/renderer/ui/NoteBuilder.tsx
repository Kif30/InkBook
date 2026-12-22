import { useMemo, useState } from 'react'
import DOMPurify from 'dompurify'

type Block = { type: 'heading' | 'paragraph' | 'bullet_list' | 'numbered_list' | 'code' | 'quote' | 'divider'; text?: string; items?: string[]; level?: number; language?: string }
type NoteFile = { format: 'inkbook-notes'; version: 1; title: string; description?: string; cover?: string; pages: Array<{ title: string; paper?: string; blocks: Block[] }> }
const sample: NoteFile = { format: 'inkbook-notes', version: 1, title: 'Python Programming Notes', description: 'A structured, editable study notebook', cover: 'cover-academic', pages: [{ title: 'Introduction to Python', paper: 'ruled', blocks: [{ type: 'heading', level: 1, text: 'What is Python?' }, { type: 'paragraph', text: 'Python is a high-level programming language.' }, { type: 'bullet_list', items: ['Easy to learn', 'Interpreted', 'Dynamically typed'] }, { type: 'code', language: 'python', text: 'print("Hello, World!")' }, { type: 'quote', text: 'Python uses indentation to define code blocks.' }] }] }
const allowed = ['heading', 'paragraph', 'bullet_list', 'numbered_list', 'code', 'quote', 'divider']
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!)
function renderBlock(block: Block) {
  const text = escapeHtml(block.text ?? '')
  if (block.type === 'heading') { const level = Math.max(1, Math.min(3, block.level ?? 2)); return `<h${level}>${text}</h${level}>` }
  if (block.type === 'paragraph') return `<p>${text}</p>`
  if (block.type === 'quote') return `<blockquote><p>${text}</p></blockquote>`
  if (block.type === 'code') return `<pre><code>${text}</code></pre>`
  if (block.type === 'divider') return '<hr>'
  const tag = block.type === 'numbered_list' ? 'ol' : 'ul'
  return `<${tag}>${(block.items ?? []).map(item => `<li><p>${escapeHtml(item)}</p></li>`).join('')}</${tag}>`
}
function isNoteFile(value: unknown): value is NoteFile {
  if (!value || typeof value !== 'object') return false
  const data = value as Partial<NoteFile>
  return data.format === 'inkbook-notes' && data.version === 1 && typeof data.title === 'string' && data.title.length <= 200 && Array.isArray(data.pages) && data.pages.length > 0 && data.pages.length <= 100 && data.pages.every(page => !!page && typeof page.title === 'string' && page.title.length <= 200 && Array.isArray(page.blocks) && page.blocks.length <= 500 && page.blocks.every(block => !!block && allowed.includes(block.type) && (block.text === undefined || (typeof block.text === 'string' && block.text.length <= 100_000)) && (block.items === undefined || (Array.isArray(block.items) && block.items.length <= 1000 && block.items.every(item => typeof item === 'string' && item.length <= 20_000)))))
}

export default function NoteBuilder({ onCreate }: { onCreate: (document: NoteFile) => void }) {
  const [source, setSource] = useState(JSON.stringify(sample, null, 2))
  const [error, setError] = useState('')
  const parsed = useMemo<unknown>(() => { try { return JSON.parse(source) as unknown } catch { return null } }, [source])
  const valid = isNoteFile(parsed)
  function importFile() {
    const input = window.document.createElement('input'); input.type = 'file'; input.accept = '.json,.inkbook-notes'
    input.onchange = async () => { const file = input.files?.[0]; if (!file) return; if (file.size > 2_000_000) { setError('The structured note file must be smaller than 2 MB.'); return } setSource(await file.text()); setError('') }
    input.click()
  }
  function create() { if (!valid) { setError('Check the JSON format, page count, and supported block types.'); return } setError(''); onCreate(parsed) }
  return <div className="builder-workspace">
    <div className="builder-head"><span className="eyebrow">EDITABLE DOCUMENT GENERATOR</span><h1>InkBook Note Builder</h1><p>Describe notebook pages as structured JSON. InkBook turns the blocks into regular editable notebook content.</p><div className="builder-actions"><button onClick={() => setSource(JSON.stringify(sample, null, 2))}>Load example</button><button onClick={importFile}>Import structured file</button><button className="builder-create" disabled={!valid} onClick={create}>Create notebook</button></div>{error && <p className="builder-error">{error}</p>}</div>
    <div className="builder-columns">
      <label className="builder-editor">Structured note JSON<textarea spellCheck={false} value={source} onChange={event => { setSource(event.target.value); setError('') }}/></label>
      <section className="builder-preview"><strong>Preview · {valid ? parsed.pages.length : 0} pages</strong>{valid && parsed.pages.map((page, index) => <article key={index}><h2>{page.title || `Page ${index + 1}`}</h2>{page.blocks.map((block, blockIndex) => <div key={blockIndex} dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(renderBlock(block)) }}/>)}</article>)}{!valid && <p>Enter a valid InkBook notes document to preview the pages.</p>}</section>
    </div>
    <p className="builder-security">Python and JavaScript source files are not executed. Use the documented JSON interchange format to avoid giving imported files access to your computer.</p>
  </div>
}

export type { NoteFile }
