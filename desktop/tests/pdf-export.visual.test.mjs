import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, writeFile, mkdir, readdir, stat, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const root = fileURLToPath(new URL('../../', import.meta.url))
const output = path.join(path.dirname(fileURLToPath(import.meta.url)), 'artifacts', 'pdf-export-visual')
const pages = [
  { id: 'visual-ruled', title: 'Ruled paper', paper: 'ruled', widthMm: 210, heightMm: 297 },
  { id: 'visual-grid', title: 'Grid paper', paper: 'grid', widthMm: 216, heightMm: 279 },
  { id: 'visual-dots', title: 'Dotted paper', paper: 'dots', widthMm: 148, heightMm: 210 },
  { id: 'visual-plain', title: 'Plain paper', paper: 'blank', widthMm: 297, heightMm: 210 },
]

const drawing = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1400"><path d="M100 300 Q500 220 900 300" fill="none" stroke="#e53935" stroke-width="16" stroke-linecap="round"/></svg>').toString('base64')}`
const content = `<div data-page-text-block="1" class="page-text-block" style="position:absolute;left:94px;top:125px;width:520px;color:#414740;font-family:Caveat;font-size:24px;line-height:33px"><div class="page-text-block-content"><p>Handwritten sample: meet me at noon.</p><p style="font:16px Arial">Typed sample: bring the notebook.</p></div></div>`
const makeRequest = (paperAppearance, includeNotebookBackground, requestedPages) => ({
  includeNotebookBackground,
  paperAppearance,
  pages: requestedPages.map(page => ({ ...page, lineSpacing: 33, firstLine: 104, drawing, content })),
})

async function runVisualExport(request, directory) {
  const outputDirectory = path.resolve(directory)
  // Remove previous output so a stale report can never mask a failed current run.
  await rm(outputDirectory, { recursive: true, force: true })
  await mkdir(outputDirectory, { recursive: true })
  const requestPath = path.join(outputDirectory, 'shared-renderer-fixture.json')
  await writeFile(requestPath, JSON.stringify(request))
  const electron = require('electron')
  const helper = path.join(path.dirname(fileURLToPath(import.meta.url)), 'pdf-export-electron.cjs')
  const run = spawnSync(electron, [helper, requestPath, outputDirectory], { cwd: root, encoding: 'utf8', timeout: 110_000, maxBuffer: 10 * 1024 * 1024, windowsHide: true })
  const processDetails = `status=${run.status}, signal=${run.signal}, error=${run.error?.message ?? 'none'}\nstdout:\n${run.stdout ?? ''}\nstderr:\n${run.stderr ?? ''}`
  assert.equal(run.status, 0, `Electron shared-renderer export failed (${processDetails})`)
  const reportPath = path.join(outputDirectory, 'visual-report.json')
  try {
    const reportStat = await stat(reportPath)
    assert.ok(reportStat.isFile() && reportStat.size > 0, `Electron helper left an empty or non-file report at ${reportPath}`)
    return JSON.parse(await readFile(reportPath, 'utf8'))
  } catch (error) {
    const artifacts = await readdir(outputDirectory).catch(() => [])
    throw new Error(`Electron helper exited successfully but did not produce ${reportPath}. Artifacts: ${artifacts.join(', ') || '(none)'}. ${processDetails}`, { cause: error })
  }
}

