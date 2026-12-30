/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A table column's literal prefix or suffix reads in the host's language, as a
 * stat tile's does (dossiq Termijnbewaking "466 days" in a Dutch page).
 *
 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-metric-prefix-and-suffix-are-translated
 */
import CnCellRenderer from '../../src/components/CnCellRenderer/CnCellRenderer.vue'

const dutch = { ' days': ' dagen', '€ ': '€ ' }

/**
 * A cell stand-in with the inputs the formatters read.
 *
 * @param {object} format The column format.
 * @param {*} value The cell value.
 * @return {object} The `this` the methods read.
 */
function cell(format, value) {
	return {
		format,
		value,
		row: {},
		property: {},
		truncate: 0,
		hasValue: value !== null && value !== undefined && value !== '',
		cnTranslate: (key) => dutch[key] ?? key,
	}
}

describe('CnCellRenderer: a column affix is translated', () => {
	it('translates a literal suffix', () => {
		const out = CnCellRenderer.methods.applyBuiltinFormat.call(cell({ style: 'decimal', decimals: 0, suffix: ' days' }, 466))
		expect(out).toMatch(/^466 dagen$/)
	})

	it('leaves a token suffix alone', () => {
		const out = CnCellRenderer.methods.applyBuiltinFormat.call(cell({ style: 'decimal', decimals: 0, suffix: '@config.unit' }, 3))
		expect(out.endsWith('@config.unit')).toBe(true)
	})

	it('keeps the suffix as written without a translation', () => {
		const out = CnCellRenderer.methods.applyBuiltinFormat.call(cell({ style: 'decimal', decimals: 0, suffix: ' km' }, 2))
		expect(out.endsWith(' km')).toBe(true)
	})
})
