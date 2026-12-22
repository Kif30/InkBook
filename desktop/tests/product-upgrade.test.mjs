import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'

const website = readFileSync(new URL('../../website/src/pages/index.html', import.meta.url), 'utf8')
const siteScript = readFileSync(new URL('../../website/src/utils/site.js', import.meta.url), 'utf8')

test('public website navigation resolves and download stays disabled without a release manifest', () => {
  const anchors = [...website.matchAll(/href="#([^"]+)"/g)].map(match => match[1])
  const ids = new Set([...website.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]))
  assert.deepEqual([...new Set(anchors)].filter(id => !ids.has(id)), [])
  assert.match(website, /class="button[^\"]*download-link is-disabled"/)
  assert.match(siteScript, /manifest\.url/)
  assert.match(siteScript, /https:/)
  assert.match(readFileSync(new URL('../../website/src/styles/site.css', import.meta.url), 'utf8'), /@media\(max-width:650px\)/)
  assert.equal(existsSync(new URL('../../website/public/download.json', import.meta.url)), false)
})
