/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A dashboard page that places the `data-matrix` widget, with its sources,
 * save, picker and actions, validates as a library widget
 * (data-matrix-page-widget).
 */
import { validateManifestV2 } from '../../src/utils/validateManifest.js'

const V2_SCHEMA_URL = 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json'

const MANIFEST = {
	$schema: V2_SCHEMA_URL,
	version: '2.0.0',
	dependencies: ['openregister'],
	menu: [{ id: 'Gradebook', label: 'Gradebook', icon: 'icon-category-dashboard', route: 'Gradebook', order: 10 }],
	pages: [{
		id: 'Gradebook',
		route: '/gradebook',
		type: 'dashboard',
		title: 'Gradebook',
		config: {
			widgets: [{
				id: 'grades',
				type: 'data-matrix',
				title: 'Grades',
				content: {
					rowSource: { register: 'learniq', schema: 'student' },
					columnSource: { register: 'learniq', schema: 'test' },
					cellType: 'tristate',
					cells: { register: 'learniq', schema: 'grade', rowField: 'student', columnField: 'test', valueField: 'grade' },
					save: { url: '/apps/learniq/api/grades/{object.row}/{object.column}', method: 'PUT', payload: { grade: '{value}' } },
					columnsPicker: true,
					rowActions: [{ id: 'report', label: 'Report', action: { type: 'navigate', to: '/report' } }],
					columnActions: [{ id: 'close', label: 'Close', action: { type: 'refresh' } }],
				},
			}],
			layout: [{ id: '1', widgetId: 'grades', gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 6 }],
		},
	}],
}

describe('validateManifest: data-matrix widget', () => {
	it('accepts the widget and its content keys', () => {
		const result = validateManifestV2(MANIFEST)
		expect(result.errors).toEqual([])
		expect(result.valid).toBe(true)
	})
})
