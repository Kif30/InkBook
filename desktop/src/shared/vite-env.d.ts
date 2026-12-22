/// <reference types="vite/client" />

interface Window {
  inkbook?: {
    load: () => Promise<InkbookStore>
    save: (data: InkbookStore) => Promise<boolean>
    search: (query: string) => Promise<Array<{ pageId: string; notebookId: string; pageTitle: string }>>
    googleStatus: () => Promise<{ connected: boolean; email: string; name: string; picture: string; configured: boolean }>
    connectGoogle: () => Promise<{ connected: boolean; email: string; name: string; picture: string; configured: boolean }>
    disconnectGoogle: () => Promise<{ connected: boolean; email: string; name: string; picture: string; configured: boolean }>
    syncGoogle: (store: InkbookStore) => Promise<{ status: 'synced' | 'conflict' | 'offline' | 'failed'; store?: InkbookStore; email?: string; message?: string }>
    exportMarkdown: (name: string, content: string) => Promise<boolean>
    exportText: (name: string, content: string) => Promise<boolean>
    exportBackup: () => Promise<boolean>
    importBackup: () => Promise<InkbookStore | null>
    restoreBackup: (backup: InkbookStore) => Promise<InkbookStore>
    exportPdf: (name: string, request: PdfExportRequest | { html: string }) => Promise<boolean>
    importImage: () => Promise<string | null>
    importPdf: () => Promise<string | null>
    importText: () => Promise<{ name: string; extension: string; content: string } | null>
    createStickyNote: () => Promise<string>
    loadStickyNote: (id: string) => Promise<StickyNoteData | null>
    saveStickyNote: (note: { id: string; content: string; color: string; fontSize: number }) => Promise<boolean>
    closeStickyNote: (id: string) => Promise<void>
    deleteStickyNote: (id: string) => Promise<boolean>
    getStartupPreference: () => Promise<boolean>
    setStartupPreference: (enabled: boolean) => Promise<boolean>
    enterFullscreen: () => Promise<boolean>
    exitFullscreen: () => Promise<boolean>
    toggleFullscreen: () => Promise<boolean>
    isFullscreen: () => Promise<boolean>
    onFullscreenChanged: (callback: (fullscreen: boolean) => void) => () => void
  }
}

interface PdfExportPage {
  id: string
  title: string
  content: string
  paper: string
  widthMm: number
  heightMm: number
  drawing?: string
  lineSpacing: number
  firstLine: number
}
interface PdfExportRequest {
  pages: PdfExportPage[]
  includeNotebookBackground: boolean
  paperAppearance: 'light' | 'dark'
}

interface InkbookPage { id: string; title: string; content: string; paper: string; size?: string; orientation?: 'portrait' | 'landscape'; widthMm?: number; heightMm?: number; drawing?: string; layoutVersion?: number; legacyContent?: string; updatedAt: string; deletedAt?: string; originalPosition?: number }
interface InkbookFontDefaults { handwriting: string; normal: string; heading: string; code: string; size: number; color: string; lineSpacing: number; baselineOffset: number; paragraphSpacing: number; writingMode: 'handwriting' | 'normal' }
interface InkbookNotebook { id: string; title: string; description: string; category: string; cover: string; pages: InkbookPage[]; favorite: boolean; updatedAt: string; folderId?: string | null; deletedAt?: string; tags?: string[]; fontDefaults?: Partial<InkbookFontDefaults>; paperAppearance?: 'light' | 'dark' | 'automatic' }
interface InkbookFolder { id: string; name: string; parentId: string | null; position: number }
interface InkbookStore { notebooks: InkbookNotebook[]; activeNotebookId: string | null; folders?: InkbookFolder[] }
interface StickyNoteData { id: string; content: string; color: string; font_size: number; x: number; y: number; width: number; height: number; launch: number }
