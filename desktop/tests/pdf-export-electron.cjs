const { app, BrowserWindow } = require('electron')
const { readFile, writeFile, mkdir } = require('node:fs/promises')
const path = require('node:path')
const [requestPath, outputDirectory] = process.argv.slice(2)
app.disableHardwareAcceleration()

app.whenReady().then(async () => {
  const request = JSON.parse(await readFile(requestPath, 'utf8'))
  await mkdir(outputDirectory, { recursive: true })
  const source = new BrowserWindow({ width: 1500, height: 1800, show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } })
  const route = path.resolve(__dirname, '../dist/pdf-export.html')
  await source.loadFile(route)
  let ready = false
  for (let attempt = 0; attempt < 120; attempt++) {
    ready = await source.webContents.executeJavaScript("typeof window.renderInkbookPdfDocument === 'function'")
    if (ready) break
    await new Promise(resolve => setTimeout(resolve, 50))
  }
  if (!ready) throw new Error(`Shared PDF route did not load: ${route}`)
  await source.webContents.executeJavaScript(`window.renderInkbookPdfDocument(${JSON.stringify(request)})`)
  const structure = await source.webContents.executeJavaScript(`(() => [...document.querySelectorAll('.pdf-page')].map(page => { const rect = page.getBoundingClientRect(); const svg = page.querySelector('.paper-background-svg'); return { top: rect.top + window.scrollY, width: rect.width, height: rect.height, svg: svg?.outerHTML ?? null }; }))()`)
  const originals = []
  for (let index = 0; index < structure.length; index++) {
    const page = structure[index]
    await source.webContents.executeJavaScript(`window.scrollTo(0, ${page.top})`)
    await new Promise(resolve => setTimeout(resolve, 40))
    const width = Math.ceil(page.width)
    const height = Math.ceil(page.height)
    const png = (await source.webContents.capturePage({ x: 0, y: 0, width, height })).toPNG()
    originals.push(png.toString('base64'))
    await writeFile(path.join(outputDirectory, `original-${index + 1}-${request.pages[index].paper}.png`), png)
  }
  const printOptions = { printBackground: true, preferCSSPageSize: true, scale: 1, margins: { top: 0, bottom: 0, left: 0, right: 0 } }
  const pdf = await source.webContents.printToPDF(printOptions)
  const pdfPath = path.join(outputDirectory, 'inkbook-shared-renderer.pdf')
  await writeFile(pdfPath, pdf)
  await writeFile(path.join(outputDirectory, 'test-diagnostics.json'), JSON.stringify({ route, printOptions, structure }, null, 2))
  source.destroy()

  const preview = new BrowserWindow({ width: 1200, height: 1200, show: false, webPreferences: { sandbox: false, contextIsolation: false, nodeIntegration: true, webSecurity: false } })
  await preview.loadFile(path.join(__dirname, 'pdf-preview.html'))
  const args = [pdf.toString('base64'), originals, request.pages].map(value => JSON.stringify(value)).join(',')
  const rendered = await preview.webContents.executeJavaScript(`window.renderPdfPages(${args})`)
  for (let index = 0; index < rendered.length; index++) {
    const image = Buffer.from(rendered[index].dataUrl.split(',')[1], 'base64')
    await writeFile(path.join(outputDirectory, `exported-${index + 1}-${request.pages[index].paper}.png`), image)
  }
  await writeFile(path.join(outputDirectory, 'visual-report.json'), JSON.stringify({ pdfPath, pages: rendered.map((page, index) => ({ index: index + 1, paper: request.pages[index].paper, width: page.width, height: page.height, originalWidth: page.originalWidth, originalHeight: page.originalHeight, pageText: page.text, patternPixels: page.patternPixels, originalPatternPixels: page.originalPatternPixels, redDrawingPixels: page.redDrawingPixels })) }, null, 2))
  preview.destroy()
  app.quit()
}).catch(error => { console.error(error); app.exit(1) })
