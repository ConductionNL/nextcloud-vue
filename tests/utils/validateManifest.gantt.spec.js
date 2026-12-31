/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The v2 manifest types `config.gantt` on an index page: both date fields
 * are required and an unknown key or zoom level is refused.
 */

import { validateManifest } from '../../src/utils/validateManifest.js'

const V2_SCHEMA_URL = 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json'

/**
 * A minimal v2 manifest with one page.
 *
 * @param {object} page The page.
 * @return {object} The manifest.
 */
function manifestWith(page) {
	return {
		$schema: V2_SCHEMA_URL,
		version: '2.18.0',
		menu: [{ id: 'tasks', label: 'app.tasks', route: 'tasks', order: 1 }],
		pages: [{ id: 'tasks', route: '/tasks', title: 'app.tasks', ...page }],
	}
}

const gantt = {
	startField: 'startDate',
	endField: 'dueDate',
	dependsOnField: 'blockedBy',
	groupField: 'project',
	labelField: 'title',
	zoom: 'week',
	editable: true,
}

describe('config.gantt', () => {
	it('is accepted on an index page', () => {
		const result = validateManifest(manifestWith({
			type: 'index',
			config: { register: 'planning', schema: 'task', viewModes: ['table', 'gantt'], gantt },
		}))

		expect(result.errors).toEqual([])
		expect(result.valid).toBe(true)
	})

	it('needs both date fields', () => {
		const result = validateManifest(manifestWith({
			type: 'index',
			config: { register: 'planning', schema: 'task', gantt: { startField: 'startDate' } },
		}))

		expect(result.valid).toBe(false)
	})

	it('refuses an unknown key and an unknown zoom level', () => {
		expect(validateManifest(manifestWith({
			type: 'index',
			config: { register: 'planning', schema: 'task', gantt: { ...gantt, colour: 'red' } },
		})).valid).toBe(false)
		expect(validateManifest(manifestWith({
			type: 'index',
			config: { register: 'planning', schema: 'task', gantt: { ...gantt, zoom: 'year' } },
		})).valid).toBe(false)
	})
})
