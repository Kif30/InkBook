import { useEffect, useState } from 'react'
import { Check, X, Trash2, Palette } from 'lucide-react'

const colors = ['#fff1bd', '#f9dcd6', '#dce9d7', '#dceaf0', '#e8ddf1', '#fffefa']

export default function StickyNote() {
  const id = new URLSearchParams(window.location.search).get('sticky') ?? ''
  const [content, setContent] = useState('')
  const [color, setColor] = useState(colors[0])
  const [fontSize, setFontSize] = useState(15)
  const [loaded, setLoaded] = useState(false)
  const [saved, setSaved] = useState(true)

  useEffect(() => {
    if (!window.inkbook || !id) return
    void window.inkbook.loadStickyNote(id).then(note => {
      if (note) { setContent(note.content); setColor(note.color); setFontSize(note.font_size) }
      setLoaded(true)
    })
  }, [id])
  useEffect(() => {
    if (!loaded || !window.inkbook) return
    setSaved(false)
    const timer = window.setTimeout(() => { void window.inkbook!.saveStickyNote({ id, content, color, fontSize }).then(() => setSaved(true)) }, 400)
    return () => window.clearTimeout(timer)
  }, [content, color, fontSize, loaded, id])

  return <main className="sticky-window" style={{ backgroundColor: color }}>
    <header className="sticky-titlebar"><span className="sticky-grip">INKBOOK · QUICK NOTE</span><span className="sticky-actions"><select aria-label="Note font size" value={fontSize} onChange={event => setFontSize(Number(event.target.value))}>{[13, 15, 17, 20, 24].map(size => <option key={size} value={size}>{size}px</option>)}</select><button title="Choose note color" onClick={() => setColor(colors[(colors.indexOf(color) + 1) % colors.length])}><Palette size={15}/></button><button title="Close note" onClick={() => void window.inkbook?.closeStickyNote(id)}><X size={16}/></button></span></header>
    <textarea autoFocus value={content} onChange={event => setContent(event.target.value)} placeholder="A thought to keep close…" aria-label="Sticky note text" style={{ fontSize }} />
    <footer className="sticky-footer"><span>{saved ? <><Check size={12}/> Saved</> : 'Saving…'}</span><button title="Delete note" onClick={() => { if (window.confirm('Delete this sticky note permanently?')) void window.inkbook?.deleteStickyNote(id) }}><Trash2 size={14}/></button></footer>
  </main>
}
