/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The v2 schema accepts `config.calendar.groupBy` on an index page.
 *
 * @spec openspec/changes/calendar-endpoint-range/specs/index-page/spec.md#requirement-events-of-one-group-fold-into-one-chip
 */

import { validateManifest } from '../../src/utils/validateManifest.js'

const V2_SCHEMA_URL = 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json'

/**
 * A v2 manifest with one calendar index page.
 *
 * @param {object} calendar The page's calendar block.
 * @return {object} The manifest.
 */
function manifestWithCalendar(calendar) {
	return {
		$schema: V2_SCHEMA_URL,
		version: '2.7.0',
		menu: [{ id: 'Sessions', label: 'Sessions', route: 'Sessions', order: 10 }],
		pages: [
			{
				id: 'Sessions',
				route: '/sessions',
				type: 'index',
				title: 'Sessions',
				config: { register: 'r', schema: 's', viewModes: ['table', 'calendar'], calendar },
			},
		],
	}
}

describe('config.calendar.groupBy', () => {
	it('validates a calendar that groups by a field', () => {
		const result = validateManifest(manifestWithCalendar({ dateField: 'startDate', groupBy: 'room' }))
		expect(result.errors).toEqual([])
		expect(result.valid).toBe(true)
	})

	it('refuses an empty groupBy', () => {
		expect(validateManifest(manifestWithCalendar({ dateField: 'startDate', groupBy: '' })).valid).toBe(false)
	})
})

describe('config.calendar week view keys', () => {
	it('validates a week calendar with its hours and availability field', () => {
		const result = validateManifest(manifestWithCalendar({ dateField: 'start', view: 'week', days: 7, dayStart: 7, dayEnd: 20, availabilityField: 'free' }))
		expect(result.errors).toEqual([])
		expect(result.valid).toBe(true)
	})

	it('refuses a view that is neither month nor week', () => {
		const result = validateManifest(manifestWithCalendar({ dateField: 'start', view: 'year' }))
		expect(result.valid).toBe(false)
	})

	it('refuses a day count other than 5 or 7', () => {
		const result = validateManifest(manifestWithCalendar({ dateField: 'start', view: 'week', days: 6 }))
		expect(result.valid).toBe(false)
	})
})
