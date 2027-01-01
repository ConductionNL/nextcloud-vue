/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A store page's other sources, each drawn as its own section.
 *
 * @spec openspec/specs/store-page/spec.md#requirement-a-store-page-draws-its-other-sources-as-sections
 */

import { mount } from '@vue/test-utils'
import CnStoreSection from '../../src/components/CnStorePage/CnStoreSection.vue'

const results = [
	{ id: 't1', title: 'Case intake', summary: 'Take in cases', meta: { group: 'Cases' }, version: '1.0.0' },
	{ id: 't2', title: 'Room booking', summary: 'Book a room', meta: { group: 'Facilities' }, version: '' },
]

const section = {
	id: 'catalogue',
	title: 'Shared catalogue',
	url: '/apps/buildiq/api/catalogue',
	params: { limit: 50 },
	itemsPath: 'data.items',
	fields: { description: 'summary', category: 'meta.group' },
	actionLabel: 'Use template',
}

async function flush() {
	await new Promise((resolve) => setTimeout(resolve, 0))
	await new Promise((resolve) => setTimeout(resolve, 0))
}

async function factory(props = {}) {
	const wrapper = mount(CnStoreSection, { props: { section, canAct: true, ...props } })
	await flush()
	return wrapper
}

describe('CnStoreSection', () => {
	beforeEach(() => {
		global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ data: { items: results } }) })
	})

	it('reads its own URL with its params and maps the item fields onto cards', async () => {
		const wrapper = await factory()
		const [url] = global.fetch.mock.calls[0]
		expect(url).toContain('/apps/buildiq/api/catalogue')
		expect(url).toContain('limit=50')
		const cards = wrapper.findAll('[data-testid="store-section-card"]')
		expect(cards).toHaveLength(2)
		expect(cards[0].text()).toContain('Case intake')
		expect(cards[0].text()).toContain('Take in cases')
		expect(cards[0].text()).toContain('Cases')
		expect(cards[0].text()).toContain('Version 1.0.0')
		expect(cards[1].text()).not.toContain('Version')
		expect(wrapper.find('h2').text()).toBe('Shared catalogue')
	})

	it('narrows its cards by category and by the search text', async () => {
		const wrapper = await factory({ category: 'Facilities' })
		expect(wrapper.findAll('[data-testid="store-section-card"]')).toHaveLength(1)
		await wrapper.setProps({ category: '', query: 'intake' })
		const cards = wrapper.findAll('[data-testid="store-section-card"]')
		expect(cards).toHaveLength(1)
		expect(cards[0].text()).toContain('Case intake')
	})

	it('hands the chosen item to the host instead of acting itself', async () => {
		const wrapper = await factory()
		await wrapper.find('[data-testid="store-section-action"]').trigger('click')
		expect(wrapper.emitted('select')[0][0]).toEqual({ section: 'catalogue', item: results[0] })
		expect(global.fetch).toHaveBeenCalledTimes(1)
	})

	it('hides the action from a reader who may not act', async () => {
		const wrapper = await factory({ canAct: false })
		expect(wrapper.find('[data-testid="store-section-action"]').exists()).toBe(false)
	})

	it('reports the categories its items carry', async () => {
		const wrapper = await factory()
		expect(wrapper.emitted('loaded')[0][0]).toEqual({ id: 'catalogue', categories: ['Cases', 'Facilities'], failed: false })
	})

	it('says so when the read fails, and leaves itself out when told to hide an empty section', async () => {
		global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 503, json: async () => ({}) })
		const failing = await factory()
		expect(failing.find('[data-testid="store-section-catalogue-failed"]').exists()).toBe(true)
		const hidden = await factory({ section: { ...section, hideWhenEmpty: true } })
		expect(hidden.find('[data-testid="store-section-catalogue"]').exists()).toBe(false)
	})

	it('reads no URL outside this Nextcloud, so the request token stays here', async () => {
		global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ data: { items: results } }) })
		for (const url of ['https://example.com/api/items', '//example.com/api/items', 'example.com/api/items', '/\\example.com/api/items', '/\\/example.com/api/items']) {
			const wrapper = await factory({ section: { ...section, url } })
			expect(wrapper.find('[data-testid="store-section-catalogue-failed"]').exists()).toBe(true)
		}
		expect(global.fetch).not.toHaveBeenCalled()
	})

	it('shows its empty label when the source has no items', async () => {
		global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ data: { items: [] } }) })
		const wrapper = await factory({ section: { ...section, emptyLabel: 'No catalogue templates yet' } })
		expect(wrapper.find('[data-testid="store-section-catalogue-empty"]').text()).toBe('No catalogue templates yet')
	})
})

