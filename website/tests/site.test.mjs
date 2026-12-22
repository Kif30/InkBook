import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const index = await readFile(path.join(root, 'src/pages/index.html'), 'utf8')
const css = await readFile(path.join(root, 'src/styles/site.css'), 'utf8')
const js = await readFile(path.join(root, 'src/utils/site.js'), 'utf8')
test('website navigation targets exist and mobile layout is present', async () => {
  const privacy = await readFile(path.join(root, 'src/pages/privacy.html'), 'utf8')
  const terms = await readFile(path.join(root, 'src/pages/terms.html'), 'utf8')
  const all = `${index}\n${privacy}\n${terms}`
  const ids = new Set([...all.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]))
  const anchors = [...index.matchAll(/href="#([^"]+)"/g)].map(match => match[1])
  assert.deepEqual([...new Set(anchors)].filter(id => !ids.has(id)), [])
  assert.match(css, /@media\(max-width:650px\)/)
  assert.match(js, /manifest\.url/)
  assert.match(js, /https:/)
})
test('website download is not enabled without a verified public manifest', async () => {
  assert.match(index, /download-link is-disabled/)
  await assert.rejects(readFile(path.join(root, 'public/download.json')))
})
