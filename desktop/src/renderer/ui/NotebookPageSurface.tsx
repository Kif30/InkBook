import { forwardRef, useId, type CSSProperties, type ReactNode } from 'react'

export interface NotebookPageSurfaceProps {
  paper: string
  dark?: boolean
  width: number
  height: number
  lineSpacing?: number
  firstLine?: number
  includeBackground?: boolean
  className?: string
  style?: CSSProperties
  children: ReactNode
}

/** Shared page shell used by both the live editor and the PDF renderer. */
export const NotebookPageSurface = forwardRef<HTMLElement, NotebookPageSurfaceProps>(function NotebookPageSurface({ paper, dark = false, width, height, lineSpacing = 33, firstLine = 104, includeBackground = true, className = '', style, children }, ref) {
  const svgPaper = ['blank', 'ruled', 'wide', 'college', 'narrow', 'cornell', 'meeting', 'lecture', 'grid', 'graph', 'math-graph', 'dots', 'bullet-journal'].includes(paper)
  return <article ref={ref} className={`paper-sheet${svgPaper ? ' paper-svg-page' : ''} paper-${paper}${dark && includeBackground ? ' paper-dark' : ''} ${className}`.trim()} style={{ width, height, ...style }}>
    <PaperBackground paper={includeBackground ? paper : 'blank'} dark={includeBackground && dark} width={width} height={height} lineSpacing={lineSpacing} firstLine={firstLine}/>
    {children}
  </article>
})

export function PaperBackground({ paper, dark = false, width, height, lineSpacing = 33, firstLine = 104 }: Omit<NotebookPageSurfaceProps, 'children' | 'className' | 'style' | 'includeBackground'>) {
  if (!['blank', 'ruled', 'wide', 'college', 'narrow', 'cornell', 'meeting', 'lecture', 'grid', 'graph', 'math-graph', 'dots', 'bullet-journal'].includes(paper)) return null
  const id = `inkpaper-${useId().replace(/[^a-z0-9_-]/gi, '')}`
  const color = dark ? '#65686f' : '#dfe6e8'
  const fill = dark ? '#252629' : '#fffefa'
  const spacing = paper === 'wide' ? 40 : paper === 'narrow' ? 29 : lineSpacing
  const rules = ['ruled', 'wide', 'college', 'narrow', 'cornell', 'meeting', 'lecture'].includes(paper)
  const grid = ['grid', 'graph', 'math-graph'].includes(paper)
  const dots = ['dots', 'bullet-journal'].includes(paper)
  const patternOpacity = dark ? 0.36 : 1

  return <svg className="paper-background-svg" xmlns="http://www.w3.org/2000/svg" width={width} height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
    <rect width="100%" height="100%" fill={fill}/>
    {rules && <g opacity={patternOpacity} stroke={color} strokeWidth="1">{Array.from({ length: Math.max(0, Math.ceil((height - firstLine) / spacing)) }, (_, index) => <path key={`rule-${index}`} d={`M 0 ${firstLine + index * spacing} H ${width}`}/>)}</g>}
    {['college', 'narrow', 'lecture'].includes(paper) && <path d={`M 67 0 V ${height}`} stroke={dark ? '#986a68' : '#edc5bb'} strokeOpacity={dark ? '.36' : '.5'} strokeWidth="1"/>}
    {paper === 'cornell' && <path d={`M ${width * .67} 0 V ${height}`} stroke={dark ? '#666a70' : '#d4dbd3'} strokeWidth="1"/>}
    {paper === 'meeting' && <path d={`M ${width * .72} 0 V ${height}`} stroke={dark ? '#65686f' : '#d6ded5'} strokeWidth="1"/>}
    {grid && <g opacity={patternOpacity}><defs><pattern id={`${id}-grid`} width={paper === 'graph' || paper === 'math-graph' ? 12 : 23} height={paper === 'graph' || paper === 'math-graph' ? 12 : 23} patternUnits="userSpaceOnUse"><path d={`M ${paper === 'graph' || paper === 'math-graph' ? 12 : 23} 0 H 0 V ${paper === 'graph' || paper === 'math-graph' ? 12 : 23}`} fill="none" stroke={dark ? '#4c4f55' : paper === 'graph' || paper === 'math-graph' ? '#cfd8d1' : '#e1e6e1'} strokeWidth="1"/></pattern></defs><rect width="100%" height="100%" fill={`url(#${id}-grid)`}/></g>}
    {dots && <g opacity={patternOpacity}><defs><pattern id={`${id}-dots`} width={paper === 'bullet-journal' ? 20 : 18} height={paper === 'bullet-journal' ? 20 : 18} patternUnits="userSpaceOnUse"><circle cx="0" cy="0" r="1" fill={dark ? '#666a70' : '#cfd8cc'}/></pattern></defs><rect width="100%" height="100%" fill={`url(#${id}-dots)`}/></g>}
  </svg>
}
