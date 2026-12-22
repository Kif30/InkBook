import { useEffect, useMemo, useRef, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import { Mark, Node as TiptapNode, mergeAttributes, type Editor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import Highlight from '@tiptap/extension-highlight'
import Image from '@tiptap/extension-image'
import TextStyle from '@tiptap/extension-text-style'
import Color from '@tiptap/extension-color'
import DOMPurify from 'dompurify'
import { ArchiveRestore, ArrowDown, ArrowUp, Bold, BookOpen, Check, ChevronLeft, ChevronRight, CircleHelp, Clock3, Cloud, Code2, Copy, Eraser, FileArchive, FileInput, FileOutput, FilePlus2, FileText, Folder, FolderPlus, Heading1, Heart, Highlighter, Home, ImagePlus, Italic, List, ListOrdered, Maximize2, Menu, Minimize2, Moon, MoreHorizontal, PenLine, Plus, Quote, RotateCw, Search, Settings2, Sparkles, StickyNote as StickyNoteIcon, Strikethrough, Sun, Tag, Trash2, Underline as UnderlineIcon, X, RotateCcw } from 'lucide-react'
import { useBook } from '../store'
import HelpCenter from './HelpCenter'
import NoteBuilder, { type NoteFile } from './NoteBuilder'
import type { PdfExportRequest } from '../../shared/pdf-export'
import { NotebookPageSurface } from './NotebookPageSurface'
import StorageSettings from './StorageSettings'
import './pdf-export-dialog.css'

const papers = [
  { id: 'ruled', name: 'Ruled', description: 'Soft blue lines' }, { id: 'wide', name: 'Wide ruled', description: 'Room to breathe' }, { id: 'college', name: 'College ruled', description: 'Classic study lines' }, { id: 'narrow', name: 'Narrow ruled', description: 'More on each page' }, { id: 'blank', name: 'Blank', description: 'An open page' }, { id: 'grid', name: 'Grid', description: 'A gentle square grid' }, { id: 'dots', name: 'Dotted', description: 'A gentle guide' }, { id: 'graph', name: 'Graph paper', description: 'Fine mathematical graph' }, { id: 'cornell', name: 'Cornell notes', description: 'Notes & reflections' }, { id: 'music', name: 'Music notation', description: 'Five-line staves' },
  { id: 'daily-planner', name: 'Daily planner', description: 'Focus for today' }, { id: 'weekly-planner', name: 'Weekly planner', description: 'The week at a glance' }, { id: 'monthly-planner', name: 'Monthly planner', description: 'A month to map out' }, { id: 'todo', name: 'To-do list', description: 'Tasks with checkboxes' }, { id: 'meeting', name: 'Meeting notes', description: 'Agenda, notes, actions' }, { id: 'lecture', name: 'Lecture notes', description: 'Structured class notes' }, { id: 'project', name: 'Project planning', description: 'Plan the next steps' }, { id: 'mindmap', name: 'Mind map', description: 'Start in the center' }, { id: 'timeline', name: 'Timeline', description: 'Ideas in sequence' }, { id: 'budget', name: 'Budget planner', description: 'Plan the numbers' }, { id: 'habit', name: 'Habit tracker', description: 'Keep a gentle streak' }, { id: 'bullet-journal', name: 'Bullet journal', description: 'A flexible journal grid' }, { id: 'checklist', name: 'Checklist', description: 'A list to work through' }, { id: 'calendar', name: 'Calendar', description: 'A blank month grid' }, { id: 'math-graph', name: 'Mathematical graph', description: 'Fine coordinate graph' },
]
const pageSizes: Record<string, [number, number]> = { A4: [210, 297], A5: [148, 210], A6: [105, 148], Letter: [216, 279], Legal: [216, 356] }
const coverNames: Record<string, string> = { 'cover-sage': 'Sage linen', 'cover-rose': 'Soft rose', 'cover-ink': 'Midnight', 'cover-sky': 'Morning sky', 'cover-cream': 'Warm paper', 'cover-lilac': 'Lilac hour', 'cover-classic': 'Classic school', 'cover-vintage': 'Vintage leather', 'cover-white': 'Minimal white', 'cover-black': 'Black premium', 'cover-pink': 'Pastel pink', 'cover-blue': 'Pastel blue', 'cover-lavender': 'Lavender', 'cover-floral': 'Floral', 'cover-botanical': 'Botanical', 'cover-geometric': 'Geometric', 'cover-marble': 'Marble', 'cover-academic': 'Academic', 'cover-professional': 'Professional', 'cover-dark': 'Dark mode', 'cover-gradient': 'Modern gradient', 'cover-kraft': 'Kraft paper', 'cover-grid': 'Minimal grid', 'cover-art': 'Artist palette', 'cover-terracotta': 'Terracotta', 'cover-forest': 'Deep forest', 'cover-ocean': 'Ocean blue', 'cover-plum': 'Plum velvet', 'cover-gold': 'Antique gold', 'cover-mint': 'Fresh mint' }
const coverChoices = Object.keys(coverNames)
const handwritingFonts = ['Caveat', 'Patrick Hand', 'Kalam', 'Shadows Into Light', 'Architects Daughter', 'Homemade Apple', 'Dancing Script', 'Indie Flower', 'Gloria Hallelujah', 'Permanent Marker', 'Schoolbell', 'Handlee', 'Comic Neue', 'Neucha', 'Amatic SC', 'Marck Script', 'Sacramento', 'Caveat Brush', 'Coming Soon', 'Edu Australia']
const normalFonts = ['Arial', 'Roboto', 'Inter', 'Open Sans', 'Lato', 'Poppins', 'Montserrat', 'Nunito', 'Georgia', 'Times New Roman', 'Merriweather', 'Playfair Display', 'Source Sans 3', 'JetBrains Mono', 'Fira Code', 'Consolas']
const templates = [
  { title: 'Lecture notes', category: 'Academic', paper: 'cornell', content: '<h2>Topic & date</h2><p></p><h2>Main ideas</h2><ul><li></li></ul><h2>Questions to revisit</h2><p></p>' },
  { title: 'Daily planner', category: 'Productivity', paper: 'daily-planner', content: '<h2>Today</h2><p></p><h2>Top priorities</h2><ul><li></li><li></li><li></li></ul><h2>Notes</h2><p></p>' },
  { title: 'Reading journal', category: 'Personal', paper: 'blank', content: '<h2>Book & author</h2><p></p><h2>A line I want to remember</h2><blockquote><p></p></blockquote><h2>My thoughts</h2><p></p>' },
  { title: 'Project planner', category: 'Work', paper: 'project', content: '<h2>Project</h2><p></p><h2>Outcome</h2><p></p><h2>Next steps</h2><ul><li></li></ul><h2>Open questions</h2><p></p>' },
  { title: 'Weekly planner', category: 'Productivity', paper: 'weekly-planner', content: '<h2>Weekly intention</h2><p></p><h2>Priorities</h2><ul><li></li><li></li></ul><h2>Notes</h2><p></p>' },
  { title: 'Monthly planner', category: 'Productivity', paper: 'monthly-planner', content: '<h2>Month</h2><p></p><h2>Important dates</h2><p></p><h2>Focus</h2><ul><li></li></ul>' },
  { title: 'Meeting notes', category: 'Work', paper: 'meeting', content: '<h2>Meeting · Date</h2><p></p><h2>Attendees</h2><p></p><h2>Notes</h2><p></p><h2>Action items</h2><ul><li></li></ul>' },
  { title: 'Daily journal', category: 'Personal', paper: 'ruled', content: '<h2>Today I noticed…</h2><p></p><h2>One thing I am grateful for</h2><p></p><h2>Tomorrow</h2><p></p>' },
  { title: 'Habit tracker', category: 'Personal', paper: 'habit', content: '<h2>This month’s habits</h2><p></p><h2>Small wins</h2><ul><li></li></ul>' },
  { title: 'Research notes', category: 'Research', paper: 'narrow', content: '<h2>Question</h2><p></p><h2>Sources</h2><ul><li></li></ul><h2>Findings</h2><p></p>' },
  { title: 'Brainstorm', category: 'Projects', paper: 'mindmap', content: '<h2>Central idea</h2><p></p><h2>Connections</h2><ul><li></li></ul>' },
  { title: 'Exam preparation', category: 'Study', paper: 'wide', content: '<h2>Subject</h2><p></p><h2>Topics to review</h2><ul><li></li><li></li></ul><h2>Practice questions</h2><p></p><h2>What I know now</h2><p></p>' },
]
const stickers = [['🌿', 'Little leaf'], ['✿', 'Flower'], ['⭐', 'Star'], ['📌', 'Pin'], ['✓', 'Check'], ['☀️', 'Sunshine'], ['☁️', 'Cloud'], ['♥', 'Heart'], ['📚', 'Books'], ['💡', 'Idea'], ['🍵', 'Tea'], ['🌱', 'Growing'], ['🎯', 'Focus'], ['🦋', 'Butterfly'], ['✦', 'Sparkle'], ['❀', 'Blossom']]
const ImageNode = Image.extend({ addAttributes() { return { ...this.parent?.(), width: { default: null, parseHTML: element => element.getAttribute('width'), renderHTML: attributes => attributes.width ? { width: attributes.width, style: `width:${attributes.width};height:auto` } : {} }, rotation: { default: 0, parseHTML: element => Number(element.getAttribute('data-rotation') || 0), renderHTML: attributes => attributes.rotation ? { 'data-rotation': attributes.rotation, style: `width:${attributes.width || '100%'};height:auto;transform:rotate(${attributes.rotation}deg)` } : {} } } } })
const FontTextStyle = TextStyle.extend({ addAttributes() { return { ...this.parent?.(), fontFamily: { default: null, parseHTML: element => element.style.fontFamily?.replaceAll('"', '') || null, renderHTML: attributes => attributes.fontFamily ? { style: `font-family:"${String(attributes.fontFamily).replace(/["\\;]/g, '')}"` } : {} }, fontSize: { default: null, parseHTML: element => element.style.fontSize || null, renderHTML: attributes => attributes.fontSize ? { style: `font-size:${String(attributes.fontSize).replace(/[^\d.]/g, '')}pt` } : {} } } } })
const UnderlineMark = Mark.create({ name: 'underline', parseHTML() { return [{ tag: 'u' }, { style: 'text-decoration=underline' }] }, renderHTML() { return ['u', 0] } })
type DrawingTool = 'pen' | 'highlighter' | 'eraser' | 'line' | 'rectangle' | 'ellipse' | 'arrow'
type ZoomMode = 'fit-width' | 'fit-page' | 'actual' | 'custom'
type PageZoom = { mode: ZoomMode; value: number }
type SavedEditorSelection = { bookmark: ReturnType<Editor['state']['selection']['getBookmark']>; pageId: string | null }
type ViewPreferences = { scope: 'global' | 'notebook'; global: PageZoom; notebooks: Record<string, PageZoom>; wideWriting: boolean; snapToGrid: boolean }
const zoomPresets = [25, 50, 60, 75, 80, 90, 100, 110, 125, 150, 175, 200, 250, 300]
function loadViewPreferences(): ViewPreferences {
  const fallback: ViewPreferences = { scope: 'notebook', global: { mode: 'fit-width', value: 100 }, notebooks: {}, wideWriting: false, snapToGrid: false }
  try {
    const saved = JSON.parse(localStorage.getItem('inkbook.page-view.v1') || 'null') as Partial<ViewPreferences> | null
    return saved ? { ...fallback, ...saved, global: { ...fallback.global, ...saved.global }, notebooks: saved.notebooks ?? {} } : fallback
  } catch { return fallback }
}

const PageTextBlock = TiptapNode.create({
  name: 'pageTextBlock',
  group: 'block',
  content: 'block+',
  defining: true,
  // This wrapper controls page placement, but must not become a selection boundary.
  isolating: false,
  addAttributes() {
    const numeric = (key: string, fallback: number, dataName = key) => ({ default: fallback, parseHTML: (element: HTMLElement) => Number(element.getAttribute(`data-${dataName}`)) || fallback, renderHTML: (attributes: Record<string, unknown>) => ({ [`data-${dataName}`]: String(attributes[key]) }) })
    return {
      id: { default: null, parseHTML: (element: HTMLElement) => element.getAttribute('data-block-id'), renderHTML: (attributes: Record<string, unknown>) => attributes.id ? { 'data-block-id': attributes.id } : {} },
      x: numeric('x', 86), y: numeric('y', 82), width: numeric('width', 550), height: { default: 0, parseHTML: (element: HTMLElement) => Number(element.getAttribute('data-height')) || 0, renderHTML: (attributes: Record<string, unknown>) => ({ 'data-height': String(attributes.height) }) },
      fontFamily: { default: 'Caveat', parseHTML: (element: HTMLElement) => element.getAttribute('data-font-family') || 'Caveat', renderHTML: (attributes: Record<string, unknown>) => ({ 'data-font-family': String(attributes.fontFamily || 'Caveat') }) },
      fontCategory: { default: 'handwriting', parseHTML: (element: HTMLElement) => element.getAttribute('data-font-category') || 'handwriting', renderHTML: (attributes: Record<string, unknown>) => ({ 'data-font-category': String(attributes.fontCategory || 'handwriting') }) },
      fontSize: { default: 16, parseHTML: (element: HTMLElement) => Number(element.getAttribute('data-font-size')) || 16, renderHTML: (attributes: Record<string, unknown>) => ({ 'data-font-size': String(attributes.fontSize || 16) }) },
      color: { default: '#414740', parseHTML: (element: HTMLElement) => element.getAttribute('data-color') || '#414740', renderHTML: (attributes: Record<string, unknown>) => ({ 'data-color': String(attributes.color || '#414740') }) },
      lineSpacing: numeric('lineSpacing', 33, 'line-spacing'), paragraphSpacing: numeric('paragraphSpacing', 0, 'paragraph-spacing'), align: { default: 'left', parseHTML: (element: HTMLElement) => element.getAttribute('data-align') || 'left', renderHTML: (attributes: Record<string, unknown>) => ({ 'data-align': String(attributes.align || 'left') }) },
    }
  },
  parseHTML() { return [{ tag: 'div[data-page-text-block="1"]' }] },
  addKeyboardShortcuts() {
    return {
      'Mod-Shift-8': () => this.editor.commands.toggleBulletList(),
      'Mod-Shift-7': () => this.editor.commands.toggleOrderedList(),
      Tab: () => this.editor.commands.sinkListItem('listItem'),
      'Shift-Tab': () => this.editor.commands.liftListItem('listItem'),
    }
  },
  renderHTML({ HTMLAttributes }) { return ['div', mergeAttributes(HTMLAttributes, { class: 'page-text-block', 'data-page-text-block': '1', style: `position:absolute;left:${Number(HTMLAttributes['data-x']) || 0}px;top:${Number(HTMLAttributes['data-y']) || 0}px;width:${Number(HTMLAttributes['data-width']) || 550}px;min-height:${Number(HTMLAttributes['data-height']) || 0}px;--block-family:"${String(HTMLAttributes['data-font-family'] || 'Caveat').replace(/["\\;]/g, '')}";--block-size:${Number(HTMLAttributes['data-font-size']) || 16}pt;--block-color:${/^#[0-9a-f]{6}$/i.test(String(HTMLAttributes['data-color'])) ? HTMLAttributes['data-color'] : '#414740'};--block-line:${Number(HTMLAttributes['data-line-spacing']) || 33}px;--block-paragraph-gap:${Number(HTMLAttributes['data-paragraph-spacing']) || 0}px;--block-align:${HTMLAttributes['data-align'] || 'left'}` }), 0] },
  addNodeView() {
    return ({ node: initialNode, editor, getPos }) => {
      let node = initialNode
      const dom = document.createElement('div')
      dom.className = 'page-text-block'
      dom.dataset.pageObject = 'text'
      const contentDOM = document.createElement('div')
      contentDOM.className = 'page-text-block-content'
      const tools = document.createElement('div')
      tools.className = 'page-block-tools'
      tools.contentEditable = 'false'
      const button = (title: string, label: string, text: string, action: (event: PointerEvent) => void) => {
        const control = document.createElement('button')
        control.type = 'button'; control.title = title; control.setAttribute('aria-label', label); control.textContent = text
        control.addEventListener('pointerdown', action)
        tools.appendChild(control)
        return control
      }
      const resize = document.createElement('button')
      resize.type = 'button'; resize.className = 'page-block-resize'; resize.title = 'Resize text block'; resize.setAttribute('aria-label', 'Resize text block'); resize.contentEditable = 'false'
      const updateAttrs = (patch: Record<string, unknown>) => {
        const pos = getPos()
        if (typeof pos !== 'number') return
        const current = editor.state.doc.nodeAt(pos)
        if (current) editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...current.attrs, ...patch }))
      }
      const scale = () => {
        const paper = editor.view.dom.closest('.paper-sheet') as HTMLElement | null
        return paper && paper.offsetWidth ? paper.getBoundingClientRect().width / paper.offsetWidth : 1
      }
      const drag = (event: PointerEvent, kind: 'move' | 'resize') => {
        event.preventDefault(); event.stopPropagation()
        const start = { x: event.clientX, y: event.clientY, xAttr: Number(node.attrs.x), yAttr: Number(node.attrs.y), width: Number(node.attrs.width), height: Number(node.attrs.height) || 0 }
        const move = (pointer: PointerEvent) => {
          const factor = scale()
          if (kind === 'move') updateAttrs({ x: Math.max(0, start.xAttr + (pointer.clientX - start.x) / factor), y: Math.max(0, start.yAttr + (pointer.clientY - start.y) / factor) })
          else updateAttrs({ width: Math.max(120, start.width + (pointer.clientX - start.x) / factor), height: Math.max(40, start.height + (pointer.clientY - start.y) / factor) })
        }
        const end = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end) }
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', end, { once: true })
      }
      button('Move text block', 'Move text block', '⠿', event => drag(event, 'move'))
      button('Duplicate text block', 'Duplicate text block', '⧉', event => {
        event.preventDefault(); event.stopPropagation()
        const pos = getPos(); const current = typeof pos === 'number' ? editor.state.doc.nodeAt(pos) : null
        if (current && typeof pos === 'number') editor.commands.insertContentAt(pos + current.nodeSize, { ...current.toJSON(), attrs: { ...current.attrs, id: crypto.randomUUID(), x: Number(current.attrs.x) + 18, y: Number(current.attrs.y) + 18 } })
      })
      button('Delete text block', 'Delete text block', '×', event => {
        event.preventDefault(); event.stopPropagation()
        const pos = getPos(); if (typeof pos === 'number') editor.chain().focus().setNodeSelection(pos).deleteSelection().run()
      })
      resize.addEventListener('pointerdown', event => drag(event, 'resize'))
      dom.append(tools, contentDOM, resize)
      const renderAttrs = () => {
        const attrs = node.attrs
        const paper = editor.view.dom.closest('.paper-sheet') as HTMLElement | null
        const paperWidth = paper?.clientWidth ?? Number(attrs.x) + Number(attrs.width) + 72
        const width = Math.max(120, Math.min(Number(attrs.width), paperWidth - Number(attrs.x) - 72))
        dom.dataset.blockId = String(attrs.id ?? '')
        dom.dataset.color = String(attrs.color || '#414740')
        Object.assign(dom.style, { left: `${attrs.x}px`, top: `${attrs.y}px`, width: `${width}px`, minHeight: attrs.height ? `${attrs.height}px` : '' })
        dom.style.setProperty('--block-family', `"${String(attrs.fontFamily || 'Caveat').replace(/["\\;]/g, '')}"`)
        dom.style.setProperty('--block-size', `${attrs.fontSize || 16}pt`); dom.style.setProperty('--block-color', String(attrs.color || '#414740'))
        dom.style.setProperty('--block-line', `${attrs.lineSpacing || 33}px`); dom.style.setProperty('--block-paragraph-gap', `${attrs.paragraphSpacing || 0}px`); dom.style.setProperty('--block-align', String(attrs.align || 'left'))
      }
      renderAttrs()
      return {
        dom,
        contentDOM,
        update(updated) { if (updated.type !== initialNode.type) return false; node = updated; renderAttrs(); return true },
        stopEvent(event) { return event.target instanceof Element && !!event.target.closest('.page-block-tools,.page-block-resize') },
        ignoreMutation(mutation) { return mutation.type === 'attributes' && mutation.target === dom },
      }
    }
  },
})

