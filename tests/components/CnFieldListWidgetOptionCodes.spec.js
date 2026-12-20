/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `code: { field, editable: true }` on `variant: "options"`: each option's
 * code is a short input, and a change saves the record's code map with one
 * PATCH (DqZaaktypeVelden Keuzelijst "Woning WON"; dossiq#6394).
 *
 * @spec openspec/specs/field-list/spec.md#requirement-a-choice-list-option-can-be-given-a-code
 */
var mockGet = jest.fn()
var mockPatch = jest.fn()

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: (...args) => mockGet(...args), patch: (...args) => mockPatch(...args), post: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: (url) => `/index.php${url}` }))

import { mount } from '@vue/test-utils'

const CnFieldListWidget = require('../../src/components/CnFieldListWidget/CnFieldListWidget.vue').default

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const FIELD = { id: 'f-1', enumValues: ['Woning', 'Bijgebouw'], enumCodes: { Woning: 'WON' } }
const CONTENT = { field: 'enumValues', variant: 'options', code: { field: 'enumCodes', editable: true } }

function mountList(content = CONTENT, objectData = FIELD) {
	return mount(CnFieldListWidget, {
		props: { content, objectData, objectId: 'f-1', register: 'dossiq', schema: 'propertyDefinition' },
		global: {
			provide: { cnTranslate: (key) => key },
			stubs: { NcButton: true, NcNoteCard: true, NcTextField: true, NcSelect: true },
		},
	})
}

beforeEach(() => {
	mockGet.mockReset()
	mockPatch.mockReset()
	mockGet.mockResolvedValue({ data: { ...FIELD, enumCodes: { Woning: 'WON', Dakkapel: 'DAK' } } })
	mockPatch.mockImplementation((url, body) => Promise.resolve({ data: { ...FIELD, ...body } }))
})

describe('CnFieldListWidget option codes', () => {
	it('draws a code input per option, holding the stored code', () => {
		const inputs = mountList().findAll('.cn-field-list-widget__code-input')
		expect(inputs.map((i) => i.element.value)).toEqual(['WON', ''])
		expect(inputs[1].attributes('aria-label')).toBe('Code for Bijgebouw')
		expect(inputs[0].attributes('maxlength')).toBe('12')
	})

	it('saves a typed code into the stored map with one PATCH, keeping the other codes', async () => {
		const w = mountList()
		const input = w.findAll('.cn-field-list-widget__code-input')[1]
		input.element.value = ' BIJ '
		await input.trigger('change')
		await flush()
		expect(mockPatch).toHaveBeenCalledTimes(1)
		expect(mockPatch).toHaveBeenCalledWith(expect.stringContaining('/propertyDefinition/f-1'), { enumCodes: { Woning: 'WON', Dakkapel: 'DAK', Bijgebouw: 'BIJ' } })
		expect(w.emitted('saved')[0][0].field).toBe('enumCodes')
	})

	it('an emptied code removes the option from the map', async () => {
		const w = mountList()
		const input = w.findAll('.cn-field-list-widget__code-input')[0]
		input.element.value = ''
		await input.trigger('change')
		await flush()
		expect(mockPatch).toHaveBeenCalledWith(expect.any(String), { enumCodes: { Dakkapel: 'DAK' } })
	})

	it('stays a chip when not editable, or on a read-only list', () => {
		for (const content of [{ ...CONTENT, code: { field: 'enumCodes' } }, { ...CONTENT, readOnly: true }]) {
			const w = mountList(content)
			expect(w.find('.cn-field-list-widget__code-input').exists()).toBe(false)
			expect(w.findAll('.cn-field-list-widget__code').map((c) => c.text())).toEqual(['WON'])
		}
	})
})
