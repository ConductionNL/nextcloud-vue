/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An index page with `config.sourcePicker` lets the reader pick the register
 * and schema it lists, and keeps the pick in the address.
 */
import { mount } from '@vue/test-utils'
import CnIndexSourcePage from '../../src/components/CnIndexSourcePage/CnIndexSourcePage.vue'
import CnPageRenderer from '../../src/components/CnPageRenderer/CnPageRenderer.vue'
import { readSessionSourcePick, writeSessionSourcePick } from '../../src/composables/useSessionSourcePick.js'

const IndexPageStub = {
	name: 'CnIndexPage',
	props: ['register', 'schema', 'title'],
	template: '<div class="index-stub"><slot name="header-actions" /></div>',
}
const PickerStub = {
	name: 'CnRegisterSchemaSelect',
	props: ['register', 'schema'],
	emits: ['update:register', 'update:schema'],
	template: '<div class="picker-stub" />',
}

/**
 * Mount the page on a route with the given query.
 *
 * @param {object} query The route's query.
 * @param {object} [options] Props, attrs and slots.
 * @return {{ wrapper: object, replace: Function }}
 */
function mountAt(query, options = {}) {
	const replace = jest.fn(() => Promise.resolve())
	const wrapper = mount(CnIndexSourcePage, {
		props: options.props || {},
		attrs: options.attrs || {},
		slots: options.slots || {},
		global: {
			mocks: { $route: { query }, $router: { replace } },
			stubs: { CnIndexPage: IndexPageStub, CnRegisterSchemaSelect: PickerStub, NcEmptyContent: { template: '<div class="empty-stub" />' } },
		},
	})
	return { wrapper, replace }
}

describe('CnIndexSourcePage', () => {
	beforeEach(() => {
		window.sessionStorage.clear()
	})

	it('shows the pickers and a hint, not the list, until both are picked', () => {
		const { wrapper } = mountAt({ register: 'catalogue' })
		expect(wrapper.findComponent(PickerStub).props()).toEqual({ register: 'catalogue', schema: '' })
		expect(wrapper.findComponent(IndexPageStub).exists()).toBe(false)
		expect(wrapper.find('.empty-stub').exists()).toBe(true)
	})

	it('lists the picked register and schema, titled after them, with the other attributes and slots passed on', () => {
		const { wrapper } = mountAt({ register: 'catalogue', schema: 'publication' }, {
			attrs: { viewModes: ['table', 'map'] },
			slots: { 'header-actions': '<button class="extra">Extra</button>' },
		})
		const list = wrapper.findComponent(IndexPageStub)
		expect(list.props()).toEqual({ register: 'catalogue', schema: 'publication', title: 'catalogue / publication' })
		expect(list.vm.$attrs.viewModes).toEqual(['table', 'map'])
		expect(wrapper.find('.extra').exists()).toBe(true)
	})

	it('ignores a schema in the address while no register is picked', () => {
		const { wrapper } = mountAt({ schema: 'publication' })
		expect(wrapper.findComponent(PickerStub).props('schema')).toBe('')
		expect(wrapper.findComponent(IndexPageStub).exists()).toBe(false)
	})

	it('keeps a new register in the address and drops the schema, keeping other parameters', async () => {
		const { wrapper, replace } = mountAt({ register: 'catalogue', schema: 'publication', _view: 'map' })
		await wrapper.findComponent(PickerStub).vm.$emit('update:register', 'archive')
		expect(replace).toHaveBeenCalledWith({ query: { register: 'archive', _view: 'map' } })
	})

	it('keeps a new schema in the address next to the picked register', async () => {
		const { wrapper, replace } = mountAt({ register: 'catalogue' })
		await wrapper.findComponent(PickerStub).vm.$emit('update:schema', 'publication')
		expect(replace).toHaveBeenCalledWith({ query: { register: 'catalogue', schema: 'publication' } })
	})

	it('uses a declared title as is', () => {
		const { wrapper } = mountAt({ register: 'catalogue', schema: 'publication' }, { props: { title: 'Tables' } })
		expect(wrapper.findComponent(IndexPageStub).props('title')).toBe('Tables')
	})
})

describe('CnPageRenderer and the source picker', () => {
	const ctx = (page) => ({ currentPage: page, effectivePageTypes: { index: 'CnIndexPageComponent' }, tr: (k) => k, $route: { params: {} } })

	it('mounts CnIndexSourcePage for an index page with config.sourcePicker', async () => {
		const page = { id: 'tables', type: 'index', config: { sourcePicker: true } }
		const resolved = CnPageRenderer.computed.resolvedComponent.call(ctx(page))
		// Loaded on demand, so CnIndexPage stays out of the main chunk of apps that never use the picker.
		expect(typeof resolved.__asyncLoader).toBe('function')
		expect(await resolved.__asyncLoader()).toBe(CnIndexSourcePage)
	})

	it('leaves an index page without the flag on its own page type', () => {
		const page = { id: 'tables', type: 'index', config: { register: 'r', schema: 's' } }
		expect(CnPageRenderer.computed.resolvedComponent.call(ctx(page))).toBe('CnIndexPageComponent')
	})
	describe('the pick made earlier in the session', () => {
		it('starts from the session pick when the address names none, and writes it into the address', () => {
			writeSessionSourcePick({ register: 'r1', schema: 's1' })
			const { wrapper, replace } = mountAt({})
			expect(wrapper.findComponent(PickerStub).props()).toEqual({ register: 'r1', schema: 's1' })
			expect(replace).toHaveBeenCalledWith({ query: { register: 'r1', schema: 's1' } })
		})

		it('lets the address win over the session pick, and remembers the address', () => {
			writeSessionSourcePick({ register: 'r1', schema: 's1' })
			const { wrapper } = mountAt({ register: 'r2', schema: 's2' })
			expect(wrapper.findComponent(PickerStub).props()).toEqual({ register: 'r2', schema: 's2' })
			expect(readSessionSourcePick()).toEqual({ register: 'r2', schema: 's2' })
		})

		it('does not lend the remembered schema to another register named by the address', () => {
			writeSessionSourcePick({ register: 'r1', schema: 's1' })
			const { wrapper } = mountAt({ register: 'r2' })
			expect(wrapper.findComponent(PickerStub).props()).toEqual({ register: 'r2', schema: '' })
		})

		it('remembers a new pick, and a pick made by an app page is the next start', () => {
			const { wrapper } = mountAt({})
			wrapper.findComponent(PickerStub).vm.$emit('update:register', 'r3')
			expect(readSessionSourcePick()).toEqual({ register: 'r3', schema: '' })
			wrapper.findComponent(PickerStub).vm.$emit('update:schema', 's3')
			expect(readSessionSourcePick()).toEqual({ register: 'r3', schema: 's3' })

			writeSessionSourcePick({ register: 'r4', schema: 's4' })
			const next = mountAt({})
			expect(next.wrapper.findComponent(PickerStub).props()).toEqual({ register: 'r4', schema: 's4' })
		})

		it('behaves as before when session storage throws', () => {
			const get = jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
				throw new Error('denied')
			})
			const set = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
				throw new Error('denied')
			})
			const { wrapper, replace } = mountAt({})
			expect(wrapper.findComponent(PickerStub).props()).toEqual({ register: '', schema: '' })
			expect(wrapper.find('.empty-stub').exists()).toBe(true)
			expect(replace).not.toHaveBeenCalled()
			get.mockRestore()
			set.mockRestore()
		})
	})
})
