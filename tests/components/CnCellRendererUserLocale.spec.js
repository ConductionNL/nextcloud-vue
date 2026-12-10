/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * #1303 (5): numbers and dates read in the user's Nextcloud locale, not the
 * browser's. A Dutch Nextcloud opened in an English browser wrote "1,234.5".
 */
jest.mock('@nextcloud/l10n', () => {
	const actual = jest.requireActual('@nextcloud/l10n')
	return { ...actual, getCanonicalLocale: () => 'nl-NL', getLanguage: () => 'nl' }
})

const CnCellRenderer = require('../../src/components/CnCellRenderer/CnCellRenderer.vue').default

/**
 * A cell stand-in with the inputs the formatters read.
 *
 * @param {object} format The column format.
 * @param {*} value The cell value.
 * @return {object} The `this` the methods read.
 */
function cell(format, value) {
	return { format, value, row: {}, property: {}, truncate: 0, hasValue: true, cnTranslate: (key) => key }
}

describe('number formats follow the Nextcloud locale (#1303)', () => {
	it('writes a decimal cell with the Dutch separators', () => {
		const out = CnCellRenderer.methods.applyBuiltinFormat.call(cell({ style: 'decimal', decimals: 1 }, 1234.5))
		expect(out).toBe('1.234,5')
	})

	it('writes a percent cell with the Dutch decimal comma', () => {
		const out = CnCellRenderer.methods.applyBuiltinFormat.call(cell({ style: 'percent', decimals: 1 }, 83.3))
		expect(out).toBe('83,3%')
	})
})
