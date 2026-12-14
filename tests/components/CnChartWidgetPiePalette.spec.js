/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A pie's slices each have their own colour, none of them the status red or
 * green, and every slice label reaches 4.5:1 against its slice (#3220).
 */
import { mount } from '@vue/test-utils'
import CnChartWidget, { CATEGORICAL_PALETTE, categoricalColors, sliceLabelColor } from '@/components/CnChartWidget/CnChartWidget.vue'

/**
 * WCAG contrast between two #rrggbb colours.
 *
 * @param {string} a One colour.
 * @param {string} b The other.
 * @return {number}
 */
function contrast(a, b) {
	const lum = (hex) => {
		const [r, g, bl] = [1, 3, 5].map((i) => {
			const v = parseInt(hex.slice(i, i + 2), 16) / 255
			return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
		})
		return 0.2126 * r + 0.7152 * g + 0.0722 * bl
	}
	const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
	return (x + 0.05) / (y + 0.05)
}

describe('CnChartWidget pie palette (#3220)', () => {
	it('has eight distinct colours', () => {
		expect(CATEGORICAL_PALETTE).toHaveLength(8)
		expect(new Set(CATEGORICAL_PALETTE).size).toBe(8)
	})

	it('gives every slice a label colour that reaches 4.5:1 on it', () => {
		for (const color of CATEGORICAL_PALETTE) {
			expect(contrast(color, sliceLabelColor(color))).toBeGreaterThanOrEqual(4.5)
		}
		expect(sliceLabelColor('#ffcc00')).toBe('#000000')
		expect(sliceLabelColor('#00679e')).toBe('#ffffff')
		expect(sliceLabelColor('var(--x)')).toBe('#ffffff')
	})

	it('colours a pie from the palette and labels each slice to match; a bar keeps the theme tokens', () => {
		const pie = mount(CnChartWidget, { propsData: { type: 'pie', series: [1, 2, 3], labels: ['a', 'b', 'c'] } })
		expect(pie.vm.defaultColors).toEqual([...CATEGORICAL_PALETTE])
		expect(pie.vm.mergedOptions.dataLabels.style.colors).toEqual(CATEGORICAL_PALETTE.map(sliceLabelColor))
		expect(pie.vm.mergedOptions.dataLabels.dropShadow.enabled).toBe(false)
		const bar = mount(CnChartWidget, { propsData: { type: 'bar', series: [{ name: 's', data: [1] }], categories: ['x'] } })
		expect(bar.vm.defaultColors[0]).toContain('--color-primary-element')
		expect(bar.vm.mergedOptions.dataLabels.enabled).toBe(false)
	})

	it('never gives the last slice the first slice\'s colour when the palette wraps', () => {
		expect(categoricalColors(3)).toEqual([...CATEGORICAL_PALETTE])
		for (const count of [9, 12, 16, 17]) {
			const colors = categoricalColors(count)
			expect(colors).toHaveLength(count)
			expect(colors[count - 1]).not.toBe(colors[0])
			expect(colors[count - 1]).not.toBe(colors[count - 2])
		}
		const labels = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'Other']
		const pie = mount(CnChartWidget, { propsData: { type: 'donut', series: labels.map(() => 1), labels } })
		expect(pie.vm.mergedOptions.colors[8]).toBe(CATEGORICAL_PALETTE[1])
	})

	it('keeps a host palette', () => {
		const pie = mount(CnChartWidget, { propsData: { type: 'donut', series: [1], labels: ['a'], colors: ['#123456'] } })
		expect(pie.vm.defaultColors).toEqual(['#123456'])
	})
})