describe('CnStoreSection actionRoute', () => {
	beforeEach(() => {
		global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ data: { items: results } }) })
	})

	it('goes to the action route filled from the item, encoding each value', async () => {
		const push = jest.fn()
		const wrapper = mount(CnStoreSection, {
			props: { section: { ...section, actionRoute: '/templates/{key}/use?group={meta.group}' }, canAct: true },
			global: { mocks: { $router: { push } } },
		})
		await flush()
		await wrapper.findAll('[data-testid="store-section-action"]')[1].trigger('click')
		expect(push).toHaveBeenCalledWith('/templates/t2/use?group=Facilities')
		expect(wrapper.emitted('select')[0][0].item).toEqual(results[1])
	})

	it('only emits when the section declares no action route', async () => {
		const push = jest.fn()
		const wrapper = mount(CnStoreSection, { props: { section, canAct: true }, global: { mocks: { $router: { push } } } })
		await flush()
		await wrapper.find('[data-testid="store-section-action"]').trigger('click')
		expect(push).not.toHaveBeenCalled()
		expect(wrapper.vm.actionPath({ key: 'x', raw: { id: 'x' } })).toBe('')
	})
})

describe('CnStoreSection meta chips', () => {
	it('shows the non-empty values of the meta paths as chips, one per list entry', async () => {
		global.fetch = jest.fn().mockResolvedValue({
			ok: true,
			json: async () => ({ results: [{ id: 'g1', title: 'Timesheets', owner: 'acme', stars: 0, version: '', credentials: ['GitHub', 'SMTP'] }] }),
		})
		const wrapper = mount(CnStoreSection, {
			props: { section: { id: 'github', title: 'GitHub', url: '/apps/buildiq/api/shop/github/search', fields: { meta: ['owner', 'stars', 'version', 'credentials', 'missing'] } } },
		})
		await flush()
		const chips = wrapper.findAll('.cn-store-section__chip').map((chip) => chip.text())
		expect(chips).toEqual(['acme', '0', 'GitHub', 'SMTP'])
	})
})

describe('CnStoreSection server search', () => {
	beforeEach(() => {
		jest.useFakeTimers()
		global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ results: [{ id: 'g1', title: 'Timesheets' }] }) })
	})

	afterEach(() => {
		jest.useRealTimers()
	})

	it('sends the search text under queryParam and does not narrow the cards itself', async () => {
		const wrapper = mount(CnStoreSection, {
			props: { section: { id: 'github', title: 'GitHub', url: '/apps/buildiq/api/shop/github/search', queryParam: 'q' } },
		})
		await jest.runAllTimersAsync()
		expect(global.fetch).toHaveBeenCalledTimes(1)
		await wrapper.setProps({ query: 'invoice' })
		await jest.advanceTimersByTimeAsync(300)
		expect(global.fetch).toHaveBeenCalledTimes(2)
		expect(global.fetch.mock.calls[1][0]).toContain('q=invoice')
		expect(wrapper.findAll('[data-testid="store-section-card"]')).toHaveLength(1)
	})
})

describe('CnStoreSection overlapping reads', () => {
	it('keeps the latest search when an older, slower answer lands last', async () => {
		let releaseOld
		global.fetch = jest.fn()
			.mockImplementationOnce(() => new Promise((resolve) => {
				releaseOld = () => resolve({ ok: true, json: async () => ({ results: [{ id: 'old', title: 'Old answer' }] }) })
			}))
			.mockResolvedValueOnce({ ok: true, json: async () => ({ results: [{ id: 'new', title: 'New answer' }] }) })
		const wrapper = mount(CnStoreSection, {
			props: { section: { id: 'github', title: 'GitHub', url: '/apps/buildiq/api/shop/github/search', queryParam: 'q' } },
		})
		await wrapper.vm.load()
		releaseOld()
		await flush()
		const cards = wrapper.findAll('[data-testid="store-section-card"]').map((card) => card.text())
		expect(cards).toHaveLength(1)
		expect(cards[0]).toContain('New answer')
	})

	it('sends no request token header when Nextcloud has none', async () => {
		global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ results: [] }) })
		const previous = window.OC
		window.OC = undefined
		mount(CnStoreSection, { props: { section: { id: 's', title: 'S', url: '/apps/x/api/items' } } })
		await flush()
		expect(global.fetch.mock.calls[0][1].headers).not.toHaveProperty('requesttoken')
		window.OC = previous
	})
})

