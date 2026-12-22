import { PDFDocument } from 'pdf-lib'
import { nativeImage, type NativeImage } from 'electron'

export interface CapturedPdfTile {
  image: NativeImage
  x: number
  y: number
  width: number
  height: number
}

export interface CapturedPdfPage {
  tiles: CapturedPdfTile[]
  pixelWidth: number
  pixelHeight: number
  widthMm: number
  heightMm: number
}

/** Stitches viewport captures into a single 300-DPI page PNG without losing page edges. */
export function stitchCapturedPage(tiles: CapturedPdfTile[], width: number, height: number): NativeImage {
  const bitmap = Buffer.alloc(width * height * 4)
  for (const tile of tiles) {
    const normalized = tile.image.resize({ width: tile.width, height: tile.height, quality: 'best' })
    const tileBitmap = normalized.toBitmap()
    const tileSize = normalized.getSize()
    if (tileSize.width !== tile.width || tileSize.height !== tile.height || tileBitmap.length !== tile.width * tile.height * 4) {
      throw new Error(`Cannot stitch capture tile at ${tile.x},${tile.y}: expected ${tile.width}x${tile.height}, got ${tileSize.width}x${tileSize.height}`)
    }
    for (let row = 0; row < tile.height; row++) {
      const sourceStart = row * tile.width * 4
      const targetStart = ((tile.y + row) * width + tile.x) * 4
      tileBitmap.copy(bitmap, targetStart, sourceStart, sourceStart + tile.width * 4)
    }
  }
  return nativeImage.createFromBitmap(bitmap, { width, height, scaleFactor: 1 })
}

/** Creates one exact-size mixed-page PDF from the captured notebook page tiles. */
export async function createCapturedPagePdf(pages: CapturedPdfPage[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  for (const page of pages) {
    const width = page.widthMm * 72 / 25.4
    const height = page.heightMm * 72 / 25.4
    const outputPage = pdf.addPage([width, height])
    const pixelToPointX = width / page.pixelWidth
    const pixelToPointY = height / page.pixelHeight
    for (const tile of page.tiles) {
      const image = await pdf.embedJpg(tile.image.toJPEG(98))
      outputPage.drawImage(image, {
        x: tile.x * pixelToPointX,
        y: height - (tile.y + tile.height) * pixelToPointY,
        width: tile.width * pixelToPointX,
        height: tile.height * pixelToPointY,
      })
    }
  }
  return pdf.save({ useObjectStreams: true })
}
