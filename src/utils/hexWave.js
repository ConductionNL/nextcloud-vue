/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The hex grid with a heartbeat: a honeycomb of pointy-top cells behind a
 * surface, with circular fronts of light running out from one origin cell.
 *
 * Framework-free on purpose: CnHexWaveBackground wraps it for Vue, and a page
 * without Vue (a PHP login template) imports it with `src/css/hex-wave.css`.
 * One source, two delivery forms. Reference: design-system
 * `screens-src/conduction/HexWave.dc.html`.
 *
 * @spec openspec/changes/hex-wave-background/specs/hex-wave-background/spec.md
 */

const SVG_NS = 'http://www.w3.org/2000/svg'

/**
 * Format a number for an SVG attribute: two decimals, no trailing zeros.
 *
 * @param {number} n The number
 * @return {string} The formatted number
 */
function fmt(n) {
	return n.toFixed(2).replace(/\.?0+$/, '').replace(/^-0$/, '0')
}

/**
 * Lay out the honeycomb around an origin. Pointy-top hexes with circumradius
 * `cell`: a column is sqrt(3) * r wide, a row 1.5 * r high, odd rows shift
 * half a column. Each cell carries its distance to the origin, which is its
 * delay, so a front is a circle and never a hexagonal ring. The origin cell
 * itself is left out: it holds the emblem.
 *
 * @param {object} [options] The extent of the grid
 * @param {number} [options.cell] Circumradius of a cell in px
 * @param {number} [options.left] Px of grid left of the origin
 * @param {number} [options.right] Px of grid right of the origin
 * @param {number} [options.up] Px of grid above the origin
 * @param {number} [options.down] Px of grid below the origin
 * @return {{cellWidth: number, cellHeight: number, width: number, height: number, points: string, cells: Array<{x: number, y: number, d: number}>}} The layout, origin at (left, up)
 */
export function hexWaveGrid({ cell = 38, left = 600, right = 1400, up = 500, down = 900 } = {}) {
	const r = Math.max(4, Number(cell) || 38)
	const w = Math.sqrt(3) * r
	const pitch = 1.5 * r
	const ox = Math.max(0, left)
	const oy = Math.max(0, up)
	const points = [[0, -r], [w / 2, -r / 2], [w / 2, r / 2], [0, r], [-w / 2, r / 2], [-w / 2, -r / 2]]
		.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ')
	const cells = []
	for (let i = Math.floor(-oy / pitch) - 1; i * pitch <= down + r; i++) {
		const y = oy + i * pitch
		const shift = (Math.abs(i) % 2) ? w / 2 : 0
		for (let j = Math.floor(-(ox + shift) / w) - 1; j * w + shift <= right + w; j++) {
			const x = ox + j * w + shift
			const d = Math.hypot(x - ox, y - oy)
			if (d < 1) {
				continue
			}
			cells.push({ x, y, d })
		}
	}
	return { cellWidth: w, cellHeight: 2 * r, width: ox + Math.max(0, right), height: oy + Math.max(0, down), points, cells }
}

/**
 * How much of the pulse a cell keeps at distance `d` from the origin when the
 * wave fades over `radius`: 1 - smoothstep(d / radius), so 1 at the origin,
 * 0.5 halfway and 0 at the radius and beyond. Without a positive radius the
 * wave does not fade (1). The same curve as `src/css/hex-wave.css`.
 *
 * @param {number} d Distance of the cell to the origin, in px
 * @param {number} [radius] Fade radius in px; empty or 0 means no fade
 * @return {number} The factor, between 0 and 1
 */
export function hexWaveFade(d, radius) {
	const r = Number(radius)
	if (!Number.isFinite(r) || r <= 0) {
		return 1
	}
	const t = Math.min(1, Math.max(0, Number(d) / r))
	return 1 - t * t * (3 - 2 * t)
}

let uidCounter = 0

/**
 * Give an element its own stacking context unless it already has one, so a
 * z-index -1 child stays behind its content but in front of its background.
 *
 * @param {HTMLElement} el The element
 * @return {{restore: function(): void}} Undo the change
 */
export function isolate(el) {
	const view = el.ownerDocument && el.ownerDocument.defaultView
	const style = view ? view.getComputedStyle(el) : null
	if (!style || style.isolation === 'isolate' || (style.zIndex && style.zIndex !== 'auto')) {
		return { restore() {} }
	}
	const before = el.style.isolation
	el.style.isolation = 'isolate'
	return {
		restore() {
			el.style.isolation = before
		},
	}
}

/**
 * Draw the hex wave into a host element and keep it in step with the host.
 * The host should be positioned (relative or absolute); the grid fills it.
 *
 * @param {HTMLElement} host The element to draw into
 * @param {object} [options] What to draw
 * @param {number} [options.cell] Circumradius of a cell in px (default 38)
 * @param {number|string} [options.originX] Origin x: px, or a percentage such as '50%' (default '50%')
 * @param {number|string} [options.originY] Origin y: px, or a percentage (default '50%')
 * @param {string} [options.emblem] URL of an image drawn in the origin cell; empty draws none
 * @param {boolean} [options.enabled] false shows the static grid without waves (default true)
 * @param {number} [options.fadeRadius] Px from the origin over which the pulse fades out; empty reads
 *   --cn-hex-wave-fade-radius from the host, and without that the wave does not fade
 * @return {{update: function(object): void, destroy: function(): void, element: HTMLElement}} A handle
 */
