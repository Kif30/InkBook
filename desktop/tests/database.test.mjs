import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import initSqlJs from 'sql.js'

const SQL = await initSqlJs({ locateFile: file => fileURLToPath(new URL(`../../node_modules/sql.js/dist/${file}`, import.meta.url)) })
const schema = await readFile(new URL('../src/main/schema.sql', import.meta.url), 'utf8')

function createDatabase() {
  const db = new SQL.Database()
  db.run(schema)
  try { db.run('CREATE VIRTUAL TABLE page_search USING fts5(page_id UNINDEXED,notebook_id UNINDEXED,page_title,content)') }
  catch { db.run('CREATE TABLE page_search(page_id TEXT PRIMARY KEY,notebook_id TEXT,page_title TEXT,content TEXT)') }
  return db
}

test('creates the InkBook schema and indexes searchable page content', () => {
  const db = createDatabase()
  db.run('INSERT INTO notebooks(id,title,updated_at) VALUES(?,?,?)', ['book-1', 'Botany', '2026-12-03'])
  db.run('INSERT INTO pages(id,notebook_id,position,title,content,updated_at) VALUES(?,?,?,?,?,?)', ['page-1', 'book-1', 0, 'Plant cells', '<p>Chloroplasts make food</p>', '2026-12-03'])
  db.run('INSERT INTO page_search VALUES(?,?,?,?)', ['page-1', 'book-1', 'Plant cells', 'Chloroplasts make food'])
  const result = db.exec('SELECT page_id FROM page_search WHERE lower(page_title) LIKE ? OR lower(content) LIKE ?', ['%chloroplasts%', '%chloroplasts%'])
  assert.deepEqual(result[0].values, [['page-1']])
  db.close()
})

test('page rows cascade when a notebook is deleted', () => {
  const db = createDatabase()
  db.run('INSERT INTO notebooks(id,title,updated_at) VALUES(?,?,?)', ['book-1', 'Botany', '2026-12-03'])
  db.run('INSERT INTO pages(id,notebook_id,position,title,updated_at) VALUES(?,?,?,?,?)', ['page-1', 'book-1', 0, 'Page', '2026-12-03'])
  db.run('DELETE FROM notebooks WHERE id=?', ['book-1'])
  assert.equal(db.exec('SELECT COUNT(*) FROM pages')[0].values[0][0], 0)
  db.close()
})

test('a trashed notebook stays recoverable and is omitted from normal search', () => {
  const db = createDatabase()
  db.run('INSERT INTO notebooks(id,title,updated_at) VALUES(?,?,?)', ['book-1', 'Botany', '2026-12-03'])
  db.run('INSERT INTO pages(id,notebook_id,position,title,content,updated_at) VALUES(?,?,?,?,?,?)', ['page-1', 'book-1', 0, 'Plant cells', 'Chloroplasts', '2026-12-03'])
  db.run('INSERT INTO page_search VALUES(?,?,?,?)', ['page-1', 'book-1', 'Plant cells', 'Chloroplasts'])
  db.run('UPDATE notebooks SET deleted_at=? WHERE id=?', ['2026-12-03', 'book-1'])
  assert.equal(db.exec("SELECT COUNT(*) FROM page_search JOIN notebooks ON notebooks.id=page_search.notebook_id WHERE notebooks.deleted_at IS NULL AND lower(content) LIKE ?", ['%chloroplasts%'])[0].values[0][0], 0)
  assert.equal(db.exec('SELECT COUNT(*) FROM pages WHERE notebook_id=?', ['book-1'])[0].values[0][0], 1)
  db.run('UPDATE notebooks SET deleted_at=NULL WHERE id=?', ['book-1'])
  assert.equal(db.exec("SELECT COUNT(*) FROM page_search JOIN notebooks ON notebooks.id=page_search.notebook_id WHERE notebooks.deleted_at IS NULL AND lower(content) LIKE ?", ['%chloroplasts%'])[0].values[0][0], 1)
  db.close()
})

test('database export can be reopened without losing notebook or sticky-note records', () => {
  const db = createDatabase()
  db.run('INSERT INTO notebooks(id,title,updated_at) VALUES(?,?,?)', ['book-1', 'Botany', '2026-12-03'])
  db.run('INSERT INTO sticky_notes(id,content,color) VALUES(?,?,?)', ['sticky-1', 'Remember seeds', '#fff1bd'])
  const reopened = new SQL.Database(db.export())
  assert.equal(reopened.exec('SELECT title FROM notebooks')[0].values[0][0], 'Botany')
  assert.equal(reopened.exec('SELECT content FROM sticky_notes')[0].values[0][0], 'Remember seeds')
  db.close(); reopened.close()
})

