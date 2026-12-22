import { app, BrowserWindow, dialog, ipcMain, screen } from 'electron'
import { connectGoogle, disconnectGoogle, googleStatus, syncGoogleLibrary } from './google-drive'
import { mkdirSync, promises as fs } from 'node:fs'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import initSqlJs, { Database } from 'sql.js'
import { createCapturedPagePdf, stitchCapturedPage, type CapturedPdfTile } from './pdf-page-pdf'

type PdfExportRequest = { pages: Array<{ id: string; title: string; content: string; paper: string; widthMm: number; heightMm: number; drawing?: string; lineSpacing: number; firstLine: number }>; includeNotebookBackground: boolean; paperAppearance: 'light' | 'dark' }

type PageRow = { id: string; notebook_id: string; position: number; title: string; content: string; paper: string; size: string; orientation: string; width_mm: number; height_mm: number; drawing: string | null; layout_version: number; legacy_content: string | null; deleted_at: string | null; original_position: number | null; updated_at: string }
type NotebookRow = { id: string; title: string; description: string; category: string; cover: string; favorite: number; folder_id: string | null; deleted_at: string | null; tags_json: string; font_defaults_json: string; paper_appearance: string; updated_at: string }
const emptyStore = { notebooks: [], activeNotebookId: null, folders: [] }
let database: Database
let databasePath = ''
const stickyWindows = new Map<string, BrowserWindow>()
let mainWindow: BrowserWindow | null = null

if (process.env.INKBOOK_TEST_USER_DATA) {
  const testUserDataPath = path.resolve(process.env.INKBOOK_TEST_USER_DATA)
  mkdirSync(testUserDataPath, { recursive: true })
  app.setPath('userData', testUserDataPath)
  app.setAppUserModelId('com.inkbook.desktop.test')
}

