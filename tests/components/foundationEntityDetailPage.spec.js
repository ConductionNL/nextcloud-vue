/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A detail page that names a foundation entity source (`schemas`, `registers`,
 * `sources`) reads that entity once from OpenRegister and hands it to the
 * header, the token context, the body sections and the widget grid as it does
 * a fetched object. A refused read shows the not-found state and sends nothing
 * else.
 *
 * @spec openspec/changes/foundation-entity-record-sources/specs/foundation-entity-sources/spec.md
 */
var mockGet = jest.fn()

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: (...args) => mockGet(...args) },
}))

import { flushPromises, mount, shallowMount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { h, inject } from 'vue'
import CnDetailPage from '../../src/components/CnDetailPage/CnDetailPage.vue'

const ENTITY = { id: 7, uuid: 'e-7', title: 'Meldingen', slug: 'meldingen', version: '1.2.0' }

const STUBS = {
	NcBreadcrumbs: { template: '<nav><slot /></nav>' },
	NcBreadcrumb: { props: ['name'], template: '<span>{{ name }}</span>' },
	CnDashboardGrid: { template: '<div />' },
	CnDetailWidgetHost: { template: '<div />' },
}

const MOCKS = { t: (_a, s) => s, $route: { params: {}, query: {}, name: 'entity' }, $router: { push: jest.fn(), replace: jest.fn() } }

/**
 * Answer the single read, or refuse it with a status.
 *
 * @param {number} [status] HTTP status to refuse with.
 * @return {void}
 */
function answer(status) {
	mockGet.mockImplementation(() => (status
		? Promise.reject(Object.assign(new Error('refused'), { response: { status } }))
		: Promise.resolve({ data: { ...ENTITY } })))
}

beforeEach(() => {
	setActivePinia(createPinia())
	mockGet.mockReset()
	answer()
})

// A section that echoes its token-resolved props and the injected context.
const Echo = {
	name: 'Echo',
	props: ['title', 'entityId'],
	setup() {
		return { ctx: inject('cnSectionContext', null) }
	},
	render() {
		const ctx = this.ctx
		return h('div', { class: 'echo' }, `${this.title}|${this.entityId}|${ctx ? ctx.objectId : 'NO-CTX'}|${ctx && ctx.object ? ctx.object.slug : ''}`)
	},
}

describe.each(['schemas', 'registers', 'sources'])('a detail page on the %s source', (name) => {
	/**
	 * Mount the page with body sections that read the entity.
	 *
	 * @return {object} The wrapper.
	 */
	function mountPage() {
		return mount(CnDetailPage, {
			props: {
				title: 'Entity',
				entitySource: name,
				objectId: '7',
				bodyWidgets: [{ id: 'echo', component: 'Echo', props: { title: '@object.title', entityId: '@objectId' } }],
			},
			global: {
				stubs: STUBS,
				mocks: MOCKS,
				provide: { cnLook: 'board', cnRegistry: { Echo: { kind: 'section', component: Echo } }, cnCustomComponents: {} },
			},
		})
	}

	it('reads the entity once at its OpenRegister url and hands it to the token context', async () => {
		const wrapper = mountPage()
		await flushPromises()

		expect(mockGet).toHaveBeenCalledTimes(1)
		expect(mockGet.mock.calls[0][0]).toContain(`/apps/openregister/api/${name}/7`)
		const ctx = wrapper.vm.cnObjectContextRef.value
		expect(String(ctx.objectId)).toBe('7')
		expect(ctx.object).toEqual(ENTITY)
		wrapper.unmount()
	})

	it('gives a body section the entity through @object.* / @objectId props and its injected context', async () => {
		const wrapper = mountPage()
		await flushPromises()

		expect(wrapper.find('.echo').text()).toBe('Meldingen|7|7|meldingen')
		wrapper.unmount()
	})

	it.each([403, 404])('shows the not-found state on a %s and sends no other request', async (status) => {
		const error = jest.spyOn(console, 'error').mockImplementation(() => {})
		answer(status)
		const wrapper = mountPage()
		await flushPromises()

		expect(wrapper.find('[data-testid="cn-detail-page-not-found"]').exists()).toBe(true)
		expect(mockGet).toHaveBeenCalledTimes(1)
		expect(wrapper.find('.echo').exists()).toBe(false)
		error.mockRestore()
		wrapper.unmount()
	})
})

describe('the widget grid of a foundation entity page', () => {
	it('gives every widget of a tabs page, facts included, the entity and its id', async () => {
		const wrapper = shallowMount(CnDetailPage, {
			props: {
				title: 'Schema',
				entitySource: 'schemas',
				objectId: '7',
				widgets: [
					{ id: 'tabs', type: 'tabs', content: { tabs: [{ id: 'overview', widgetId: 'facts', label: 'Overview' }] } },
					{ id: 'facts', type: 'facts', content: { actions: [{ id: 'open', label: 'Open', url: '/apps/x/@object.slug' }] } },
				],
				layout: [{ id: '0', widgetId: 'tabs', gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 6 }],
			},
			global: {
				mocks: MOCKS,
				// Render the grid's cells, so the widget hosts are there to inspect.
				stubs: { CnDashboardGrid: { props: ['layout'], template: '<div><div v-for="item in layout" :key="item.id"><slot name="widget" :item="item" /></div></div>' } },
			},
		})
		await flushPromises()

		expect(wrapper.vm.currentObject).toEqual(ENTITY)
		expect(wrapper.vm.resolvedObject).toEqual(ENTITY)
		const hosts = wrapper.findAllComponents({ name: 'CnDetailWidgetHost' })
		expect(hosts.length).toBeGreaterThan(0)
		hosts.forEach((host) => {
			expect(host.props('object')).toEqual(ENTITY)
			expect(String(host.props('objectId'))).toBe('7')
		})
		wrapper.unmount()
	})
})

describe('an unknown foundation source on a detail page', () => {
	it('warns with the known sources and shows no record', async () => {
		const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
		const wrapper = shallowMount(CnDetailPage, {
			props: { title: 'Entity', entitySource: 'schemaz', objectId: '7' },
			global: { mocks: MOCKS },
		})
		await flushPromises()

		expect(mockGet).not.toHaveBeenCalled()
		expect(wrapper.vm.currentObject).toBeNull()
		expect(warn.mock.calls.flat().join(' ')).toContain('schemas, registers, sources')
		warn.mockRestore()
		wrapper.unmount()
	})
})
