/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * CnHexWaveBackground and its framework-free core (src/utils/hexWave.js).
 *
 * @spec openspec/changes/hex-wave-background/specs/hex-wave-background/spec.md
 */

import { mount } from '@vue/test-utils'
import fs from 'fs'
import path from 'path'
import CnHexWaveBackground from '../../src/components/CnHexWaveBackground/CnHexWaveBackground.vue'
import { CnHexWaveBackground as Barrel, hexWaveGrid, mountHexWave } from '../../src/index.js'
import { hexWaveFade } from '../../src/utils/hexWave.js'

const CSS = fs.readFileSync(path.resolve(__dirname, '../../src/css/hex-wave.css'), 'utf8')

describe('hexWaveGrid', () => {
	it('leaves the origin cell out and gives every cell its distance', () => {
		const grid = hexWaveGrid({ cell: 20, left: 100, right: 100, up: 100, down: 100 })
		expect(grid.cells.length).toBeGreaterThan(20)
		expect(grid.cells.some((c) => c.x === 100 && c.y === 100)).toBe(false)
		for (const c of grid.cells) {
			expect(c.d).toBeCloseTo(Math.hypot(c.x - 100, c.y - 100), 6)
		}
	})

	it('draws pointy-top cells: a vertex straight up and down', () => {
		const grid = hexWaveGrid({ cell: 20 })
		expect(grid.points.split(' ')[0]).toBe('0,-20')
		expect(grid.points.split(' ')[3]).toBe('0,20')
		expect(grid.cellHeight).toBe(40)
		expect(grid.cellWidth).toBeCloseTo(Math.sqrt(3) * 20, 6)
	})

	it('covers the whole box around the origin', () => {
		const grid = hexWaveGrid({ cell: 20, left: 50, right: 300, up: 40, down: 200 })
		expect(grid.width).toBe(350)
		expect(grid.height).toBe(240)
		expect(Math.max(...grid.cells.map((c) => c.x))).toBeGreaterThanOrEqual(350)
		expect(Math.max(...grid.cells.map((c) => c.y))).toBeGreaterThanOrEqual(240)
		expect(Math.min(...grid.cells.map((c) => c.x))).toBeLessThanOrEqual(0)
		expect(Math.min(...grid.cells.map((c) => c.y))).toBeLessThanOrEqual(0)
	})
})

describe('hexWaveFade', () => {
	it('keeps the full pulse at the origin, half halfway and none at or past the radius', () => {
		expect(hexWaveFade(0, 1000)).toBe(1)
		expect(hexWaveFade(500, 1000)).toBe(0.5)
		expect(hexWaveFade(1000, 1000)).toBe(0)
		expect(hexWaveFade(2400, 1000)).toBe(0)
		expect(hexWaveFade(250, 1000)).toBeCloseTo(0.84375)
	})

	it('does not fade without a positive radius', () => {
		expect(hexWaveFade(5000)).toBe(1)
		expect(hexWaveFade(5000, 0)).toBe(1)
		expect(hexWaveFade(5000, 'x')).toBe(1)
	})
})

describe('mountHexWave', () => {
	it('draws a hidden grid with the emblem, and cleans up', () => {
		const host = document.createElement('div')
		document.body.appendChild(host)
		const wave = mountHexWave(host, { originX: 40, originY: 30, emblem: '/emblem.svg' })
		const root = host.querySelector('.cn-hw')
		expect(root.getAttribute('aria-hidden')).toBe('true')
		expect(root.querySelectorAll('use').length).toBeGreaterThan(0)
		expect(root.querySelector('.cn-hw-logo img').getAttribute('src')).toBe('/emblem.svg')
		expect(root.style.getPropertyValue('--hw-ox')).toBe('40px')

		wave.update({ enabled: false, emblem: '' })
		expect(root.classList.contains('cn-hw--off')).toBe(true)
		expect(root.querySelector('.cn-hw-logo')).toBeNull()

		wave.destroy()
		expect(host.querySelector('.cn-hw')).toBeNull()
	})

	it('declares the fade radius only when the option asks for one', () => {
		const host = document.createElement('div')
		const wave = mountHexWave(host)
		const root = host.querySelector('.cn-hw')
		expect(root.style.getPropertyValue('--cn-hex-wave-fade-radius')).toBe('')
		wave.update({ fadeRadius: 560 })
		expect(root.style.getPropertyValue('--cn-hex-wave-fade-radius')).toBe('560')
		wave.update({ fadeRadius: null })
		expect(root.style.getPropertyValue('--cn-hex-wave-fade-radius')).toBe('')
		wave.destroy()
	})

	it('pauses while the tab is hidden', () => {
		const host = document.createElement('div')
		const wave = mountHexWave(host)
		Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
		document.dispatchEvent(new Event('visibilitychange'))
		expect(host.querySelector('.cn-hw').classList.contains('cn-hw--paused')).toBe(true)
		Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
		document.dispatchEvent(new Event('visibilitychange'))
		expect(host.querySelector('.cn-hw').classList.contains('cn-hw--paused')).toBe(false)
		wave.destroy()
	})
})

describe('hex-wave.css', () => {
	it('stops under prefers-reduced-motion', () => {
		expect(CSS).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*{\s*\.cn-hw use\s*{\s*animation: none;/)
	})

	it.each(['light', 'line', 'peak', 'speed', 'period', 'gap'])('reads the --cn-hex-wave-%s token', (name) => {
		expect(CSS).toContain(`var(--cn-hex-wave-${name},`)
	})

	it('fades every stage of the beat by 1 - smoothstep(d / --cn-hex-wave-fade-radius), not at all when unset', () => {
		expect(CSS).toContain('--hw-t: clamp(0, var(--hw-d) / var(--cn-hex-wave-fade-radius, 1000000000), 1);')
		expect(CSS).toContain('--hw-f: calc(1 - var(--hw-t) * var(--hw-t) * (3 - 2 * var(--hw-t)));')
		expect(CSS.match(/\* var\(--hw-f, 1\)/g)).toHaveLength(4)
		expect(CSS).not.toMatch(/\.cn-hw\s*{[^}]*--cn-hex-wave-fade-radius:/)
	})

	it('delays each cell by its distance over the speed, so fronts are circles', () => {
		expect(CSS).toContain('animation-delay: calc(var(--hw-d) * 1s / var(--hw-speed))')
	})
})

describe('CnHexWaveBackground', () => {
	it('is exported from the barrel', () => {
		expect(Barrel).toBe(CnHexWaveBackground)
	})

	it('mounts the grid, follows its props and removes it on unmount', async () => {
		const wrapper = mount(CnHexWaveBackground, { props: { emblem: '/e.svg' }, attachTo: document.body })
		expect(wrapper.attributes('aria-hidden')).toBe('true')
		expect(wrapper.find('.cn-hw-logo img').attributes('src')).toBe('/e.svg')
		await wrapper.setProps({ enabled: false })
		expect(wrapper.find('.cn-hw').classes()).toContain('cn-hw--off')
		wrapper.unmount()
		expect(document.querySelector('.cn-hw')).toBeNull()
	})
})
