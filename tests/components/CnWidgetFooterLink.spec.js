/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Widget chrome D4: a list widget hands its "View all (N)" link to the card,
 * which draws one centred footer link; an explicit `headerLink` wins.
 *
 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md#requirement-only-the-menu-sits-in-the-headers-right-corner-the-link-is-in-the-footer
 */

import { flushPromises, mount, shallowMount } from '@vue/test-utils'

const mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (u, p) => u.replace('{register}', p.register).replace('{schema}', p.schema) }))
jest.mock('@nextcloud/event-bus', () => ({ emit: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() }))

const CnObjectListWidget = require('../../src/components/CnObjectListWidget/CnObjectListWidget.vue').default
const CnWidgetWrapper = require('../../src/components/CnWidgetWrapper/CnWidgetWrapper.vue').default

const rowsPage = (n) => Array.from({ length: n }, (_, i) => ({ id: String(i), title: 'r' + i }))
const LINK = '[data-testid="cn-widget-wrapper-header-link"]'
const stubs = {
	NcActions: { name: 'NcActions', template: '<div class="nc-actions-stub"><slot /></div>' },
	NcActionButton: { name: 'NcActionButton', template: '<button><slot /></button>' },
	NcActionLink: { name: 'NcActionLink', template: '<a><slot /></a>' },
}

/**
 * Mount the list widget with a footer-link registrar.
 *
 * @param {Function|null} register The injected `cnWidgetFooterLink`, or null for none.
 * @return {object} The wrapper.
 */
function mountList(register) {
	const $router = {
		push: jest.fn(() => Promise.resolve()),
		resolve: jest.fn((loc) => ({ href: `/apps/x/#/${loc.name}` })),
	}
	return shallowMount(CnObjectListWidget, {
		propsData: { content: { register: 'r', schema: 's', limit: 5, viewAllRoute: 'leads-index', viewAllQuery: { status: 'open' } } },
		stubs: { CnDataTable: true, CnFormDialog: true, CnPagination: true, CnWidgetEmptyState: true },
		mocks: { $router },
		provide: register ? { cnWidgetFooterLink: register } : {},
	})
}

describe('widget chrome — the see-all link goes to the card footer', () => {
	beforeEach(() => {
		jest.clearAllMocks()
		mockGet.mockResolvedValue({ data: { results: rowsPage(5), total: 137 } })
	})

	it('hands "View all (N)" to the card and draws no link of its own', async () => {
		const register = jest.fn()
		const wrapper = mountList(register)
		await flushPromises()
		const last = register.mock.calls[register.mock.calls.length - 1][0]
		expect(last).toMatchObject({ route: 'leads-index', query: { status: 'open' } })
		expect(last.label).toContain('137')
		expect(wrapper.find('.cn-object-list-widget__view-all').exists()).toBe(false)
		expect(wrapper.find('.cn-object-list-widget__more').exists()).toBe(false)
	})

	it('drops the link from the card when it unmounts', async () => {
		const register = jest.fn()
		const wrapper = mountList(register)
		await flushPromises()
		wrapper.unmount()
		expect(register).toHaveBeenLastCalledWith(null)
	})

	it('still draws its own link outside a card', async () => {
		const wrapper = mountList(null)
		await flushPromises()
		expect(wrapper.find('.cn-object-list-widget__view-all').exists()).toBe(true)
	})

	it('the card draws a handed-up link centred in its footer', async () => {
		const wrapper = mount(CnWidgetWrapper, {
			propsData: { title: 'Leads', showTitle: true, showActions: false },
			stubs,
		})
		const register = wrapper.vm.$options.provide.call(wrapper.vm).cnWidgetFooterLink
		register({ label: 'View all (137)', href: '/apps/x/#/leads-index' })
		await wrapper.vm.$nextTick()
		const link = wrapper.find('.cn-widget-wrapper__link-footer').find(LINK)
		expect(link.text()).toBe('View all (137)')
		expect(link.attributes('href')).toBe('/apps/x/#/leads-index')
		register(null)
		await wrapper.vm.$nextTick()
		expect(wrapper.find('.cn-widget-wrapper__link-footer').exists()).toBe(false)
	})

	it('an explicit headerLink wins over a handed-up link', async () => {
		const wrapper = mount(CnWidgetWrapper, {
			propsData: { title: 'Leads', showTitle: true, showActions: false, headerLink: { label: 'All leads', href: '/all' } },
			stubs,
		})
		wrapper.vm.$options.provide.call(wrapper.vm).cnWidgetFooterLink({ label: 'View all (137)', href: '/x' })
		await wrapper.vm.$nextTick()
		expect(wrapper.findAll(LINK)).toHaveLength(1)
		expect(wrapper.find(LINK).text()).toBe('All leads')
	})
})