test('InkBook captured-page PDF preserves paper, content, drawings, and mixed dimensions', { timeout: 240_000 }, async () => {
  const light = await runVisualExport(makeRequest('light', true, pages), output)
  assert.equal(light.pages.length, 4)
  console.log('[InkBook PDF visual metrics]', JSON.stringify(light.pages.map(page => ({
    paper: page.paper,
    pdfPatternPixels: page.patternPixels,
    sourcePatternPixels: page.originalPatternPixels,
    patternDeltaRatio: page.originalPatternPixels
      ? Math.abs(page.patternPixels - page.originalPatternPixels) / page.originalPatternPixels
      : null,
    visualDifferenceRatio: page.visualDifferenceRatio,
    matchingBackgroundCorners: page.matchingBackgroundCorners,
    textInkPixels: page.textInkPixels,
    redDrawingPixels: page.redDrawingPixels,
  }))))
  for (const [index, page] of light.pages.entries()) {
    const sourcePage = pages[index]
    const expectedWidth = Math.ceil(sourcePage.widthMm * 96 / 25.4)
    const expectedHeight = Math.ceil(sourcePage.heightMm * 96 / 25.4)
    assert.ok(Math.abs(page.width - expectedWidth) <= 1 && Math.abs(page.height - expectedHeight) <= 1, `${page.paper} PDF dimensions differ from its page size`)
    assert.ok(page.textInkPixels > 100, `${page.paper} PDF lost handwritten or typed text from its captured page`)
    assert.ok(page.redDrawingPixels > 100, `${page.paper} PDF lost the drawing layer`)
    assert.equal(page.matchingBackgroundCorners, 4, `${page.paper} PDF does not carry its background to all four page edges`)
    assert.ok(page.visualDifferenceRatio < 0.20, `${page.paper} PDF raster differs from the captured page by ${(page.visualDifferenceRatio * 100).toFixed(1)}%`)
    if (page.paper !== 'blank') {
      assert.ok(page.patternPixels > 100, `${page.paper} paper pattern did not render into PDF`)
      assert.ok(page.originalPatternPixels > 100, `${page.paper} paper pattern did not render in the production renderer capture`)
      const relativeDelta = Math.abs(page.patternPixels - page.originalPatternPixels) / page.originalPatternPixels
      assert.ok(relativeDelta < 0.30, `${page.paper} PDF pattern differs from shared page renderer by ${(relativeDelta * 100).toFixed(1)}%`)
    } else {
      assert.ok(page.patternPixels < 100 && page.originalPatternPixels < 100, 'Plain paper unexpectedly contains a ruled, grid, or dot pattern')
    }
    assert.ok(await readFile(path.join(output, `exported-${index + 1}-${page.paper}.png`)))
    assert.ok(await readFile(path.join(output, `original-${index + 1}-${page.paper}.png`)))
  }
  assert.ok(await readFile(path.join(output, 'inkbook-shared-renderer.pdf')))

  const darkOutput = path.join(output, 'dark-paper')
  const dark = await runVisualExport(makeRequest('dark', true, [pages[0]]), darkOutput)
  assert.ok(dark.pages[0].patternPixels > 100, 'Dark paper pattern did not render into PDF')
  assert.ok(dark.pages[0].textInkPixels > 100, 'Dark paper PDF lost writing')
  assert.equal(dark.pages[0].matchingBackgroundCorners, 4, 'Dark paper PDF has a white or missing page corner')

  // Use empty pages for the background-only assertion. Text and drawing
  // antialiasing can contain pale pixels close to a paper-pattern color, so
  // those foreground layers must not be allowed to masquerade as paper lines.
  const noBackgroundPages = [pages[0], pages[1], pages[2]].map(page => ({
    ...page,
    lineSpacing: 33,
    firstLine: 104,
    title: '',
    content: '',
    drawing: undefined,
  }))
  const noBackgroundOutput = path.join(output, 'background-disabled')
  const noBackgroundRequest = {
    includeNotebookBackground: false,
    paperAppearance: 'light',
    pages: noBackgroundPages.map(page => ({
      ...page,
      lineSpacing: 33,
      firstLine: 104,
      content: '',
      drawing: undefined,
    })),
  }
  const noBackground = await runVisualExport(noBackgroundRequest, noBackgroundOutput)
  assert.equal(noBackground.pages.length, 3)
  for (const page of noBackground.pages) {
    assert.ok(page.patternPixels < 100, `${page.paper} pattern remains despite Include notebook background being unchecked`)
    assert.equal(page.matchingBackgroundCorners, 4, `${page.paper} page without notebook background has an unexpected corner fill`)
  }

  // Separately ensure opting out of the notebook background does not remove
  // page content or drawings.
  const noBackgroundContentOutput = path.join(output, 'background-disabled-with-content')
  const noBackgroundContent = await runVisualExport(makeRequest('light', false, [pages[0]]), noBackgroundContentOutput)
  assert.ok(noBackgroundContent.pages[0].textInkPixels > 100, 'Text disappeared when notebook background was disabled')
  assert.ok(noBackgroundContent.pages[0].redDrawingPixels > 100, 'Drawing disappeared when notebook background was disabled')
})
