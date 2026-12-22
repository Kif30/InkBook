export interface PdfExportPage {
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

export interface PdfExportRequest {
  pages: PdfExportPage[]
  includeNotebookBackground: boolean
  paperAppearance: 'light' | 'dark'
}

export function buildPdfPageRules(pages: PdfExportPage[]) {
  return pages.map((page, index) => `@page inkbook-page-${index}{size:${page.widthMm}mm ${page.heightMm}mm;margin:0}`).join('\n')
}
