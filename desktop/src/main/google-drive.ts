import { app, safeStorage, shell } from 'electron'
import { createServer } from 'node:http'
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { promises as fs, readFileSync } from 'node:fs'
import path from 'node:path'

const scopes = ['openid', 'email', 'profile', 'https://www.googleapis.com/auth/drive.file']
const tokenPath = () => path.join(app.getPath('userData'), 'google-session.bin')
const syncPath = () => path.join(app.getPath('userData'), 'google-drive-sync.json')
type Tokens = { access_token: string; refresh_token?: string; expires_at: number }
type Session = Tokens & { email: string; name: string; picture?: string }
type SyncMeta = { folderId?: string; fileId?: string; remoteModifiedTime?: string; localUpdatedAt?: string; notebookFingerprints?: Record<string, string> }
type GoogleFile = { id: string; name: string; modifiedTime?: string; mimeType: string }
let pendingLogin: Promise<void> | null = null

function clientId() {
  let id = process.env.INKBOOK_GOOGLE_CLIENT_ID?.trim()
  if (!id) {
    try { const config = JSON.parse(readFileSync(path.join(app.getPath('userData'), 'google-oauth-client.json'), 'utf8')) as { clientId?: string }; id = config.clientId?.trim() }
    catch { /* Optional publisher configuration. */ }
  }
  if (!id || !id.endsWith('.apps.googleusercontent.com')) throw new Error('Google sign-in is not configured. Add a Google Desktop OAuth client ID to google-oauth-client.json.')
  return id
}
function encrypt(value: string) {
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Windows secure storage is unavailable, so Google sign-in cannot be saved safely.')
  return safeStorage.encryptString(value)
}
async function readSession(): Promise<Session | null> {
  try { return JSON.parse(safeStorage.decryptString(await fs.readFile(tokenPath()))) as Session } catch { return null }
}
async function saveSession(session: Session) { await fs.writeFile(tokenPath(), encrypt(JSON.stringify(session)), { mode: 0o600 }) }
async function readSyncMeta(): Promise<SyncMeta> { try { return JSON.parse(await fs.readFile(syncPath(), 'utf8')) as SyncMeta } catch { return {} } }
async function saveSyncMeta(meta: SyncMeta) { await fs.writeFile(syncPath(), JSON.stringify(meta), { mode: 0o600 }) }
function randomUrlSafe(bytes = 32) { return randomBytes(bytes).toString('base64url') }
function sha256Url(value: string) { return createHash('sha256').update(value).digest('base64url') }

export async function googleStatus() {
  const session = await readSession()
  return { connected: Boolean(session), email: session?.email ?? '', name: session?.name ?? '', picture: session?.picture ?? '', configured: (() => { try { return Boolean(clientId()) } catch { return false } })() }
}