function pageEditorHTML(page: InkbookPage, defaults: InkbookFontDefaults, pageWidth: number) {
  const safe = DOMPurify.sanitize(page.content || '<p></p>')
  if (/data-page-text-block\s*=/.test(safe)) return safe
  const doc = new DOMParser().parseFromString(safe, 'text/html')
  const content = doc.body.innerHTML || '<p></p>'
  const lineSpacing = page.paper === 'wide' ? 40 : page.paper === 'narrow' ? 29 : defaults.lineSpacing
  const attrs = {
    id: crypto.randomUUID(), x: 86, y: 82, width: Math.max(160, pageWidth - 162), height: 0,
    fontFamily: defaults.writingMode === 'normal' ? defaults.normal : defaults.handwriting,
    fontCategory: defaults.writingMode, fontSize: defaults.size, color: defaults.color,
    lineSpacing, paragraphSpacing: defaults.paragraphSpacing, align: 'left',
  }
  const esc = (value: string) => value.replace(/[&"<>]/g, character => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' })[character]!)
  return `<div data-page-text-block="1" data-block-id="${attrs.id}" data-x="${attrs.x}" data-y="${attrs.y}" data-width="${attrs.width}" data-height="0" data-font-family="${esc(attrs.fontFamily)}" data-font-category="${attrs.fontCategory}" data-font-size="${attrs.fontSize}" data-color="${attrs.color}" data-line-spacing="${attrs.lineSpacing}" data-paragraph-spacing="${attrs.paragraphSpacing}" data-align="left">${content}</div>`
}

function App() {
  const { notebooks, folders = [], activeNotebookId, hydrated, hydrate, createNotebook, createPage, duplicatePage, trashPage, restorePage, purgePage, emptyTrash, duplicateNotebook, movePage, updatePage, renameNotebook, removeNotebook, restoreNotebook, purgeNotebook, toggleFavorite, setActiveNotebook, createFolder, moveNotebook, addNotebookTag, replaceStore } = useBook()
  const [pageId, setPageId] = useState<string | null>(null)
  const [section, setSection] = useState('Home')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [viewPreferences, setViewPreferences] = useState<ViewPreferences>(loadViewPreferences)
  const [nativeFullscreen, setNativeFullscreen] = useState(false)
  const [viewSpace, setViewSpace] = useState({ width: 800, height: 650 })
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [sortMode, setSortMode] = useState<'updated' | 'title'>('updated')
  const [showHelp, setShowHelp] = useState(false)
  const [showPalette, setShowPalette] = useState(false)
  const [paletteQuery, setPaletteQuery] = useState('')
  const [paletteIndex, setPaletteIndex] = useState(0)
  const [fontNotice, setFontNotice] = useState('')
  const [fontPreview, setFontPreview] = useState('Caveat')
  const [query, setQuery] = useState('')
  const [searchHits, setSearchHits] = useState<Array<{ pageId: string; notebookId: string; pageTitle: string }>>([])
  const [showCreate, setShowCreate] = useState(false)
  const [showPaper, setShowPaper] = useState(false)
  const [showStickers, setShowStickers] = useState(false)
  const [showPdfExportDialog, setShowPdfExportDialog] = useState(false)
  const [includeNotebookBackground, setIncludeNotebookBackground] = useState(true)
  const [trashTab, setTrashTab] = useState<'pages' | 'notebooks'>('pages')
  const [bookMenuId, setBookMenuId] = useState<string | null>(null)
  const [pageMenuId, setPageMenuId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'page' | 'notebook'; id: string; bookId?: string; title: string; finalPage?: boolean } | null>(null)
  const [replaceDeletedLastPage, setReplaceDeletedLastPage] = useState(true)
  const [draftTitle, setDraftTitle] = useState('')
  const [category, setCategory] = useState('Personal')
  const [selectedCover, setSelectedCover] = useState('cover-sage')
  const [description, setDescription] = useState('')
  const [saveState, setSaveState] = useState('All changes saved')
  const [startupEnabled, setStartupEnabled] = useState(false)
  const [storageMode, setStorageMode] = useState<'local' | 'drive' | 'both'>(() => (localStorage.getItem('inkbook.storage-mode') as 'local' | 'drive' | 'both') || 'local')
  const [googleAccount, setGoogleAccount] = useState<{ connected: boolean; email: string; name: string; picture: string; configured: boolean }>({ connected: false, email: '', name: '', picture: '', configured: false })
  const [syncStatus, setSyncStatus] = useState('Local only')
  const [syncError, setSyncError] = useState('')
  const cloudFingerprint = useRef('')
  const cloudSyncTimer = useRef<number | null>(null)
  const cloudSyncInProgress = useRef(false)
  const pendingCloudStore = useRef<InkbookStore | null>(null)
  const [dark, setDark] = useState(false)
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false)
  const [drawMode, setDrawMode] = useState(false)
  const [drawingTool, setDrawingTool] = useState<DrawingTool>('pen')
  const [strokeColor, setStrokeColor] = useState('#556f61')
  const [showPages, setShowPages] = useState(true)
  const wideRestoreRef = useRef<{ sidebarCollapsed: boolean; showPages: boolean } | null>(null)
  const preWideZoomRef = useRef<PageZoom | null>(null)
  const fullscreenFitAppliedRef = useRef(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const paperSheetRef = useRef<HTMLElement>(null)
  const paperStageRef = useRef<HTMLElement>(null)
  const writingLayoutRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const editorSelection = useRef<SavedEditorSelection | null>(null)
  const livePageId = useRef<string | null>(null)
  const isDrawing = useRef(false)
  const startPoint = useRef<{ x: number; y: number } | null>(null)
  const canvasSnapshot = useRef<ImageData | null>(null)
  const drawingHistory = useRef<string[]>([])
  const drawingRedo = useRef<string[]>([])

  useEffect(() => { void hydrate() }, [hydrate])
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)')
    if (!media) return
    const update = () => setSystemDark(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    if (!window.inkbook) return
    let live = true
    const unsubscribe = window.inkbook.onFullscreenChanged(setNativeFullscreen)
    void window.inkbook.isFullscreen().then(value => { if (live) setNativeFullscreen(value) }).catch(() => { if (live) setNativeFullscreen(false) })
    return () => { live = false; unsubscribe() }
  }, [])
  useEffect(() => { if (window.inkbook) void window.inkbook.getStartupPreference().then(setStartupEnabled).catch(() => setStartupEnabled(false)) }, [])
  useEffect(() => { if (window.inkbook) void window.inkbook.googleStatus().then(setGoogleAccount).catch(() => undefined) }, [])
  useEffect(() => {
    const retry = () => {
      if (storageMode !== 'local' && googleAccount.connected && window.inkbook) {
        const state = useBook.getState()
        void syncLibraryNow({ notebooks: state.notebooks, activeNotebookId: state.activeNotebookId, folders: state.folders ?? [] })
      }
    }
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [storageMode, googleAccount.connected])
  useEffect(() => {
    if (!hydrated || !window.inkbook) return
    setSaveState('Saving…')
    const timer = window.setTimeout(() => {
      const state = useBook.getState()
      const data = { notebooks: state.notebooks, activeNotebookId: state.activeNotebookId, folders: state.folders ?? [] }
      void window.inkbook!.save(data).then(() => {
        setSaveState('All changes saved')
        const fingerprint = JSON.stringify(data)
        if (storageMode !== 'local' && googleAccount.connected && fingerprint !== cloudFingerprint.current) {
          const latest = useBook.getState()
          const latestData = { notebooks: latest.notebooks, activeNotebookId: latest.activeNotebookId, folders: latest.folders ?? [] }
          if (fingerprint !== JSON.stringify(latestData)) return
          if (navigator.onLine) {
            if (cloudSyncTimer.current !== null) window.clearTimeout(cloudSyncTimer.current)
            setSyncStatus('Waiting to sync')
            cloudSyncTimer.current = window.setTimeout(() => { cloudFingerprint.current = fingerprint; void syncLibraryNow(data) }, 2500)
          } else setSyncStatus('Offline')
        }
      }).catch(() => setSaveState('Couldn’t save'))
    }, 450)
    return () => { window.clearTimeout(timer); if (cloudSyncTimer.current !== null) { window.clearTimeout(cloudSyncTimer.current); cloudSyncTimer.current = null } }
  }, [notebooks, folders, activeNotebookId, hydrated, storageMode, googleAccount.connected])
  useEffect(() => {
    if (!query.trim() || !window.inkbook) { setSearchHits([]); return }
    const timer = window.setTimeout(() => { void window.inkbook!.search(query).then(setSearchHits).catch(() => setSearchHits([])) }, 220)
    return () => window.clearTimeout(timer)
  }, [query])

  const active = notebooks.find(book => book.id === activeNotebookId)
  const paperAppearance = active?.paperAppearance ?? 'light'
  const darkPaper = paperAppearance === 'dark' || (paperAppearance === 'automatic' && systemDark)
  const activeFontDefaults: InkbookFontDefaults = { handwriting: 'Caveat', normal: 'Inter', heading: 'Georgia', code: 'JetBrains Mono', size: 16, color: '#414740', lineSpacing: 33, baselineOffset: 104, paragraphSpacing: 0, writingMode: 'handwriting', ...active?.fontDefaults }
  const activePages = active?.pages.filter(page => !page.deletedAt) ?? []
  const activePage = activePages.find(page => page.id === pageId) ?? activePages[0] ?? (active ? { id: '', title: 'No pages yet', content: '<p></p>', paper: 'ruled', updatedAt: '' } as InkbookPage : undefined)
  const activePageIndex = activePages.findIndex(page => page.id === activePage?.id)
  const screenPage = activePage?.size === 'Screen'
  const logicalWidth = screenPage ? Math.max(480, viewSpace.width - 44) : (activePage?.widthMm ?? 210) * 96 / 25.4
  // Screen pages fill the current writing workspace and continue below the fold for scrolling.
  const screenContentBottom = screenPage && activePage ? Array.from(new DOMParser().parseFromString(activePage.content || '', 'text/html').querySelectorAll<HTMLElement>('[data-page-text-block]')).reduce((bottom, block) => {
    const y = Number(block.dataset.y) || 0
    const width = Math.max(120, Number(block.dataset.width) || logicalWidth - 160)
    const line = Math.max(16, Number(block.dataset.lineSpacing) || activeFontDefaults.lineSpacing)
    const fontPx = (Number(block.dataset.fontSize) || activeFontDefaults.size) * 96 / 72
    const charsPerLine = Math.max(12, Math.floor(width / (fontPx * .55)))
    const estimatedLines = (block.textContent ?? '').split(/\n/).reduce((sum, paragraph) => sum + Math.max(1, Math.ceil(paragraph.length / charsPerLine)), 0)
    return Math.max(bottom, y + Math.max(Number(block.dataset.height) || 0, estimatedLines * line) + 40)
  }, 0) : 0
  const logicalHeight = screenPage ? Math.max(1200, viewSpace.height - 72, screenContentBottom + 120) : (activePage?.heightMm ?? 297) * 96 / 25.4
  const activeZoom = viewPreferences.scope === 'notebook' && active?.id ? viewPreferences.notebooks[active.id] ?? viewPreferences.global : viewPreferences.global
  const pageScale = activeZoom.mode === 'fit-width' ? Math.max(.25, Math.min(3, (viewSpace.width - 32) / logicalWidth)) : activeZoom.mode === 'fit-page' ? Math.max(.25, Math.min(3, (viewSpace.width - 32) / logicalWidth, (viewSpace.height - 76) / logicalHeight)) : Math.max(.25, Math.min(3, activeZoom.value / 100))
  const zoomPercent = Math.round(pageScale * 100)
  const wideWriting = viewPreferences.wideWriting
  const snapToGrid = viewPreferences.snapToGrid
  const pageLineStep = activePage?.paper === 'wide' ? 40 : activePage?.paper === 'narrow' ? 29 : activeFontDefaults.lineSpacing
  const pageWordCount = activePage ? (new DOMParser().parseFromString(activePage.content, 'text/html').body.textContent ?? '').trim().split(/\s+/).filter(Boolean).length : 0
  useEffect(() => { if (active && !activePages.some(page => page.id === pageId)) setPageId(activePages[0]?.id ?? null) }, [active, activePages, pageId])

  useEffect(() => {
    const stage = paperStageRef.current
    if (!stage) return
    const measure = () => setViewSpace({ width: stage.clientWidth, height: stage.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(stage)
    return () => observer.disconnect()
  }, [active?.id, activePage?.id, showPages, wideWriting])

  function updateViewPreferences(update: (current: ViewPreferences) => ViewPreferences) {
    setViewPreferences(current => {
      const next = update(current)
      try { localStorage.setItem('inkbook.page-view.v1', JSON.stringify(next)) } catch { /* Preferences remain available for this session. */ }
      return next
    })
  }
  function saveZoom(mode: ZoomMode, value = activeZoom.value) {
    const zoom: PageZoom = { mode, value: Math.max(25, Math.min(300, Number(value) || 100)) }
    updateViewPreferences(current => current.scope === 'notebook' && active?.id
      ? { ...current, notebooks: { ...current.notebooks, [active.id]: zoom } }
      : { ...current, global: zoom })
  }
  function zoomBy(direction: -1 | 1) { saveZoom('custom', Math.round(Math.max(25, Math.min(300, zoomPercent + direction * 10)) / 5) * 5) }
  function toggleWideWriting() {
    if (!wideWriting) { wideRestoreRef.current = { sidebarCollapsed, showPages }; preWideZoomRef.current = activeZoom }
    updateViewPreferences(current => ({ ...current, wideWriting: !current.wideWriting }))
    if (!wideWriting) { setSidebarCollapsed(true); setShowPages(false); saveZoom('fit-width') }
    else { setSidebarCollapsed(wideRestoreRef.current?.sidebarCollapsed ?? false); setShowPages(wideRestoreRef.current?.showPages ?? true); wideRestoreRef.current = null; if (preWideZoomRef.current) saveZoom(preWideZoomRef.current.mode, preWideZoomRef.current.value); preWideZoomRef.current = null }
  }
  useEffect(() => {
    if (nativeFullscreen && !fullscreenFitAppliedRef.current) { fullscreenFitAppliedRef.current = true; saveZoom('fit-width') }
    if (!nativeFullscreen) fullscreenFitAppliedRef.current = false
  }, [nativeFullscreen])
  async function toggleNativeFullscreen() {
    try { if (window.inkbook) setNativeFullscreen(await window.inkbook.toggleFullscreen()) }
    catch (error) { setSaveState(error instanceof Error ? `Fullscreen failed: ${error.message}` : 'Fullscreen failed') }
  }
  async function exitNativeFullscreen() {
    try { if (window.inkbook) setNativeFullscreen(await window.inkbook.exitFullscreen()) }
    catch (error) { setSaveState(error instanceof Error ? `Couldn’t exit fullscreen: ${error.message}` : 'Couldn’t exit fullscreen') }
  }

  const editor = useEditor({
    extensions: [PageTextBlock, StarterKit, FontTextStyle, Color, Highlight.configure({ multicolor: true }), UnderlineMark, ImageNode.configure({ inline: false, allowBase64: true }), Placeholder.configure({ placeholder: 'Begin anywhere…' })],
    content: activePage ? pageEditorHTML(activePage, activeFontDefaults, logicalWidth) : pageEditorHTML({ content: '<p></p>' } as InkbookPage, activeFontDefaults, logicalWidth),
    onUpdate: ({ editor: current }) => {
      if (active && activePage) updatePage(active.id, activePage.id, { content: current.getHTML(), layoutVersion: 1, legacyContent: activePage.layoutVersion ? activePage.legacyContent : activePage.content })
    },
    onTransaction: ({ transaction }) => {
      const saved = editorSelection.current
      if (saved && saved.pageId === livePageId.current) saved.bookmark = saved.bookmark.map(transaction.mapping)
    },
  }, [activePage?.id])
  useEffect(() => { livePageId.current = activePage?.id ?? null }, [activePage?.id])
  function setNotebookFontDefault(key: keyof InkbookFontDefaults, value: string | number) {
    if (!active) return
    useBook.setState(state => ({ notebooks: state.notebooks.map(book => book.id === active.id ? { ...book, fontDefaults: { handwriting: 'Caveat', normal: 'Inter', heading: 'Georgia', code: 'JetBrains Mono', size: 16, color: '#414740', lineSpacing: 33, baselineOffset: 104, paragraphSpacing: 0, writingMode: 'handwriting', ...book.fontDefaults, [key]: value } } : book) }))
  }
  function setPaperAppearance(value: InkbookNotebook['paperAppearance']) {
    if (!active) return
    useBook.setState(state => ({ notebooks: state.notebooks.map(book => book.id === active.id ? { ...book, paperAppearance: value } : book) }))
  }
  function rememberEditorSelection() {
    if (!editor) return
    editorSelection.current = { bookmark: editor.state.selection.getBookmark(), pageId }
  }
  function preserveEditorSelectionOnFocus() {
    if (editorSelection.current?.pageId !== pageId) rememberEditorSelection()
  }
  function applyTextStyle(attrs: { fontFamily?: string; fontSize?: string; color?: string }) {
    if (!editor || editor.isDestroyed) return
    const saved = editorSelection.current
    const selection = saved?.pageId === livePageId.current ? saved.bookmark.resolve(editor.state.doc) : editor.state.selection
    editor.chain().focus().setTextSelection(selection).setMark('textStyle', attrs).run()
    editorSelection.current = null
  }
  async function applyFont(family: string) {
    setFontNotice(`Loading ${family}…`)
    try {
      const faces = await window.document.fonts.load(`16px "${family}"`)
      const systemFonts = new Set(['Arial', 'Georgia', 'Times New Roman', 'Consolas'])
      if (!window.document.fonts.check(`16px "${family}"`) || (!faces.length && !systemFonts.has(family))) throw new Error('The packaged font file did not load.')
      if (livePageId.current !== editorSelection.current?.pageId && editorSelection.current) { setFontNotice('The page changed before the font finished loading.'); return }
      applyTextStyle({ fontFamily: family })
      setFontPreview(family)
      setFontNotice(`${family} loaded`)
    } catch {
      setFontNotice(`Could not load ${family}. Existing text was left unchanged.`)
    }
  }
  function insertHeading() { if (!editor) return; editor.chain().focus().toggleHeading({ level: 1 }).run(); applyTextStyle({ fontFamily: activeFontDefaults.heading }) }
  function insertCodeBlock() { if (!editor) return; editor.chain().focus().toggleCodeBlock().run(); applyTextStyle({ fontFamily: activeFontDefaults.code }) }
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && active) {
        const key = event.key.toLowerCase()
        if (key === '+' || key === '=' || key === 'add') { event.preventDefault(); zoomBy(1); return }
        if (key === '-' || key === 'subtract') { event.preventDefault(); zoomBy(-1); return }
        if (key === '0') { event.preventDefault(); saveZoom('actual', 100); return }
        if (key === 'f' && event.shiftKey) { event.preventDefault(); toggleWideWriting(); return }
      }
      if (event.key === 'F11' && active) { event.preventDefault(); void toggleNativeFullscreen(); return }
      if (event.key === 'Escape' && nativeFullscreen) { event.preventDefault(); void exitNativeFullscreen(); return }
      if (event.key === 'Escape' && wideWriting) { event.preventDefault(); toggleWideWriting(); return }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (editor) editorSelection.current = { bookmark: editor.state.selection.getBookmark(), pageId }
        setShowPalette(true); setPaletteQuery(''); setPaletteIndex(0)
      }
      if (event.key === 'Escape') { setShowCreate(false); setShowHelp(false); setShowStickers(false); setShowPalette(false) }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [editor, pageId, active?.id, zoomPercent, wideWriting, nativeFullscreen])
  useEffect(() => {
    if (!editor || !activePage || !active || activePage.layoutVersion === 1) return
    updatePage(active.id, activePage.id, { content: editor.getHTML(), layoutVersion: 1, legacyContent: activePage.content })
  }, [editor, active?.id, activePage?.id, activePage?.layoutVersion])
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    drawingHistory.current = []; drawingRedo.current = []
    const context = canvas.getContext('2d')
    if (!context) return
    context.clearRect(0, 0, canvas.width, canvas.height)
    if (activePage?.drawing) {
      const image = new window.Image()
      image.onload = () => context.drawImage(image, 0, 0, canvas.width, canvas.height)
      image.src = activePage.drawing
    }
  }, [activePage?.id, activePage?.drawing, logicalWidth, logicalHeight])

  const filteredBooks = useMemo(() => {
    const needle = query.trim().toLowerCase()
    let matching = notebooks.filter(book => {
      const folderMatches = section === 'Folders' ? Boolean(book.folderId) : !section.startsWith('Folder:') || book.folderId === section.slice(7)
      const deletedMatches = section === 'Trash' ? trashTab === 'notebooks' ? Boolean(book.deletedAt) : false : !book.deletedAt
      const sectionMatches = (section !== 'Favorites' || book.favorite) && deletedMatches
      const pageText = book.pages.map(page => `${page.title} ${new DOMParser().parseFromString(page.content, 'text/html').body.textContent ?? ''}`).join(' ')
      const searchMatches = !needle || `${book.title} ${book.category} ${book.description} ${(book.tags ?? []).join(' ')} ${pageText}`.toLowerCase().includes(needle)
      return folderMatches && sectionMatches && searchMatches
    })
    matching = [...matching].sort(sortMode === 'title' ? (a, b) => a.title.localeCompare(b.title) : (a, b) => b.updatedAt.localeCompare(a.updatedAt))
    if (section === 'Recent') matching = matching.slice(0, 8)
    return matching
  }, [notebooks, query, section, sortMode, trashTab])

  const trashedPages = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return notebooks.flatMap(book => book.deletedAt ? [] : book.pages.flatMap((page, position) => page.deletedAt && (!needle || `${page.title} ${book.title} ${new DOMParser().parseFromString(page.content, 'text/html').body.textContent ?? ''}`.toLowerCase().includes(needle)) ? [{ book, page, position }] : []))
  }, [notebooks, query])
  const trashCount = notebooks.filter(book => book.deletedAt).length + notebooks.filter(book => !book.deletedAt).reduce((count, book) => count + book.pages.filter(page => page.deletedAt).length, 0)

  function openBook(id: string) { const book = notebooks.find(item => item.id === id); if (!book || book.deletedAt) return; setActiveNotebook(id); setPageId(book.pages.find(page => !page.deletedAt)?.id ?? null) }
  function addNotebook() { const id = createNotebook(draftTitle, category); useBook.setState(state => ({ notebooks: state.notebooks.map(book => book.id === id ? { ...book, cover: selectedCover, description } : book) })); setDraftTitle(''); setDescription(''); setSelectedCover('cover-sage'); setShowCreate(false); setPageId(useBook.getState().notebooks.find(book => book.id === id)?.pages[0]?.id ?? null); setSection('Home') }
  function createFromTemplate(template: typeof templates[number]) { const id = createNotebook(template.title, template.category); const book = useBook.getState().notebooks.find(item => item.id === id); if (book?.pages[0]) updatePage(id, book.pages[0].id, { title: template.title, paper: template.paper, content: template.content }); setPageId(book?.pages[0]?.id ?? null) }
  function newPage() { if (active) setPageId(createPage(active.id)) }
  function navigatePage(direction: -1 | 1) {
    const nextIndex = activePageIndex + direction
    if (nextIndex >= 0 && nextIndex < activePages.length) setPageId(activePages[nextIndex].id)
  }
  async function importTextPage() {
    if (!active || !window.inkbook) return
    const file = await window.inkbook.importText(); if (!file) return
    const id = createPage(active.id)
    let html: string
    if (/\.md$|\.markdown$/i.test(file.extension)) { const { marked } = await import('marked'); html = DOMPurify.sanitize(await marked.parse(file.content)) }
    else html = file.content.split(/\r?\n/).map(line => line.trim() ? `<p>${escapeHtml(line)}</p>` : '<p><br></p>').join('')
    updatePage(active.id, id, { title: file.name.replace(/\.[^.]+$/, ''), content: html || '<p></p>' })
    setPageId(id)
  }
  function updatePageSize(size: string) { if (!active || !activePage) return; if (size === 'Screen') { updatePage(active.id, activePage.id, { size }); return } const base = pageSizes[size] ?? [Number(window.prompt('Page width in mm', String(activePage.widthMm ?? 210))), Number(window.prompt('Page height in mm', String(activePage.heightMm ?? 297)))]; if (!base.every(value => Number.isFinite(value) && value >= 50 && value <= 1000)) return; const [widthMm, heightMm] = activePage.orientation === 'landscape' ? [base[1], base[0]] : base; updatePage(active.id, activePage.id, { size, widthMm, heightMm }) }
  function updateOrientation(orientation: 'portrait' | 'landscape') { if (!active || !activePage || (activePage.orientation ?? 'portrait') === orientation) return; updatePage(active.id, activePage.id, { orientation, widthMm: activePage.heightMm ?? 297, heightMm: activePage.widthMm ?? 210 }) }
  function duplicateCurrentPage() { if (active && activePage?.id) setPageId(duplicatePage(active.id, activePage.id)) }
  function renamePage(page: InkbookPage) {
    if (!active) return
    const title = window.prompt('Rename page', page.title)
    if (title?.trim()) updatePage(active.id, page.id, { title: title.trim() })
  }
  function deleteCurrentPage() {
    if (!active || !activePage?.id) return
    setReplaceDeletedLastPage(activePages.length === 1)
    setDeleteTarget({ kind: 'page', id: activePage.id, bookId: active.id, title: activePage.title || `Page ${activePageIndex + 1}`, finalPage: activePages.length === 1 })
  }
  function confirmDeleteTarget() {
    if (!deleteTarget) return
    if (deleteTarget.kind === 'page' && deleteTarget.bookId) {
      const index = activePages.findIndex(page => page.id === deleteTarget.id)
      trashPage(deleteTarget.bookId, deleteTarget.id)
      const next = activePages.filter(page => page.id !== deleteTarget.id)
      const replacementId = next.length === 0 && replaceDeletedLastPage ? createPage(deleteTarget.bookId) : null
      setPageId(replacementId ?? next[Math.max(0, index - 1)]?.id ?? null)
    } else {
      removeNotebook(deleteTarget.id)
      setSection('Home')
    }
    setDeleteTarget(null)
  }
  function permanentlyDeletePage(bookId: string, pageIdToDelete: string, title: string) {
    if (!window.confirm(`Permanently delete “${title}”? This cannot be undone.`)) return
    purgePage(bookId, pageIdToDelete)
  }
  function permanentlyDeleteNotebook(bookId: string, title: string) {
    if (!window.confirm(`Permanently delete “${title}” and all its pages? This cannot be undone.`)) return
    purgeNotebook(bookId)
  }
  function emptyTrashNow() {
    if (!trashCount || !window.confirm(`Permanently delete ${trashCount} item${trashCount === 1 ? '' : 's'} from Recently Deleted? This cannot be undone.`)) return
    emptyTrash()
  }
  async function insertImage() { if (!editor) return; const src = window.inkbook ? await window.inkbook.importImage() : await chooseLocalImage(); if (src) editor.chain().focus().setImage({ src, alt: 'Inserted image' }).run() }
  async function insertPdf() {
    if (!active) return
    const dataUrl = await window.inkbook?.importPdf()
    if (!dataUrl) return
    try {
      setSaveState('Importing PDF…')
      const pdfjs = await import('pdfjs-dist')
      pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
      const binary = atob(dataUrl.slice(dataUrl.indexOf(',') + 1))
      const bytes = Uint8Array.from(binary, character => character.charCodeAt(0))
      const document = await pdfjs.getDocument({ data: bytes }).promise
      if (document.numPages > 80 && !window.confirm(`This document has ${document.numPages} pages. Import its first 80 pages?`)) { await document.destroy(); return }
      const imported: InkbookPage[] = []
      const total = Math.min(document.numPages, 80)
      for (let number = 1; number <= total; number++) {
        const pdfPage = await document.getPage(number)
        const original = pdfPage.getViewport({ scale: 1 })
        const scale = Math.min(1.5, 1300 / Math.max(original.width, original.height))
        const viewport = pdfPage.getViewport({ scale })
        const canvas = window.document.createElement('canvas')
        canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height)
        await pdfPage.render({ canvasContext: canvas.getContext('2d')!, viewport }).promise
        const image = canvas.toDataURL('image/webp', 0.84)
        imported.push({ id: crypto.randomUUID(), title: `PDF page ${number}`, content: `<p><img src="${image}" alt="Imported PDF page ${number}"></p><p></p>`, paper: 'blank', updatedAt: new Date().toISOString() })
        pdfPage.cleanup()
        canvas.width = 0; canvas.height = 0
      }
      const firstId = imported[0]?.id
      useBook.setState(state => ({ notebooks: state.notebooks.map(book => book.id === active.id ? { ...book, pages: [...book.pages, ...imported], updatedAt: new Date().toISOString() } : book) }))
      if (firstId) setPageId(firstId)
      await document.destroy()
    } catch (error) { window.alert(`Couldn’t import this PDF. ${error instanceof Error ? error.message : ''}`) }
    finally { setSaveState('All changes saved') }
  }
  function chooseLocalImage(): Promise<string | null> { return new Promise(resolve => { const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/png,image/jpeg,image/webp,image/gif'; input.onchange = () => { const file = input.files?.[0]; if (!file || file.size > 20_000_000) return resolve(null); const reader = new FileReader(); reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null); reader.onerror = () => resolve(null); reader.readAsDataURL(file) }; input.click() }) }
  function exportPage(page: InkbookPage | undefined = activePage) {
    if (!page) return
    const doc = new DOMParser().parseFromString(DOMPurify.sanitize(page.content), 'text/html')
    const convert = (node: Node): string => {
      if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? ''
      if (!(node instanceof HTMLElement)) return ''
      const children = Array.from(node.childNodes).map(convert).join('')
      switch (node.tagName) {
        case 'H1': return `# ${children.trim()}\n\n`
        case 'H2': return `## ${children.trim()}\n\n`
        case 'H3': return `### ${children.trim()}\n\n`
        case 'P': return `${children.trim()}\n\n`
        case 'BR': return '  \n'
        case 'STRONG': case 'B': return `**${children}**`
        case 'EM': case 'I': return `*${children}*`
        case 'S': case 'DEL': return `~~${children}~~`
        case 'CODE': return `\`${children}\``
        case 'PRE': return `\`\`\`\n${node.textContent}\n\`\`\`\n\n`
        case 'BLOCKQUOTE': return `${children.trim().split('\n').map(line => line ? `> ${line}` : '').join('\n')}\n\n`
        case 'UL': return `${Array.from(node.children).map(item => `- ${Array.from(item.childNodes).map(convert).join('').trim()}`).join('\n')}\n\n`
        case 'OL': return `${Array.from(node.children).map((item, index) => `${index + 1}. ${Array.from(item.childNodes).map(convert).join('').trim()}`).join('\n')}\n\n`
        case 'IMG': return `![${node.getAttribute('alt') ?? ''}](${node.getAttribute('src') ?? ''})`
        case 'A': return `[${children}](${node.getAttribute('href') ?? ''})`
        default: return children
      }
    }
    const text = Array.from(doc.body.childNodes).map(convert).join('').replace(/\n{3,}/g, '\n\n').trim()
    const drawing = page.drawing ? `\n\n![Page drawing](${page.drawing})` : ''
    const markdown = `# ${page.title}\n\n${text}${drawing}\n`
    if (window.inkbook) void window.inkbook.exportMarkdown(`${page.title.replace(/[^\w -]/g, '').trim() || 'InkBook page'}.md`, markdown)
    else { const blob = new Blob([markdown], { type: 'text/markdown' }); const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = 'inkbook-page.md'; link.click(); URL.revokeObjectURL(link.href) }
  }
  function exportPlainText() { if (!activePage) return; const text = new DOMParser().parseFromString(DOMPurify.sanitize(activePage.content), 'text/html').body.innerText; const output = `${activePage.title}\n\n${text}\n`; if (window.inkbook) void window.inkbook.exportText(`${activePage.title.replace(/[^\w -]/g, '').trim() || 'InkBook page'}.txt`, output); else { const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([output], { type: 'text/plain' })); link.download = 'inkbook-page.txt'; link.click(); URL.revokeObjectURL(link.href) } }
  function exportNotebookPdf() {
    if (!active || !window.inkbook) return
    setIncludeNotebookBackground(true)
    setShowPdfExportDialog(true)
  }
  async function confirmPdfExport() {
    if (!active || !window.inkbook) return
    const pages = activePages.map(page => ({ id: page.id, title: page.title, paper: page.paper, widthMm: page.widthMm ?? 210, heightMm: page.heightMm ?? 297, drawing: page.drawing, lineSpacing: page.paper === 'wide' ? 40 : page.paper === 'narrow' ? 29 : activeFontDefaults.lineSpacing, firstLine: activeFontDefaults.baselineOffset, content: DOMPurify.sanitize(page.content) }))
    const request: PdfExportRequest = { pages, includeNotebookBackground, paperAppearance: darkPaper ? 'dark' : 'light' }
    const editorPage = document.querySelector<HTMLElement>('.paper-sheet')
    const editorSvg = editorPage?.querySelector<SVGSVGElement>('.paper-background-svg')
    const editorCanvas = editorPage?.querySelector<HTMLCanvasElement>('.drawing-canvas')
    console.info('[InkBook PDF export] editor page DOM', {
      notebookId: active.id,
      notebookPaperAppearance: paperAppearance,
      backgroundColor: darkPaper && includeNotebookBackground ? '#252629' : '#fffefa',
      activePaper: activePage?.paper,
      editorPage: editorPage ? { className: editorPage.className, width: editorPage.getBoundingClientRect().width, height: editorPage.getBoundingClientRect().height, backgroundColor: getComputedStyle(editorPage).backgroundColor, paperSvg: editorSvg?.outerHTML ?? null } : null,
      drawingCanvas: editorCanvas ? { width: editorCanvas.width, height: editorCanvas.height } : null,
      includeNotebookBackground,
      pages: pages.map(page => ({ id: page.id, paper: page.paper, backgroundColor: darkPaper && includeNotebookBackground ? '#252629' : '#fffefa', lineSpacing: page.lineSpacing, firstLine: page.firstLine, widthMm: page.widthMm, heightMm: page.heightMm, hasDrawing: Boolean(page.drawing), contentLength: page.content.length })),
    })
    setShowPdfExportDialog(false)
    await window.inkbook.exportPdf(`${active.title}.pdf`, request)
  }
  async function backup() { await window.inkbook?.exportBackup() }
  async function syncLibraryNow(store: InkbookStore) {
    if (!window.inkbook || !googleAccount.connected) { setSyncStatus('Connect Google Drive'); return }
    if (cloudSyncTimer.current !== null) { window.clearTimeout(cloudSyncTimer.current); cloudSyncTimer.current = null }
    if (cloudSyncInProgress.current) { pendingCloudStore.current = store; return }
    cloudSyncInProgress.current = true
    setSyncStatus(navigator.onLine ? 'Syncing' : 'Offline')
    setSyncError('')
    try {
      const result = await window.inkbook.syncGoogle(store)
      if (result.store) {
        cloudFingerprint.current = JSON.stringify(result.store)
        replaceStore(result.store)
      }
      if (result.status === 'synced') setSyncStatus('Synced')
      else if (result.status === 'conflict') setSyncStatus('Conflict copy saved')
      else if (result.status === 'offline') setSyncStatus('Offline')
      else { setSyncStatus('Sync failed'); setSyncError(result.message ?? 'Google Drive sync failed.') }
      if (result.message && result.status !== 'failed') setSyncError(result.message)
    } catch (error) { setSyncStatus(navigator.onLine ? 'Sync failed' : 'Offline'); setSyncError(error instanceof Error ? error.message : 'Google Drive sync failed.') }
    finally {
      cloudSyncInProgress.current = false
      const queued = pendingCloudStore.current
      pendingCloudStore.current = null
      if (queued && JSON.stringify(queued) !== cloudFingerprint.current) window.setTimeout(() => void syncLibraryNow(queued), 0)
    }
  }
  async function toggleStartup() { const enabled = await window.inkbook?.setStartupPreference(!startupEnabled); if (typeof enabled === 'boolean') setStartupEnabled(enabled) }
  async function restoreBackup() { const imported = await window.inkbook?.importBackup(); if (imported && window.confirm('Replace this device’s notebooks with the selected backup? Export a backup first if you want to preserve the current library.')) { const cleaned: InkbookStore = { ...imported, notebooks: imported.notebooks.map(book => ({ ...book, pages: book.pages.map(page => ({ ...page, content: DOMPurify.sanitize(page.content || '<p></p>') })) })) }; const restored = await window.inkbook?.restoreBackup(cleaned); if (restored) { const firstBook = restored.notebooks.find(book => !book.deletedAt); replaceStore({ ...restored, activeNotebookId: firstBook?.id ?? null }); setPageId(firstBook?.pages[0]?.id ?? null) } } }
  function escapeHtml(value: string) { return value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!) }
  function findReplace() {
    if (!activePage || !editor) return
    const find = window.prompt('Find text on this page'); if (!find) return
    const replacement = window.prompt(`Replace “${find}” with`); if (replacement === null) return
    const parsed = new DOMParser().parseFromString(DOMPurify.sanitize(activePage.content), 'text/html')
    const walker = parsed.createTreeWalker(parsed.body, NodeFilter.SHOW_TEXT)
    const nodes: Text[] = []; while (walker.nextNode()) nodes.push(walker.currentNode as Text)
    let count = 0
    for (const node of nodes) { const value = node.data; const regex = new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'); node.data = value.replace(regex, () => { count++; return replacement }) }
    if (count) editor.commands.setContent(DOMPurify.sanitize(parsed.body.innerHTML))
    window.alert(count ? `Replaced ${count} ${count === 1 ? 'match' : 'matches'}.` : 'No matches on this page.')
  }
  function pointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    isDrawing.current = true; event.currentTarget.setPointerCapture(event.pointerId)
    const ctx = event.currentTarget.getContext('2d'); if (!ctx) return
    const rect = event.currentTarget.getBoundingClientRect()
    const point = { x: (event.clientX - rect.left) * event.currentTarget.width / rect.width, y: (event.clientY - rect.top) * event.currentTarget.height / rect.height }
    startPoint.current = point; canvasSnapshot.current = ctx.getImageData(0, 0, event.currentTarget.width, event.currentTarget.height)
    drawingHistory.current.push(event.currentTarget.toDataURL('image/png')); if (drawingHistory.current.length > 40) drawingHistory.current.shift(); drawingRedo.current = []
    ctx.beginPath(); ctx.moveTo(point.x, point.y); ctx.strokeStyle = strokeColor; ctx.lineWidth = drawingTool === 'eraser' ? 18 : drawingTool === 'highlighter' ? 14 : 2.5 + event.pressure * 2.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha = drawingTool === 'highlighter' ? .3 : 1; ctx.globalCompositeOperation = drawingTool === 'eraser' ? 'destination-out' : 'source-over'
  }
  function pointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!isDrawing.current) return
    const canvas = event.currentTarget; const ctx = canvas.getContext('2d'); const start = startPoint.current; if (!ctx || !start) return
    const rect = canvas.getBoundingClientRect(); const end = { x: (event.clientX - rect.left) * canvas.width / rect.width, y: (event.clientY - rect.top) * canvas.height / rect.height }
    if (['line', 'rectangle', 'ellipse', 'arrow'].includes(drawingTool) && canvasSnapshot.current) {
      ctx.putImageData(canvasSnapshot.current, 0, 0); ctx.beginPath(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1
      if (drawingTool === 'line') { ctx.moveTo(start.x, start.y); ctx.lineTo(end.x, end.y); ctx.stroke() }
      if (drawingTool === 'rectangle') ctx.strokeRect(start.x, start.y, end.x - start.x, end.y - start.y)
      if (drawingTool === 'ellipse') { ctx.ellipse((start.x + end.x) / 2, (start.y + end.y) / 2, Math.abs(end.x - start.x) / 2, Math.abs(end.y - start.y) / 2, 0, 0, Math.PI * 2); ctx.stroke() }
      if (drawingTool === 'arrow') { const angle = Math.atan2(end.y - start.y, end.x - start.x); ctx.moveTo(start.x, start.y); ctx.lineTo(end.x, end.y); ctx.lineTo(end.x - 13 * Math.cos(angle - Math.PI / 6), end.y - 13 * Math.sin(angle - Math.PI / 6)); ctx.moveTo(end.x, end.y); ctx.lineTo(end.x - 13 * Math.cos(angle + Math.PI / 6), end.y - 13 * Math.sin(angle + Math.PI / 6)); ctx.stroke() }
    } else { ctx.lineTo(end.x, end.y); ctx.stroke() }
  }
  function pointerUp() { isDrawing.current = false; if (canvasRef.current) { const ctx = canvasRef.current.getContext('2d'); if (ctx) { ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over' } } if (active && activePage && canvasRef.current) updatePage(active.id, activePage.id, { drawing: canvasRef.current.toDataURL('image/png') }) }
  function restoreDrawing(data: string, pageIdToUpdate: string) { const canvas = canvasRef.current; const ctx = canvas?.getContext('2d'); if (!canvas || !ctx || !active) return; const image = new window.Image(); image.onload = () => { ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(image, 0, 0, canvas.width, canvas.height); updatePage(active.id, pageIdToUpdate, { drawing: canvas.toDataURL('image/png') }) }; image.src = data }
  function undoAction() { if (drawMode && canvasRef.current && drawingHistory.current.length) { const canvas = canvasRef.current; drawingRedo.current.push(canvas.toDataURL('image/png')); restoreDrawing(drawingHistory.current.pop()!, activePage?.id ?? '') } else editor?.chain().focus().undo().run() }
  function redoAction() { if (drawMode && drawingRedo.current.length && canvasRef.current && activePage) { const canvas = canvasRef.current; drawingHistory.current.push(canvas.toDataURL('image/png')); restoreDrawing(drawingRedo.current.pop()!, activePage.id) } else editor?.chain().focus().redo().run() }
  function clearDrawing() { const canvas = canvasRef.current; const context = canvas?.getContext('2d'); if (!canvas || !context || !active || !activePage) return; drawingHistory.current.push(canvas.toDataURL('image/png')); context.clearRect(0, 0, canvas.width, canvas.height); updatePage(active.id, activePage.id, { drawing: canvas.toDataURL('image/png') }) }
  function resizeSelectedImage(direction: 'smaller' | 'larger' | 'rotate') { if (!editor?.isActive('image')) return; const attrs = editor.getAttributes('image'); const width = Number(String(attrs.width ?? '70').replace('%', '')) || 70; editor.chain().focus().updateAttributes('image', direction === 'rotate' ? { rotation: (Number(attrs.rotation) + 90) % 360 } : { width: `${Math.max(20, Math.min(100, width + (direction === 'larger' ? 10 : -10)))}%` }).run() }
  function addSticker(glyph: string, label: string) { if (!editor) return; const canvas = window.document.createElement('canvas'); canvas.width = 180; canvas.height = 180; const context = canvas.getContext('2d'); if (!context) return; context.textAlign = 'center'; context.textBaseline = 'middle'; context.font = '128px "Segoe UI Emoji", "Apple Color Emoji", sans-serif'; context.fillText(glyph, 90, 90); editor.chain().focus().setImage({ src: canvas.toDataURL('image/png'), alt: `${label} sticker`, width: '18%' } as { src: string; alt: string }).run(); setShowStickers(false) }

  function createFromBuilder(document: NoteFile) {
    const id = createNotebook(document.title, 'Study')
    const current = useBook.getState().notebooks.find(book => book.id === id)
    const pages = document.pages.map((page, pageIndex) => {
      const content = page.blocks.map(block => {
        const text = escapeHtml(block.text ?? '')
        if (block.type === 'heading') { const level = Math.max(1, Math.min(3, block.level ?? 2)); return `<h${level}>${text}</h${level}>` }
        if (block.type === 'paragraph') return `<p>${text}</p>`
        if (block.type === 'quote') return `<blockquote><p>${text}</p></blockquote>`
        if (block.type === 'code') return `<pre><code>${text}</code></pre>`
        if (block.type === 'divider') return '<hr>'
        const tag = block.type === 'numbered_list' ? 'ol' : 'ul'
        return `<${tag}>${(block.items ?? []).map(item => `<li><p>${escapeHtml(item)}</p></li>`).join('')}</${tag}>`
      }).join('') || '<p></p>'
      return { id: crypto.randomUUID(), title: page.title || `Page ${pageIndex + 1}`, paper: papers.some(paper => paper.id === page.paper) ? page.paper! : 'ruled', content: DOMPurify.sanitize(content), updatedAt: new Date().toISOString() } as InkbookPage
    })
    useBook.setState(state => ({ notebooks: state.notebooks.map(book => book.id === id ? { ...book, description: document.description ?? '', cover: coverNames[document.cover ?? ''] ? document.cover! : book.cover, pages } : book) }))
    setActiveNotebook(id); setPageId(pages[0]?.id ?? current?.pages[0]?.id ?? null); setSection('Home')
  }

  const commands = [
    { title: 'Select handwriting font', category: 'Writing', keywords: 'font handwriting typography', run: () => { setShowPalette(false); document.querySelector<HTMLSelectElement>('[aria-label="Handwriting font"]')?.focus() } },
    { title: 'Select normal font', category: 'Writing', keywords: 'font normal typography', run: () => { setShowPalette(false); document.querySelector<HTMLSelectElement>('[aria-label="Normal font"]')?.focus() } },
    { title: 'Insert code block', category: 'Writing', keywords: 'code programming', run: () => { insertCodeBlock(); setShowPalette(false) } },
    { title: 'Insert heading', category: 'Writing', keywords: 'heading title', run: () => { insertHeading(); setShowPalette(false) } },
    { title: 'Insert image', category: 'Images', keywords: 'image picture photo', run: () => { setShowPalette(false); void insertImage() } },
    { title: 'Select pen', category: 'Drawing', keywords: 'pen draw handwriting', run: () => { setDrawMode(true); setDrawingTool('pen'); setShowPalette(false) } },
    { title: 'Select highlighter', category: 'Drawing', keywords: 'highlight draw', run: () => { setDrawMode(true); setDrawingTool('highlighter'); setShowPalette(false) } },
    { title: 'Change paper template', category: 'Pages', keywords: 'paper template style', run: () => { setShowPaper(true); setShowPalette(false) } },
    { title: 'Add page', category: 'Pages', keywords: 'new page', run: () => { newPage(); setShowPalette(false) } },
    { title: 'Duplicate page', category: 'Pages', keywords: 'copy page', run: () => { duplicateCurrentPage(); setShowPalette(false) } },
    { title: 'Create notebook', category: 'Notebook', keywords: 'new notebook', run: () => { setShowCreate(true); setShowPalette(false) } },
    { title: 'Create desktop sticky note', category: 'Desktop', keywords: 'sticky note widget', run: () => { void window.inkbook?.createStickyNote(); setShowPalette(false) } },
    { title: 'Open Help & How to Use', category: 'Application', keywords: 'help guide manual tutorial', run: () => { setActiveNotebook(null); setSection('Help & How to Use'); setShowPalette(false) } },
    { title: 'Open Note Builder', category: 'Notebook', keywords: 'python script generate notes builder', run: () => { setActiveNotebook(null); setSection('Note Builder'); setShowPalette(false) } },
    { title: 'Export notebook as PDF', category: 'Export', keywords: 'pdf export', run: () => { void exportNotebookPdf(); setShowPalette(false) } },
    { title: dark ? 'Switch to light appearance' : 'Switch to dark appearance', category: 'Application', keywords: 'theme dark light settings', run: () => { setDark(!dark); setShowPalette(false) } },
  ]
  const paletteResults = commands.filter(command => `${command.title} ${command.category} ${command.keywords}`.toLowerCase().includes(paletteQuery.toLowerCase())).slice(0, 10)
  useEffect(() => {
    if (!showPalette) return
    const handlePaletteKeys = (event: KeyboardEvent) => {
      if (event.key === 'ArrowDown') { event.preventDefault(); setPaletteIndex(index => (index + 1) % Math.max(1, paletteResults.length)) }
      else if (event.key === 'ArrowUp') { event.preventDefault(); setPaletteIndex(index => (index - 1 + Math.max(1, paletteResults.length)) % Math.max(1, paletteResults.length)) }
      else if (event.key === 'Enter') { event.preventDefault(); paletteResults[paletteIndex]?.run() }
    }
    window.addEventListener('keydown', handlePaletteKeys)
    return () => window.removeEventListener('keydown', handlePaletteKeys)
  }, [showPalette, paletteResults, paletteIndex])

  return <div className={`app-shell ${dark ? 'theme-dark' : ''} ${sidebarCollapsed ? 'sidebar-collapsed' : ''} ${active && (wideWriting || nativeFullscreen) ? 'writing-wide' : ''} ${wideWriting ? 'focus-mode-active' : ''} ${nativeFullscreen ? 'native-fullscreen' : ''}`}>
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><BookOpen size={19} strokeWidth={1.8} /></div><span>inkbook</span><button className="icon-button sidebar-menu" aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setSidebarCollapsed(!sidebarCollapsed)}><Menu size={17}/></button></div>
      <div className="workspace-label">YOUR SPACE</div>
      <nav className="primary-nav">
        {[['Home', Home], ['My notebooks', BookOpen], ['All notes', FileText], ['Favorites', Heart], ['Recent', Clock3], ['Folders', Folder], ['Templates', Sparkles], ['Desktop notes', StickyNoteIcon], ['Trash', Trash2]].map(([label, Icon]) => <button key={label as string} onClick={() => { if (label === 'Desktop notes') { if (window.inkbook) void window.inkbook.createStickyNote(); else window.alert('Desktop notes are available in the Windows app.') } else { setSection(label as string); setActiveNotebook(null) } }} className={`nav-item ${section === label ? 'selected' : ''}`}><Icon size={17}/><span>{label as string}</span>{label === 'My notebooks' && <span className="nav-count">{notebooks.filter(book => !book.deletedAt).length}</span>}{label === 'Trash' && <span className="nav-count">{trashCount}</span>}</button>)}
        <button className={`nav-item ${section === 'Note Builder' ? 'selected' : ''}`} onClick={() => { setSection('Note Builder'); setActiveNotebook(null) }}><Code2 size={17}/><span>Note Builder</span></button>
        <button className={`nav-item ${section === 'Help & How to Use' ? 'selected' : ''}`} onClick={() => { setSection('Help & How to Use'); setActiveNotebook(null) }}><CircleHelp size={17}/><span>Help & How to Use</span></button>
        <button className={`nav-item ${section === 'Settings' ? 'selected' : ''}`} onClick={() => { setSection('Settings'); setActiveNotebook(null) }}><Settings2 size={17}/><span>Settings</span></button>
      </nav>
      <div className="sidebar-rule"/>
      {folders.length > 0 && <div className="folder-shortcuts">{folders.map(folder => <button key={folder.id} className={`mini-book ${section === `Folder:${folder.id}` ? 'mini-active' : ''}`} onClick={() => { setSection(`Folder:${folder.id}`); setActiveNotebook(null) }}><Folder size={14}/><span>{folder.name}</span></button>)}</div>}
      <button className="new-notebook-link" onClick={() => { const name = window.prompt('Name this folder'); if (name?.trim()) createFolder(name) }}><FolderPlus size={15}/> New folder</button>
      <div className="section-heading"><span>NOTEBOOKS</span><button className="tiny-icon" aria-label="Create notebook" onClick={() => setShowCreate(true)}><Plus size={16}/></button></div>
      <div className="mini-books">{notebooks.filter(book => !book.deletedAt).slice(0, 6).map(book => <button key={book.id} className={`mini-book ${activeNotebookId === book.id ? 'mini-active' : ''}`} onClick={() => openBook(book.id)}><span className={`mini-cover ${book.cover}`}/><span>{book.title}</span></button>)}</div>
      <button className="new-notebook-link" onClick={() => setShowCreate(true)}><Plus size={15}/> New notebook</button>
      <div className="sidebar-spacer"/>
      <div className="sidebar-footer"><div className="sync-state"><span className="sync-dot"/><span>{!window.inkbook ? 'Preview mode' : storageMode === 'local' ? 'Saved on this device' : syncStatus}</span></div><button className="nav-item" onClick={() => setDark(!dark)}><Settings2 size={17}/><span>{dark ? 'Light appearance' : 'Dark appearance'}</span></button><button className="startup-toggle" onClick={() => void toggleStartup()} disabled={!window.inkbook}><span className={`toggle-box ${startupEnabled ? 'toggle-on' : ''}`}>{startupEnabled && <Check size={12}/>}</span><span>Start with Windows</span></button><div className="storage-actions"><button onClick={backup}><FileArchive size={14}/> Back up</button><button onClick={restoreBackup}><ArchiveRestore size={14}/> Restore</button></div><div className="profile"><div className="avatar">A</div><div><strong>Your workspace</strong><small>Personal library</small></div><MoreHorizontal size={18}/></div></div>
    </aside>

    <main className="main-area">
      <header className="topbar"><div className="breadcrumb"><span>{section.startsWith('Folder:') ? folders.find(folder => folder.id === section.slice(7))?.name ?? 'Folder' : section}</span>{active && <><ChevronRight size={14}/><strong>{active.title}</strong></>}</div><div className="topbar-actions"><label className="search-box"><Search size={16}/><input ref={searchRef} aria-label="Search notebooks and page content" placeholder="Search your notes" value={query} onChange={event => { setQuery(event.target.value); setSection(current => current === 'Trash' ? 'Trash' : event.target.value ? 'Search' : 'Home') }}/><kbd>⌘ K</kbd></label><button className="help-button" aria-label="Help" onClick={() => setShowHelp(true)}><CircleHelp size={18}/></button><div className="top-avatar">A</div></div></header>

      {active && activePage ? <div className="editor-view">
        <div className="editor-toolbar"><button className="back-button" onClick={() => setActiveNotebook(null)}><ChevronLeft size={16}/> Library</button><div className="toolbar-divider"/><span className="editor-book-label"><span className={`mini-cover ${active.cover}`}/>{active.title}</span><div className="toolbar-spacer"/><span className="save-label"><Check size={14}/>{saveState}</span><button type="button" className="tool-button" aria-label={darkPaper ? 'Switch to light paper' : 'Switch to dark paper'} title={darkPaper ? 'Switch to light paper' : 'Switch to dark paper'} onMouseDown={event => { event.preventDefault(); rememberEditorSelection() }} onClick={() => setPaperAppearance(darkPaper ? 'light' : 'dark')}>{darkPaper ? <Sun size={16}/> : <Moon size={16}/>}</button><button type="button" className="tool-button fullscreen-toggle" aria-label={nativeFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"} title={nativeFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"} aria-pressed={nativeFullscreen} onClick={() => void toggleNativeFullscreen()}>{nativeFullscreen ? <Minimize2 size={16}/> : <Maximize2 size={16}/>}</button><div className="toolbar-divider"/><button className="tool-button" title="Undo" onClick={undoAction}><span>↶</span></button><button className="tool-button" title="Redo" onClick={redoAction}><span>↷</span></button><div className="toolbar-divider"/><button className="tool-button" title="Heading" onMouseDown={event => { event.preventDefault(); rememberEditorSelection() }} onClick={insertHeading}><Heading1 size={16}/></button><select className="typography-select" aria-label="Handwriting font" title="Handwriting fonts" defaultValue="" onPointerDown={rememberEditorSelection} onFocus={preserveEditorSelectionOnFocus} onChange={event => { if (event.target.value) void applyFont(event.target.value === "default" ? activeFontDefaults.handwriting : event.target.value); event.target.value = "" }}><option value="default">Default · {activeFontDefaults.handwriting}</option><option value="">Handwriting…</option>{handwritingFonts.map(font => <option key={font} value={font}>{font}</option>)}</select><select className="typography-select" aria-label="Normal font" title="Normal fonts" defaultValue="" onPointerDown={rememberEditorSelection} onFocus={preserveEditorSelectionOnFocus} onChange={event => { if (event.target.value) void applyFont(event.target.value === "default" ? activeFontDefaults.normal : event.target.value); event.target.value = "" }}><option value="default">Default · {activeFontDefaults.normal}</option><option value="">Normal…</option>{normalFonts.map(font => <option key={font} value={font}>{font}</option>)}</select><select className="typography-size" aria-label="Font size" title="Font size" defaultValue="" onPointerDown={rememberEditorSelection} onFocus={preserveEditorSelectionOnFocus} onChange={event => { if (event.target.value === "custom") { const size = Number(window.prompt("Font size in points", "16")); if (Number.isFinite(size) && size >= 6 && size <= 200) applyTextStyle({ fontSize: `${size}pt` }) } else if (event.target.value) applyTextStyle({ fontSize: `${event.target.value}pt` }); event.target.value = "" }}><option value="">Size</option>{[8,10,12,14,16,18,20,24,28,32,36,48,64].map(size => <option key={size} value={size}>{size}</option>)}<option value="custom">Custom…</option></select><input className="font-color" type="color" aria-label="Text color" title="Text color" defaultValue="#333333" onPointerDown={rememberEditorSelection} onFocus={preserveEditorSelectionOnFocus} onChange={event => applyTextStyle({ color: event.target.value })}/><span className="font-live-preview" style={{ fontFamily: `"${fontPreview}"` }} title="Live sample in the loaded font">Aa</span><span className="font-load-status" aria-live="polite">{fontNotice}</span><button className={`tool-button ${editor?.isActive("bold") ? "tool-active" : ""}`} title="Bold" onMouseDown={event => { event.preventDefault(); rememberEditorSelection() }} onClick={() => { editor?.chain().focus().toggleBold().run(); editorSelection.current = null }}><Bold size={16}/></button><button className={`tool-button ${editor?.isActive("italic") ? "tool-active" : ""}`} title="Italic" onMouseDown={event => { event.preventDefault(); rememberEditorSelection() }} onClick={() => { editor?.chain().focus().toggleItalic().run(); editorSelection.current = null }}><Italic size={16}/></button><button className={`tool-button ${editor?.isActive("strike") ? "tool-active" : ""}`} title="Strikethrough" onMouseDown={event => { event.preventDefault(); rememberEditorSelection() }} onClick={() => { editor?.chain().focus().toggleStrike().run(); editorSelection.current = null }}><Strikethrough size={16}/></button><button className={`tool-button ${editor?.isActive('underline') ? 'tool-active' : ''}`} title="Underline" aria-label="Underline" onMouseDown={event => { event.preventDefault(); rememberEditorSelection() }} onClick={() => { editor?.chain().focus().toggleMark('underline').run(); editorSelection.current = null }}><UnderlineIcon size={16}/></button><button className={`tool-button ${editor?.isActive('highlight') ? 'tool-active' : ''}`} title="Highlight" onMouseDown={event => { event.preventDefault(); rememberEditorSelection() }} onClick={() => { editor?.chain().focus().toggleHighlight().run(); editorSelection.current = null }}><Highlighter size={16}/></button><button className="tool-button" title="Delete selected text" aria-label="Delete selected text" onMouseDown={event => { event.preventDefault(); rememberEditorSelection() }} onClick={() => { editor?.chain().focus().deleteSelection().run(); editorSelection.current = null }}><Trash2 size={15}/></button><button className="tool-button" title="Bullet list" onMouseDown={event => { event.preventDefault(); rememberEditorSelection() }} onClick={() => editor?.chain().focus().toggleBulletList().run()}><List size={17}/></button><button className={`tool-button ${editor?.isActive("orderedList") ? "tool-active" : ""}`} title="Numbered list" onClick={() => editor?.chain().focus().toggleOrderedList().run()}><ListOrdered size={17}/></button><button className="tool-button" title="Quote" onClick={() => editor?.chain().focus().toggleBlockquote().run()}><Quote size={16}/></button><button className="tool-button" title="Code block" onClick={insertCodeBlock}><Code2 size={16}/></button><button className="tool-button" title="Find and replace on this page" onClick={findReplace}><Search size={16}/></button><button className={`tool-button ${drawMode ? 'tool-active' : ''}`} title="Drawing tools" onClick={() => setDrawMode(!drawMode)}><PenLine size={16}/></button><select className="drawing-tools" aria-label="Drawing tool" value={drawingTool} disabled={!drawMode} onChange={event => setDrawingTool(event.target.value as DrawingTool)}><option value="pen">Pen</option><option value="highlighter">Highlighter</option><option value="eraser">Eraser</option><option value="line">Line</option><option value="rectangle">Rectangle</option><option value="ellipse">Ellipse</option><option value="arrow">Arrow</option></select>{drawMode && <button className="tool-button" title="Clear page ink" onClick={clearDrawing}><Eraser size={15}/></button>}<input className="pen-color" type="color" aria-label="Pen color" value={strokeColor} onChange={event => setStrokeColor(event.target.value)}/><button className="tool-button" title="Insert image" onClick={() => void insertImage()}><ImagePlus size={16}/></button><button className="tool-button" title="Import TXT or Markdown" onClick={() => void importTextPage()}><FileInput size={16}/></button><div className="sticker-tool"><button className="tool-button" title="Sticker library" onClick={() => setShowStickers(!showStickers)}><Sparkles size={16}/></button>{showStickers && <div className="sticker-tray">{stickers.map(([glyph, label]) => <button key={label} title={label} aria-label={`${label} sticker`} onClick={() => addSticker(glyph, label)}>{glyph}</button>)}</div>}</div>{editor?.isActive('image') && <><button className="tool-button" title="Make selected image smaller" onClick={() => resizeSelectedImage('smaller')}><Minimize2 size={15}/></button><button className="tool-button" title="Make selected image larger" onClick={() => resizeSelectedImage('larger')}><Maximize2 size={15}/></button><button className="tool-button" title="Rotate selected image" onClick={() => resizeSelectedImage('rotate')}><RotateCw size={15}/></button></>}<button className="tool-button" title="Import PDF pages" onClick={() => void insertPdf()}><FilePlus2 size={16}/></button><button className="tool-button" title="Export notebook as PDF" onClick={() => void exportNotebookPdf()}><FileText size={16}/></button><button className="tool-button" title="Export page as Markdown" onClick={() => exportPage()}><FileArchive size={16}/></button><button className="tool-button" title="Export page as plain text" onClick={exportPlainText}><FileOutput size={16}/></button></div>
        <div className="zoom-toolbar" aria-label="Page zoom controls"><button type="button" aria-label="Previous page" title="Previous page" disabled={activePageIndex <= 0} onClick={() => { if (active && activePageIndex > 0) setPageId(activePages[activePageIndex - 1].id) }}><ChevronLeft size={16}/></button><span className="immersive-page-count" aria-live="polite">{activePageIndex + 1} / {activePages.length ?? 0}</span><button type="button" aria-label="Next page" title="Next page" disabled={!active || activePageIndex >= activePages.length - 1} onClick={() => { if (active && activePageIndex < activePages.length - 1) setPageId(activePages[activePageIndex + 1].id) }}><ChevronRight size={16}/></button><span className="immersive-page-divider" aria-hidden="true"/><button type="button" aria-label="Zoom out" title="Zoom out (Ctrl+-)" onClick={() => zoomBy(-1)}><Minimize2 size={15}/></button><input aria-label="Zoom percentage" className="zoom-percent" type="number" min={25} max={300} step={5} value={zoomPercent} onChange={event => saveZoom("custom", Number(event.target.value))} onKeyDown={event => { if (event.key === "Enter") (event.target as HTMLInputElement).blur() }}/><span>%</span><button type="button" aria-label="Zoom in" title="Zoom in (Ctrl++)" onClick={() => zoomBy(1)}><Maximize2 size={15}/></button><select aria-label="Zoom preset" value={activeZoom.mode === "fit-width" ? "fit-width" : activeZoom.mode === "fit-page" ? "fit-page" : activeZoom.mode === "actual" ? "actual-size" : String(zoomPercent)} onChange={event => { const value = event.target.value; if (value === "fit-width" || value === "fit-page") saveZoom(value); else if (value === "actual-size") saveZoom("actual", 100); else saveZoom("custom", Number(value)) }}><option value="fit-width">Fit Width</option><option value="fit-page">Fit Page</option><option value="actual-size">Actual Size</option>{activeZoom.mode === "custom" && !zoomPresets.includes(zoomPercent) && <option value={zoomPercent}>{zoomPercent}% Custom</option>}<optgroup label="Zoom presets">{zoomPresets.map(value => <option key={value} value={value}>{value}%</option>)}</optgroup></select><button type="button" className="zoom-fit-button" onClick={() => saveZoom("fit-width")}>Fit Width</button><button type="button" className="zoom-fit-button" onClick={() => saveZoom("fit-page")}>Fit Page</button><button type="button" className="zoom-fit-button" onClick={() => saveZoom("actual", 100)}>Actual Size</button><button type="button" className="zoom-reset-button" onClick={() => saveZoom("fit-width")}>Reset Zoom</button><label className="zoom-scope">Save zoom<select aria-label="Zoom preference scope" value={viewPreferences.scope} onChange={event => updateViewPreferences(current => { const next = { ...current, scope: event.target.value as "global" | "notebook" }; return next })}><option value="notebook">This notebook</option><option value="global">All notebooks</option></select></label>{["grid", "graph", "math-graph", "dots", "bullet-journal"].includes(activePage.paper) && <button type="button" className={snapToGrid ? "zoom-fit-button is-active" : "zoom-fit-button"} onClick={() => updateViewPreferences(current => ({ ...current, snapToGrid: !current.snapToGrid }))}>{snapToGrid ? "Snap on" : "Snap off"}</button>}<button type="button" className="wide-writing-button" onClick={toggleWideWriting} title="Notebook Focus Mode (Ctrl+Shift+F)" aria-pressed={wideWriting}>{wideWriting ? "Exit Focus Mode" : "Focus Mode"}</button></div>
        <div ref={writingLayoutRef} className={`writing-layout ${wideWriting ? "wide-writing" : ""}`} onWheel={event => { if (event.ctrlKey) { event.preventDefault(); saveZoom("custom", zoomPercent + (event.deltaY < 0 ? 10 : -10)) } }}>
          <section ref={paperStageRef} className="paper-stage"><div className="page-meta"><span>{activePage.title}</span><span>PAGE {String(activePages.findIndex(page => page.id === activePage.id) + 1).padStart(2, '0')}</span></div><div className="paper-scale-space" style={{ width: `${logicalWidth * pageScale}px`, height: `${logicalHeight * pageScale}px` }}><NotebookPageSurface ref={paperSheetRef} paper={activePage.paper} dark={darkPaper} width={logicalWidth} height={logicalHeight} lineSpacing={pageLineStep} firstLine={activeFontDefaults.baselineOffset} style={{ transform: `scale(${pageScale})`, "--page-line-step": `${pageLineStep}px`, "--page-first-line": `${activeFontDefaults.baselineOffset}px` } as React.CSSProperties}>
            <input className="page-title-input" value={activePage.title} disabled={!activePage.id} onChange={event => updatePage(active.id, activePage.id, { title: event.target.value })} aria-label="Page title" />
            <EditorContent editor={editor}/>
            <canvas ref={canvasRef} className={`drawing-canvas ${drawMode ? 'drawing-enabled' : ''}`} width={Math.round(logicalWidth)} height={Math.round(logicalHeight)} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp}/>
            {activePages.length > 0 && <nav className={`paper-page-navigation ${darkPaper ? 'is-dark' : ''}`} aria-label="Notebook page navigation" style={{ transform: `scale(${1 / pageScale}) translateX(-50%)` }}><button type="button" aria-label="Previous page" title="Previous page" disabled={activePageIndex <= 0} onClick={() => navigatePage(-1)}><ChevronLeft size={17}/></button><span aria-live="polite">{activePageIndex + 1} / {activePages.length}</span><button type="button" aria-label="Next page" title="Next page" disabled={activePageIndex >= activePages.length - 1} onClick={() => navigatePage(1)}><ChevronRight size={17}/></button></nav>}
          </NotebookPageSurface></div><div className="paper-footer"><span><Sparkles size={13}/> {pageWordCount} {pageWordCount === 1 ? 'word' : 'words'}</span><div><button aria-label="Previous page" disabled={activePages.findIndex(page => page.id === activePage.id) === 0} onClick={() => { const i = activePages.findIndex(page => page.id === activePage.id); if (i > 0) setPageId(activePages[i - 1].id) }}><ChevronLeft size={16}/></button><span>{activePages.findIndex(page => page.id === activePage.id) + 1} / {activePages.length}</span><button aria-label="Next page" disabled={activePages.findIndex(page => page.id === activePage.id) === activePages.length - 1} onClick={() => { const i = activePages.findIndex(page => page.id === activePage.id); if (i < activePages.length - 1) setPageId(activePages[i + 1].id) }}><ChevronRight size={16}/></button><button aria-label="Duplicate page" title="Duplicate page" onClick={duplicateCurrentPage}><Copy size={14}/></button><button aria-label="Delete Page" title="Delete Page" disabled={!activePage?.id} onClick={deleteCurrentPage}><Trash2 size={14}/> Delete Page</button></div></div></section>
          <aside className={`page-panel ${showPages ? '' : 'panel-hidden'}`}><div className="panel-head"><div><span className="eyebrow">YOUR NOTEBOOK</span><h3>Pages</h3></div><button className="tiny-icon" onClick={() => setShowPages(false)} aria-label="Hide page panel"><X size={15}/></button></div><button className="add-page-button" onClick={newPage}><Plus size={15}/> Add a page</button><div className="page-list">{activePages.map((page, index) => <div key={page.id} className="page-thumb-wrap" onContextMenu={event => { event.preventDefault(); setPageId(page.id); setPageMenuId(page.id) }}><button onClick={() => setPageId(page.id)} className={`page-thumb ${activePage.id === page.id ? 'page-thumb-active' : ''}`}><div className={`thumb-paper paper-${page.paper}`}><span className="thumb-lines"/><span className="thumb-page-no">{index + 1}</span></div><span className="thumb-title">{page.title || `Page ${index + 1}`}</span><span className="thumb-type">{papers.find(paper => paper.id === page.paper)?.name}</span><span className="page-reorder"><span onClick={event => { event.stopPropagation(); movePage(active.id, page.id, -1) }} title="Move page up"><ArrowUp size={11}/></span><span onClick={event => { event.stopPropagation(); movePage(active.id, page.id, 1) }} title="Move page down"><ArrowDown size={11}/></span></span></button><button type="button" className="page-context-trigger" aria-label={`Page actions: ${page.title || `Page ${index + 1}`}`} aria-expanded={pageMenuId === page.id} onClick={() => { setPageId(page.id); setPageMenuId(pageMenuId === page.id ? null : page.id) }}><MoreHorizontal size={15}/></button>{pageMenuId === page.id && <div className="page-action-menu"><button onClick={() => { setPageId(page.id); setPageMenuId(null) }}>Open Page</button><button onClick={() => { renamePage(page); setPageMenuId(null) }}>Rename Page</button><button onClick={() => { const copyId = duplicatePage(active.id, page.id); if (copyId) setPageId(copyId); setPageMenuId(null) }}>Duplicate Page</button><button disabled={index === 0} onClick={() => { movePage(active.id, page.id, -1); setPageMenuId(null) }}>Move Page Up</button><button disabled={index === activePages.length - 1} onClick={() => { movePage(active.id, page.id, 1); setPageMenuId(null) }}>Move Page Down</button><button onClick={() => { setPageId(page.id); setShowPaper(true); setPageMenuId(null) }}>Change Paper</button><button onClick={() => { exportPage(page); setPageMenuId(null) }}>Export Page</button><button className="danger-action" onClick={() => { setPageId(page.id); setReplaceDeletedLastPage(activePages.length === 1); setDeleteTarget({ kind: 'page', id: page.id, bookId: active.id, title: page.title || `Page ${index + 1}`, finalPage: activePages.length === 1 }); setPageMenuId(null) }}><Trash2 size={13}/> Delete Page</button></div>}</div>)}</div><div className="panel-section"><div className="panel-subtitle">PAPER APPEARANCE</div><select className="page-setting-select" aria-label="Paper appearance" value={paperAppearance} onChange={event => setPaperAppearance(event.target.value as InkbookNotebook['paperAppearance'])}><option value="light">Light paper</option><option value="dark">Dark paper</option><option value="automatic">Automatic (system)</option></select></div><div className="panel-section"><div className="panel-subtitle">PAPER STYLE <button className="tiny-icon" onClick={() => setShowPaper(!showPaper)}><MoreHorizontal size={15}/></button></div>{showPaper && <div className="paper-options">{papers.map(paper => <button key={paper.id} onClick={() => { updatePage(active.id, activePage.id, { paper: paper.id }); setShowPaper(false) }} className={activePage.paper === paper.id ? 'paper-option-active' : ''}><span className={`paper-swatch paper-${paper.id}`}/><span><strong>{paper.name}</strong><small>{paper.description}</small></span>{activePage.paper === paper.id && <Check size={14}/>}</button>)}</div>}<button className="paper-current" onClick={() => setShowPaper(!showPaper)}><span className={`paper-swatch paper-${activePage.paper}`}/><span>{papers.find(paper => paper.id === activePage.paper)?.name} paper</span><ChevronRight size={15}/></button></div><div className="panel-section"><div className="panel-subtitle">PAGE SIZE & ORIENTATION</div><select className="page-setting-select" aria-label="Page size" value={activePage.size ?? 'A4'} onChange={event => updatePageSize(event.target.value)}>{['A4', 'A5', 'A6', 'Letter', 'Legal', 'Screen', 'Custom'].map(size => <option key={size}>{size === 'Screen' ? 'Screen / Full Window' : size}</option>)}</select><select className="page-setting-select" aria-label="Page orientation" disabled={screenPage} value={activePage.orientation ?? 'portrait'} onChange={event => updateOrientation(event.target.value as 'portrait' | 'landscape')}><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select><small className="dimension-label">{screenPage ? `${Math.round(logicalWidth)} × ${Math.round(logicalHeight)} px · adapts to window` : `${activePage.widthMm ?? 210} × ${activePage.heightMm ?? 297} mm`}</small></div><div className="panel-section"><div className="panel-subtitle">NOTEBOOK FONT DEFAULTS</div><label className="font-default-row">New writing<select aria-label="New writing style" value={activeFontDefaults.writingMode} onChange={event => setNotebookFontDefault('writingMode', event.target.value)}><option value="handwriting">Handwriting · {activeFontDefaults.handwriting}</option><option value="normal">Normal · {activeFontDefaults.normal}</option></select></label><label className="font-default-row">Handwriting<select aria-label="Default handwriting font" value={activeFontDefaults.handwriting} onChange={event => setNotebookFontDefault('handwriting', event.target.value)}>{handwritingFonts.map(font => <option key={font}>{font}</option>)}</select></label><label className="font-default-row">Normal<select aria-label="Default normal font" value={activeFontDefaults.normal} onChange={event => setNotebookFontDefault('normal', event.target.value)}>{normalFonts.map(font => <option key={font}>{font}</option>)}</select></label><label className="font-default-row">Heading<select aria-label="Default heading font" value={activeFontDefaults.heading} onChange={event => setNotebookFontDefault('heading', event.target.value)}>{normalFonts.map(font => <option key={font}>{font}</option>)}{handwritingFonts.map(font => <option key={font}>{font}</option>)}</select></label><label className="font-default-row">Code<select aria-label="Default code font" value={activeFontDefaults.code} onChange={event => setNotebookFontDefault('code', event.target.value)}>{['JetBrains Mono', 'Fira Code', 'Consolas'].map(font => <option key={font}>{font}</option>)}</select></label><label className="font-default-row">Size<select aria-label="Default font size" value={activeFontDefaults.size} onChange={event => setNotebookFontDefault('size', Number(event.target.value))}>{[8,10,12,14,16,18,20,24,28,32,36,48,64].map(size => <option key={size}>{size}</option>)}</select></label><label className="font-default-row">Text color<input aria-label="Default text color" type="color" value={activeFontDefaults.color} onChange={event => setNotebookFontDefault("color", event.target.value)}/></label><label className="font-default-row">Line spacing<select aria-label="Default line spacing" value={activeFontDefaults.lineSpacing} onChange={event => setNotebookFontDefault("lineSpacing", Number(event.target.value))}>{[24,28,29,32,33,36,40,48,56,64,72].map(value => <option key={value} value={value}>{value}px</option>)}</select></label><label className="font-default-row">First rule<select aria-label="First writing baseline" value={activeFontDefaults.baselineOffset} onChange={event => setNotebookFontDefault("baselineOffset", Number(event.target.value))}>{[80,88,96,104,112,120,128].map(value => <option key={value} value={value}>{value}px</option>)}</select></label><label className="font-default-row">Paragraph gap<select aria-label="Default paragraph spacing" value={activeFontDefaults.paragraphSpacing} onChange={event => setNotebookFontDefault("paragraphSpacing", Number(event.target.value))}>{[0,4,8,12,16,20,24].map(value => <option key={value} value={value}>{value}px</option>)}</select></label></div><div className="panel-tip"><Sparkles size={15}/><span>A small note to self: there’s no wrong way to fill a page.</span></div></aside>
          {!showPages && <button className="show-panel" onClick={() => setShowPages(true)}><ChevronLeft size={15}/></button>}
        </div>
      </div> : section === 'Help & How to Use' ? <HelpCenter/> : section === 'Note Builder' ? <NoteBuilder onCreate={createFromBuilder}/> : section === 'Settings' ? <StorageSettings account={googleAccount} mode={storageMode} status={syncStatus} error={syncError} onModeChange={mode => { if (mode !== 'local' && !googleAccount.connected) { setSyncError('Connect your Google account before enabling Drive sync.'); return } setStorageMode(mode); localStorage.setItem('inkbook.storage-mode', mode); setSyncError('') }} onConnect={() => { void window.inkbook?.connectGoogle().then(account => { setGoogleAccount(account); setSyncError('') }).catch(error => setSyncError(error instanceof Error ? error.message : 'Google sign-in failed.')) }} onDisconnect={() => { if (!window.confirm('Disconnect Google Drive? Your local notebooks will remain on this computer.')) return; void window.inkbook?.disconnectGoogle().then(account => { setGoogleAccount(account); setStorageMode('local'); localStorage.setItem('inkbook.storage-mode', 'local'); setSyncStatus('Local only') }) }} onSync={() => { const state = useBook.getState(); void syncLibraryNow({ notebooks: state.notebooks, activeNotebookId: state.activeNotebookId, folders: state.folders ?? [] }) }} onBackup={backup} onRestore={restoreBackup}/> : <div className="dashboard-scroll"><div className="dashboard-wrap">
        <div className="welcome-row"><div><div className="date-label">A QUIET MOMENT, JUST FOR YOU</div><h1>{section === 'Search' ? 'Find a thought.' : 'Good things start on paper.'}</h1><p>{section === 'Search' ? `Looking through ${notebooks.length} notebooks` : 'A little room to think, make plans, and keep the things that matter.'}</p></div><div className="welcome-art"><div className="sun-disc"/><div className="art-leaf leaf-one"/><div className="art-leaf leaf-two"/><div className="art-book"><span/><span/><span/></div><div className="art-spark spark-one">✳</div><div className="art-spark spark-two">✧</div></div></div>
        {section === 'Templates' && <section className="template-gallery"><div><span className="eyebrow">A GENTLE PLACE TO START</span><h2>Notebook templates</h2><p>Choose a thoughtful layout, then make it your own.</p></div><div className="template-grid">{templates.map(template => <button key={template.title} className="template-card" onClick={() => createFromTemplate(template)}><span className={`template-paper paper-${template.paper}`}><span className="thumb-lines"/></span><span><strong>{template.title}</strong><small>{template.category} · {papers.find(paper => paper.id === template.paper)?.name} paper</small></span><Plus size={16}/></button>)}</div></section>}
        <div className="continue-card"><div className="continue-icon"><PenLine size={20}/></div><div className="continue-copy"><span className="eyebrow">PICK UP WHERE YOU LEFT OFF</span><strong>{notebooks.find(book => !book.deletedAt)?.title ?? 'Your next idea'}</strong><small>{notebooks[0] ? `${notebooks[0].pages.length} ${notebooks[0].pages.length === 1 ? 'page' : 'pages'} · Edited just now` : 'Create your first notebook to begin'}</small></div><button className="continue-button" onClick={() => { const book = notebooks.find(item => !item.deletedAt); book ? openBook(book.id) : setShowCreate(true) }}>Continue writing <ChevronRight size={15}/></button><div className="continue-decoration">✳</div></div>
                {section === 'Trash' && <div className="trash-toolbar"><div role="tablist" aria-label="Recently deleted items"><button role="tab" aria-selected={trashTab === 'pages'} className={trashTab === 'pages' ? 'trash-tab-active' : ''} onClick={() => setTrashTab('pages')}>Deleted Pages ({trashedPages.length})</button><button role="tab" aria-selected={trashTab === 'notebooks'} className={trashTab === 'notebooks' ? 'trash-tab-active' : ''} onClick={() => setTrashTab('notebooks')}>Deleted Notebooks ({notebooks.filter(book => book.deletedAt).length})</button></div><button className="empty-trash-button" onClick={emptyTrashNow} disabled={!trashCount}><Trash2 size={14}/> Empty Trash</button></div>}<div className="collection-head"><div><span className="eyebrow">YOUR LITTLE LIBRARY</span><h2>{section === 'Favorites' ? 'Kept close' : section === 'Recent' ? 'Recently edited' : section === 'Trash' ? 'Recently deleted' : section.startsWith('Folder:') ? folders.find(folder => folder.id === section.slice(7))?.name ?? 'Folder' : section === 'Folders' ? 'Filed away' : section === 'Templates' ? 'Your notebooks' : section === 'Search' ? 'Search results' : 'Your notebooks'} <span className="muted-count">{(section === 'Trash' && trashTab === 'pages' ? trashedPages.length : filteredBooks.length).toString().padStart(2, '0')}</span></h2></div><div className="collection-actions">{section !== 'Trash' && <><select className="sort-select" aria-label="Sort notebooks" value={sortMode} onChange={event => setSortMode(event.target.value as 'updated' | 'title')}><option value="updated">Recently edited</option><option value="title">Name A to Z</option></select><button className="view-button" title={`Switch to ${viewMode === 'grid' ? 'list' : 'grid'} view`} onClick={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}><span className="view-grid">{viewMode === 'grid' ? '▦' : '☷'}</span></button>{section !== 'Trash' && <button className="primary-button" onClick={() => setShowCreate(true)}><Plus size={16}/> New notebook</button>}</>}</div></div>
        {section !== 'Trash' && query.trim() && searchHits.length > 0 && <div className="search-results"><div className="search-results-label">MATCHING PAGES</div>{searchHits.slice(0, 6).map(hit => { const book = notebooks.find(item => item.id === hit.notebookId); return book && <button key={hit.pageId} onClick={() => { setActiveNotebook(book.id); setPageId(hit.pageId) }}><FileText size={14}/><span><strong>{hit.pageTitle || 'Untitled page'}</strong><small>{book.title}</small></span><ChevronRight size={14}/></button> })}</div>}
        <div className={`book-grid ${viewMode === 'list' ? 'book-list' : ''}`}>
          {section === 'Trash' && trashTab === 'pages' ? (trashedPages.length ? trashedPages.map(({ book, page, position }) => <article key={page.id} className="trash-entry"><div className="trash-entry-copy"><strong>{page.title || `Page ${position + 1}`}</strong><span>{book.title} · Deleted {new Date(page.deletedAt!).toLocaleString()}</span><small>{(new DOMParser().parseFromString(page.content, 'text/html').body.textContent ?? '').slice(0, 180)}</small></div><div className="trash-item-actions"><button onClick={() => { restorePage(book.id, page.id) }}><RotateCcw size={14}/> Restore</button><button className="danger-action" onClick={() => permanentlyDeletePage(book.id, page.id, page.title || `Page ${position + 1}`)}><Trash2 size={14}/> Permanently Delete</button></div></article>) : <p className="trash-empty">No deleted pages.</p>) : section === 'Trash' ? (filteredBooks.length ? filteredBooks.map(book => <article key={book.id} className="trash-entry trash-notebook-entry"><div className={`mini-cover ${book.cover}`}/><div className="trash-entry-copy"><strong>{book.title}</strong><span>{book.pages.filter(page => !page.deletedAt).length} {book.pages.filter(page => !page.deletedAt).length === 1 ? 'page' : 'pages'} · Deleted {new Date(book.deletedAt!).toLocaleString()}</span><small>{book.description || book.category}</small></div><div className="trash-item-actions"><button onClick={() => { restoreNotebook(book.id) }}><RotateCcw size={14}/> Restore</button><button className="danger-action" onClick={() => permanentlyDeleteNotebook(book.id, book.title)}><Trash2 size={14}/> Permanently Delete</button></div></article>) : <p className="trash-empty">No deleted notebooks.</p>) : <>
          {filteredBooks.map((book, index) => <article key={book.id} className="book-card" onContextMenu={event => { event.preventDefault(); setBookMenuId(book.id) }}><button className="book-cover-button" onClick={() => openBook(book.id)} aria-label={`Open ${book.title}`}><div className={`book-cover ${book.cover}`}><div className="cover-binding"/><div className="cover-stamp">{index === 0 ? 'VOL. 01' : `VOL. 0${index + 1}`}</div><div className="cover-title">{book.title}</div><div className="cover-rule"/><div className="cover-category">{book.category.toUpperCase()}</div><div className="cover-decoration">✳</div></div></button><div className="book-card-info"><div><button className="book-title" onClick={() => openBook(book.id)}>{book.title}</button><span className="book-subtitle">{book.description || `${book.pages.filter(page => !page.deletedAt).length} ${book.pages.filter(page => !page.deletedAt).length === 1 ? 'page' : 'pages'} · ${coverNames[book.cover] ?? book.cover}`}</span></div><button aria-label={book.favorite ? 'Remove favorite' : 'Add favorite'} className={`favorite-button ${book.favorite ? 'is-favorite' : ''}`} onClick={() => toggleFavorite(book.id)}><Heart size={16} fill={book.favorite ? 'currentColor' : 'none'}/></button></div><div className="book-card-meta"><span>{book.category}</span><select aria-label={`Move ${book.title} to folder`} value={book.folderId ?? ''} onChange={event => moveNotebook(book.id, event.target.value || null)}><option value="">No folder</option>{folders.map(folder => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select><button className="card-more" aria-label="Notebook actions" aria-expanded={bookMenuId === book.id} onClick={() => setBookMenuId(bookMenuId === book.id ? null : book.id)}><MoreHorizontal size={17}/></button>{bookMenuId === book.id && <div className="card-action-menu"><button onClick={() => { const title = window.prompt('Rename notebook', book.title); if (title?.trim()) renameNotebook(book.id, title); setBookMenuId(null) }}>Rename</button><button onClick={() => { const copyId = duplicateNotebook(book.id); if (copyId) setSaveState('Notebook duplicated'); setBookMenuId(null) }}>Duplicate</button><button onClick={() => { const tag = window.prompt('Add a tag'); if (tag?.trim()) addNotebookTag(book.id, tag); setBookMenuId(null) }}>Add tag</button><button className="danger-action" onClick={() => { setDeleteTarget({ kind: 'notebook', id: book.id, title: book.title }); setBookMenuId(null) }}><Trash2 size={13}/> Delete Notebook</button></div>}</div>{(book.tags?.length ?? 0) > 0 && <div className="book-tags">{book.tags?.map(tag => <span key={tag}><Tag size={10}/>{tag}</span>)}</div>}</article>)}
          <button className="create-card" onClick={() => setShowCreate(true)}><div className="create-card-inner"><div className="create-plus"><Plus size={20}/></div><strong>A fresh start</strong><span>Make a little space<br/>for something new</span><div className="create-card-bottom">CREATE A NOTEBOOK <ChevronRight size={14}/></div></div></button>
          </>}
        </div>
        <div className="bottom-note"><span className="bottom-flower">✿</span><span>Take your time. You’re right where you need to be.</span><span className="bottom-line"/></div>
      </div></div>}
    </main>
    {showPdfExportDialog && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setShowPdfExportDialog(false) }}><section className="create-modal pdf-export-modal" role="dialog" aria-modal="true" aria-labelledby="pdf-export-title"><button type="button" className="modal-close" aria-label="Cancel PDF export" onClick={() => setShowPdfExportDialog(false)}><X size={17}/></button><div className="modal-icon"><FileText size={19}/></div><span className="eyebrow">PDF EXPORT</span><h2 id="pdf-export-title">Export this notebook</h2><p>Each page keeps its saved size, writing, and drawings.</p><label className="pdf-background-choice"><input type="checkbox" checked={includeNotebookBackground} onChange={event => setIncludeNotebookBackground(event.target.checked)}/><span><strong>Include notebook background</strong><small>Keep the paper color, ruled lines, grid, or dots. Checked by default.</small></span></label><div className="delete-confirm-actions"><button type="button" onClick={() => setShowPdfExportDialog(false)}>Cancel</button><button type="button" className="primary-button" onClick={() => void confirmPdfExport()}><FileText size={14}/> Export PDF</button></div></section></div>}
    {deleteTarget && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setDeleteTarget(null) }}><section className="create-modal delete-confirm" role="alertdialog" aria-modal="true" aria-labelledby="delete-confirm-title"><button type="button" className="modal-close" aria-label="Cancel" onClick={() => setDeleteTarget(null)}><X size={17}/></button><div className="modal-icon"><Trash2 size={19}/></div><span className="eyebrow">RECENTLY DELETED</span><h2 id="delete-confirm-title">Delete {deleteTarget.kind === 'page' ? 'page' : 'notebook'}?</h2><p><strong>{deleteTarget.title}</strong> will move to Recently Deleted and can be restored later.{deleteTarget.finalPage ? ' The notebook will be left empty unless you choose to create a replacement page.' : ''}</p>{deleteTarget.finalPage && <label className="replacement-page-choice"><input type="checkbox" checked={replaceDeletedLastPage} onChange={event => setReplaceDeletedLastPage(event.target.checked)}/> Create a blank replacement page</label>}<div className="delete-confirm-actions"><button type="button" onClick={() => setDeleteTarget(null)}>Cancel</button><button type="button" className="danger-action" onClick={confirmDeleteTarget}><Trash2 size={14}/> {deleteTarget.kind === 'page' ? 'Delete Page' : 'Delete Notebook'}</button></div></section></div>}{showPalette && <div className="modal-backdrop palette-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setShowPalette(false) }}><section className="command-palette" role="dialog" aria-modal="true" aria-label="Search tools and actions"><label className="palette-input"><Search size={18}/><input autoFocus value={paletteQuery} onChange={event => { setPaletteQuery(event.target.value); setPaletteIndex(0) }} placeholder="Search tools, actions, settings and commands…"/><kbd>ESC</kbd></label><div className="palette-results">{paletteResults.map((command,index) => <button key={command.title} className={index === paletteIndex ? "palette-active" : ""} onMouseEnter={() => setPaletteIndex(index)} onClick={command.run}><span>{command.title}</span><small>{command.category}</small>{index === 0 && <kbd>↵</kbd>}</button>)}{paletteResults.length === 0 && <p>No matching commands.</p>}</div><footer>Use ↑ ↓ to move · Enter to open · Esc to close</footer></section></div>}    {showCreate && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setShowCreate(false) }}><form className="create-modal" onSubmit={event => { event.preventDefault(); addNotebook() }}><button type="button" className="modal-close" onClick={() => setShowCreate(false)}><X size={17}/></button><div className="modal-icon"><BookOpen size={19}/></div><span className="eyebrow">A NEW BEGINNING</span><h2>Make a notebook</h2><p>Give your thoughts somewhere lovely to land.</p><label className="field-label">NOTEBOOK NAME<input autoFocus value={draftTitle} onChange={event => setDraftTitle(event.target.value)} placeholder="e.g. Sunday thoughts"/></label><label className="field-label">DESCRIPTION<input value={description} onChange={event => setDescription(event.target.value)} placeholder="A sentence about this notebook"/></label><label className="field-label">A LITTLE CATEGORY<select value={category} onChange={event => setCategory(event.target.value)}>{['Personal', 'Study', 'Work', 'Journal', 'Projects', 'Research', 'Ideas'].map(item => <option key={item}>{item}</option>)}</select></label><div className="cover-picker-label">CHOOSE A COVER</div><div className="cover-picker">{coverChoices.map(cover => <button type="button" key={cover} className={`cover-choice ${cover} ${selectedCover === cover ? 'cover-choice-active' : ''}`} aria-label={coverNames[cover]} title={coverNames[cover]} onClick={() => setSelectedCover(cover)}><span/></button>)}</div><button className="primary-button modal-submit" type="submit"><Plus size={16}/> Create my notebook</button><span className="modal-footnote"><Cloud size={13}/> Saved privately on this device</span></form></div>}
    {showHelp && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setShowHelp(false) }}><section className="create-modal help-modal"><button type="button" className="modal-close" onClick={() => setShowHelp(false)}><X size={17}/></button><div className="modal-icon"><CircleHelp size={19}/></div><span className="eyebrow">A FEW SHORTCUTS</span><h2>Make yourself at home</h2><ul><li><kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>K</kbd> opens search.</li><li>Your notebook pages save automatically on this device.</li><li>Use the pen switch to draw; choose line, rectangle, ellipse, or arrow in the tool menu.</li><li>Back up and restore from the bottom of the sidebar.</li><li>Desktop notes float above other windows and reopen with InkBook.</li></ul><button className="primary-button modal-submit" onClick={() => setShowHelp(false)}>Got it</button></section></div>}
  </div>
}

export default App
