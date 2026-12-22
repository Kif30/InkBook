import { contextBridge, ipcRenderer } from 'electron'
type PdfExportRequest = { pages: Array<{ id: string; title: string; content: string; paper: string; widthMm: number; heightMm: number; drawing?: string; lineSpacing: number; firstLine: number }>; includeNotebookBackground: boolean; paperAppearance: 'light' | 'dark' } | { html: string }

contextBridge.exposeInMainWorld('inkbook', {
  load: () => ipcRenderer.invoke('inkbook:load'),
  save: (data: unknown) => ipcRenderer.invoke('inkbook:save', data),
  search: (query: string) => ipcRenderer.invoke('inkbook:search', query),
  googleStatus: () => ipcRenderer.invoke('inkbook:google:status'),
  connectGoogle: () => ipcRenderer.invoke('inkbook:google:connect'),
  disconnectGoogle: () => ipcRenderer.invoke('inkbook:google:disconnect'),
  syncGoogle: (store: unknown) => ipcRenderer.invoke('inkbook:google:sync', store),
  exportMarkdown: (name: string, content: string) => ipcRenderer.invoke('inkbook:export-markdown', name, content),
  exportText: (name: string, content: string) => ipcRenderer.invoke('inkbook:export-text', name, content),
  exportBackup: () => ipcRenderer.invoke('inkbook:export-backup'),
  importBackup: () => ipcRenderer.invoke('inkbook:import-backup'),
  restoreBackup: (backup: unknown) => ipcRenderer.invoke('inkbook:restore-backup', backup),
  exportPdf: (name: string, request: PdfExportRequest) => ipcRenderer.invoke('inkbook:export-pdf', name, request),
  importImage: () => ipcRenderer.invoke('inkbook:import-image'),
  importPdf: () => ipcRenderer.invoke('inkbook:import-pdf'),
  importText: () => ipcRenderer.invoke('inkbook:import-text'),
  createStickyNote: () => ipcRenderer.invoke('inkbook:sticky:create'),
  loadStickyNote: (id: string) => ipcRenderer.invoke('inkbook:sticky:load', id),
  saveStickyNote: (note: { id: string; content: string; color: string; fontSize: number }) => ipcRenderer.invoke('inkbook:sticky:save', note),
  closeStickyNote: (id: string) => ipcRenderer.invoke('inkbook:sticky:close', id),
  deleteStickyNote: (id: string) => ipcRenderer.invoke('inkbook:sticky:delete', id),
  getStartupPreference: () => ipcRenderer.invoke('inkbook:startup:get'),
  setStartupPreference: (enabled: boolean) => ipcRenderer.invoke('inkbook:startup:set', enabled),
  enterFullscreen: () => ipcRenderer.invoke('inkbook:fullscreen:enter'),
  exitFullscreen: () => ipcRenderer.invoke('inkbook:fullscreen:exit'),
  toggleFullscreen: () => ipcRenderer.invoke('inkbook:fullscreen:toggle'),
  isFullscreen: () => ipcRenderer.invoke('inkbook:fullscreen:get'),
  onFullscreenChanged: (callback: (fullscreen: boolean) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, fullscreen: unknown) => callback(fullscreen === true)
    ipcRenderer.on('inkbook:fullscreen:changed', listener)
    return () => ipcRenderer.removeListener('inkbook:fullscreen:changed', listener)
  },
})
