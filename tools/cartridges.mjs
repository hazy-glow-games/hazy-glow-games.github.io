import assert from 'node:assert/strict'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { buildShellCartridge, bundleCartridgeZipPayload, readCartridge } from '@hazy-glow-games/kaji/cartridge'

import { games } from '../src/prizes.ts'

const root = process.argv[2]
assert.ok(root, 'Pass a directory of production game builds, one subdirectory per cartridge ID.')

async function cartridgeStorage() {
  const saves = window.kajiCartridge?.saves
  const entries = new Map(await saves?.load() ?? [])
  return {
    getItem: key => entries.get(key) ?? null,
    setItem(key, value) {
      entries.set(key, value)
      void saves?.store([...entries]).catch(() => {})
    },
  }
}

/** Turn the canvas and styles from a single-entry Vite release into its
 * cartridge bootstrap. Only runtime resources go into the asset pack. */
async function pack(dir, id) {
  const html = await readFile(join(dir, 'index.html'), 'utf8')
  const scripts = [...html.matchAll(/<script [^>]*src="\.?\/([^"]+\.js)"/g)]
  assert.equal(scripts.length, 1, dir)
  const entry = scripts[0][1]
  const css = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(match => match[1])
  const assets = {}
  const paths = await readdir(dir, { recursive: true })
  for (const path of paths.sort()) {
    if (path.endsWith('.css')) css.push(await readFile(join(dir, path), 'utf8'))
    else if (/\.(png|json|wav|mp3|m4a|pdf)$/i.test(path)) assets[path] = await readFile(join(dir, path))
  }
  // Kōhi switches between a 3:2 menu and a square counter. Keep CSS sizing
  // independent of the drawing buffer so a host resize can't trigger another.
  if (id === 'kohi-cafe') css.push('#cafe { aspect-ratio: var(--canvas-aspect, 1.5) }')
  const body = html.match(/<body>([\s\S]*?)<\/body>/)[1].trim()
  const bootstrap = [
    // kaji's browser host reads these two localStorage methods synchronously.
    // Scope them to this module. Game saves stay inside the player bridge.
    `const localStorage = await (${cartridgeStorage.toString()})()`,
    `document.head.insertAdjacentHTML('beforeend', ${JSON.stringify('<style>' + css.join('\n') + '</style>')})`,
    `document.body.insertAdjacentHTML('beforeend', ${JSON.stringify(body)})`,
    await readFile(join(dir, entry), 'utf8'),
  ].join(';\n')
  return bundleCartridgeZipPayload({ ...assets, 'game.js': new TextEncoder().encode(bootstrap) }).bytes
}

await mkdir('public/cartridges', { recursive: true })
for (const { title, id } of games) {
  const manifest = {
    id: `games.hazyglow.${id}`, title, version: '1.0.0', creator: 'Hazy Glow Games',
    runtime: 'javascript', entry: 'game.js',
  }
  const payload = await pack(join(root, id), id)
  const built = await buildShellCartridge({
    base: await readFile(`art/${id}.png`), payload, manifest, compression: 'deflate',
  })
  const decoded = await readCartridge(built.bytes)
  assert.deepEqual(decoded.manifest, manifest)
  assert.deepEqual(decoded.payload, payload)
  const path = `public/cartridges/${id}.cartridge.png`
  await writeFile(path, built.bytes)
  console.log(`${path}  ${built.bytes.length} bytes`)
}
