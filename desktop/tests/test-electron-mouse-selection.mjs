import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import path from 'node:path'

const executable = process.env.INKBOOK_EXE ?? path.join(process.env.LOCALAPPDATA ?? '', 'Programs', 'InkBook', 'InkBook.exe')
const port = Number(process.env.INKBOOK_DEBUG_PORT ?? 9337)
const child = spawn(executable, [`--remote-debugging-port=${port}`], { detached: true, stdio: 'ignore' })
let socket

try {
  const endpoint = `http://127.0.0.1:${port}`
  let targets = []
  for (let attempt = 0; attempt < 80; attempt++) {
    try {
      const response = await fetch(`${endpoint}/json/list`)
      if (response.ok) { targets = await response.json(); break }
    } catch { /* Wait for Electron's debugging endpoint. */ }
    await new Promise(resolve => setTimeout(resolve, 250))
  }
  const target = targets.find(item => item.type === 'page' && item.url.includes('dist/index.html'))
  assert.ok(target, 'InkBook did not expose its renderer. Close other InkBook instances and retry.')
  socket = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }) })

  let nextId = 0
  const pending = new Map()
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data)
    const waiter = pending.get(message.id)
    if (!waiter) return
    pending.delete(message.id)
    message.error ? waiter.reject(new Error(message.error.message)) : waiter.resolve(message.result)
  })
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId
    pending.set(id, { resolve, reject })
    socket.send(JSON.stringify({ id, method, params }))
  })
  const evaluate = async expression => {
    const response = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (response.exceptionDetails) throw new Error(response.exceptionDetails.text)
    return response.result.value
  }
  const clickAt = async (x, y, clickCount = 1) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount })
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount })
  }

  await send('Runtime.enable')
  await evaluate(`(() => { const button=[...document.querySelectorAll('button')].find(item=>item.textContent.includes('Continue writing')); if(button) button.click(); })()`)
  for (let attempt = 0; attempt < 40; attempt++) {
    if (await evaluate(`!!document.querySelector('.page-text-block-content')`)) break
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  const point = await evaluate(`(() => {
    const root=document.querySelector('.page-text-block-content');
    if(!root) return null;
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    let textNode=null,start=-1;
    while(walker.nextNode()){ const i=walker.currentNode.textContent.indexOf('InkBook'); if(i>=0){textNode=walker.currentNode;start=i;break} }
    if(!textNode) return null;
    const range=document.createRange(); range.setStart(textNode,start); range.setEnd(textNode,start+7);
    const rect=range.getBoundingClientRect();
    return {left:rect.left, right:rect.right, y:rect.top+rect.height/2, editable:document.querySelector('.ProseMirror')?.getAttribute('contenteditable'), canvasEvents:getComputedStyle(document.querySelector('.drawing-canvas')).pointerEvents};
  })()`)
  assert.ok(point, 'Expected the test notebook to contain the word InkBook.')
  assert.equal(point.editable, 'true', 'The ProseMirror surface must be contenteditable.')
  assert.equal(point.canvasEvents, 'none', 'The drawing canvas must pass pointer events through in Text Mode.')
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.left + 1, y: point.y })
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: point.left + 1, y: point.y, button: 'left', clickCount: 1 })
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.right - 1, y: point.y, button: 'left', buttons: 1 })
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: point.right - 1, y: point.y, button: 'left', clickCount: 1 })
  const result = await evaluate(`({text:window.getSelection()?.toString() ?? '', insideEditor:document.querySelector('.ProseMirror')?.contains(window.getSelection()?.anchorNode) ?? false})`)
  assert.equal(result.text, 'InkBook', `Expected an exact word selection, got ${JSON.stringify(result.text)}`)
  assert.equal(result.insideEditor, true, 'The native selection must remain inside ProseMirror.')
  console.log('Electron mouse selection passed: exact “InkBook” selection inside ProseMirror.')
} finally {
  socket?.close()
  child.kill()
}
