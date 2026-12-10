/**
 * Tests for CnDeckCardCreate — inline-create Deck card dialog.
 *
 * Covers:
 *  - boards are loaded on mount;
 *  - stacks cascade on board selection;
 *  - submit emits `create` with the full payload;
 *  - submit is disabled until board, stack and title are present.
 */

const { flushPromises, mount } = require('@vue/test-utils')
const CnDeckCardCreate = require('../CnDeckCardCreate.vue').default

function resolveOnce(payload, status = 200) {
	return Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(payload) })
}

describe('CnDeckCardCreate', () => {
	beforeEach(() => {
		global.fetch = jest.fn()
	})

	afterEach(() => {
		delete global.fetch
	})

	it('loads boards on mount', async () => {
		global.fetch.mockReturnValueOnce(resolveOnce({ results: [{ id: 1, title: 'Sprint' }] }))
		const wrapper = mount(CnDeckCardCreate)
		await flushPromises()
		expect(wrapper.vm.boards).toEqual([{ id: 1, title: 'Sprint' }])
		wrapper.unmount()
	})

	it('cascades stacks on board change', async () => {
		global.fetch
			.mockReturnValueOnce(resolveOnce({ results: [{ id: 1, title: 'Sprint' }] }))
			.mockReturnValueOnce(resolveOnce({ results: [{ id: 11, title: 'To Do' }] }))

		const wrapper = mount(CnDeckCardCreate)
		await flushPromises()

		wrapper.vm.onBoardChange({ id: 1, label: 'Sprint' })
		await flushPromises()

		expect(wrapper.vm.stacks).toEqual([{ id: 11, title: 'To Do' }])
		wrapper.unmount()
	})

	it('emits create with the full payload on submit', async () => {
		global.fetch.mockReturnValueOnce(resolveOnce({ results: [{ id: 1, title: 'Sprint' }] }))

		const wrapper = mount(CnDeckCardCreate)
		await flushPromises()

		wrapper.setData({
			selectedBoard: { id: 1, label: 'Sprint' },
			selectedStack: { id: 11, label: 'To Do' },
			title: 'Investigate ticket',
			description: 'Steps to repro',
			duedate: '2026-06-01',
		})
		await wrapper.vm.$nextTick()

		wrapper.vm.submit()
		expect(wrapper.emitted('create')).toBeTruthy()
		expect(wrapper.emitted('create')[0]).toEqual([{
			boardId: 1,
			stackId: 11,
			title: 'Investigate ticket',
			description: 'Steps to repro',
			duedate: '2026-06-01',
		}])
		wrapper.unmount()
	})

	it('blocks submit when required fields are missing', async () => {
		global.fetch.mockReturnValueOnce(resolveOnce({ results: [] }))

		const wrapper = mount(CnDeckCardCreate)
		await flushPromises()

		expect(wrapper.vm.canSubmit).toBe(false)
		wrapper.vm.submit()
		expect(wrapper.emitted('create')).toBeFalsy()
		wrapper.unmount()
	})
	/**
	 * Route the dialog's three reads by URL, so the test does not depend on
	 * the order the default and the boards are fetched in.
	 *
	 * @param {object|null} placement what the default read answers
	 * @return {Array<string>} the URLs read, filled as the dialog fetches
	 */
	function routeReads(placement) {
		const urls = []
		global.fetch = jest.fn().mockImplementation((url) => {
			urls.push(String(url))
			if (/\/integrations\/deck\/default\//.test(String(url))) {
				return placement === undefined ? resolveOnce({}, 404) : resolveOnce(placement)
			}
			if (/\/boards\/5\/stacks$/.test(String(url))) {
				return resolveOnce({ results: [{ id: 50, title: 'Nieuw' }, { id: 51, title: 'In Progress' }] })
			}
			return resolveOnce({ results: [{ id: 4, title: 'Other' }, { id: 5, title: 'Wijkzaken' }] })
		})
		return urls
	}

	it('pre-selects the schema\'s saved board and stack', async () => {
		const urls = routeReads({ boardId: 5, stackId: 51 })
		const wrapper = mount(CnDeckCardCreate, { propsData: { schema: 'melding' } })
		await flushPromises()
		expect(urls.some((u) => /\/integrations\/deck\/default\/melding$/.test(u))).toBe(true)
		expect(wrapper.vm.selectedBoard).toEqual({ id: 5, label: 'Wijkzaken' })
		expect(wrapper.vm.selectedStack).toEqual({ id: 51, label: 'In Progress' })
		wrapper.unmount()
	})

	it('leaves board and stack empty when the schema has no saved default', async () => {
		routeReads({ boardId: null, stackId: null })
		const wrapper = mount(CnDeckCardCreate, { propsData: { schema: 'melding' } })
		await flushPromises()
		expect(wrapper.vm.selectedBoard).toBe(null)
		expect(wrapper.vm.selectedStack).toBe(null)
		wrapper.unmount()
	})

	it('ignores a saved board the user can no longer see', async () => {
		routeReads({ boardId: 99, stackId: 51 })
		const wrapper = mount(CnDeckCardCreate, { propsData: { schema: 'melding' } })
		await flushPromises()
		expect(wrapper.vm.selectedBoard).toBe(null)
		expect(wrapper.vm.selectedStack).toBe(null)
		wrapper.unmount()
	})

	it('reads no default without a schema', async () => {
		const urls = routeReads({ boardId: 5, stackId: 51 })
		const wrapper = mount(CnDeckCardCreate)
		await flushPromises()
		expect(urls.some((u) => /\/default\//.test(u))).toBe(false)
		expect(wrapper.vm.selectedBoard).toBe(null)
		wrapper.unmount()
	})
	it('shows each board and stack by its title, not by an undefined option key', async () => {
		routeReads({ boardId: 5, stackId: 51 })
		const wrapper = mount(CnDeckCardCreate, { propsData: { schema: 'melding' } })
		await flushPromises()
		// NcSelect's `label` prop names the option key to display; the field
		// caption goes in `inputLabel`. A caption in `label` drew "undefined".
		const selects = wrapper.findAllComponents({ name: 'NcSelect' })
		expect(selects).toHaveLength(2)
		for (const select of selects) {
			expect([null, undefined, 'label']).toContain(select.props('label') ?? select.attributes('label'))
		}
		wrapper.unmount()
	})
})
