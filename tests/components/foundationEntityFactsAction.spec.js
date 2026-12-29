/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * On a foundation entity page (a schema, register or source) there is no
 * register and schema to read object rights on, so a facts action that asks
 * for the update right is drawn and OpenRegister decides when it runs. Its
 * `@object.*` token reads the entity.
 *
 * @spec openspec/changes/foundation-entity-record-sources/specs/foundation-entity-sources/spec.md
 */
var mockScope = jest.fn()

jest.mock('../../src/utils/objectPermissions.js', () => ({
	__esModule: true,
	...jest.requireActual('../../src/utils/objectPermissions.js'),
	fetchCallerScope: (...args) => mockScope(...args),
}))

import { mount } from '@vue/test-utils'

const CnFactsWidget = require('../../src/components/CnFactsWidget/CnFactsWidget.vue').default

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const SCHEMA = { id: 7, title: 'Meldingen', slug: 'meldingen' }
const EDIT = { id: 'edit', type: 'open-form', label: 'Edit schema', requires: 'update' }

describe('a facts action on a foundation entity page', () => {
	beforeEach(() => mockScope.mockReset())

	it('is drawn without a rights read, so the server decides', async () => {
		const w = mount(CnFactsWidget, {
			props: { content: { fields: [{ label: 'Title', path: 'title' }], actions: [EDIT] }, objectData: SCHEMA, objectId: '7' },
			global: {
				provide: { cnObjectContext: { objectId: '7', object: SCHEMA } },
				stubs: {
					NcLoadingIcon: true,
					CnActionButtons: {
						name: 'CnActionButtons',
						props: ['actions'],
						template: '<div><button v-for="a in actions" :key="a.id">{{ a.label }}</button></div>',
					},
				},
			},
		})
		await flush()

		expect(mockScope).not.toHaveBeenCalled()
		expect(w.findComponent({ name: 'CnActionButtons' }).props('actions').map((a) => a.id)).toEqual(['edit'])
		expect(w.text()).toContain('Meldingen')
		w.unmount()
	})
})
