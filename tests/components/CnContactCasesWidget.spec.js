/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnContactCasesWidget, the contacts leaf's two surfaces: `contact-search`
 * finds a contact by part of a name and opens its cases panel, and
 * `contact-cases` opens one contact's panel straight from the record in view.
 * The panel groups the linked objects under their schema and counts, never
 * names, the ones the reader may not see.
 *
 * @spec openspec/changes/contacts-leaf-cases-panel/specs/integration-contacts/spec.md
 */
var mockGet = jest.fn()

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: (...args) => mockGet(...args) },
}))

jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateUrl: (url, params = {}) => `/index.php${url.replace(/\{(\w+)\}/g, (all, key) => encodeURIComponent(params[key] ?? all))}`,
}))

const { mount } = require('@vue/test-utils')
const { getWidgetTypeEntry } = require('../../src/components/CnWidgetGrid/dashboardWidgetRegistry.js')
const { DASHBOARD_CATALOG_WIDGET_KEYS } = require('../../src/utils/libraryWidgetKeys.js')

require('../../src/components/CnContactCasesWidget/index.js')

const CnContactCasesWidget = require('../../src/components/CnContactCasesWidget/CnContactCasesWidget.vue').default

async function flush() {
	for (let i = 0; i < 6; i++) {
		await new Promise((resolve) => setTimeout(resolve, 0))
	}
}

const SEARCH = '/index.php/apps/openregister/api/integrations/contacts/search'
const CASES = (uid) => `/index.php/apps/openregister/api/integrations/contacts/${uid}/cases`

const PANEL = {
	groups: [
		{
			schema: '7',
			label: 'Zaak',
			count: 2,
			rows: [
				{ objectUuid: 'case-1', title: 'Bouwvergunning Dorpsstraat 1', status: 'open', url: '/apps/openregister/objects/3/7/case-1', role: 'requester' },
				{ objectUuid: 'case-2', title: 'Kapvergunning', status: 'afgehandeld', url: '/apps/openregister/objects/3/7/case-2', role: 'requester' },
			],
		},
	],
	unreadable: 1,
	total: 3,
	truncated: false,
}

/**
 * Answer the GETs the widget sends.
 *
 * @return {void}
 */
function serve() {
	mockGet.mockImplementation((url, config) => {
		if (url === SEARCH) {
			const q = config?.params?.q
			return Promise.resolve({ data: { results: q === 'jans' ? [{ uid: 'piet-1', fullName: 'Jansen, Piet', email: 'piet@example.nl', organisation: 'Bakkerij Jansen' }] : [] } })
		}
		if (url === CASES('piet-1')) {
			return Promise.resolve({ data: PANEL })
		}
		return Promise.reject(new Error(`unexpected ${url}`))
	})
}

/**
 * Mount the widget.
 *
 * @param {object} content The content.
 * @param {object|null} objectData The record in view.
 * @return {object} The wrapper.
 */
function mountWidget(content = {}, objectData = null) {
	return mount(CnContactCasesWidget, {
		props: { content, objectData },
		global: {
			stubs: {
				NcButton: { template: '<button v-bind="$attrs" @click="$emit(\'click\')"><slot /></button>' },
				NcTextField: {
					props: ['modelValue', 'label'],
					template: '<input v-bind="$attrs" :aria-label="label" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)">',
				},
			},
		},
	})
}

describe('CnContactCasesWidget', () => {
	beforeEach(() => {
		jest.useRealTimers()
		mockGet.mockReset()
		serve()
	})

	it('registers the index and the detail surface as library widgets', () => {
		expect(getWidgetTypeEntry('contact-search')).toBeTruthy()
		expect(getWidgetTypeEntry('contact-cases')).toBeTruthy()
		expect(getWidgetTypeEntry('contact-cases').defaultContent).toEqual({ contactUidPath: 'contactUid' })
		expect(DASHBOARD_CATALOG_WIDGET_KEYS).toEqual(expect.arrayContaining(['contact-search', 'contact-cases']))
	})

	it('finds a contact by part of a name and opens its cases panel', async () => {
		jest.useFakeTimers()
		const w = mountWidget()
		await w.find('[data-testid="cn-contact-cases-search"]').setValue('jans')
		jest.advanceTimersByTime(300)
		jest.useRealTimers()
		await flush()

		expect(mockGet).toHaveBeenCalledWith(SEARCH, { params: { q: 'jans' } })
		const open = w.find('[data-testid="cn-contact-cases-open-piet-1"]')
		expect(open.text()).toContain('Jansen, Piet')
		expect(open.text()).toContain('Bakkerij Jansen · piet@example.nl')

		await open.trigger('click')
		await flush()

		expect(mockGet).toHaveBeenCalledWith(CASES('piet-1'))
		const group = w.find('[data-testid="cn-contact-cases-group-7"]')
		expect(group.text()).toContain('Zaak')
		expect(group.text()).toContain('(2)')
		expect(group.findAll('a').map((a) => a.text())).toEqual(['Bouwvergunning Dorpsstraat 1', 'Kapvergunning'])
		expect(group.findAll('a')[0].attributes('href')).toBe('/index.php/apps/openregister/objects/3/7/case-1')
		expect(group.text()).toContain('requester')
		expect(group.text()).toContain('afgehandeld')
		expect(w.find('[data-testid="cn-contact-cases-unreadable"]').text()).toBe('1 more item you may not see')
		expect(w.find('[data-testid="cn-contact-cases-card"]').text()).toContain('Jansen, Piet')

		await w.find('[data-testid="cn-contact-cases-back"]').trigger('click')
		await flush()
		expect(w.find('[data-testid="cn-contact-cases-results"]').exists()).toBe(true)
	})

	it('does not search below two characters', async () => {
		jest.useFakeTimers()
		const w = mountWidget()
		await w.find('[data-testid="cn-contact-cases-search"]').setValue('j')
		jest.advanceTimersByTime(300)
		jest.useRealTimers()
		await flush()

		expect(mockGet).not.toHaveBeenCalled()
	})

	it('opens the record\'s contact straight away on a detail page', async () => {
		const w = mountWidget({ contactUidPath: 'contact.uid' }, { id: 'x', contact: { uid: 'piet-1' } })
		await flush()

		expect(mockGet).toHaveBeenCalledWith(CASES('piet-1'))
		expect(w.find('[data-testid="cn-contact-cases-search"]').exists()).toBe(false)
		expect(w.find('[data-testid="cn-contact-cases-back"]').exists()).toBe(false)
		expect(w.find('[data-testid="cn-contact-cases-group-7"]').exists()).toBe(true)
	})

	it('says so when a contact is linked to nothing', async () => {
		mockGet.mockResolvedValue({ data: { groups: [], unreadable: 0, total: 0, truncated: false } })
		const w = mountWidget({ contactUid: 'nobody' })
		await flush()

		expect(w.find('[data-testid="cn-contact-cases-empty"]').exists()).toBe(true)
		expect(w.find('[data-testid="cn-contact-cases-unreadable"]').exists()).toBe(false)
	})
})
