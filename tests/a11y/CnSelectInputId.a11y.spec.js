/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * A picker that is not given an inputId must still tie its label to its
 * input. NcSelect only generates an id when inputId is undefined, so the
 * old empty-string default of CnResourceSelect and CnPropertySourceField
 * rendered id="" and label for="": the label named nothing and a screen
 * reader read the input by its placeholder (pipelinq's New request contact
 * picker read 'Select a client first'). Runs against the REAL NcSelect.
 */

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(() => Promise.resolve({ data: {} })) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (p) => p }))
jest.mock('../../src/utils/appInstalled.js', () => ({ __esModule: true, isAppInstalled: () => true }))
jest.mock('../../src/store/index.js', () => ({
	__esModule: true,
	useObjectStore: () => ({
		registerObjectType: jest.fn(),
		fetchCollectionForOptions: jest.fn(() => Promise.resolve([])),
		fetchObject: jest.fn(() => Promise.resolve(null)),
		saveObject: jest.fn(),
		collections: {},
	}),
}))

const { expectAccessible } = require('../../src/testing/a11y.js')
const { mountAttached } = require('./support/mountAttached.js')
const CnResourceSelect = require('../../src/components/CnResourceSelect/CnResourceSelect.vue').default
const CnPropertySourceField = require('../../src/components/CnPropertySourceField/CnPropertySourceField.vue').default

const cases = [
	['CnResourceSelect', CnResourceSelect, { register: 'pipelinq', schema: 'client' }],
	['CnPropertySourceField', CnPropertySourceField, { provider: 'kvk', debounce: 0 }],
]

describe.each(cases)('%s: the label names its input', (name, component, baseProps) => {
	let wrapper

	afterEach(() => {
		wrapper?.unmount()
		wrapper = null
	})

	it('generates an input id when none is given and ties the label to it', async () => {
		wrapper = mountAttached(component, { props: { ...baseProps, inputLabel: 'Client', placeholder: 'Select a client first' } })
		expect(wrapper.vm.$props.inputId).toBeUndefined()
		const input = wrapper.find('input')
		const id = input.attributes('id')
		expect(id).toBeTruthy()
		const label = wrapper.find(`label[for="${id}"]`)
		expect(label.exists()).toBe(true)
		expect(label.text()).toContain('Client')
		await expectAccessible(wrapper)
	})

	it('uses the inputId it is given', () => {
		wrapper = mountAttached(component, { props: { ...baseProps, inputId: 'my-picker', inputLabel: 'Client' } })
		expect(wrapper.find('input').attributes('id')).toBe('my-picker')
		expect(wrapper.find('label[for="my-picker"]').exists()).toBe(true)
	})
})
