/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `source` on an options list: the choice list's options come from its own
 * list or from an OpenRegister concept scheme (DqCaseTypeFields Keuzelijst,
 * "Bron van de opties: Eigen lijst | Begrippenlijst").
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
const SCHEME = 'https://example.org/schemes/bouwwerken'
const SOURCE = {
	field: 'conceptScheme',
	label: 'Source of the options',
	hint: 'With Concept scheme the options come from OpenRegister.',
	schemes: { url: '/apps/openregister/api/objects/vocabulary/conceptScheme', path: 'results', valuePath: 'uri', labelPath: 'title' },
	concepts: { url: '/apps/openregister/api/vocabulary/options?scheme={value}', path: 'results', codePath: 'notation' },
}
const CONTENT = { field: 'enumValues', variant: 'options', remove: { label: 'Remove' }, add: { trigger: 'button', placement: 'footer', fields: [{ key: 'value' }] }, source: SOURCE }

const NcSelectStub = {
	name: 'NcSelect',
	props: ['modelValue', 'options'],
	emits: ['update:modelValue'],
	template: '<div class="nc-select-stub">{{ modelValue && modelValue.label }}</div>',
}

function mountList(objectData, content = CONTENT) {
	return mount(CnFieldListWidget, {
		props: { content, objectData, objectId: 'f-1', register: 'dossiq', schema: 'propertyDefinition' },
		global: {
			provide: { cnTranslate: (key) => key },
			stubs: { NcButton: { template: '<button v-bind="$attrs" @click="$emit(\'click\')"><slot /></button>' }, NcNoteCard: { template: '<div class="note"><slot /></div>' }, NcTextField: true, NcSelect: NcSelectStub },
		},
	})
}

beforeEach(() => {
	mockGet.mockReset()
	mockPatch.mockReset()
	mockGet.mockImplementation((url) => {
		if (url.includes('/vocabulary/options')) {
			return Promise.resolve({ data: { results: [{ value: `${SCHEME}/won`, label: 'Woning', notation: 'WON' }, { value: `${SCHEME}/dak`, label: 'Dakkapel', notation: 'DAK' }] } })
		}
		return Promise.resolve({ data: { results: [{ uri: SCHEME, title: { nl: 'Bouwwerken', en: 'Structures' } }, { uri: 'https://example.org/schemes/wijken', title: 'Wijken' }] } })
	})
	mockPatch.mockImplementation((url, body) => Promise.resolve({ data: { id: 'f-1', ...body } }))
})

describe('CnFieldListWidget option source', () => {
	it('keeps the own list, its add button and a pressed "Own list" when no scheme is stored', () => {
		const w = mountList({ id: 'f-1', enumValues: ['Woning', 'Dakkapel'] })
		expect(w.findAll('.cn-field-list-widget__row')).toHaveLength(2)
		expect(w.find('[data-testid="cn-field-list-open-add"]').exists()).toBe(true)
		const pressed = w.findAll('.cn-segmented-control__option').map((b) => [b.text(), b.attributes('aria-pressed')])
		expect(pressed).toEqual([['Own list', 'true'], ['Concept scheme', 'false']])
		expect(w.find('[data-testid="cn-field-list-source-scheme"]').exists()).toBe(false)
		expect(w.text()).toContain('With Concept scheme the options come from OpenRegister.')
	})

	it('lists a stored scheme\'s concepts read-only, in place of the empty own list', async () => {
		const w = mountList({ id: 'f-1', enumValues: [], conceptScheme: SCHEME })
		await flush()
		await flush()
		expect(w.find('[data-testid="cn-field-list-empty"]').exists()).toBe(false)
		expect(w.find('.cn-field-list-widget__grip').exists()).toBe(false)
		expect(w.find('[data-testid="cn-field-list-open-add"]').exists()).toBe(false)
		expect(mockGet).toHaveBeenCalledWith(expect.stringContaining(`/vocabulary/options?scheme=${encodeURIComponent(SCHEME)}`))
		const concepts = w.findAll('.cn-field-list-source__concept').map((li) => [li.find('.cn-field-list-source__label').text(), li.find('.cn-field-list-source__code').text()].join(' '))
		expect(concepts).toEqual(['Woning WON', 'Dakkapel DAK'])
		expect(w.find('.nc-select-stub').text()).toBe('Structures')
	})

	it('warns that the scheme wins when the own list also holds options', async () => {
		const w = mountList({ id: 'f-1', enumValues: ['Woning'], conceptScheme: SCHEME })
		await flush()
		expect(w.find('[data-testid="cn-field-list-source-wins"]').exists()).toBe(true)
	})

	it('saves a chosen scheme with one PATCH of the source field', async () => {
		const w = mountList({ id: 'f-1', enumValues: ['Woning'] })
		await w.findAll('.cn-segmented-control__option')[1].trigger('click')
		await flush()
		expect(mockPatch).not.toHaveBeenCalled()
		w.findComponent(NcSelectStub).vm.$emit('update:modelValue', { value: SCHEME, label: 'Structures' })
		await flush()
		await flush()
		expect(mockPatch).toHaveBeenCalledTimes(1)
		expect(mockPatch).toHaveBeenCalledWith(expect.stringContaining('/dossiq/propertyDefinition/f-1'), { conceptScheme: SCHEME })
		expect(w.findAll('.cn-field-list-source__concept')).toHaveLength(2)
		expect(w.emitted('saved')[0][0]).toEqual({ field: 'conceptScheme', value: SCHEME })
	})

	it('clears the scheme on "Own list" and shows the own options again', async () => {
		const w = mountList({ id: 'f-1', enumValues: ['Woning'], conceptScheme: SCHEME })
		await flush()
		await w.findAll('.cn-segmented-control__option')[0].trigger('click')
		await flush()
		expect(mockPatch).toHaveBeenCalledWith(expect.stringContaining('/propertyDefinition/f-1'), { conceptScheme: null })
		expect(w.findAll('.cn-field-list-widget__row')).toHaveLength(1)
		expect(w.find('.cn-field-list-source__concept').exists()).toBe(false)
	})

	it('ignores `source` outside the options variant', () => {
		const w = mountList({ id: 'f-1', enumValues: ['Woning'], conceptScheme: SCHEME }, { field: 'enumValues', source: SOURCE })
		expect(w.find('[data-testid="cn-field-list-source"]').exists()).toBe(false)
		expect(w.findAll('.cn-field-list-widget__row')).toHaveLength(1)
	})
})
