import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, access } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const workspace = path.resolve(root, '..')
const handwriting = ['caveat', 'patrick-hand', 'kalam', 'shadows-into-light', 'architects-daughter', 'homemade-apple', 'dancing-script', 'indie-flower', 'gloria-hallelujah', 'permanent-marker', 'schoolbell', 'handlee', 'comic-neue', 'neucha', 'amatic-sc', 'marck-script', 'sacramento', 'caveat-brush', 'coming-soon']
const normalBundled = ['roboto', 'inter', 'open-sans', 'lato', 'poppins', 'montserrat', 'nunito', 'merriweather', 'playfair-display', 'source-sans-3', 'jetbrains-mono', 'fira-code']

test('each bundled catalog font has a local CSS registration and WOFF2 asset', async () => {
  const css = await readFile(path.join(root, 'src/renderer/ui/fonts.css'), 'utf8')
  const imports = [...css.matchAll(/@fontsource\/([\w-]+)\/latin-400\.css/g)].map(match => match[1])
  for (const name of [...handwriting, ...normalBundled]) {
    assert.ok(imports.includes(name), `${name} is registered by fonts.css`)
    const fontCss = await readFile(path.join(workspace, `node_modules/@fontsource/${name}/latin-400.css`), 'utf8')
    assert.match(fontCss, /font-family:\s*'[^']+'/)
    const font = path.join(workspace, `node_modules/@fontsource/${name}/files/${name}-latin-400-normal.woff2`)
    await access(font)
  }
})
