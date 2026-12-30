import { chromium } from '@playwright/test'
/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Measure what a consumer page TRANSFERS with and without a journey
 * (journey-runtime task 5). Builds a two-route probe app with Vite from the
 * built library (`dist/esm`, run `rollup -c` first), serves it, loads each route
 * in Chromium and sums the bytes that actually crossed the wire per response.
 *
 * - `#plain` renders a CnStatusBadge and no journey: the journey chunk must be absent.
 * - `#journey` renders a CnJourney: the chunk must be present (proves the
 *   measurement can see it at all).
 *
 * Usage: node scripts/probes/journey-transfer.mjs  (exit 1 when the plain page transfers journey code)
 */
import vue from '@vitejs/plugin-vue'
import fs from 'fs'
import http from 'http'
import os from 'os'
import path from 'path'
import { fileURLToPath } from 'url'
import { build } from 'vite'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const work = fs.mkdtempSync(path.join(repo, 'node_modules', '.journey-probe-'))
const out = path.join(work, 'out')
fs.writeFileSync(path.join(work, 'index.html'), '<!doctype html><html><body><div id="app"></div><script type="module" src="./main.js"></script></body></html>')
fs.writeFileSync(path.join(work, 'main.js'), `
import { createApp, h } from 'vue'
import { CnJourney, CnStatusBadge } from ${JSON.stringify(path.join(repo, 'dist/esm/index.js'))}
const journey = { id: 'probe', title: 'Probe', steps: [{ id: 's1', title: 'Stap 1', fields: [{ key: 'naam', label: 'Naam', type: 'text' }] }] }
createApp({
	render: () => h('div', [
		h(CnStatusBadge, { label: 'Open' }),
		window.location.hash === '#journey' ? h(CnJourney, { journey }) : null,
	]),
}).mount('#app')
`)

await build({ root: work, logLevel: 'warn', plugins: [vue()], build: { outDir: out, emptyOutDir: true, minify: true } })

const server = http.createServer((req, res) => {
	const file = path.join(out, decodeURIComponent(req.url.split('?')[0]) === '/' ? 'index.html' : decodeURIComponent(req.url.split('?')[0]))
	if (!file.startsWith(out) || !fs.existsSync(file)) {
		res.writeHead(404)
		return res.end()
	}
	res.writeHead(200, { 'Content-Type': file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : 'text/html' })
	res.end(fs.readFileSync(file))
})
await new Promise((resolve) => server.listen(0, resolve))
const base = `http://127.0.0.1:${server.address().port}/`

// A chunk is "journey code" when it carries the CnJourney component's own markup class.
const journeyChunks = fs.readdirSync(path.join(out, 'assets')).filter((f) => f.endsWith('.js') && /cn-journey__/.test(fs.readFileSync(path.join(out, 'assets', f), 'utf8')))

const browser = await chromium.launch()
const results = {}
for (const route of ['plain', 'journey']) {
	const page = await browser.newPage()
	const seen = []
	page.on('requestfinished', async (request) => {
		const sizes = await request.sizes()
		seen.push({ file: path.basename(new URL(request.url()).pathname), bytes: sizes.responseBodySize + sizes.responseHeadersSize })
	})
	await page.goto(`${base}#${route}`)
	await page.waitForLoadState('networkidle')
	const total = seen.reduce((n, r) => n + r.bytes, 0)
	const journey = seen.filter((r) => journeyChunks.includes(r.file))
	results[route] = { requests: seen.length, totalBytes: total, journeyBytes: journey.reduce((n, r) => n + r.bytes, 0), journeyFiles: journey.map((r) => r.file) }
	await page.close()
}
await browser.close()
server.close()
fs.rmSync(work, { recursive: true, force: true })

console.log(JSON.stringify({ journeyChunks, results, node: process.version, os: os.platform() }, null, 2))
if (journeyChunks.length === 0 || results.journey.journeyBytes === 0) {
	console.error('Probe could not see the journey chunk at all; the measurement proves nothing.')
	process.exit(2)
}
process.exit(results.plain.journeyBytes === 0 ? 0 : 1)