export async function connectGoogle(): Promise<Awaited<ReturnType<typeof googleStatus>>> {
  if (pendingLogin) { await pendingLogin; return googleStatus() }
  pendingLogin = (async () => {
    const id = clientId()
    const verifier = randomUrlSafe(48)
    const challenge = sha256Url(verifier)
    const state = randomUrlSafe(32)
    const callback = await new Promise<{ code: string; redirectUri: string }>((resolve, reject) => {
      const server = createServer((request, response) => {
        const url = new URL(request.url ?? '/', 'http://127.0.0.1')
        if (url.pathname !== '/oauth2callback') { response.writeHead(404).end('Not found'); return }
        const receivedState = Buffer.from(url.searchParams.get('state') ?? '')
        const expectedState = Buffer.from(state)
        if (receivedState.length !== expectedState.length || !timingSafeEqual(receivedState, expectedState)) {
          response.writeHead(400, { 'Content-Type': 'text/plain' }).end('Sign-in state did not match. Return to InkBook and try again.')
          server.close(); reject(new Error('Google sign-in state validation failed.')); return
        }
        const error = url.searchParams.get('error')
        if (error) {
          response.writeHead(400, { 'Content-Type': 'text/html' }).end('<h2>InkBook sign-in was not completed.</h2><p>You can close this tab.</p>')
          server.close(); reject(new Error(`Google sign-in was not completed: ${error}`)); return
        }
        const code = url.searchParams.get('code')
        if (!code) { response.writeHead(400).end('The authorization code is missing.'); server.close(); reject(new Error('Google did not return an authorization code.')); return }
        response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end('<!doctype html><title>InkBook connected</title><meta charset="utf-8"><style>body{font:16px system-ui;max-width:500px;margin:15vh auto;color:#344b39}</style><h2>InkBook is connected</h2><p>You can close this tab and return to InkBook.</p>')
        const address = server.address()
        if (!address || typeof address === 'string') { server.close(); reject(new Error('Could not create a secure local sign-in callback.')); return }
        server.close(() => resolve({ code, redirectUri: `http://127.0.0.1:${address.port}/oauth2callback` }))
      })
      server.on('error', reject)
      server.listen(0, '127.0.0.1', async () => {
        const address = server.address()
        if (!address || typeof address === 'string') { server.close(); reject(new Error('Could not start the local sign-in callback.')); return }
        const redirectUri = `http://127.0.0.1:${address.port}/oauth2callback`
        const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
        url.search = new URLSearchParams({ client_id: id, redirect_uri: redirectUri, response_type: 'code', scope: scopes.join(' '), code_challenge: challenge, code_challenge_method: 'S256', state, access_type: 'offline', prompt: 'consent select_account' }).toString()
        try { await shell.openExternal(url.toString()) } catch (error) { server.close(); reject(error) }
      })
      setTimeout(() => { server.close(); reject(new Error('Google sign-in timed out. Please try again.')) }, 5 * 60_000).unref()
    })
    const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: id, code: callback.code, code_verifier: verifier, grant_type: 'authorization_code', redirect_uri: callback.redirectUri }) })
    const token = await response.json() as Tokens & { expires_in?: number; error_description?: string }
    if (!response.ok || !token.access_token) throw new Error(token.error_description || 'Google could not complete sign-in.')
    const profileResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', { headers: { Authorization: `Bearer ${token.access_token}` } })
    const profile = await profileResponse.json() as { email?: string; name?: string; picture?: string }
    if (!profileResponse.ok || !profile.email) throw new Error('Google did not return an account profile.')
    await saveSession({ access_token: token.access_token, refresh_token: token.refresh_token, expires_at: Date.now() + (token.expires_in ?? 3600) * 1000, email: profile.email, name: profile.name ?? profile.email, picture: profile.picture })
    return
  })()
  try { await pendingLogin; return googleStatus() } finally { pendingLogin = null }
}

