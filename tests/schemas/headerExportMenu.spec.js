/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * An index page's Export header button may carry `menu` (one entry per
 * format) and `note`, which CnIndexPage draws (index-export-menu). The
 * schema accepts both, and still refuses an unknown format.
 */
import { validateManifest } from '../../src/utils/validateManifest.js'

/**
 * @param {object} button The Export header button.
 * @return {object} A v2 manifest with one index page carrying it.
 */
function manifestWith(button) {
	return {
		$schema: 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json',
		version: '1.0.0',
		menu: [],
		pages: [{
			id: 'Breaches',
			route: '/breaches',
			type: 'index',
			title: 'Data breach register',
			config: { register: 'r', schema: 's', headerButtons: [button] },
		}],
	}
}

describe('index header Export button menu', () => {
	it('accepts a menu of formats and a note', () => {
		const result = validateManifest(manifestWith({
			action: 'export',
			label: 'Export for the AP',
			menu: [{ format: 'csv', label: 'CSV' }, { format: 'excel', label: 'Excel', description: 'For a spreadsheet' }],
			note: 'Gives the rows as filtered',
		}))
		expect(result.errors).toEqual([])
		expect(result.valid).toBe(true)
	})

	it('refuses a format the export does not know', () => {
		const result = validateManifest(manifestWith({ action: 'export', menu: [{ format: 'pdf', label: 'PDF' }] }))
		expect(result.valid).toBe(false)
	})
})
