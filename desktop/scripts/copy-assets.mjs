import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'

await mkdir('dist-electron', { recursive: true })
await copyFile('src/main/schema.sql', 'dist-electron/schema.sql')
await copyFile('assets/icons/inkbook.ico', 'dist-electron/inkbook.ico')

const fontPackages = ['caveat', 'patrick-hand', 'kalam', 'shadows-into-light', 'architects-daughter', 'homemade-apple', 'dancing-script', 'indie-flower', 'gloria-hallelujah', 'permanent-marker', 'schoolbell', 'handlee', 'comic-neue', 'neucha', 'amatic-sc', 'marck-script', 'sacramento', 'caveat-brush', 'coming-soon', 'roboto', 'inter', 'open-sans', 'lato', 'poppins', 'montserrat', 'nunito', 'merriweather', 'playfair-display', 'source-sans-3', 'jetbrains-mono', 'fira-code']
const notices = []
await mkdir('dist/font-licenses', { recursive: true })
for (const name of fontPackages) {
  const license = await readFile(`../node_modules/@fontsource/${name}/LICENSE`, 'utf8')
  await writeFile(`dist/font-licenses/${name}.txt`, license, 'utf8')
  const copyright = license.split(/\r?\n/).find(line => /copyright/i.test(line))
  notices.push(`- ${name}: ${copyright ?? 'See font-licenses/' + name + '.txt'}`)
}
await writeFile('dist/font-licenses/README.txt', `InkBook bundles these fonts under their included licenses.\n\n${notices.join('\n')}\n`, 'utf8')