async function freshSession(): Promise<Session> {
  const session = await readSession()
  if (!session) throw new Error('Connect a Google account before syncing.')
  if (session.expires_at > Date.now() + 60_000) return session
  if (!session.refresh_token) { await fs.rm(tokenPath(), { force: true }); throw new Error('Google sign-in expired. Connect your account again.') }
  const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: clientId(), refresh_token: session.refresh_token, grant_type: 'refresh_token' }) })
  const token = await response.json() as { access_token?: string; expires_in?: number; error_description?: string }
  if (!response.ok || !token.access_token) { if (response.status === 400 || response.status === 401) await fs.rm(tokenPath(), { force: true }); throw new Error(token.error_description || 'Google session expired. Connect again to continue syncing.') }
  const updated = { ...session, access_token: token.access_token, expires_at: Date.now() + (token.expires_in ?? 3600) * 1000 }
  await saveSession(updated)
  return updated
}
async function driveRequest(url: string, init: RequestInit = {}) {
  const session = await freshSession()
  const response = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${session.access_token}` } })
  if (!response.ok) { const message = await response.text(); throw new Error(`Google Drive request failed (${response.status}): ${message.slice(0, 300)}`) }
  return response
}
async function listFiles(query: string, fields = 'files(id,name,mimeType,modifiedTime)'): Promise<GoogleFile[]> {
  const url = new URL('https://www.googleapis.com/drive/v3/files')
  url.search = new URLSearchParams({ q: query, fields, pageSize: '100', spaces: 'drive' }).toString()
  return (await (await driveRequest(url.toString())).json() as { files?: GoogleFile[] }).files ?? []
}
async function ensureFolder(existingId?: string) {
  if (existingId) {
    const check = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(existingId)}?fields=id,name,mimeType`, { headers: { Authorization: `Bearer ${(await freshSession()).access_token}` } })
    if (check.ok) return existingId
  }
  const folders = await listFiles("name='InkBook' and mimeType='application/vnd.google-apps.folder' and trashed=false")
  if (folders[0]) return folders[0].id
  const response = await driveRequest('https://www.googleapis.com/drive/v3/files?fields=id,name', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'InkBook', mimeType: 'application/vnd.google-apps.folder' }) })
  return (await response.json() as { id: string }).id
}
async function uploadFile(fileId: string | null, name: string, parentId: string, content: string) {
  const bytes = Buffer.from(content, 'utf8')
  const metadata = JSON.stringify({ name, mimeType: 'application/json', ...(fileId ? {} : { parents: [parentId] }) })
  let response: Response
  if (bytes.byteLength <= 5 * 1024 * 1024) {
    const boundary = `inkbook_${randomUrlSafe(12)}`
    const body = Buffer.concat([Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n`), bytes, Buffer.from(`\r\n--${boundary}--` )])
    response = await driveRequest(`https://www.googleapis.com/upload/drive/v3/files${fileId ? `/${encodeURIComponent(fileId)}` : ''}?uploadType=multipart&fields=id,name,modifiedTime`, { method: fileId ? 'PATCH' : 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body })
  } else {
    const sessionResponse = await driveRequest(`https://www.googleapis.com/upload/drive/v3/files${fileId ? `/${encodeURIComponent(fileId)}` : ''}?uploadType=resumable&fields=id,name,modifiedTime`, { method: fileId ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'application/json', 'X-Upload-Content-Length': String(bytes.byteLength) }, body: metadata })
    const uploadUrl = sessionResponse.headers.get('location')
    if (!uploadUrl) throw new Error('Google Drive did not provide an upload session.')
    response = await driveRequest(uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'application/json', 'Content-Length': String(bytes.byteLength) }, body: bytes })
  }
  return await response.json() as GoogleFile
}

