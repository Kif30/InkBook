import { cp, mkdir, rm, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')
if (dist !== path.join(root, 'dist')) throw new Error('Refusing to clean an unexpected website build path.')
await rm(dist, { recursive: true, force: true })
await mkdir(dist, { recursive: true })
const pages = path.join(root, 'src', 'pages')
for (const file of await readdir(pages)) if (file.endsWith('.html')) await cp(path.join(pages, file), path.join(dist, file))
await cp(path.join(root, 'src', 'styles'), path.join(dist, 'styles'), { recursive: true })
await cp(path.join(root, 'src', 'utils'), path.join(dist, 'utils'), { recursive: true })
await cp(path.join(root, 'public'), dist, { recursive: true })
process.stdout.write(`Website built at ${dist}\n`)
