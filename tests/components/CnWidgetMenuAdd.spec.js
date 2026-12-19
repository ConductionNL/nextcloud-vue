/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Widget chrome REQ-WCH-001: with `content.addPlacement: "menu"` a list widget
 * hands its Add to the card's ⋯ menu and draws no Add button; without it the
 * Add stays a button and the menu carries only the manifest `menuActions`.
 *
 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md
 */

import { flushPromises, mount, shallowMount } from '@vue/test-utils'

const mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (u, p) => u.replace('{register}', p.register).replace('{schema}', p.schema) }))
jest.mock('@nextcloud/event-bus', () => ({ emit: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() }))

const CnObjectListWidget = require('../../src/components/CnObjectListWidget/CnObjectListWidget.vue').default
const CnWidgetWrapper = require('../../src/components/CnWidgetWrapper/CnWidgetWrapper.vue').default

const rowsPage = (n) => Array.from({ length: n }, (_, i) => ({ id: String(i), title: 'r' + i }))

/**
 * Mount the list widget, optionally with a menu registrar.
 *
 * @param {object} content The widget content.
 * @param {Function|null} register The injected `cnWidgetMenuActions`, or null for none.
 * @return {object} The wrapper.
 */
function mountList(content, register) {
	return shallowMount(CnObjectListWidget, {
		propsData: { content: { register: 'r', schema: 's', limit: 5, addLabel: 'Nieuwe taak', ...content } },
		stubs: { CnDataTable: true, CnFormDialog: true, CnPagination: true, CnWidgetEmptyState: true },
		mocks: { $router: { push: jest.fn(() => Promise.resolve()), resolve: jest.fn(() => ({ href: '/' })) } },
		provide: register ? { cnWidgetMenuActions: register } : {},
	})
}

describe('widget chrome — an object list can put its Add in the card menu', () => {
	beforeEach(() => {
		jest.clearAllMocks()
		mockGet.mockResolvedValue({ data: { results: rowsPage(3), total: 3 } })
	})

	it('hands the Add to the card menu and draws no Add button', async () => {
		const register = jest.fn()
		const wrapper = mountList({ addPlacement: 'menu' }, register)
		await flushPromises()
		const last = register.mock.calls[register.mock.calls.length - 1][0]
		expect(last).toHaveLength(1)
		expect(last[0]).toMatchObject({ key: 'add', label: 'Nieuwe taak', icon: 'Plus' })
		expect(typeof last[0].run).toBe('function')
		expect(wrapper.find('.cn-object-list-widget__add').exists()).toBe(false)
	})

	it('keeps the Add button when the placement is not the menu', async () => {
		const register = jest.fn()
		const wrapper = mountList({}, register)
		await flushPromises()
		expect(register.mock.calls.every(([list]) => list === null)).toBe(true)
		expect(wrapper.find('.cn-object-list-widget__add').exists()).toBe(true)
	})

	it('keeps the Add button outside a card that takes menu actions', async () => {
		const wrapper = mountList({ addPlacement: 'menu' }, null)
		await flushPromises()
		expect(wrapper.find('.cn-object-list-widget__add').exists()).toBe(true)
	})

	it('hands nothing when the list cannot create', async () => {
		const register = jest.fn()
		mountList({ addPlacement: 'menu', allowCreate: false }, register)
		await flushPromises()
		expect(register).toHaveBeenLastCalledWith(null)
	})

	it('drops the Add from the card when it unmounts', async () => {
		const register = jest.fn()
		const wrapper = mountList({ addPlacement: 'menu' }, register)
		await flushPromises()
		wrapper.unmount()
		expect(register).toHaveBeenLastCalledWith(null)
	})

	it('the card lists a handed-up action after the manifest menuActions', async () => {
		const wrapper = mount(CnWidgetWrapper, {
			propsData: { title: 'Mijn taken', showTitle: true, menuActions: [{ key: 'own', label: 'Exporteren', run: jest.fn() }] },
			stubs: {
				NcActions: { name: 'NcActions', template: '<div class="nc-actions-stub"><slot /></div>' },
				NcActionButton: { name: 'NcActionButton', template: '<button><slot /></button>' },
				NcActionLink: { name: 'NcActionLink', template: '<a><slot /></a>' },
			},
		})
		const run = jest.fn()
		wrapper.vm.$options.provide.call(wrapper.vm).cnWidgetMenuActions([{ key: 'add', label: 'Nieuwe taak', icon: 'Plus', run }])
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.resolvedMenuActions.map((entry) => entry.label)).toEqual(['Exporteren', 'Nieuwe taak'])
		wrapper.vm.$options.provide.call(wrapper.vm).cnWidgetMenuActions(null)
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.resolvedMenuActions.map((entry) => entry.label)).toEqual(['Exporteren'])
	})
})
