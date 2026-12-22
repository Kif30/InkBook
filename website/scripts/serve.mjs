import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
const root = path.resolve('dist')
const types = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.svg':'image/svg+xml', '.json':'application/json' }
createServer(async (request, response) => {
  try {
    const pathName = decodeURIComponent(new URL(request.url ?? '/', 'http://127.0.0.1').pathname)
    const name = pathName === '/' ? 'index.html' : pathName.slice(1)
    const target = path.resolve(root, name)
    if (!target.startsWith(`${root}${path.sep}`) && target !== path.join(root, 'index.html')) throw new Error('invalid path')
    const body = await readFile(target)
    response.writeHead(200, { 'Content-Type': types[path.extname(target)] ?? 'application/octet-stream' }).end(body)
  } catch { response.writeHead(404).end('Not found') }
}).listen(4178, '127.0.0.1', () => process.stdout.write('InkBook site preview: http://127.0.0.1:4178\n'))