function isRecord(value: unknown): value is Record<string, unknown> { return typeof value === 'object' && value !== null && !Array.isArray(value) }
function cleanText(value: unknown, max = 10000): string { return typeof value === 'string' ? value.slice(0, max) : '' }
function parseTags(value: string): string[] { try { const tags: unknown = JSON.parse(value); return Array.isArray(tags) ? tags.filter((tag): tag is string => typeof tag === 'string') : [] } catch { return [] } }
function parseFontDefaults(value: string): { handwriting: string; normal: string; heading: string; code: string; size: number; color: string; lineSpacing: number; baselineOffset: number; paragraphSpacing: number; writingMode: 'handwriting' | 'normal' } {
  const fallback = { handwriting: 'Caveat', normal: 'Inter', heading: 'Georgia', code: 'JetBrains Mono', size: 16, color: '#414740', lineSpacing: 33, baselineOffset: 104, paragraphSpacing: 0, writingMode: 'handwriting' as const }
  try {
    const parsed: unknown = JSON.parse(value)
    if (!isRecord(parsed)) return fallback
    return { handwriting: cleanText(parsed.handwriting, 100) || fallback.handwriting, normal: cleanText(parsed.normal, 100) || fallback.normal, heading: cleanText(parsed.heading, 100) || fallback.heading, code: cleanText(parsed.code, 100) || fallback.code, size: Math.min(200, Math.max(6, Number(parsed.size) || fallback.size)), color: typeof parsed.color === 'string' && /^#[0-9a-f]{6}$/i.test(parsed.color) ? parsed.color : fallback.color, lineSpacing: Math.min(100, Math.max(16, Number(parsed.lineSpacing) || fallback.lineSpacing)), baselineOffset: Math.min(180, Math.max(32, Number(parsed.baselineOffset) || fallback.baselineOffset)), paragraphSpacing: Math.min(80, Math.max(0, Number(parsed.paragraphSpacing) || 0)), writingMode: parsed.writingMode === 'normal' ? 'normal' : 'handwriting' }
  } catch { return fallback }
}

function writeInitialStore(store: Record<string, unknown>) {
  if (!Array.isArray(store.notebooks)) return
  const insertNotebook = database.prepare('INSERT OR REPLACE INTO notebooks (id,title,description,category,cover,favorite,folder_id,deleted_at,tags_json,font_defaults_json,paper_appearance,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
  const insertPage = database.prepare('INSERT OR REPLACE INTO pages (id,notebook_id,position,title,content,paper,size,orientation,width_mm,height_mm,drawing,layout_version,legacy_content,deleted_at,original_position,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
  const insertFolder = database.prepare('INSERT OR REPLACE INTO folders (id,name,parent_id,position) VALUES (?,?,?,?)')
  let insertSearch: ReturnType<Database['prepare']> | null = null
  try { database.run('DELETE FROM page_search'); insertSearch = database.prepare('INSERT INTO page_search (page_id,notebook_id,page_title,content) VALUES (?,?,?,?)') } catch { insertSearch = null }
  database.run('BEGIN')
  try {
    database.run('DELETE FROM pages')
    database.run('DELETE FROM notebooks')
    database.run('DELETE FROM folders')
    for (const folder of Array.isArray(store.folders) ? store.folders : []) if (isRecord(folder)) insertFolder.run([cleanText(folder.id, 100), cleanText(folder.name, 120), typeof folder.parentId === 'string' ? folder.parentId : null, Number(folder.position) || 0])
    for (const item of store.notebooks) {
      if (!isRecord(item) || typeof item.id !== 'string') continue
      const incomingDefaults = isRecord(item.fontDefaults) ? item.fontDefaults : {}
      const fontDefaults = { handwriting: cleanText(incomingDefaults.handwriting, 100) || 'Caveat', normal: cleanText(incomingDefaults.normal, 100) || 'Inter', heading: cleanText(incomingDefaults.heading, 100) || 'Georgia', code: cleanText(incomingDefaults.code, 100) || 'JetBrains Mono', size: Math.min(200, Math.max(6, Number(incomingDefaults.size) || 16)), color: typeof incomingDefaults.color === 'string' && /^#[0-9a-f]{6}$/i.test(incomingDefaults.color) ? incomingDefaults.color : '#414740', lineSpacing: Math.min(100, Math.max(16, Number(incomingDefaults.lineSpacing) || 33)), baselineOffset: Math.min(180, Math.max(32, Number(incomingDefaults.baselineOffset) || 104)), paragraphSpacing: Math.min(80, Math.max(0, Number(incomingDefaults.paragraphSpacing) || 0)), writingMode: incomingDefaults.writingMode === 'normal' ? 'normal' : 'handwriting' }
      const paperAppearance = ['light', 'dark', 'automatic'].includes(String(item.paperAppearance)) ? String(item.paperAppearance) : 'light'
      const notebook: NotebookRow = { id: cleanText(item.id, 100), title: cleanText(item.title, 300), description: cleanText(item.description, 2000), category: cleanText(item.category, 100), cover: cleanText(item.cover, 200), favorite: item.favorite ? 1 : 0, folder_id: typeof item.folderId === 'string' ? item.folderId : null, deleted_at: typeof item.deletedAt === 'string' ? item.deletedAt : null, tags_json: JSON.stringify(Array.isArray(item.tags) ? item.tags.filter(tag => typeof tag === 'string').slice(0, 100) : []), font_defaults_json: JSON.stringify(fontDefaults), paper_appearance: paperAppearance, updated_at: cleanText(item.updatedAt, 64) || new Date().toISOString() }
      insertNotebook.run([notebook.id, notebook.title, notebook.description, notebook.category, notebook.cover, notebook.favorite, notebook.folder_id, notebook.deleted_at, notebook.tags_json, notebook.font_defaults_json, notebook.paper_appearance, notebook.updated_at])
      if (Array.isArray(item.pages)) item.pages.forEach((page, position) => {
        if (!isRecord(page) || typeof page.id !== 'string') return
        const width = Math.min(1000, Math.max(50, Number(page.widthMm) || 210)); const height = Math.min(1000, Math.max(50, Number(page.heightMm) || 297))
        const size = ['A4', 'A5', 'A6', 'Letter', 'Legal', 'Custom'].includes(String(page.size)) ? String(page.size) : 'A4'
        const orientation = page.orientation === 'landscape' ? 'landscape' : 'portrait'
        const row: PageRow = { id: cleanText(page.id, 100), notebook_id: notebook.id, position, title: cleanText(page.title, 300), content: cleanText(page.content, 10_000_000), paper: cleanText(page.paper, 100), size, orientation, width_mm: orientation === 'landscape' ? height : width, height_mm: orientation === 'landscape' ? width : height, drawing: typeof page.drawing === 'string' ? cleanText(page.drawing, 15_000_000) : null, layout_version: Math.max(0, Math.min(1, Number(page.layoutVersion) || 0)), legacy_content: typeof page.legacyContent === 'string' ? cleanText(page.legacyContent, 10_000_000) : null, deleted_at: typeof page.deletedAt === 'string' ? page.deletedAt : null, original_position: Number.isInteger(page.originalPosition) ? Number(page.originalPosition) : null, updated_at: cleanText(page.updatedAt, 64) || new Date().toISOString() }
        insertPage.run([row.id, row.notebook_id, row.position, row.title, row.content, row.paper, row.size, row.orientation, width, height, row.drawing, row.layout_version, row.legacy_content, row.deleted_at, row.original_position, row.updated_at])
        if (!row.deleted_at) insertSearch?.run([row.id, row.notebook_id, row.title, row.content.replace(/<[^>]*>/g, ' ')])
      })
    }
    if (Array.isArray(store.stickyNotes)) {
      database.run('DELETE FROM sticky_notes')
      const insertSticky = database.prepare('INSERT INTO sticky_notes(id,content,color,font_size,x,y,width,height,launch) VALUES(?,?,?,?,?,?,?,?,?)')
      for (const note of store.stickyNotes) if (isRecord(note) && typeof note.id === 'string') {
        const color = typeof note.color === 'string' && /^#[0-9a-f]{6}$/i.test(note.color) ? note.color : '#fff1bd'
        insertSticky.run([cleanText(note.id, 100), cleanText(note.content, 100_000), color, Math.min(32, Math.max(11, Number(note.font_size) || 15)), Number(note.x) || 80, Number(note.y) || 80, Math.min(1400, Math.max(230, Number(note.width) || 300)), Math.min(1200, Math.max(190, Number(note.height) || 270)), note.launch === 0 ? 0 : 1])
      }
      insertSticky.free()
    }
    database.run('COMMIT')
  } catch (error) { database.run('ROLLBACK'); throw error }
  insertNotebook.free(); insertPage.free(); insertFolder.free(); insertSearch?.free()
}

function readStore() {
  const notebooks = database.exec('SELECT * FROM notebooks ORDER BY updated_at DESC')
  const pages = database.exec('SELECT * FROM pages ORDER BY notebook_id, position')
  const folders = database.exec('SELECT * FROM folders ORDER BY position, name')
  const toRows = <T,>(result: typeof pages) => (result[0]?.values ?? []).map(values => Object.fromEntries(result[0].columns.map((column, index) => [column, values[index]])) as T)
  const pageRows = toRows<PageRow>(pages)
  const notebookRows = toRows<NotebookRow>(notebooks)
  const folderRows = toRows<{ id: string; name: string; parent_id: string | null; position: number }>(folders)
  return {
    notebooks: notebookRows.map(row => ({ id: row.id, title: row.title, description: row.description, category: row.category, cover: row.cover, favorite: Boolean(row.favorite), folderId: row.folder_id, deletedAt: row.deleted_at ?? undefined, tags: parseTags(row.tags_json), fontDefaults: parseFontDefaults(row.font_defaults_json), paperAppearance: ['light', 'dark', 'automatic'].includes(row.paper_appearance) ? row.paper_appearance : 'light', updatedAt: row.updated_at, pages: pageRows.filter(page => page.notebook_id === row.id).map(page => ({ id: page.id, title: page.title, content: page.content, paper: page.paper, size: page.size, orientation: page.orientation, widthMm: page.width_mm, heightMm: page.height_mm, drawing: page.drawing ?? undefined, layoutVersion: page.layout_version ?? 0, legacyContent: page.legacy_content ?? undefined, deletedAt: page.deleted_at ?? undefined, originalPosition: page.original_position ?? undefined, updatedAt: page.updated_at })) })),
    folders: folderRows.map(row => ({ id: row.id, name: row.name, parentId: row.parent_id, position: row.position })), activeNotebookId: null as string | null,
  }
}

async function persistDatabase() { const tempPath = `${databasePath}.tmp`; await fs.writeFile(tempPath, Buffer.from(database.export())); await fs.rename(tempPath, databasePath) }
async function createWindow() {
  const window = new BrowserWindow({ width: 1440, height: 920, minWidth: 1040, minHeight: 700, backgroundColor: '#f6f4ef', title: 'InkBook', icon: path.join(__dirname, 'inkbook.ico'), webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } })
  mainWindow = window
  const publishFullscreen = () => { if (!window.isDestroyed()) window.webContents.send('inkbook:fullscreen:changed', window.isFullScreen()) }
  window.on('enter-full-screen', publishFullscreen)
  window.on('leave-full-screen', publishFullscreen)
  window.on('closed', () => { if (mainWindow === window) mainWindow = null })
  if (process.env.VITE_DEV_SERVER_URL) await window.loadURL(process.env.VITE_DEV_SERVER_URL)
  else await window.loadFile(path.join(__dirname, '../dist/index.html'))
}

function getFullscreenWindow(event: Electron.IpcMainInvokeEvent) {
  const window = BrowserWindow.fromWebContents(event.sender)
  if (!window || window !== mainWindow || window.isDestroyed()) throw new Error('Fullscreen is only available from the main InkBook window.')
  return window
}

async function openStickyNote(id: string) {
  const existing = stickyWindows.get(id)
  if (existing && !existing.isDestroyed()) { existing.show(); existing.focus(); return }
  const rows = database.exec('SELECT * FROM sticky_notes WHERE id = ?', [id])[0]
  const values = rows?.values[0]
  if (!values) return
  const columns = rows.columns
  const note = Object.fromEntries(columns.map((column, index) => [column, values[index]])) as { x: number; y: number; width: number; height: number; color: string }
  const window = new BrowserWindow({ width: note.width || 300, height: note.height || 270, x: note.x, y: note.y, minWidth: 230, minHeight: 190, frame: false, alwaysOnTop: true, backgroundColor: note.color || '#fff1bd', title: 'InkBook Sticky Note', icon: path.join(__dirname, 'inkbook.ico'), webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } })
  stickyWindows.set(id, window)
  let boundsTimer: ReturnType<typeof setTimeout>
  const saveBounds = () => {
    clearTimeout(boundsTimer)
    boundsTimer = setTimeout(() => { if (!window.isDestroyed()) { const bounds = window.getBounds(); database.run('UPDATE sticky_notes SET x=?,y=?,width=?,height=? WHERE id=?', [bounds.x, bounds.y, bounds.width, bounds.height, id]); void persistDatabase() } }, 300)
  }
  window.on('move', saveBounds)
  window.on('resize', saveBounds)
  window.on('closed', () => stickyWindows.delete(id))
  await window.loadFile(path.join(__dirname, '../dist/index.html'), { query: { sticky: id } })
}

app.whenReady().then(async () => {
  databasePath = path.join(app.getPath('userData'), 'inkbook.sqlite')
  const SQL = await initSqlJs({ locateFile: file => path.join(path.dirname(require.resolve('sql.js')), file) })
  try { database = new SQL.Database(new Uint8Array(await fs.readFile(databasePath))) } catch { database = new SQL.Database() }
  database.run(await fs.readFile(path.join(__dirname, 'schema.sql'), 'utf8'))
  try { database.run('ALTER TABLE notebooks ADD COLUMN deleted_at TEXT') } catch { /* Existing databases already contain this column. */ }
  try { database.run("ALTER TABLE notebooks ADD COLUMN font_defaults_json TEXT NOT NULL DEFAULT '{}'") } catch { /* Existing databases already contain this column. */ }
  try { database.run("ALTER TABLE notebooks ADD COLUMN paper_appearance TEXT NOT NULL DEFAULT 'light'") } catch { /* Existing databases already contain this column. */ }
  for (const statement of ["ALTER TABLE pages ADD COLUMN size TEXT NOT NULL DEFAULT 'A4'", "ALTER TABLE pages ADD COLUMN orientation TEXT NOT NULL DEFAULT 'portrait'", 'ALTER TABLE pages ADD COLUMN width_mm REAL NOT NULL DEFAULT 210', 'ALTER TABLE pages ADD COLUMN height_mm REAL NOT NULL DEFAULT 297', 'ALTER TABLE pages ADD COLUMN layout_version INTEGER NOT NULL DEFAULT 0', 'ALTER TABLE pages ADD COLUMN legacy_content TEXT', 'ALTER TABLE pages ADD COLUMN deleted_at TEXT', 'ALTER TABLE pages ADD COLUMN original_position INTEGER']) try { database.run(statement) } catch { /* Existing databases already contain this column. */ }
  try { database.run('CREATE VIRTUAL TABLE IF NOT EXISTS page_search USING fts5(page_id UNINDEXED, notebook_id UNINDEXED, page_title, content)') } catch {
    database.run('CREATE TABLE IF NOT EXISTS page_search (page_id TEXT PRIMARY KEY, notebook_id TEXT NOT NULL, page_title TEXT NOT NULL, content TEXT NOT NULL)')
    database.run('CREATE INDEX IF NOT EXISTS page_search_notebook ON page_search(notebook_id)')
    database.run('CREATE INDEX IF NOT EXISTS page_search_title ON page_search(page_title)')
  }
  if (database.exec('SELECT COUNT(*) FROM notebooks')[0]?.values[0]?.[0] === 0) {
    const legacyPath = path.join(app.getPath('userData'), 'inkbook-data.json')
    try { const legacy: unknown = JSON.parse(await fs.readFile(legacyPath, 'utf8')); if (isRecord(legacy)) writeInitialStore(legacy) } catch { /* First launch: the renderer supplies the welcome notebook. */ }
  }

  ipcMain.handle('inkbook:load', () => readStore())
  ipcMain.handle('inkbook:google:status', () => googleStatus())
  ipcMain.handle('inkbook:google:connect', () => connectGoogle())
  ipcMain.handle('inkbook:google:disconnect', () => disconnectGoogle())
  ipcMain.handle('inkbook:google:sync', async (_event, store: unknown) => {
    if (!isRecord(store) || !Array.isArray(store.notebooks)) throw new Error('Invalid notebook data for Google Drive sync.')
    const result = await syncGoogleLibrary(store)
    if (result.store) { writeInitialStore(result.store); await persistDatabase() }
    return result
  })
  ipcMain.handle('inkbook:search', (_event, rawQuery: unknown) => {
    const query = cleanText(rawQuery, 200).trim().toLowerCase()
    if (!query) return []
    const pattern = `%${query.replace(/[/%_]/g, character => `/${character}`)}%`
    const rows = database.exec("SELECT page_id,page_search.notebook_id,page_title FROM page_search JOIN notebooks ON notebooks.id=page_search.notebook_id JOIN pages ON pages.id=page_search.page_id WHERE notebooks.deleted_at IS NULL AND pages.deleted_at IS NULL AND (lower(page_title) LIKE ? ESCAPE '/' OR lower(content) LIKE ? ESCAPE '/') LIMIT 100", [pattern, pattern])[0]
    return (rows?.values ?? []).map(([pageId, notebookId, pageTitle]) => ({ pageId, notebookId, pageTitle }))
  })
  ipcMain.handle('inkbook:save', async (_event, store: unknown) => {
    if (!isRecord(store) || !Array.isArray(store.notebooks) || store.notebooks.length > 10000) throw new Error('Invalid notebook data')
    writeInitialStore(store)
    await persistDatabase()
    return true
  })
  ipcMain.handle('inkbook:export-markdown', async (_event, name: unknown, content: unknown) => {
    if (typeof name !== 'string' || !/^[\w .-]{1,80}\.md$/i.test(name) || typeof content !== 'string') throw new Error('Invalid export request')
    const { canceled, filePath } = await dialog.showSaveDialog({ defaultPath: name, filters: [{ name: 'Markdown', extensions: ['md'] }] })
    if (canceled || !filePath) return false
    await fs.writeFile(filePath, content, 'utf8'); return true
  })
  ipcMain.handle('inkbook:export-text', async (_event, name: unknown, content: unknown) => {
    if (typeof name !== 'string' || !/^[\w .-]{1,80}\.txt$/i.test(name) || typeof content !== 'string') throw new Error('Invalid text export request')
    const { canceled, filePath } = await dialog.showSaveDialog({ defaultPath: name, filters: [{ name: 'Plain text', extensions: ['txt'] }] })
    if (canceled || !filePath) return false
    await fs.writeFile(filePath, content, 'utf8'); return true
  })
  ipcMain.handle('inkbook:export-backup', async () => {
    const { canceled, filePath } = await dialog.showSaveDialog({ defaultPath: 'InkBook-backup.inkbook', filters: [{ name: 'InkBook backup', extensions: ['inkbook'] }] })
    if (canceled || !filePath) return false
    const stickyResult = database.exec('SELECT * FROM sticky_notes')
    const stickyNotes = (stickyResult[0]?.values ?? []).map(values => Object.fromEntries(stickyResult[0].columns.map((column, index) => [column, values[index]])))
    await fs.writeFile(filePath, JSON.stringify({ ...readStore(), stickyNotes }, null, 2), 'utf8'); return true
  })
  ipcMain.handle('inkbook:import-backup', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: 'InkBook backup', extensions: ['inkbook', 'json'] }] })
    if (canceled || !filePaths[0]) return null
    const stat = await fs.stat(filePaths[0]); if (stat.size > 100_000_000) throw new Error('Backup is too large')
    const data: unknown = JSON.parse(await fs.readFile(filePaths[0], 'utf8'))
    if (!isRecord(data) || !Array.isArray(data.notebooks) || !data.notebooks.every(book => isRecord(book) && typeof book.id === 'string' && typeof book.title === 'string' && Array.isArray(book.pages) && book.pages.every(page => isRecord(page) && typeof page.id === 'string' && typeof page.content === 'string'))) throw new Error('This is not a valid InkBook backup')
    if (data.stickyNotes !== undefined && (!Array.isArray(data.stickyNotes) || !data.stickyNotes.every(note => isRecord(note) && typeof note.id === 'string' && typeof note.content === 'string'))) throw new Error('This backup contains invalid sticky notes')
    return data
  })
  ipcMain.handle('inkbook:restore-backup', async (_event, data: unknown) => {
    if (!isRecord(data) || !Array.isArray(data.notebooks) || !data.notebooks.every(book => isRecord(book) && typeof book.id === 'string' && typeof book.title === 'string' && Array.isArray(book.pages) && book.pages.every(page => isRecord(page) && typeof page.id === 'string' && typeof page.content === 'string'))) throw new Error('Invalid backup data')
    writeInitialStore(data)
    await persistDatabase()
    return readStore()
  })
  ipcMain.handle('inkbook:export-pdf', async (_event, name: unknown, requestValue: unknown) => {
    if (typeof name === 'string' && isRecord(requestValue) && typeof requestValue.html === 'string') {
      if (requestValue.html.length > 25_000_000 || /<script\b|<iframe\b|javascript:/i.test(requestValue.html)) throw new Error('Invalid PDF export request')
      const { canceled, filePath } = await dialog.showSaveDialog({ defaultPath: name.endsWith('.pdf') ? name : `${name}.pdf`, filters: [{ name: 'PDF document', extensions: ['pdf'] }] })
      if (canceled || !filePath) return false
      const printWindow = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } })
      try { await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(requestValue.html)}`); await printWindow.webContents.executeJavaScript('document.fonts.ready.then(() => true)'); const pdf = await printWindow.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true }); await fs.writeFile(filePath, pdf); return true } finally { printWindow.destroy() }
    }
    if (typeof name !== 'string' || !isRecord(requestValue) || !Array.isArray(requestValue.pages) || requestValue.pages.length < 1 || requestValue.pages.length > 200 || typeof requestValue.includeNotebookBackground !== 'boolean' || !['light', 'dark'].includes(String(requestValue.paperAppearance))) throw new Error('Invalid PDF export request')
    const request = requestValue as unknown as PdfExportRequest
    if (!request.pages.every(page => isRecord(page) && typeof page.id === 'string' && typeof page.title === 'string' && typeof page.paper === 'string' && typeof page.content === 'string' && !/<script\b|<iframe\b|javascript:/i.test(page.content) && Number.isFinite(page.widthMm) && Number.isFinite(page.heightMm) && page.widthMm >= 50 && page.widthMm <= 1000 && page.heightMm >= 50 && page.heightMm <= 1000 && Number.isFinite(page.lineSpacing) && Number.isFinite(page.firstLine) && (page.drawing === undefined || typeof page.drawing === 'string'))) throw new Error('Invalid PDF page data')
    if (JSON.stringify(request).length > 25_000_000) throw new Error('PDF export is too large')
    const { canceled, filePath } = await dialog.showSaveDialog({ defaultPath: name.endsWith('.pdf') ? name : `${name}.pdf`, filters: [{ name: 'PDF document', extensions: ['pdf'] }] })
    if (canceled || !filePath) return false
    const debugDirectory = path.join(app.getPath('temp'), 'InkBook', 'pdf-export-debug')
    const debugLogPath = path.join(debugDirectory, 'last-export.jsonl')
    const record = async (event: string, details: Record<string, unknown>) => {
      const row = JSON.stringify({ timestamp: new Date().toISOString(), event, ...details })
      console.info(`[InkBook PDF export] ${row}`)
      await fs.appendFile(debugLogPath, `${row}\n`, 'utf8')
    }
    await fs.mkdir(debugDirectory, { recursive: true })
    await fs.writeFile(debugLogPath, '', 'utf8')
    await record('received-page-data', {
      includeNotebookBackground: request.includeNotebookBackground,
      selectedNotebookBackgroundTypes: request.pages.map(page => page.paper),
      pageBackgroundColor: request.includeNotebookBackground && request.paperAppearance === 'dark' ? '#252629' : '#fffefa',
      pageDimensionsMm: request.pages.map(({ widthMm, heightMm }) => ({ widthMm, heightMm })),
      lineSpacingAndFirstLine: request.pages.map(({ lineSpacing, firstLine }) => ({ lineSpacing, firstLine })),
      sourceDrawingCount: request.pages.filter(page => page.drawing).length,
      sourceContentLengths: request.pages.map(page => page.content.length),
      dpiTarget: 300,
      debugDirectory,
    })
    const captureScale = 300 / 96
    const patternColors: Record<string, { light: [number, number, number]; dark: [number, number, number] }> = {
      ruled: { light: [223, 230, 232], dark: [60, 62, 66] },
      wide: { light: [223, 230, 232], dark: [60, 62, 66] },
      college: { light: [223, 230, 232], dark: [60, 62, 66] },
      narrow: { light: [223, 230, 232], dark: [60, 62, 66] },
      grid: { light: [225, 230, 225], dark: [54, 56, 60] },
      dots: { light: [207, 216, 204], dark: [60, 63, 67] },
    }
    const countPatternPixels = (image: Electron.NativeImage, color: [number, number, number], fill: [number, number, number]) => {
      const { width, height } = image.getSize()
      const bitmap = image.toBitmap()
      // The upper page contains the title and first content block. Sample
      // below that area so their antialiased edges cannot masquerade as lines.
      const firstSampleRow = Math.floor(height * 0.35)
      let count = 0
      for (let y = firstSampleRow; y < height; y++) {
        const rowOffset = y * width * 4
        for (let x = 0; x < width; x++) {
          const offset = rowOffset + x * 4
          const blue = bitmap[offset], green = bitmap[offset + 1], red = bitmap[offset + 2]
          const matchesPattern = Math.abs(red - color[0]) <= 28 && Math.abs(green - color[1]) <= 28 && Math.abs(blue - color[2]) <= 28
          const differsFromPaper = Math.abs(red - fill[0]) >= 5 && Math.abs(green - fill[1]) >= 5 && Math.abs(blue - fill[2]) >= 5
          if (matchesPattern && differsFromPaper) count++
        }
      }
      return count
    }
    const readCornerPixels = (image: Electron.NativeImage) => {
      const { width, height } = image.getSize()
      const bitmap = image.toBitmap()
      const points = [[1, 1], [Math.max(0, width - 2), 1], [1, Math.max(0, height - 2)], [Math.max(0, width - 2), Math.max(0, height - 2)]]
      return points.map(([x, y]) => {
        const offset = (y * width + x) * 4
        return [bitmap[offset + 2], bitmap[offset + 1], bitmap[offset]]
      })
    }
    let printWindow: BrowserWindow | null = null
    try {
      const maxCaptureWidth = Math.max(...request.pages.map(page => Math.ceil(page.widthMm * 96 / 25.4 * captureScale)))
      const maxCaptureHeight = Math.max(...request.pages.map(page => Math.ceil(page.heightMm * 96 / 25.4 * captureScale)))
      const workArea = screen.getPrimaryDisplay().workAreaSize
      printWindow = new BrowserWindow({ show: false, width: Math.min(maxCaptureWidth, workArea.width), height: Math.min(maxCaptureHeight, workArea.height), useContentSize: true, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } })
      await printWindow.loadFile(path.resolve(__dirname, '../dist/pdf-export.html'))
      const pageReports: Array<Record<string, unknown>> = []
      const capturedPages: Array<{ tiles: CapturedPdfTile[]; pixelWidth: number; pixelHeight: number; widthMm: number; heightMm: number }> = []
      for (let index = 0; index < request.pages.length; index++) {
        const page = request.pages[index]
        const renderReady = await printWindow.webContents.executeJavaScript(`window.renderInkbookPdfPage(${JSON.stringify(page)}, ${request.includeNotebookBackground}, ${request.paperAppearance === 'dark'}, ${captureScale})`)
        const outputWidth = Math.ceil(Number(renderReady.width))
        const outputHeight = Math.ceil(Number(renderReady.height))
        const logicalWidth = Number(renderReady.width)
        const logicalHeight = Number(renderReady.height)
        const geometry = await printWindow.webContents.executeJavaScript(`(() => { const root = document.querySelector('#pdf-root'); const stage = document.querySelector('.pdf-capture-page'); const sheet = stage?.querySelector('.paper-sheet'); const svg = sheet?.querySelector('.paper-background-svg'); const rect = element => { const value = element?.getBoundingClientRect(); return value ? { x: value.x, y: value.y, width: value.width, height: value.height } : null }; return { viewport: { width: root?.clientWidth ?? 0, height: root?.clientHeight ?? 0 }, stage: rect(stage), sheet: rect(sheet), background: rect(svg) }; })()`)
        const originMatches = geometry.stage?.x === 0 && geometry.stage?.y === 0 && geometry.sheet?.x === 0 && geometry.sheet?.y === 0
        const stageMatchesCapture = geometry.stage && Math.abs(geometry.stage.width - outputWidth) <= 0.01 && Math.abs(geometry.stage.height - outputHeight) <= 0.01
        const sheetMatchesLogicalPage = geometry.sheet && Math.abs(geometry.sheet.width - logicalWidth) <= 0.1 && Math.abs(geometry.sheet.height - logicalHeight) <= 0.1
        const backgroundMatchesSheet = !geometry.background || (Math.abs(geometry.background.x - geometry.sheet.x) <= 0.1 && Math.abs(geometry.background.y - geometry.sheet.y) <= 0.1 && Math.abs(geometry.background.width - geometry.sheet.width) <= 0.1 && Math.abs(geometry.background.height - geometry.sheet.height) <= 0.1)
        if (!geometry?.stage || !geometry?.sheet || geometry.viewport.width < 1 || geometry.viewport.height < 1 || !originMatches || !stageMatchesCapture || !sheetMatchesLogicalPage || !backgroundMatchesSheet) throw new Error(`Page ${index + 1} renderer geometry does not match the logical page at origin: ${JSON.stringify({ logicalWidth, logicalHeight, outputWidth, outputHeight, ...geometry })}`)
        const tiles: CapturedPdfTile[] = []
        for (let y = 0; y < outputHeight; y += geometry.viewport.height) {
          const tileHeight = Math.min(geometry.viewport.height, outputHeight - y)
          for (let x = 0; x < outputWidth; x += geometry.viewport.width) {
            const tileWidth = Math.min(geometry.viewport.width, outputWidth - x)
            const position = await printWindow.webContents.executeJavaScript(`new Promise(resolve => { const stage = document.querySelector('.pdf-capture-page'); stage.style.transform = 'translate(${-x}px, ${-y}px)'; requestAnimationFrame(() => requestAnimationFrame(() => { const rect = stage.getBoundingClientRect(); resolve({ x: rect.x, y: rect.y, width: rect.width, height: rect.height }); })); })`)
            if (Math.abs(position.x + x) > 1 || Math.abs(position.y + y) > 1 || Math.abs(position.width - outputWidth) > 1 || Math.abs(position.height - outputHeight) > 1) throw new Error(`Capture tile ${index + 1} at ${x},${y} does not align with its page: ${JSON.stringify(position)}`)
            const image = await printWindow.webContents.capturePage({ x: 0, y: 0, width: tileWidth, height: tileHeight })
            tiles.push({ image, x, y, width: tileWidth, height: tileHeight })
          }
        }
        // Every page is reused in the same renderer window. Remove the final
        // tile translation and flush layout before inspecting or rendering the
        // next page, otherwise page N+1 may inherit page N's negative offset.
        await printWindow.webContents.executeJavaScript("new Promise(resolve => { const stage = document.querySelector('.pdf-capture-page'); if (stage) { stage.style.removeProperty('transform'); void stage.getBoundingClientRect(); } requestAnimationFrame(() => requestAnimationFrame(resolve)); })")
        const image = stitchCapturedPage(tiles, outputWidth, outputHeight)
        const imageSize = image.getSize()
        const pngPath = path.join(debugDirectory, `captured-page-${index + 1}-${page.paper}.png`)
        await fs.writeFile(pngPath, image.toPNG())
        const colors = request.includeNotebookBackground ? patternColors[page.paper] : undefined
        const patternColor = colors ? (request.paperAppearance === 'dark' ? colors.dark : colors.light) : undefined
        const expectedFill: [number, number, number] = request.includeNotebookBackground && request.paperAppearance === 'dark' ? [37, 38, 41] : [255, 254, 250]
        const visiblePatternPixels = patternColor ? countPatternPixels(image, patternColor, expectedFill) : 0
        const cornerPixels = readCornerPixels(image)
        const matchingBackgroundCorners = cornerPixels.filter(pixel => pixel.every((channel, channelIndex) => Math.abs(channel - expectedFill[channelIndex]) <= 22)).length
        const expectedPattern = Boolean(patternColor)
        const expectedAspect = page.widthMm / page.heightMm
        const capturedAspect = imageSize.width / imageSize.height
        const report = { page: index + 1, paper: page.paper, dimensionsMm: { width: page.widthMm, height: page.heightMm }, capturedPixels: imageSize, rendererGeometry: geometry, tileCount: tiles.length, targetDpi: captureScale * 96, capturedAspect, expectedAspect, expectedFill, cornerPixels, matchingBackgroundCorners, visiblePatternPixels, hasDrawing: Boolean(page.drawing), hasContent: page.content.length > 0, pngPath }
        await record('captured-page-png', report)
        if (imageSize.width !== outputWidth || imageSize.height !== outputHeight || Math.abs(capturedAspect - expectedAspect) > 0.002) throw new Error(`Captured page ${index + 1} dimensions do not match the logical page: expected ${outputWidth}×${outputHeight}, captured ${imageSize.width}×${imageSize.height}; see ${pngPath}`)
        const minimumVisiblePatternPixels = Math.max(200, Math.floor(imageSize.width * imageSize.height * 0.0008))
        if (expectedPattern && visiblePatternPixels < minimumVisiblePatternPixels) throw new Error(`Paper pattern was not visible enough in captured PNG for page ${index + 1}: ${visiblePatternPixels} pixels found, ${minimumVisiblePatternPixels} required. Inspect ${pngPath}`)
        capturedPages.push({ tiles, pixelWidth: outputWidth, pixelHeight: outputHeight, widthMm: page.widthMm, heightMm: page.heightMm })
        pageReports.push(report)
      }
      const pdfBytes = await createCapturedPagePdf(capturedPages)
      await fs.writeFile(filePath, pdfBytes)
      await record('saved-capture-pdf', { filePath, bytes: pdfBytes.byteLength, pageReports, debugDirectory, dpiTarget: captureScale * 96 })
      return true
    } catch (error) {
      await record('export-error', { filePath, debugDirectory, message: error instanceof Error ? error.message : String(error), stack: error instanceof Error ? error.stack : null })
      throw error
    } finally {
      printWindow?.destroy()
    }
  })
  ipcMain.handle('inkbook:import-image', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }] })
    if (canceled || !filePaths[0]) return null
    const stat = await fs.stat(filePaths[0]); if (stat.size > 20_000_000) throw new Error('Images must be smaller than 20 MB')
    const extension = path.extname(filePaths[0]).toLowerCase().slice(1).replace('jpg', 'jpeg')
    return `data:image/${extension};base64,${(await fs.readFile(filePaths[0])).toString('base64')}`
  })
  ipcMain.handle('inkbook:import-pdf', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: 'PDF documents', extensions: ['pdf'] }] })
    if (canceled || !filePaths[0]) return null
    const stat = await fs.stat(filePaths[0]); if (stat.size > 40_000_000) throw new Error('PDFs must be smaller than 40 MB')
    return `data:application/pdf;base64,${(await fs.readFile(filePaths[0])).toString('base64')}`
  })
  ipcMain.handle('inkbook:import-text', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: 'Text and Markdown', extensions: ['txt', 'md', 'markdown'] }] })
    if (canceled || !filePaths[0]) return null
    const stat = await fs.stat(filePaths[0]); if (stat.size > 10_000_000) throw new Error('Text files must be smaller than 10 MB')
    return { name: path.basename(filePaths[0]), extension: path.extname(filePaths[0]).toLowerCase(), content: await fs.readFile(filePaths[0], 'utf8') }
  })

  ipcMain.handle('inkbook:sticky:create', async () => {
    const id = randomUUID()
    database.run('INSERT INTO sticky_notes(id,content,color,font_size,x,y,width,height,launch) VALUES(?,?,?,?,?,?,?,?,1)', [id, '', '#fff1bd', 15, 90, 90, 300, 270])
    await persistDatabase(); await openStickyNote(id); return id
  })
  ipcMain.handle('inkbook:sticky:load', (_event, id: unknown) => {
    if (typeof id !== 'string') return null
    const result = database.exec('SELECT * FROM sticky_notes WHERE id = ?', [id])[0]
    if (!result?.values[0]) return null
    return Object.fromEntries(result.columns.map((column, index) => [column, result.values[0][index]]))
  })
  ipcMain.handle('inkbook:sticky:save', async (_event, note: unknown) => {
    if (!isRecord(note) || typeof note.id !== 'string' || typeof note.content !== 'string' || typeof note.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(note.color)) throw new Error('Invalid sticky note')
    database.run('UPDATE sticky_notes SET content=?,color=?,font_size=? WHERE id=?', [note.content.slice(0, 100_000), note.color, Math.min(32, Math.max(11, Number(note.fontSize) || 15)), note.id])
    const window = stickyWindows.get(note.id); if (window && !window.isDestroyed()) window.setBackgroundColor(String(note.color))
    await persistDatabase(); return true
  })
  ipcMain.handle('inkbook:sticky:close', (_event, id: unknown) => { if (typeof id === 'string') stickyWindows.get(id)?.close() })
  ipcMain.handle('inkbook:sticky:delete', async (_event, id: unknown) => {
    if (typeof id !== 'string') return false
    stickyWindows.get(id)?.close(); database.run('DELETE FROM sticky_notes WHERE id=?', [id]); await persistDatabase(); return true
  })
  ipcMain.handle('inkbook:startup:get', () => app.getLoginItemSettings().openAtLogin)
  ipcMain.handle('inkbook:startup:set', (_event, enabled: unknown) => {
    if (typeof enabled !== 'boolean') throw new Error('Startup preference must be boolean')
    app.setLoginItemSettings({ openAtLogin: enabled, path: process.execPath, args: app.isPackaged ? [] : [app.getAppPath()] })
    return app.getLoginItemSettings().openAtLogin
  })
  ipcMain.handle('inkbook:fullscreen:get', event => getFullscreenWindow(event).isFullScreen())
  ipcMain.handle('inkbook:fullscreen:enter', event => { const window = getFullscreenWindow(event); window.setFullScreen(true); return window.isFullScreen() })
  ipcMain.handle('inkbook:fullscreen:exit', event => { const window = getFullscreenWindow(event); window.setFullScreen(false); return window.isFullScreen() })
  ipcMain.handle('inkbook:fullscreen:toggle', event => { const window = getFullscreenWindow(event); window.setFullScreen(!window.isFullScreen()); return window.isFullScreen() })

  await createWindow()
  const startupNotes = database.exec('SELECT id FROM sticky_notes WHERE launch=1')[0]?.values ?? []
  for (const [id] of startupNotes) if (typeof id === 'string') void openStickyNote(id)
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) void createWindow() })
}).catch(async error => {
  const message = error instanceof Error ? `${error.stack ?? error.message}\n` : `${String(error)}\n`
  try { await fs.appendFile(path.join(app.getPath('userData'), 'inkbook-startup.log'), message, 'utf8') } catch { /* Electron may have failed before its data directory is available. */ }
  console.error(message)
  app.exit(1)
})

app.on('before-quit', () => { if (database) { for (const window of stickyWindows.values()) window.destroy(); void persistDatabase().finally(() => database.close()) } })
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
