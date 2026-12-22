import { create } from 'zustand'

const covers = ['cover-sage', 'cover-rose', 'cover-ink', 'cover-sky', 'cover-cream', 'cover-lilac', 'cover-classic', 'cover-vintage', 'cover-white', 'cover-black', 'cover-pink', 'cover-blue', 'cover-lavender', 'cover-floral', 'cover-botanical', 'cover-geometric', 'cover-marble', 'cover-academic', 'cover-professional', 'cover-dark', 'cover-gradient', 'cover-kraft', 'cover-grid', 'cover-art', 'cover-terracotta', 'cover-forest', 'cover-ocean', 'cover-plum', 'cover-gold', 'cover-mint']
const now = () => new Date().toISOString()
const starter: InkbookStore = {
  activeNotebookId: 'welcome',
  folders: [],
  notebooks: [{
    id: 'welcome', title: 'A little space to think', description: 'Your ideas have room to grow here.', category: 'Personal', cover: covers[0], favorite: true, updatedAt: now(),
    pages: [{ id: 'page-welcome', title: 'Welcome to InkBook', paper: 'ruled', updatedAt: now(), content: '<h1>Make yourself at home.</h1><p>This is your notebook. Write a thought, make a list, or sketch an idea. Everything saves as you go.</p><p>Choose a paper style from the page panel, or try the pen tool to make a quick mark.</p><ul><li>Create a notebook for anything on your mind</li><li>Pick a paper that suits the moment</li><li>Your notes stay on this device</li></ul>' }],
  }],
}

type State = InkbookStore & {
  hydrated: boolean
  hydrate: () => Promise<void>
  createNotebook: (title: string, category: string) => string
  createPage: (notebookId: string) => string
  duplicatePage: (notebookId: string, pageId: string) => string | null
  deletePage: (notebookId: string, pageId: string) => void
  trashPage: (notebookId: string, pageId: string) => void
  restorePage: (notebookId: string, pageId: string) => void
  purgePage: (notebookId: string, pageId: string) => void
  emptyTrash: () => void
  duplicateNotebook: (id: string) => string | null
  movePage: (notebookId: string, pageId: string, direction: -1 | 1) => void
  updatePage: (notebookId: string, pageId: string, update: Partial<InkbookPage>) => void
  createFolder: (name: string) => void
  moveNotebook: (notebookId: string, folderId: string | null) => void
  addNotebookTag: (notebookId: string, tag: string) => void
  replaceStore: (store: InkbookStore) => void
  renameNotebook: (id: string, title: string) => void
  removeNotebook: (id: string) => void
  restoreNotebook: (id: string) => void
  purgeNotebook: (id: string) => void
  toggleFavorite: (id: string) => void
  setActiveNotebook: (id: string | null) => void
}

