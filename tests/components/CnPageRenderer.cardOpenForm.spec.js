/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * A card's `open-form` action opens its form (dossiq#5374): the page's
 * dispatcher hands `openForm` to the action, through a hidden
 * CnActionButtons in the page's own tree.
 *
 * @spec openspec/specs/card-open-form/spec.md#requirement-a-cards-open-form-action-opens-its-form
 */

import { flushPromises, shallowMount } from '@vue/test-utils'

jest.mock('../../src/components/CnActionButtons/CnActionButtons.vue', () => ({
	__esModule: true,
	default: {
		name: 'CnActionButtons',
		props: ['actions'],
		methods: { openForm: jest.fn() },
		template: '<div class="stub-action-buttons" />',
	},
}))

const CnPageRenderer = require('../../src/components/CnPageRenderer/CnPageRenderer.vue').default
const CnActionButtons = require('../../src/components/CnActionButtons/CnActionButtons.vue').default

const manifest = {
	$schema: 'https://conduction.nl/schemas/app-manifest-v2.schema.json',
	version: '1.0.0',
	menu: [{ id: 'home', label: 'Home', route: 'home' }],
	pages: [{ id: 'home', route: '/', type: 'index', title: 'Home', widgets: [] }],
}

const addParty = { id: 'add-party', type: 'open-form', label: 'Add a party', register: 'dossiq', schema: 'role', props: { caseId: '@objectId' } }

describe('CnPageRenderer — a card open-form action', () => {
	beforeEach(() => CnActionButtons.methods.openForm.mockClear())

	it('opens the form through the page dispatcher instead of warning', async () => {
		const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
		const wrapper = shallowMount(CnPageRenderer, {
			propsData: { manifest },
			mocks: { $route: { name: 'home', params: {} } },
			global: { stubs: { CnActionButtons } },
		})
		expect(wrapper.vm.cardFormHost).toBe(false)

		await wrapper.vm.$.provides.cnDispatchAction(addParty, { showNotice: () => {} })
		await flushPromises()

		expect(wrapper.vm.cardFormHost).toBe(true)
		expect(CnActionButtons.methods.openForm).toHaveBeenCalledWith(addParty)
		expect(warn).not.toHaveBeenCalledWith('[dispatchAction] open-form requires context.openForm to be a function.')
		warn.mockRestore()
	})

	it('lets a caller hand its own openForm', async () => {
		const own = jest.fn()
		const wrapper = shallowMount(CnPageRenderer, {
			propsData: { manifest },
			mocks: { $route: { name: 'home', params: {} } },
		})
		wrapper.vm.$.provides.cnDispatchAction(addParty, { openForm: own })
		await flushPromises()

		expect(own).toHaveBeenCalledWith(addParty)
		expect(CnActionButtons.methods.openForm).not.toHaveBeenCalled()
	})
})
