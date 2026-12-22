import { useEffect } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { PdfExportPage } from '../shared/pdf-export'
import { NotebookPageSurface } from './ui/NotebookPageSurface'
import { embeddedFontData } from './ui/font-data'
import './ui/styles.css'
import './ui/page-layout.css'
import './ui/fonts.css'
import './ui/pdf-export.css'

function CapturePage({ page, includeBackground, dark, scale, onReady }: { page: PdfExportPage; includeBackground: boolean; dark: boolean; scale: number; onReady: () => void }) {
  const width = page.widthMm * 96 / 25.4
  const height = page.heightMm * 96 / 25.4
  const fontFaces = Object.entries(embeddedFontData).map(([family, source]) => `@font-face{font-family:${JSON.stringify(family)};src:url(${JSON.stringify(source)}) format("woff2");font-style:normal;font-weight:400;font-display:block}`).join('\n')

  useEffect(() => {
    let cancelled = false
    const style = document.createElement('style')
    style.dataset.inkbookCaptureFonts = 'true'
    style.textContent = fontFaces
    document.head.append(style)
    void (async () => {
      await document.fonts.ready
      await Promise.all([...document.images].map(image => image.decode().catch(() => undefined)))
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
      if (cancelled) return

      // Capture tiles translate this element off-screen. React commits the next
      // page asynchronously, so reset only after this render has committed.
      const stage = document.querySelector<HTMLElement>('.pdf-capture-page')
      if (stage) {
        stage.style.removeProperty('transform')
        void stage.getBoundingClientRect()
      }
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
      if (!cancelled) onReady()
    })()
    return () => { cancelled = true; style.remove() }
  }, [fontFaces, onReady])

  const paperFill = includeBackground && dark ? '#252629' : '#fffefa'
  return <main className="pdf-capture-page" style={{ width: Math.ceil(width * scale), height: Math.ceil(height * scale), backgroundColor: paperFill }}>
    <NotebookPageSurface paper={page.paper} dark={includeBackground && dark} includeBackground={includeBackground} width={width} height={height} lineSpacing={page.lineSpacing} firstLine={page.firstLine} style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}>
      <div className="page-title-input pdf-page-title">{page.title}</div>
      <div className="ProseMirror pdf-page-content" dangerouslySetInnerHTML={{ __html: page.content }}/>
      {page.drawing && <img className="drawing-canvas pdf-page-drawing" src={page.drawing} alt=""/>}
    </NotebookPageSurface>
  </main>
}

const root: Root = createRoot(document.getElementById('pdf-root')!)

window.renderInkbookPdfPage = (page, includeBackground, dark, scale) => new Promise((resolve, reject) => {
  try {
    root.render(<CapturePage page={page} includeBackground={includeBackground} dark={dark} scale={scale} onReady={() => resolve({ width: page.widthMm * 96 / 25.4 * scale, height: page.heightMm * 96 / 25.4 * scale })}/> )
  } catch (error) { reject(error) }
})

declare global {
  interface Window {
    renderInkbookPdfPage: (page: PdfExportPage, includeBackground: boolean, dark: boolean, scale: number) => Promise<{ width: number; height: number }>
  }
}
