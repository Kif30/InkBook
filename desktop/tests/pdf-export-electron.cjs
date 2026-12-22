const { app, BrowserWindow, screen } = require('electron')
const { createCapturedPagePdf, stitchCapturedPage } = require('../dist-electron/pdf-page-pdf.js')
const { readFile, writeFile, mkdir, rename, stat } = require('node:fs/promises')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const [requestPath, outputDirectory] = process.argv.slice(2)
app.disableHardwareAcceleration()

app.whenReady().then(async () => {
  const request = JSON.parse(await readFile(requestPath, 'utf8'))
  await mkdir(outputDirectory, { recursive: true })
  const dpiScale = 300 / 96
  const maxWidth = Math.max(...request.pages.map(page => Math.ceil(page.widthMm * 96 / 25.4 * dpiScale)))
  const maxHeight = Math.max(...request.pages.map(page => Math.ceil(page.heightMm * 96 / 25.4 * dpiScale)))
  const workArea = screen.getPrimaryDisplay().workAreaSize
  const source = new BrowserWindow({ width: Math.min(maxWidth, workArea.width), height: Math.min(maxHeight, workArea.height), useContentSize: true, show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } })
  const diagnostics = []
  const log = (type, details) => {
    const line = { type, ...details }
    diagnostics.push(line)
    console.log(`[InkBook PDF visual test] ${JSON.stringify(line)}`)
  }
  source.webContents.on('console-message', (_event, level, message, line, sourceId) => log('console-message', { level, message, line, sourceId }))
  source.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => log('did-fail-load', { errorCode, errorDescription, validatedURL, isMainFrame }))
  source.webContents.on('render-process-gone', (_event, details) => log('render-process-gone', details))
  const route = path.resolve(__dirname, '../dist/pdf-export.html')
  source.webContents.on('did-finish-load', () => log('did-finish-load', { url: source.webContents.getURL() }))
  try {
    await source.loadFile(route)
  } catch (error) {
    log('load-file-error', { route, message: error.message, stack: error.stack })
    throw error
  }
  let ready = false
  for (let attempt = 0; attempt < 120; attempt++) {
    try {
      ready = await source.webContents.executeJavaScript("typeof window.renderInkbookPdfPage === 'function'")
    } catch (error) {
      log('api-check-error', { message: error.message })
    }
    if (ready) break
    await new Promise(resolve => setTimeout(resolve, 50))
  }
  log('renderer-api-ready', { route, ready, api: ready ? 'renderInkbookPdfPage' : null })
  if (!ready) throw new Error(`Shared PDF route loaded but renderInkbookPdfPage did not become available: ${route}`)

  const capturedPages = []
  const originalPaths = []
  const captureReports = []
  for (let index = 0; index < request.pages.length; index++) {
    const page = request.pages[index]
    const rendered = await source.webContents.executeJavaScript(`window.renderInkbookPdfPage(${JSON.stringify(page)}, ${request.includeNotebookBackground}, ${request.paperAppearance === 'dark'}, ${dpiScale})`)
    const width = Math.ceil(rendered.width)
    const height = Math.ceil(rendered.height)
    const logicalWidth = Number(rendered.width)
    const logicalHeight = Number(rendered.height)
    const geometry = await source.webContents.executeJavaScript(`(() => { const root = document.querySelector('#pdf-root'); const stage = document.querySelector('.pdf-capture-page'); const sheet = stage?.querySelector('.paper-sheet'); const svg = sheet?.querySelector('.paper-background-svg'); const rect = element => { const value = element?.getBoundingClientRect(); return value ? { x: value.x, y: value.y, width: value.width, height: value.height } : null }; return { viewport: { width: root?.clientWidth ?? 0, height: root?.clientHeight ?? 0 }, stage: rect(stage), sheet: rect(sheet), background: rect(svg) }; })()`)
    const originMatches = geometry.stage?.x === 0 && geometry.stage?.y === 0 && geometry.sheet?.x === 0 && geometry.sheet?.y === 0
    const stageMatchesCapture = geometry.stage && Math.abs(geometry.stage.width - width) <= 0.01 && Math.abs(geometry.stage.height - height) <= 0.01
    const sheetMatchesLogicalPage = geometry.sheet && Math.abs(geometry.sheet.width - logicalWidth) <= 0.1 && Math.abs(geometry.sheet.height - logicalHeight) <= 0.1
    const backgroundMatchesSheet = !geometry.background || (Math.abs(geometry.background.x - geometry.sheet.x) <= 0.1 && Math.abs(geometry.background.y - geometry.sheet.y) <= 0.1 && Math.abs(geometry.background.width - geometry.sheet.width) <= 0.1 && Math.abs(geometry.background.height - geometry.sheet.height) <= 0.1)
    if (!geometry.stage || !geometry.sheet || geometry.viewport.width < 1 || geometry.viewport.height < 1 || !originMatches || !stageMatchesCapture || !sheetMatchesLogicalPage || !backgroundMatchesSheet) throw new Error(`Renderer page ${index + 1} geometry differs from the logical page at origin: ${JSON.stringify({ logicalWidth, logicalHeight, width, height, ...geometry })}`)
    const tiles = []
    for (let y = 0; y < height; y += geometry.viewport.height) {
      const tileHeight = Math.min(geometry.viewport.height, height - y)
      for (let x = 0; x < width; x += geometry.viewport.width) {
        const tileWidth = Math.min(geometry.viewport.width, width - x)
        const position = await source.webContents.executeJavaScript(`new Promise(resolve => { const stage = document.querySelector('.pdf-capture-page'); stage.style.transform = 'translate(${-x}px, ${-y}px)'; requestAnimationFrame(() => requestAnimationFrame(() => { const rect = stage.getBoundingClientRect(); resolve({ x: rect.x, y: rect.y, width: rect.width, height: rect.height }); })); })`)
        if (Math.abs(position.x + x) > 1 || Math.abs(position.y + y) > 1 || Math.abs(position.width - width) > 1 || Math.abs(position.height - height) > 1) throw new Error(`Capture tile ${index + 1} at ${x},${y} is misaligned: ${JSON.stringify(position)}`)
        const image = await source.webContents.capturePage({ x: 0, y: 0, width: tileWidth, height: tileHeight })
        tiles.push({ image, x, y, width: tileWidth, height: tileHeight })
      }
    }
    // Do not let the final tile translation leak into the next page render.
    await source.webContents.executeJavaScript("new Promise(resolve => { const stage = document.querySelector('.pdf-capture-page'); if (stage) { stage.style.removeProperty('transform'); void stage.getBoundingClientRect(); } requestAnimationFrame(() => requestAnimationFrame(resolve)); })")
    const image = stitchCapturedPage(tiles, width, height)
    const captureSize = image.getSize()
    if (captureSize.width !== width || captureSize.height !== height) throw new Error(`Stitched capture size mismatch on page ${index + 1}: wanted ${width}x${height}, got ${captureSize.width}x${captureSize.height}`)
    const pngPath = path.join(outputDirectory, `original-${index + 1}-${page.paper}.png`)
    const pngBytes = image.toPNG()
    await writeFile(pngPath, pngBytes)
    // Pass the original capture as a data URL. This avoids Chromium's
    // cross-file-origin restrictions when previewing file:// documents.
    originalPaths.push('data:image/png;base64,' + pngBytes.toString('base64'))
    captureReports.push({ page: index + 1, paper: page.paper, requested: { width, height }, captured: captureSize, rendererGeometry: geometry, tileCount: tiles.length, pngPath })
    capturedPages.push({ tiles, pixelWidth: width, pixelHeight: height, widthMm: page.widthMm, heightMm: page.heightMm })
  }
  const pdfBytes = await createCapturedPagePdf(capturedPages)
  const pdfPath = path.join(outputDirectory, 'inkbook-shared-renderer.pdf')
  await writeFile(pdfPath, pdfBytes)
  await writeFile(path.join(outputDirectory, 'test-diagnostics.json'), JSON.stringify({ route, rendererApi: 'renderInkbookPdfPage', dpi: 300, captureReports, diagnostics }, null, 2))
  const previewRoute = path.resolve(__dirname, '../dist/pdf-preview.html')
  const previewStat = await stat(previewRoute)
  // Reuse the renderer window that has already loaded the production route.
  // A second BrowserWindow was intermittently failing to navigate to file://
  // pages on Windows runners despite the preview HTML being present.
  const preview = source
  const previewEvents = []
  const previewLog = (type, details) => {
    const line = { type, ...details }
    previewEvents.push(line)
    console.log('[InkBook PDF visual test] ' + JSON.stringify(line))
  }
  preview.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => previewLog('preview-did-fail-load', { errorCode, errorDescription, validatedURL, isMainFrame }))
  preview.webContents.on('console-message', (_event, level, message, line, sourceId) => previewLog('preview-console-message', { level, message, line, sourceId }))
  preview.webContents.on('render-process-gone', (_event, details) => previewLog('preview-render-process-gone', details))
  try {
    const previewUrl = pathToFileURL(previewRoute).href
    previewLog('preview-file-verified', { previewRoute, bytes: previewStat.size, previewUrl })
    try {
      await preview.loadURL(previewUrl)
    } catch (error) {
      previewLog('preview-load-error', { previewRoute, previewUrl, message: error.message, stack: error.stack })
      throw error
    }
    let previewReady = false
    for (let attempt = 0; attempt < 120; attempt++) {
      previewReady = await preview.webContents.executeJavaScript("typeof window.renderPdfPages === 'function'")
      if (previewReady) break
      await new Promise(resolve => setTimeout(resolve, 50))
    }
    if (!previewReady) throw new Error('PDF preview API did not become available after loading ' + previewRoute + '; events=' + JSON.stringify(previewEvents))
    const args = [Buffer.from(pdfBytes).toString('base64'), originalPaths, request.pages, request.paperAppearance, request.includeNotebookBackground].map(value => JSON.stringify(value)).join(',')
    const rendered = await preview.webContents.executeJavaScript('window.renderPdfPages(' + args + ')')
    if (!Array.isArray(rendered) || rendered.length !== request.pages.length) throw new Error('PDF preview returned an unexpected page count')
    for (let index = 0; index < rendered.length; index++) {
      const image = Buffer.from(rendered[index].dataUrl.split(',')[1], 'base64')
      await writeFile(path.join(outputDirectory, 'exported-' + (index + 1) + '-' + request.pages[index].paper + '.png'), image)
    }
    const reportPath = path.resolve(outputDirectory, 'visual-report.json')
    const reportTemporaryPath = reportPath + '.' + process.pid + '.tmp'
    const report = {
      pdfPath,
      previewRoute,
      previewEvents,
      pages: rendered.map((page, index) => ({
        index: index + 1,
        paper: request.pages[index].paper,
        width: page.width,
        height: page.height,
        originalWidth: page.originalWidth,
        originalHeight: page.originalHeight,
        textInkPixels: page.textInkPixels,
        patternPixels: page.patternPixels,
        originalPatternPixels: page.originalPatternPixels,
        redDrawingPixels: page.redDrawingPixels,
        cornerColors: page.cornerColors,
        matchingBackgroundCorners: page.matchingBackgroundCorners,
        visualDifferenceRatio: page.visualDifferenceRatio
      }))
    }
    await writeFile(reportTemporaryPath, JSON.stringify(report, null, 2), 'utf8')
    await rename(reportTemporaryPath, reportPath)
    await readFile(reportPath, 'utf8')
    console.log('[InkBook PDF visual test] visual-report-written ' + JSON.stringify({ reportPath, pageCount: report.pages.length }))
  } finally {
    if (!preview.isDestroyed()) preview.destroy()
  }
  app.quit()
}).catch(error => { console.error(error); app.exit(1) })