function updatedAt(store: { notebooks?: Array<{ updatedAt?: string; pages?: Array<{ updatedAt?: string }> }> }) {
  const dates = (store.notebooks ?? []).flatMap(book => [book.updatedAt, ...(book.pages ?? []).map(page => page.updatedAt)]).filter((date): date is string => Boolean(date))
  return dates.sort().at(-1) ?? new Date().toISOString()
}
function fingerprint(value: unknown) {
  const record = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  const canonical = Array.isArray(record.pages) ? {
    ...record,
    description: record.description ?? '', category: record.category ?? 'Personal', cover: record.cover ?? 'cover-sage', favorite: Boolean(record.favorite),
    folderId: record.folderId ?? null, deletedAt: record.deletedAt ?? null, tags: record.tags ?? [],
    fontDefaults: { handwriting: 'Caveat', normal: 'Inter', heading: 'Georgia', code: 'JetBrains Mono', size: 16, color: '#414740', lineSpacing: 33, baselineOffset: 104, paragraphSpacing: 0, writingMode: 'handwriting', ...(record.fontDefaults as object ?? {}) },
    paperAppearance: record.paperAppearance ?? 'light',
    pages: (record.pages as Array<Record<string, unknown>>).map(page => ({ ...page, paper: page.paper ?? 'ruled', size: page.size ?? 'A4', orientation: page.orientation ?? 'portrait', widthMm: page.widthMm ?? 210, heightMm: page.heightMm ?? 297, drawing: page.drawing ?? null, layoutVersion: page.layoutVersion ?? 0, legacyContent: page.legacyContent ?? null, deletedAt: page.deletedAt ?? null, originalPosition: page.originalPosition ?? null })),
  } : value
  const stable = (input: unknown): unknown => Array.isArray(input) ? input.map(stable) : input && typeof input === 'object' ? Object.fromEntries(Object.entries(input).filter(([, item]) => item !== undefined).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, stable(item)])) : input
  return createHash('sha256').update(JSON.stringify(stable(canonical))).digest('hex')
}
function mergeStores(local: Record<string, unknown>, remote: unknown, baseline: Record<string, string> = {}): { store: Record<string, unknown>; conflict: boolean } {
  if (!remote || typeof remote !== 'object' || !Array.isArray((remote as Record<string, unknown>).notebooks)) throw new Error('The InkBook Drive file is not a valid library backup.')
  const localBooks = (Array.isArray(local.notebooks) ? local.notebooks : []) as Array<Record<string, unknown> & { id: string; title: string; updatedAt?: string }>
  const remoteBooks = (remote as { notebooks: Array<Record<string, unknown> & { id: string; title: string; updatedAt?: string }> }).notebooks
  const localById = new Map(localBooks.map(book => [book.id, book]))
  const remoteById = new Map(remoteBooks.map(book => [book.id, book]))
  const merged = new Map<string, Record<string, unknown>>()
  for (const book of localBooks) merged.set(book.id, book)
  let conflict = false
  for (const book of remoteBooks) {
    const prior = localById.get(book.id)
    if (!prior) {
      const base = baseline[book.id]
      if (!base) { merged.set(book.id, book); continue }
      if (fingerprint(book) === base) continue
      conflict = true
      const remoteCopy = cloneConflictBook(book)
      merged.set(String(remoteCopy.id), remoteCopy)
      continue
    }
    if (JSON.stringify(prior) === JSON.stringify(book)) continue
    const priorFingerprint = baseline[book.id]
    const localChanged = priorFingerprint ? fingerprint(prior) !== priorFingerprint : true
    const remoteChanged = priorFingerprint ? fingerprint(book) !== priorFingerprint : true
    if (!localChanged) { merged.set(book.id, book); continue }
    if (!remoteChanged) { merged.set(book.id, prior); continue }
    conflict = true
    const localWins = Date.parse(String(prior.updatedAt ?? '')) >= Date.parse(String(book.updatedAt ?? ''))
    const winner = localWins ? prior : book
    const preserved = localWins ? book : prior
    merged.set(book.id, winner)
    const copy = cloneConflictBook(preserved)
    merged.set(String(copy.id), copy)
  }
  for (const book of localBooks) {
    if (remoteById.has(book.id) || !baseline[book.id]) continue
    if (fingerprint(book) === baseline[book.id]) { merged.delete(book.id); continue }
    conflict = true
    merged.delete(book.id)
    const copy = cloneConflictBook(book)
    merged.set(String(copy.id), copy)
  }
  const localFolders = Array.isArray(local.folders) ? local.folders as Array<{ id: string }> : []
  const remoteFolders = (remote as { folders?: Array<{ id: string }> }).folders ?? []
  const folders = new Map([...localFolders, ...remoteFolders].map(folder => [folder.id, folder]))
  return { store: { notebooks: [...merged.values()], folders: [...folders.values()], activeNotebookId: typeof local.activeNotebookId === 'string' ? local.activeNotebookId : null }, conflict }
}
function cloneConflictBook(book: Record<string, unknown>) {
  const oldPages = Array.isArray(book.pages) ? book.pages as Array<Record<string, unknown>> : []
  return { ...book, id: `conflict-${randomUrlSafe(12)}`, title: `${String(book.title || 'Notebook')} (conflict copy)`, favorite: false, pages: oldPages.map(page => ({ ...page, id: randomUUID() })) }
}