export function mountHexWave(host, options = {}) {
	const doc = host.ownerDocument || document
	const win = doc.defaultView
	const uid = `cn-hw-cell-${++uidCounter}`
	const root = doc.createElement('div')
	root.className = 'cn-hw'
	root.setAttribute('aria-hidden', 'true')
	// Behind the host's content: first child, z-index -1, in a stacking
	// context of the host's own (isolation), so it never covers a static
	// sibling and never slips behind the host's ground.
	host.prepend(root)
	const isolated = isolate(host)
	let opts = { ...options }

	const percent = (v, size) => {
		if (typeof v === 'string' && v.trim().endsWith('%')) {
			return size * parseFloat(v) / 100
		}
		const n = parseFloat(v)
		return Number.isFinite(n) ? n : size / 2
	}

	const render = () => {
		const rect = host.getBoundingClientRect()
		const width = Math.max(1, rect.width || host.clientWidth || 0)
		const height = Math.max(1, rect.height || host.clientHeight || 0)
		const ox = percent(opts.originX ?? '50%', width)
		const oy = percent(opts.originY ?? '50%', height)
		const grid = hexWaveGrid({ cell: opts.cell, left: ox, right: width - ox, up: oy, down: height - oy })

		root.classList.toggle('cn-hw--off', opts.enabled === false)
		root.style.setProperty('--hw-ox', `${fmt(ox)}px`)
		root.style.setProperty('--hw-oy', `${fmt(oy)}px`)
		root.style.setProperty('--hw-cell-w', `${fmt(grid.cellWidth)}px`)
		root.style.setProperty('--hw-cell-h', `${fmt(grid.cellHeight)}px`)
		// Only an explicit option is declared here: otherwise the host's token is inherited.
		const fade = Number(opts.fadeRadius)
		if (Number.isFinite(fade) && fade > 0) {
			root.style.setProperty('--cn-hex-wave-fade-radius', fmt(fade))
		} else {
			root.style.removeProperty('--cn-hex-wave-fade-radius')
		}

		const svg = doc.createElementNS(SVG_NS, 'svg')
		svg.setAttribute('width', fmt(grid.width))
		svg.setAttribute('height', fmt(grid.height))
		svg.setAttribute('viewBox', `0 0 ${fmt(grid.width)} ${fmt(grid.height)}`)
		svg.setAttribute('focusable', 'false')
		const defs = doc.createElementNS(SVG_NS, 'defs')
		const polygon = doc.createElementNS(SVG_NS, 'polygon')
		polygon.setAttribute('id', uid)
		polygon.setAttribute('points', grid.points)
		defs.appendChild(polygon)
		svg.appendChild(defs)
		for (const c of grid.cells) {
			const use = doc.createElementNS(SVG_NS, 'use')
			use.setAttribute('href', `#${uid}`)
			use.setAttribute('x', fmt(c.x))
			use.setAttribute('y', fmt(c.y))
			use.style.setProperty('--hw-d', fmt(c.d))
			svg.appendChild(use)
		}

		const nodes = [svg]
		const glow = doc.createElement('span')
		glow.className = 'cn-hw-glow'
		nodes.push(glow)
		if (opts.emblem) {
			const logo = doc.createElement('span')
			logo.className = 'cn-hw-logo'
			const img = doc.createElement('img')
			img.setAttribute('src', opts.emblem)
			img.setAttribute('alt', '')
			logo.appendChild(img)
			nodes.push(logo)
		}
		root.replaceChildren(...nodes)
	}

	// A hidden tab runs no animation: nothing to see, so nothing to paint.
	const onVisibility = () => root.classList.toggle('cn-hw--paused', doc.hidden === true)
	doc.addEventListener('visibilitychange', onVisibility)
	onVisibility()

	// Re-lay the grid when the host changes size, at most once per frame.
	let frame = 0
	const schedule = () => {
		if (frame || !win) {
			return
		}
		frame = win.requestAnimationFrame(() => {
			frame = 0
			render()
		})
	}
	const observer = (win && typeof win.ResizeObserver === 'function') ? new win.ResizeObserver(schedule) : null
	if (observer) {
		observer.observe(host)
	}

	render()

	return {
		element: root,
		update(next = {}) {
			opts = { ...opts, ...next }
			render()
		},
		destroy() {
			doc.removeEventListener('visibilitychange', onVisibility)
			if (observer) {
				observer.disconnect()
			}
			if (frame && win) {
				win.cancelAnimationFrame(frame)
			}
			root.remove()
			isolated.restore()
		},
	}
}
