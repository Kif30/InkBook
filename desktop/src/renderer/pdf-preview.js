import * as pdfjs from 'pdfjs-dist/build/pdf.mjs'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

// PDF.js needs an explicit worker source in a file:// Electron renderer.
pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

window.renderPdfPages = async (base64, originalPngUrls, pageInfo, appearance, includeBackground) => {
  const binary = atob(base64)
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0))
  const pdfDocument = await pdfjs.getDocument({ data: bytes, isEvalSupported: false }).promise
  if (pdfDocument.numPages !== pageInfo.length) throw new Error(`Expected ${pageInfo.length} PDF pages, got ${pdfDocument.numPages}`)
  const pages = []
  const decode = url => new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`Unable to load original page capture: ${url}`))
    image.src = url
  })

  for (let index = 0; index < pdfDocument.numPages; index++) {
    const page = await pdfDocument.getPage(index + 1)
    const viewport = page.getViewport({ scale: 96 / 72 })
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(viewport.width)
    canvas.height = Math.ceil(viewport.height)
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) throw new Error('Unable to create PDF preview canvas context')
    await page.render({ canvasContext: context, viewport, canvas }).promise

    const originalImage = await decode(originalPngUrls[index])
    const originalCanvas = document.createElement('canvas')
    originalCanvas.width = canvas.width
    originalCanvas.height = canvas.height
    const originalContext = originalCanvas.getContext('2d', { willReadFrequently: true })
    if (!originalContext) throw new Error('Unable to create original preview canvas context')
    originalContext.drawImage(originalImage, 0, 0, canvas.width, canvas.height)

    const exported = context.getImageData(0, 0, canvas.width, canvas.height).data
    const original = originalContext.getImageData(0, 0, originalCanvas.width, originalCanvas.height).data
    const paper = pageInfo[index].paper
    const lightColors = { ruled: [223, 230, 232], grid: [225, 230, 225], dots: [207, 216, 204] }
    const darkColors = { ruled: [61, 63, 68], grid: [52, 54, 59], dots: [61, 65, 69] }
    const pattern = (appearance === 'dark' ? darkColors[paper] : lightColors[paper]) ?? null
    const expectedFill = includeBackground && appearance === 'dark' ? [37, 38, 41] : [255, 254, 250]
    let patternPixels = 0, originalPatternPixels = 0, redDrawingPixels = 0, textInkPixels = 0, differentPixels = 0
    // PDF rasterization can shift near-white paper pixels by 1–4 channel
    // values. The old color-only matcher misclassified those pixels as grid
    // lines because the grid color is close to the paper fill. Require each
    // channel to differ from the actual paper fill by at least 5 as well as
    // matching the expected pattern color.
    const matches = (data, offset, color) =>
      Math.abs(data[offset] - color[0]) < 28 &&
      Math.abs(data[offset + 1] - color[1]) < 28 &&
      Math.abs(data[offset + 2] - color[2]) < 28 &&
      expectedFill.every((fill, channel) => Math.abs(data[offset + channel] - fill) >= 5)
    if (pattern) for (let offset = 0; offset < exported.length; offset += 4) if (matches(exported, offset, pattern)) patternPixels++
    if (pattern) for (let offset = 0; offset < original.length; offset += 4) if (matches(original, offset, pattern)) originalPatternPixels++
    for (let offset = 0; offset < exported.length; offset += 4) {
      const [r, g, b] = exported.subarray(offset, offset + 3)
      if (r > 170 && r > g * 1.5 && r > b * 1.3) redDrawingPixels++
    }
    for (let y = 125; y < Math.min(canvas.height, 250); y++) for (let x = 90; x < Math.min(canvas.width, 700); x++) {
      const offset = (y * canvas.width + x) * 4
      const pixel = exported.subarray(offset, offset + 3)
      if (appearance === 'dark' ? pixel.every(channel => channel > 175) : pixel.every(channel => channel < 175)) textInkPixels++
    }
    const cornerCoords = [[1, 1], [canvas.width - 2, 1], [1, canvas.height - 2], [canvas.width - 2, canvas.height - 2]]
    const cornerColors = cornerCoords.map(([x, y]) => {
      const offset = (y * canvas.width + x) * 4
      return [...exported.subarray(offset, offset + 3)]
    })
    const matchingBackgroundCorners = cornerColors.filter(pixel => pixel.every((channel, channelIndex) => Math.abs(channel - expectedFill[channelIndex]) <= 30)).length
    const comparisonWidth = Math.min(canvas.width, originalCanvas.width)
    const comparisonHeight = Math.min(canvas.height, originalCanvas.height)
    for (let y = 0; y < comparisonHeight; y++) for (let x = 0; x < comparisonWidth; x++) {
      const exportedOffset = (y * canvas.width + x) * 4
      const originalOffset = (y * originalCanvas.width + x) * 4
      if (Math.abs(exported[exportedOffset] - original[originalOffset]) + Math.abs(exported[exportedOffset + 1] - original[originalOffset + 1]) + Math.abs(exported[exportedOffset + 2] - original[originalOffset + 2]) > 90) differentPixels++
    }
    const visualDifferenceRatio = differentPixels / (comparisonWidth * comparisonHeight)
    pages.push({
      width: canvas.width, height: canvas.height,
      originalWidth: originalImage.width, originalHeight: originalImage.height,
      paper, patternPixels, originalPatternPixels, redDrawingPixels, textInkPixels,
      cornerColors, matchingBackgroundCorners, visualDifferenceRatio,
      dataUrl: canvas.toDataURL('image/png'),
    })
  }
  return pages
}