export const useBook = create<State>((set, get) => ({
  ...starter, hydrated: false,
  hydrate: async () => {
    if (window.inkbook) {
      try {
        const saved = await window.inkbook.load()
        const safe = Array.isArray(saved?.notebooks) && saved.notebooks.length ? saved : starter
        set({ ...safe, folders: safe.folders ?? [], hydrated: true })
      } catch { set({ hydrated: true }) }
    } else set({ hydrated: true })
  },
  createNotebook: (title, category) => {
    const id = crypto.randomUUID()
    const notebook: InkbookNotebook = { id, title: title.trim() || 'Untitled notebook', description: '', category, cover: covers[Math.floor(Math.random() * covers.length)], favorite: false, fontDefaults: { handwriting: 'Caveat', normal: 'Inter', heading: 'Georgia', code: 'JetBrains Mono', size: 16, color: '#414740', lineSpacing: 33, baselineOffset: 104, paragraphSpacing: 0, writingMode: 'handwriting' }, updatedAt: now(), pages: [{ id: crypto.randomUUID(), title: 'First page', paper: 'ruled', content: '<p></p>', updatedAt: now() }] }
    set(state => ({ notebooks: [notebook, ...state.notebooks], activeNotebookId: id }))
    return id
  },
  createPage: notebookId => {
    const page: InkbookPage = { id: crypto.randomUUID(), title: 'Untitled page', paper: 'ruled', content: '<p></p>', updatedAt: now() }
    set(state => ({ notebooks: state.notebooks.map(book => book.id === notebookId ? { ...book, pages: [...book.pages, page], updatedAt: now() } : book) }))
    return page.id
  },
  duplicatePage: (notebookId, pageId) => {
    const current = get().notebooks.find(book => book.id === notebookId)
    const page = current?.pages.find(item => item.id === pageId)
    if (!current || !page) return null
    const copy = { ...page, id: crypto.randomUUID(), title: `${page.title} copy`, drawing: page.drawing, updatedAt: now() }
    const index = current.pages.findIndex(item => item.id === pageId)
    set(state => ({ notebooks: state.notebooks.map(book => book.id === notebookId ? { ...book, pages: [...book.pages.slice(0, index + 1), copy, ...book.pages.slice(index + 1)], updatedAt: now() } : book) }))
    return copy.id
  },
  deletePage: (notebookId, pageId) => set(state => ({ notebooks: state.notebooks.map(book => book.id === notebookId ? { ...book, pages: book.pages.filter(page => page.id !== pageId), updatedAt: now() } : book) })),
  trashPage: (notebookId, pageId) => set(state => ({ notebooks: state.notebooks.map(book => {
    if (book.id !== notebookId) return book
    const position = book.pages.filter(page => !page.deletedAt).findIndex(page => page.id === pageId)
    if (position < 0) return book
    return { ...book, pages: book.pages.map(page => page.id === pageId ? { ...page, originalPosition: position, deletedAt: now() } : page), updatedAt: now() }
  }) })),
  restorePage: (notebookId, pageId) => set(state => ({ notebooks: state.notebooks.map(book => {
    if (book.id !== notebookId) return book
    const page = book.pages.find(item => item.id === pageId && item.deletedAt)
    if (!page) return book
    const active = book.pages.filter(item => !item.deletedAt)
    active.splice(Math.min(Math.max(0, page.originalPosition ?? active.length), active.length), 0, { ...page, deletedAt: undefined, originalPosition: undefined })
    return { ...book, pages: [...active, ...book.pages.filter(item => item.deletedAt && item.id !== pageId)], updatedAt: now() }
  }) })),
  purgePage: (notebookId, pageId) => set(state => ({ notebooks: state.notebooks.map(book => book.id === notebookId ? { ...book, pages: book.pages.filter(page => page.id !== pageId), updatedAt: now() } : book) })),
  emptyTrash: () => set(state => ({ notebooks: state.notebooks.filter(book => !book.deletedAt).map(book => ({ ...book, pages: book.pages.filter(page => !page.deletedAt) })) })),
  duplicateNotebook: id => {
    const book = get().notebooks.find(item => item.id === id && !item.deletedAt)
    if (!book) return null
    const copyId = crypto.randomUUID()
    const copy = { ...book, id: copyId, title: `${book.title} copy`, favorite: false, deletedAt: undefined, pages: book.pages.map(page => ({ ...page, id: crypto.randomUUID(), deletedAt: undefined, originalPosition: undefined, updatedAt: now() })), updatedAt: now() }
    set(state => ({ notebooks: [copy, ...state.notebooks] }))
    return copyId
  },
  movePage: (notebookId, pageId, direction) => set(state => ({ notebooks: state.notebooks.map(book => {
    if (book.id !== notebookId) return book
    const pages = [...book.pages]
    const index = pages.findIndex(page => page.id === pageId)
    const target = index + direction
    if (index < 0 || target < 0 || target >= pages.length) return book
    ;[pages[index], pages[target]] = [pages[target], pages[index]]
    return { ...book, pages, updatedAt: now() }
  }) })),
  createFolder: name => {
    const folder: InkbookFolder = { id: crypto.randomUUID(), name: name.trim() || 'New folder', parentId: null, position: get().folders?.length ?? 0 }
    set(state => ({ folders: [...(state.folders ?? []), folder] }))
  },
  moveNotebook: (notebookId, folderId) => set(state => ({ notebooks: state.notebooks.map(book => book.id === notebookId ? { ...book, folderId, updatedAt: now() } : book) })),
  addNotebookTag: (notebookId, tag) => set(state => ({ notebooks: state.notebooks.map(book => book.id === notebookId ? { ...book, tags: [...new Set([...(book.tags ?? []), tag.trim()].filter(Boolean))], updatedAt: now() } : book) })),
  replaceStore: store => set({ ...store, folders: store.folders ?? [] }),
  updatePage: (notebookId, pageId, update) => set(state => ({ notebooks: state.notebooks.map(book => book.id === notebookId ? { ...book, updatedAt: now(), pages: book.pages.map(page => page.id === pageId ? { ...page, ...update, updatedAt: now() } : page) } : book) })),
  renameNotebook: (id, title) => set(state => ({ notebooks: state.notebooks.map(book => book.id === id ? { ...book, title: title.trim() || book.title, updatedAt: now() } : book) })),
  removeNotebook: id => set(state => ({ notebooks: state.notebooks.map(book => book.id === id ? { ...book, deletedAt: now(), updatedAt: now() } : book), activeNotebookId: state.activeNotebookId === id ? null : state.activeNotebookId })),
  restoreNotebook: id => set(state => {
    const target = state.notebooks.find(book => book.id === id && book.deletedAt)
    if (!target) return state
    const conflict = state.notebooks.some(book => book.id !== id && !book.deletedAt && book.title.trim().toLowerCase() === target.title.trim().toLowerCase())
    const title = conflict ? `${target.title} (restored)` : target.title
    return { notebooks: state.notebooks.map(book => book.id === id ? { ...book, title, deletedAt: undefined, updatedAt: now() } : book) }
  }),
  purgeNotebook: id => set(state => ({ notebooks: state.notebooks.filter(book => book.id !== id), activeNotebookId: state.activeNotebookId === id ? null : state.activeNotebookId })),
  toggleFavorite: id => set(state => ({ notebooks: state.notebooks.map(book => book.id === id ? { ...book, favorite: !book.favorite } : book) })),
  setActiveNotebook: id => set({ activeNotebookId: id }),
}))