describe('CnStoreSection availability and setup note', () => {
	it('keeps an unavailable item as a card without its action and with the badge', async () => {
		global.fetch = jest.fn().mockResolvedValue({
			ok: true,
			json: async () => ({ cards: [{ repo: 'a', name: 'Good', installable: true }, { repo: 'b', name: 'Broken', installable: false }, { repo: 'c', name: 'Old' }] }),
		})
		const wrapper = mount(CnStoreSection, {
			props: {
				canAct: true,
				section: { id: 'github', title: 'GitHub', url: '/apps/buildiq/api/shop', itemsPath: 'cards', fields: { key: 'repo', title: 'name', available: 'installable' }, unavailableLabel: 'Unreadable app descriptor' },
			},
		})
		await flush()
		const cards = wrapper.findAll('[data-testid="store-section-card"]')
		expect(cards).toHaveLength(3)
		expect(cards[0].find('[data-testid="store-section-action"]').exists()).toBe(true)
		expect(cards[0].find('[data-testid="store-section-unavailable"]').exists()).toBe(false)
		expect(cards[1].find('[data-testid="store-section-action"]').exists()).toBe(false)
		expect(cards[1].find('[data-testid="store-section-unavailable"]').text()).toBe('Unreadable app descriptor')
		expect(cards[2].find('[data-testid="store-section-action"]').exists()).toBe(true)
	})

	it('names a default badge when the section gives no label', async () => {
		global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ results: [{ id: 'x', title: 'X', ok: false }] }) })
		const wrapper = mount(CnStoreSection, { props: { canAct: true, section: { id: 's', url: '/apps/x/api', fields: { available: 'ok' } } } })
		await flush()
		expect(wrapper.find('[data-testid="store-section-unavailable"]').text()).toBe('Not available')
	})

	it('draws the setup note in place of a section hideWhenEmpty leaves out, and opens its route', async () => {
		global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 404, json: async () => ({}) })
		const push = jest.fn()
		const wrapper = mount(CnStoreSection, {
			props: {
				section: { id: 'catalogue', url: '/apps/buildiq/api/store/templates', hideWhenEmpty: true, setupNote: { text: 'Connect a shared template catalogue in the Buildiq setup.', linkRoute: '/templates?setup=store' } },
			},
			global: { mocks: { $router: { push } } },
		})
		await flush()
		expect(wrapper.find('[data-testid="store-section-catalogue"]').exists()).toBe(false)
		const note = wrapper.find('[data-testid="store-section-catalogue-setup"]')
		expect(note.text()).toContain('Connect a shared template catalogue in the Buildiq setup.')
		const open = wrapper.find('[data-testid="store-section-catalogue-setup-open"]')
		expect(open.text()).toBe('Open the setup')
		await open.trigger('click')
		expect(push).toHaveBeenCalledWith('/templates?setup=store')
	})

	it('draws nothing for a left-out section without a setup note, and no note while the section shows', async () => {
		global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ results: [] }) })
		const hidden = mount(CnStoreSection, { props: { section: { id: 'c', url: '/apps/x/api', hideWhenEmpty: true } } })
		await flush()
		expect(hidden.html()).not.toContain('store-section-c')

		global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ results: [{ id: 'a', title: 'A' }] }) })
		const shown = mount(CnStoreSection, { props: { section: { id: 'c', url: '/apps/x/api', hideWhenEmpty: true, setupNote: { text: 'Set it up' } } } })
		await flush()
		expect(shown.find('[data-testid="store-section-c"]').exists()).toBe(true)
		expect(shown.find('[data-testid="store-section-c-setup"]').exists()).toBe(false)
	})
	it('a note keeps a hideWhenEmpty section drawn, in place of its setup note', async () => {
		global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ outcome: 'store_unreachable', data: { items: [] } }) })
		const notes = [{ when: 'outcome', equals: 'store_unreachable', type: 'warning', text: 'The catalogue could not be reached.' }]
		const wrapper = await factory({ section: { ...section, hideWhenEmpty: true, setupNote: { text: 'Connect a catalogue' }, notes } })
		expect(wrapper.find('[data-testid="store-section-catalogue-note"]').text()).toBe('The catalogue could not be reached.')
		expect(wrapper.find('[data-testid="store-section-catalogue"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="store-section-catalogue-setup"]').exists()).toBe(false)

		global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ outcome: 'not_configured', data: { items: [] } }) })
		const unset = await factory({ section: { ...section, hideWhenEmpty: true, setupNote: { text: 'Connect a catalogue' }, notes } })
		expect(unset.find('[data-testid="store-section-catalogue"]').exists()).toBe(false)
		expect(unset.find('[data-testid="store-section-catalogue-setup"]').text()).toContain('Connect a catalogue')
	})

	it('adds a badge to each card whose item matches', async () => {
		global.fetch = jest.fn().mockResolvedValue({
			ok: true,
			json: async () => ({ data: { items: [{ ...results[0], isSeeded: true }, { ...results[1], isSeeded: false }] } }),
		})
		const wrapper = await factory({ section: { ...section, badges: [{ when: 'isSeeded', equals: false, label: 'Organisation template' }] } })
		const cards = wrapper.findAll('[data-testid="store-section-card"]')
		expect(cards[0].find('[data-testid="store-section-badge"]').exists()).toBe(false)
		expect(cards[1].find('[data-testid="store-section-badge"]').text()).toBe('Organisation template')
	})
})