export async function syncGoogleLibrary(localStore: Record<string, unknown>) {
  try {
    const meta = await readSyncMeta()
    const folderId = await ensureFolder(meta.folderId)
    const files = await listFiles(`name='InkBook Library.inkbook.json' and '${folderId}' in parents and trashed=false`)
    const remoteFile = files[0]
    let store = localStore
    let conflict = false
    if (remoteFile) {
      const remoteResponse = await driveRequest(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(remoteFile.id)}?alt=media`)
      const remoteData = await remoteResponse.json() as unknown
      const remoteFingerprints = Object.fromEntries(((remoteData as { notebooks?: Array<{ id: string }> }).notebooks ?? []).map(book => [book.id, fingerprint(book)]))
      const localFingerprints = Object.fromEntries(((localStore.notebooks as Array<{ id: string }> | undefined) ?? []).map(book => [book.id, fingerprint(book)]))
      const hasBaseline = Boolean(meta.notebookFingerprints)
      if (!hasBaseline) {
        const merged = mergeStores(localStore, remoteData)
        store = merged.store
        conflict = merged.conflict || fingerprint(localStore) !== fingerprint(remoteData)
      } else {
        const localChanged = Object.keys(meta.notebookFingerprints ?? {}).some(id => localFingerprints[id] !== meta.notebookFingerprints?.[id]) || Object.keys(localFingerprints).some(id => localFingerprints[id] !== meta.notebookFingerprints?.[id])
        const remoteChanged = Object.keys(meta.notebookFingerprints ?? {}).some(id => remoteFingerprints[id] !== meta.notebookFingerprints?.[id]) || Object.keys(remoteFingerprints).some(id => remoteFingerprints[id] !== meta.notebookFingerprints?.[id])
        if (localChanged && remoteChanged) {
          const merged = mergeStores(localStore, remoteData, meta.notebookFingerprints)
          store = merged.store
          conflict = merged.conflict
        } else if (remoteChanged) store = remoteData as Record<string, unknown>
      }
      if (conflict) {
        const backup = JSON.stringify({ ...remoteData as object, conflictCopyCreatedAt: new Date().toISOString() })
        await uploadFile(null, `InkBook Drive conflict ${new Date().toISOString().replace(/[:.]/g, '-')}.json`, folderId, backup)
      }
      const mergedUpdate = updatedAt(store as never)
      const uploaded = await uploadFile(remoteFile.id, remoteFile.name, folderId, JSON.stringify(store))
      const nextFingerprints = Object.fromEntries(((store as { notebooks: Array<{ id: string }> }).notebooks ?? []).map(book => [book.id, fingerprint(book)]))
      await saveSyncMeta({ folderId, fileId: uploaded.id, remoteModifiedTime: uploaded.modifiedTime, localUpdatedAt: mergedUpdate, notebookFingerprints: nextFingerprints })
      return { status: conflict ? 'conflict' : 'synced', store, email: (await googleStatus()).email }
    }
    const uploaded = await uploadFile(null, 'InkBook Library.inkbook.json', folderId, JSON.stringify(store))
    const nextFingerprints = Object.fromEntries(((store as { notebooks: Array<{ id: string }> }).notebooks ?? []).map(book => [book.id, fingerprint(book)]))
    await saveSyncMeta({ folderId, fileId: uploaded.id, remoteModifiedTime: uploaded.modifiedTime, localUpdatedAt: updatedAt(store as never), notebookFingerprints: nextFingerprints })
    return { status: 'synced', store, email: (await googleStatus()).email }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Google Drive sync failed.'
    return { status: /fetch failed|network|internet|offline/i.test(message) ? 'offline' : 'failed', message }
  }
}

export async function disconnectGoogle() {
  const session = await readSession()
  if (session) {
    try { await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: session.refresh_token ?? session.access_token }) }) } catch { /* Local sign-out still clears the saved credentials. */ }
  }
  await fs.rm(tokenPath(), { force: true })
  await fs.rm(syncPath(), { force: true })
  return googleStatus()
}
