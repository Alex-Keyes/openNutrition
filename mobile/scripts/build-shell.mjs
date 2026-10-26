// Builds the shell (mobile/shell) into mobile/www, the web folder Capacitor copies into the app:
// main.ts bundled by esbuild, index.html twice (the picker, and offline.html, Capacitor's errorPath
// for a server that does not load), the stylesheet and the logo.
import { build } from 'esbuild'
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const mobile = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = join(mobile, 'shell')
const out = join(mobile, 'www')
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
await build({ entryPoints: [join(src, 'main.ts')], bundle: true, format: 'iife', target: 'safari15', minify: true, outfile: join(out, 'main.js'), logLevel: 'warning' })
const html = readFileSync(join(src, 'index.html'), 'utf8')
writeFileSync(join(out, 'index.html'), html)
writeFileSync(join(out, 'offline.html'), html.replace('data-mode="picker"', 'data-mode="offline"'))
for (const f of ['style.css', 'logo.png']) cpSync(join(src, f), join(out, f))
console.log('shell built into www/')