test('notebook font defaults and styled HTML survive export and reopen', () => {
  const db = createDatabase()
  const defaults = JSON.stringify({ handwriting: 'Caveat', normal: 'Arial', heading: 'Georgia', code: 'Fira Code', size: 24, writingMode: 'normal' })
  const html = '<p><span style="font-family:&quot;Caveat&quot;; font-size: 24pt; color: rgb(30, 80, 50)">Hello World</span> plain text</p>'
  db.run('INSERT INTO notebooks(id,title,font_defaults_json,updated_at) VALUES(?,?,?,?)', ['book-font', 'Typography', defaults, '2026-12-03'])
  db.run('INSERT INTO pages(id,notebook_id,position,title,content,updated_at) VALUES(?,?,?,?,?,?)', ['page-font', 'book-font', 0, 'Styles', html, '2026-12-03'])
  const reopened = new SQL.Database(db.export())
  assert.equal(reopened.exec('SELECT font_defaults_json FROM notebooks WHERE id=?', ['book-font'])[0].values[0][0], defaults)
  assert.equal(reopened.exec('SELECT content FROM pages WHERE id=?', ['page-font'])[0].values[0][0], html)
  reopened.close(); db.close()
})

test('notebook paper appearance survives export and reopen', () => {
  const db = createDatabase()
  db.run('INSERT INTO notebooks(id,title,paper_appearance,updated_at) VALUES(?,?,?,?)', ['book-paper', 'Night writing', 'dark', '2026-12-07'])
  const reopened = new SQL.Database(db.export())
  assert.equal(reopened.exec('SELECT paper_appearance FROM notebooks WHERE id=?', ['book-paper'])[0].values[0][0], 'dark')
  reopened.close(); db.close()
})

test('custom page size and orientation survive export and reopen', () => {
  const db = createDatabase()
  db.run('INSERT INTO notebooks(id,title,updated_at) VALUES(?,?,?)', ['book-size', 'Plans', '2026-12-22'])
  db.run('INSERT INTO pages(id,notebook_id,position,title,size,orientation,width_mm,height_mm,updated_at) VALUES(?,?,?,?,?,?,?,?,?)', ['page-size', 'book-size', 0, 'Large sheet', 'Custom', 'landscape', 320, 180, '2026-12-22'])
  const reopened = new SQL.Database(db.export())
  assert.deepEqual(reopened.exec('SELECT size,orientation,width_mm,height_mm FROM pages WHERE id=?', ['page-size'])[0].values[0], ['Custom', 'landscape', 320, 180])
  reopened.close(); db.close()
})

test('soft-deleted page content and restore position survive export and reopen', () => {
  const db = createDatabase()
  db.run('INSERT INTO notebooks(id,title,updated_at) VALUES(?,?,?)', ['book-trash', 'Recovery', '2026-12-07'])
  const html = '<div data-page-text-block="1"><p><strong>Keep this page</strong><img src="data:image/png;base64,AAAA"></p></div>'
  db.run('INSERT INTO pages(id,notebook_id,position,title,content,deleted_at,original_position,updated_at) VALUES(?,?,?,?,?,?,?,?)', ['page-trash', 'book-trash', 1, 'Saved page', html, '2026-12-07T12:00:00.000Z', 0, '2026-12-07'])
  const reopened = new SQL.Database(db.export())
  assert.deepEqual(reopened.exec('SELECT content,deleted_at,original_position FROM pages WHERE id=?', ['page-trash'])[0].values[0], [html, '2026-12-07T12:00:00.000Z', 0])
  reopened.close(); db.close()
})

test('positioned page blocks and the original HTML recovery copy survive export and reopen', () => {
  const db = createDatabase()
  const original = '<p><strong>Original writing</strong></p><p><img src="data:image/png;base64,AAAA"></p>'
  const positioned = '<div data-page-text-block="1" data-block-id="block-1" data-x="148" data-y="224" data-width="520" data-font-family="Kalam" data-font-size="20"><p><strong>Original writing</strong></p></div>'
  db.run('INSERT INTO notebooks(id,title,updated_at) VALUES(?,?,?)', ['book-layout', 'Positioned writing', '2026-12-04'])
  db.run('INSERT INTO pages(id,notebook_id,position,title,content,layout_version,legacy_content,updated_at) VALUES(?,?,?,?,?,?,?,?)', ['page-layout', 'book-layout', 0, 'Page', positioned, 1, original, '2026-12-04'])
  const reopened = new SQL.Database(db.export())
  const row = reopened.exec('SELECT content,layout_version,legacy_content FROM pages WHERE id=?', ['page-layout'])[0].values[0]
  assert.deepEqual(row, [positioned, 1, original])
  reopened.close(); db.close()
})
