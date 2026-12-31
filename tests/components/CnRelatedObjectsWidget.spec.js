/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * Tests for CnRelatedObjectsWidget — aggregates an object's relations
 * (uses/used/contracts), files, and leaf-integration entry points into
 * grouped, clickable sections on the shared CnWidgetWrapper chrome.
 */

import { mount } from '@vue/test-utils'
import CnRelatedObjectsWidget from '../../src/components/CnRelatedObjectsWidget/CnRelatedObjectsWidget.vue'
import { integrations } from '../../src/integrations/registry.js'

// jest.mock calls are hoisted above imports by babel-jest regardless of source
// position, so the mocks still apply to the component import above.
jest.mock('@nextcloud/event-bus', () => ({
	emit: jest.fn(),
	subscribe: jest.fn(),
	unsubscribe: jest.fn(),
}))

jest.mock('@nextcloud/router', () => ({
	generateUrl: (tpl, params = {}) => tpl.replace(/\{(\w+)\}/g, (_, k) => params[k]),
}))

const Stub = { render: (h) => h('div') }

const stubs = {
	// Render the chrome's default + footer slots so section content and the
	// Add footer are testable.
	CnWidgetWrapper: { template: '<div class="cn-widget-wrapper-stub"><slot /><slot name="footer" /></div>' },
	CnIcon: true,
	FileTreeOutline: true,
	Paperclip: true,
	ChevronRight: true,
}

async function flush() {
	// Drain microtasks (nested fetch().json() + Promise.all) and let Vue re-render.
	await new Promise((resolve) => setTimeout(resolve, 0))
	await new Promise((resolve) => setTimeout(resolve, 0))
}

function makeStore(overrides = {}) {
	return {
		fetchUses: jest.fn().mockResolvedValue([]),
		fetchUsed: jest.fn().mockResolvedValue([]),
		fetchContracts: jest.fn().mockResolvedValue([]),
		fetchFiles: jest.fn().mockResolvedValue([]),
		...overrides,
	}
}

function mountWidget(props = {}, store = makeStore()) {
	return mount(CnRelatedObjectsWidget, {
		propsData: { objectType: 'lead', objectId: 'L1', store, ...props },
		stubs,
	})
}

describe('CnRelatedObjectsWidget', () => {
	beforeEach(() => {
		integrations.__resetForTests()
		jest.clearAllMocks()
	})

	it('does not throw when objectData is null (host passes an unloaded object)', () => {
		// CnDetailPage forwards `currentObject`, which is null until the object
		// loads (e.g. the grid renders in Buildiq edit mode). An explicit null
		// bypasses the `() => ({})` prop default, so the resolved* computeds must
		// tolerate it and fall back to the explicit register/schema/id props.
		expect(() => {
			const wrapper = mount(CnRelatedObjectsWidget, {
				propsData: { objectData: null, register: 'crm', schema: 'lead', objectId: 'L1', store: makeStore() },
				stubs,
			})
			expect(wrapper.vm.resolvedRegister).toBe('crm')
			expect(wrapper.vm.resolvedSchema).toBe('lead')
			expect(wrapper.vm.resolvedId).toBe('L1')
		}).not.toThrow()
	})

	it('does not force the Refresh action on — it follows the wrapper auto-detect default', () => {
		const WrapperProbe = {
			name: 'CnWidgetWrapper',
			props: { showRefresh: { default: null } },
			template: '<div><slot /></div>',
		}
		const wrapper = mount(CnRelatedObjectsWidget, {
			propsData: { objectType: 'lead', objectId: 'L1', store: makeStore() },
			stubs: { ...stubs, CnWidgetWrapper: WrapperProbe },
		})
		// No explicit show-refresh passed → stays null (auto). With no @refresh
		// listener on a detail page, the wrapper auto-hides Refresh.
		expect(wrapper.findComponent(WrapperProbe).props('showRefresh')).toBe(null)
	})

	it('renders related-object rows from uses/used/contracts (deduped)', async () => {
		const store = makeStore({
			fetchUses: jest.fn().mockResolvedValue([{ id: 'a1', title: 'Alpha' }]),
			fetchUsed: jest.fn().mockResolvedValue([{ id: 'a1', title: 'Alpha (dup)' }, { id: 'b2', title: 'Beta' }]),
		})
		const wrapper = mountWidget({}, store)
		await flush()
		const rows = wrapper.findAll('.cn-related-objects-widget__row')
		// a1 deduped → Alpha + Beta only (no linked apps registered).
		const labels = rows.map((w) => w.find('.cn-related-objects-widget__label').text())
		expect(labels).toContain('Alpha')
		expect(labels).toContain('Beta')
		expect(labels.filter((l) => l.startsWith('Alpha')).length).toBe(1)
	})

	it('renders file rows from fetchFiles', async () => {
		const store = makeStore({ fetchFiles: jest.fn().mockResolvedValue([{ id: 'f1', name: 'doc.pdf', size: 2048 }]) })
		const wrapper = mountWidget({}, store)
		await flush()
		expect(wrapper.text()).toContain('doc.pdf')
	})

	it('lists leaf integrations as linked apps but omits core tabs', async () => {
		integrations.register({ id: 'files', label: 'Files', tab: Stub, widget: Stub })
		integrations.register({ id: 'email', label: 'Mails', tab: Stub, widget: Stub })
		integrations.register({ id: 'calendar', label: 'Meetings', tab: Stub, widget: Stub })
		const wrapper = mountWidget()
		await flush()
		const text = wrapper.text()
		expect(text).toContain('Mails')
		expect(text).toContain('Meetings')
		// `files` is a core tab — excluded from the Linked apps section.
		const appRows = wrapper.findAll('.cn-related-objects-widget__row--app')
		const appLabels = appRows.map((w) => w.find('.cn-related-objects-widget__label').text())
		expect(appLabels).not.toContain('Files')
	})

	it('shows the empty state when nothing is related', async () => {
		const wrapper = mountWidget({ showIntegrations: false })
		await flush()
		expect(wrapper.find('.cn-related-objects-widget__empty-state').exists()).toBe(true)
		expect(wrapper.find('.cn-related-objects-widget__empty-state').attributes('name')).toBe('No relations yet')
	})

	it('emits select-object when a related-object row is clicked', async () => {
		const raw = { id: 'a1', title: 'Alpha' }
		const store = makeStore({ fetchUses: jest.fn().mockResolvedValue([raw]) })
		const wrapper = mountWidget({}, store)
		await flush()
		await wrapper.find('.cn-related-objects-widget__row').trigger('click')
		expect(wrapper.emitted('select-object')[0][0]).toMatchObject({ id: 'a1' })
	})

	it('emits open-integration when a linked-app row is clicked', async () => {
		integrations.register({ id: 'email', label: 'Mails', tab: Stub, widget: Stub })
		const wrapper = mountWidget()
		await flush()
		await wrapper.find('.cn-related-objects-widget__row--app').trigger('click')
		expect(wrapper.emitted('open-integration')[0][0]).toBe('email')
	})
})

/**
 * Build a fetch mock that maps each OpenRegister sub-resource suffix to a body.
 * @param {object} bodies - Map of suffix (e.g. 'relations', 'uses') to response JSON.
 * @return {Function} A jest fetch mock.
 */
function mockFetchBySuffix(bodies) {
	return jest.fn((url) => {
		const suffix = String(url).split('/').pop()
		const body = bodies[suffix] ?? {}
		return Promise.resolve({ ok: true, json: () => Promise.resolve(body) })
	})
}

const SELF = { '@self': { register: 'crm', schema: 'lead', id: 'L1' } }

const tabbedProps = (extra = {}) => ({ objectData: SELF, ...extra })

describe('CnRelatedObjectsWidget — tabbed self-fetch', () => {
	beforeEach(() => {
		integrations.__resetForTests()
		jest.clearAllMocks()
		global.OC = { requestToken: 'tok' }
	})

	afterEach(() => {
		delete global.fetch
		delete global.OC
	})

	const mountTabbed = (props = {}) => mount(CnRelatedObjectsWidget, {
		propsData: tabbedProps(props),
		stubs,
	})

	it('self-fetches /relations + /uses + /used + /files and renders a tab per non-empty group with counts', async () => {
		global.fetch = mockFetchBySuffix({
			relations: { emails: { results: [{ id: 'm1', subject: 'Hi' }], total: 1 }, events: { results: [], total: 0 } },
			uses: { results: [{ id: 'o1', title: 'Account' }], total: 1 },
			used: { results: [], total: 0 },
			files: { results: [{ id: 'f1', name: 'doc.pdf', size: 2048 }], total: 1 },
		})
		const wrapper = mountTabbed()
		await flush()
		const tabs = wrapper.findAll('.cn-related-objects-widget__tab')
		const labels = tabs.map((w) => w.find('.cn-related-objects-widget__tab-label').text())
		// Objects (1), Files (1), Mails (1) are non-empty; Meetings (0) is omitted.
		expect(labels).toEqual(expect.arrayContaining(['Objects', 'Files', 'Mails']))
		expect(labels).not.toContain('Meetings')
		const counts = tabs.map((w) => w.find('.cn-related-objects-widget__count').text())
		expect(counts).toContain('1')
	})

	it('renders an objects group for a pet that is only referenced by others (reverse relations via /used)', async () => {
		global.fetch = mockFetchBySuffix({
			relations: {},
			uses: { results: [], total: 0 },
			used: { results: [{ id: 'v1', title: 'Visit 1' }, { id: 'v2', title: 'Visit 2' }, { id: 'o1', title: 'Order 1' }], total: 3 },
			files: { results: [], total: 0 },
		})
		const wrapper = mountTabbed()
		await flush()
		// One non-empty group: the tab strip folds away and the objects list shows directly.
		const rows = wrapper.findAll('.cn-related-objects-widget__row')
		expect(rows).toHaveLength(3)
		expect(wrapper.text()).toContain('Visit 1')
		expect(wrapper.text()).toContain('Order 1')
	})

	it('uses register/schema props over @self when building endpoint URLs', async () => {
		const fetchMock = mockFetchBySuffix({ relations: {}, uses: { results: [], total: 0 }, used: { results: [], total: 0 }, files: { results: [], total: 0 } })
		global.fetch = fetchMock
		mount(CnRelatedObjectsWidget, {
			propsData: { objectData: SELF, register: 'override-reg', schema: 'override-schema' },
			stubs,
		})
		await flush()
		const calledUrls = fetchMock.mock.calls.map((c) => String(c[0]))
		expect(calledUrls.every((u) => u.includes('/override-reg/override-schema/L1/'))).toBe(true)
	})

	it('shows the empty state and no tabs when every group is empty', async () => {
		global.fetch = mockFetchBySuffix({ relations: {}, uses: { results: [], total: 0 }, used: { results: [], total: 0 }, files: { results: [], total: 0 } })
		const wrapper = mountTabbed()
		await flush()
		expect(wrapper.findAll('.cn-related-objects-widget__tab').length).toBe(0)
		expect(wrapper.find('.cn-related-objects-widget__empty-state').exists()).toBe(true)
		expect(wrapper.find('.cn-related-objects-widget__empty-state').attributes('name')).toBe('No relations yet')
	})

	it('names the single source in the empty state when scoped to one group', async () => {
		global.fetch = mockFetchBySuffix({ relations: {}, uses: { results: [], total: 0 }, used: { results: [], total: 0 }, files: { results: [], total: 0 } })
		const wrapper = mountTabbed({ includeGroups: ['files'] })
		await flush()
		expect(wrapper.find('.cn-related-objects-widget__empty-state').attributes('name')).toBe('No files yet')
	})

	it('renders the Add footer on the tabbed path', async () => {
		global.fetch = mockFetchBySuffix({ relations: {}, uses: { results: [], total: 0 }, used: { results: [], total: 0 }, files: { results: [], total: 0 } })
		const wrapper = mountTabbed()
		await flush()
		expect(wrapper.find('.cn-related-objects-widget__footer').exists()).toBe(true)
	})

	it('hides the Add footer when showAddFooter is false', async () => {
		global.fetch = mockFetchBySuffix({ relations: {}, uses: { results: [], total: 0 }, used: { results: [], total: 0 }, files: { results: [], total: 0 } })
		const wrapper = mountTabbed({ showAddFooter: false })
		await flush()
		expect(wrapper.find('.cn-related-objects-widget__footer').exists()).toBe(false)
	})

	it('deep-links a file row to its Nextcloud file permalink in a new tab', async () => {
		global.fetch = mockFetchBySuffix({
			relations: {},
			uses: { results: [], total: 0 },
			used: { results: [], total: 0 },
			files: { results: [{ id: 4242, name: 'doc.pdf', size: 10 }], total: 1 },
		})
		const wrapper = mountTabbed()
		await flush()
		// Files is the only non-empty group → its tab is active.
		const row = wrapper.find('.cn-related-objects-widget__row')
		expect(row.element.tagName).toBe('A')
		expect(row.attributes('href')).toBe('/f/4242')
		expect(row.attributes('target')).toBe('_blank')
		expect(row.attributes('rel')).toBe('noopener noreferrer')
		await row.trigger('click')
		expect(wrapper.emitted('select-file')).toBeUndefined()
	})

	it('falls back to select-related for a leaf with no owning-app page (notes)', async () => {
		global.fetch = mockFetchBySuffix({
			relations: { notes: { results: [{ id: 'n1', message: 'A note' }], total: 1 } },
			uses: { results: [], total: 0 },
			used: { results: [], total: 0 },
			files: { results: [], total: 0 },
		})
		const wrapper = mountTabbed()
		await flush()
		const row = wrapper.find('.cn-related-objects-widget__row')
		expect(row.attributes('href')).toBeUndefined()
		expect(row.attributes('role')).toBe('button')
		await row.trigger('click')
		expect(wrapper.emitted('select-related')[0][0]).toMatchObject({ group: 'notes' })
	})

	it('deep-links a deck card to its board/card route', async () => {
		global.fetch = mockFetchBySuffix({
			relations: { deck: { results: [{ id: 9, boardId: 3, cardId: 9, title: 'Card' }], total: 1 } },
			uses: { results: [], total: 0 },
			used: { results: [], total: 0 },
			files: { results: [], total: 0 },
		})
		const wrapper = mountTabbed()
		await flush()
		expect(wrapper.find('.cn-related-objects-widget__row').attributes('href')).toBe('/apps/deck/board/3/card/9')
	})

	it('falls back to the deprecated store path and warns once when layout="list"', async () => {
		// Fresh module so the one-time deprecation flag starts unset.
		let FreshWidget
		jest.isolateModules(() => {
			FreshWidget = require('../../src/components/CnRelatedObjectsWidget/CnRelatedObjectsWidget.vue').default
		})
		const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
		global.fetch = jest.fn()
		const store = makeStore({ fetchUses: jest.fn().mockResolvedValue([{ id: 'a1', title: 'Alpha' }]) })
		const wrapper = mount(FreshWidget, {
			propsData: { objectData: SELF, objectType: 'lead', layout: 'list', store },
			stubs,
		})
		await flush()
		expect(global.fetch).not.toHaveBeenCalled()
		expect(store.fetchUses).toHaveBeenCalled()
		expect(wrapper.text()).toContain('Alpha')
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('deprecated'))
		warn.mockRestore()
	})

	it('includeGroups whitelists which relation groups are visible', () => {
		const wrapper = mountWidget({ includeGroups: ['objects', 'mails'] })
		wrapper.setData({
			groups: [
				{ key: 'objects', items: [{ id: 1 }], total: 1 },
				{ key: 'files', items: [{ id: 2 }], total: 1 },
				{ key: 'mails', items: [{ id: 3 }], total: 1 },
				{ key: 'events', items: [], total: 0 },
			],
		})
		expect(wrapper.vm.visibleGroups.map((g) => g.key)).toEqual(['objects', 'mails'])
	})

	it('shows every non-empty group when includeGroups is empty', () => {
		const wrapper = mountWidget({ includeGroups: [] })
		wrapper.setData({
			groups: [
				{ key: 'objects', items: [{ id: 1 }], total: 1 },
				{ key: 'files', items: [], total: 0 },
				{ key: 'mails', items: [{ id: 3 }], total: 1 },
			],
		})
		expect(wrapper.vm.visibleGroups.map((g) => g.key)).toEqual(['objects', 'mails'])
	})

	it('hides the tab strip when only one group is visible — a lone tab just repeats the card title', async () => {
		global.fetch = mockFetchBySuffix({
			relations: {},
			uses: { results: [], total: 0 },
			used: { results: [], total: 0 },
			files: { results: [{ id: 'f1', name: 'doc.pdf', size: 2048 }], total: 1 },
		})
		const wrapper = mountTabbed()
		await flush()
		expect(wrapper.vm.visibleGroups.map((g) => g.key)).toEqual(['files'])
		expect(wrapper.findAll('.cn-related-objects-widget__tab').length).toBe(0)
		// The lone group still renders its rows.
		expect(wrapper.text()).toContain('doc.pdf')
	})

	it('keeps the tab strip for a lone group when hideSingleTabTitle is false', async () => {
		global.fetch = mockFetchBySuffix({
			relations: {},
			uses: { results: [], total: 0 },
			used: { results: [], total: 0 },
			files: { results: [{ id: 'f1', name: 'doc.pdf', size: 2048 }], total: 1 },
		})
		const wrapper = mountTabbed({ hideSingleTabTitle: false })
		await flush()
		expect(wrapper.findAll('.cn-related-objects-widget__tab').length).toBe(1)
	})

	it('keeps the tab strip once a second group fills up', async () => {
		global.fetch = mockFetchBySuffix({
			relations: { notes: { results: [{ id: 'n1', message: 'A note' }], total: 1 } },
			uses: { results: [], total: 0 },
			used: { results: [], total: 0 },
			files: { results: [{ id: 'f1', name: 'doc.pdf', size: 2048 }], total: 1 },
		})
		const wrapper = mountTabbed()
		await flush()
		expect(wrapper.findAll('.cn-related-objects-widget__tab').length).toBe(2)
	})

	it('totals the count across every visible group and renders it beside the title', async () => {
		global.fetch = mockFetchBySuffix({
			relations: { notes: { results: [{ id: 'n1', message: 'A note' }], total: 1 } },
			uses: { results: [{ id: 'o1', title: 'Account' }, { id: 'o2', title: 'Deal' }], total: 2 },
			used: { results: [], total: 0 },
			files: { results: [{ id: 'f1', name: 'doc.pdf', size: 2048 }], total: 1 },
		})
		// Render the chrome's title-meta slot so the pill lands in the DOM.
		const wrapper = mount(CnRelatedObjectsWidget, {
			propsData: tabbedProps(),
			stubs: {
				...stubs,
				CnWidgetWrapper: {
					template: '<div><span class="title-meta-stub"><slot name="title-meta" /></span><slot /></div>',
				},
			},
		})
		await flush()
		expect(wrapper.vm.totalCount).toBe(4)
		expect(wrapper.find('.title-meta-stub .cn-related-objects-widget__count').text()).toBe('4')
	})

	it('omits the title count pill when showTotalCount is false', async () => {
		global.fetch = mockFetchBySuffix({
			relations: {},
			uses: { results: [], total: 0 },
			used: { results: [], total: 0 },
			files: { results: [{ id: 'f1', name: 'doc.pdf', size: 2048 }], total: 1 },
		})
		const wrapper = mount(CnRelatedObjectsWidget, {
			propsData: tabbedProps({ showTotalCount: false }),
			stubs: {
				...stubs,
				CnWidgetWrapper: {
					template: '<div><span class="title-meta-stub"><slot name="title-meta" /></span><slot /></div>',
				},
			},
		})
		await flush()
		expect(wrapper.find('.title-meta-stub .cn-related-objects-widget__count').exists()).toBe(false)
	})

	it('posts the text typed into the Add-note input and clears it — NcActionInput carries no form field name', async () => {
		global.fetch = mockFetchBySuffix({
			relations: {},
			uses: { results: [], total: 0 },
			used: { results: [], total: 0 },
			files: { results: [], total: 0 },
		})
		const wrapper = mountTabbed()
		await flush()

		// Drive the real binding: type into the input, then submit the form.
		const input = wrapper.find('.NcActionInput input')
		input.element.value = 'Sweet cow'
		await input.trigger('input')
		expect(wrapper.vm.noteDraft).toBe('Sweet cow')

		await wrapper.find('.NcActionInput form').trigger('submit')
		await flush()

		const post = global.fetch.mock.calls.find((c) => c[1] && c[1].method === 'POST')
		expect(post).toBeDefined()
		expect(String(post[0])).toContain('/crm/lead/L1/notes')
		expect(JSON.parse(post[1].body)).toEqual({ message: 'Sweet cow' })
		expect(wrapper.emitted('note-added')[0]).toEqual(['Sweet cow'])
		expect(wrapper.vm.noteDraft).toBe('')
	})

	it('does not post an empty or whitespace-only note', async () => {
		global.fetch = mockFetchBySuffix({
			relations: {},
			uses: { results: [], total: 0 },
			used: { results: [], total: 0 },
			files: { results: [], total: 0 },
		})
		const wrapper = mountTabbed()
		await flush()

		await wrapper.setData({ noteDraft: '   ' })
		await wrapper.vm.onAddNote()
		await flush()

		expect(global.fetch.mock.calls.some((c) => c[1] && c[1].method === 'POST')).toBe(false)
		expect(wrapper.emitted('note-added')).toBeUndefined()
	})

	it('keeps the draft and surfaces an error when the note POST fails', async () => {
		global.fetch = jest.fn((url, init) => {
			if (init && init.method === 'POST') {
				return Promise.resolve({ ok: false, status: 500 })
			}
			return Promise.resolve({ ok: true, json: () => Promise.resolve({}) })
		})
		const wrapper = mountTabbed()
		await flush()

		await wrapper.setData({ noteDraft: 'Sweet cow' })
		await wrapper.vm.onAddNote()
		await flush()

		expect(wrapper.vm.noteDraft).toBe('Sweet cow')
		expect(wrapper.vm.addError).toBe('Could not add note')
	})
})

/**
 * `extraSections` on the tabbed path.
 *
 * The prop was only ever rendered by the LEGACY list branch, so any host that
 * could resolve register/schema/id — which is every host the widget itself
 * prefers, since that is what selects the tabbed path — handed its sections
 * over and got nothing back. No warning, no empty section, no error: the prop
 * was accepted and dropped.
 *
 * dossiq's CasePlannedWidget is the reported case. Its own component test
 * proves the handover (the props arrive carrying label and items) but cannot
 * assert the render: its vitest suite aliases `@conduction/nextcloud-vue` to a
 * stub, so the assertion would only test the stub. It belongs here.
 */
describe('CnRelatedObjectsWidget — extraSections on the tabbed path', () => {
	beforeEach(() => {
		integrations.__resetForTests()
		jest.clearAllMocks()
		global.OC = { requestToken: 'tok' }
	})

	afterEach(() => {
		delete global.fetch
		delete global.OC
	})

	const EMPTY_SELF_FETCH = {
		relations: {},
		uses: { results: [], total: 0 },
		used: { results: [], total: 0 },
		files: { results: [], total: 0 },
	}

	const PLANNED = [{
		key: 'planned',
		label: 'Planned cases',
		icon: 'CalendarClock',
		items: [{ id: 'p1', label: 'Hoorzitting', meta: '2026-10-01' }],
	}]

	const mountTabbed = (props = {}) => mount(CnRelatedObjectsWidget, {
		propsData: { objectData: SELF, ...props },
		stubs,
	})

	it('renders a tab and its rows for a host-supplied section', async () => {
		global.fetch = mockFetchBySuffix(EMPTY_SELF_FETCH)
		const wrapper = mountTabbed({ extraSections: PLANNED, hideSingleTabTitle: false })
		await flush()

		// THE ASSERTION dossiq could not write. Pre-fix this found zero tabs:
		// the self-fetch returned nothing, `visibleGroups` read only `groups`,
		// and the widget rendered its "No relations yet" empty state over a
		// section the host had handed it.
		const labels = wrapper.findAll('.cn-related-objects-widget__tab-label').map((w) => w.text())
		expect(labels).toContain('Planned cases')
		expect(wrapper.find('.cn-related-objects-widget__empty-state').exists()).toBe(false)
		expect(wrapper.findAll('.cn-related-objects-widget__row').map((w) => w.text())).toEqual(expect.arrayContaining([expect.stringContaining('Hoorzitting')]))
	})

	it('shows the section beside the self-fetched groups, not instead of them', async () => {
		global.fetch = mockFetchBySuffix({
			...EMPTY_SELF_FETCH,
			files: { results: [{ id: 'f1', name: 'doc.pdf', size: 10 }], total: 1 },
		})
		const wrapper = mountTabbed({ extraSections: PLANNED })
		await flush()

		const labels = wrapper.findAll('.cn-related-objects-widget__tab-label').map((w) => w.text())
		expect(labels).toEqual(expect.arrayContaining(['Files', 'Planned cases']))
	})

	it('counts the section in the header total', async () => {
		global.fetch = mockFetchBySuffix(EMPTY_SELF_FETCH)
		const wrapper = mountTabbed({ extraSections: PLANNED })
		await flush()
		expect(wrapper.vm.totalCount).toBe(1)
	})

	it('emits select-extra when one of its rows is clicked', async () => {
		global.fetch = mockFetchBySuffix(EMPTY_SELF_FETCH)
		const wrapper = mountTabbed({ extraSections: PLANNED })
		await flush()

		const row = wrapper.find('.cn-related-objects-widget__row')
		// The host owns these rows, so the click must go back OUT rather than
		// be routed by resolveItemHref against a leaf group it is not.
		expect(row.attributes('href')).toBeUndefined()
		await row.trigger('click')
		expect(wrapper.emitted('select-extra')[0][0]).toMatchObject({
			section: 'planned',
			item: { id: 'p1' },
		})
		expect(wrapper.emitted('select-related')).toBeUndefined()
	})

	it('picks the section up when the host resolves its rows after mount', async () => {
		// dossiq fills `planned` from an endpoint call in mounted(), so the
		// prop is an EMPTY section on first render. Copying extraSections into
		// `groups` at fetch time would miss this entirely.
		global.fetch = mockFetchBySuffix(EMPTY_SELF_FETCH)
		const wrapper = mountTabbed({ extraSections: [{ ...PLANNED[0], items: [] }], hideSingleTabTitle: false })
		await flush()
		expect(wrapper.findAll('.cn-related-objects-widget__tab-label').length).toBe(0)

		await wrapper.setProps({ extraSections: PLANNED })
		await flush()
		expect(wrapper.findAll('.cn-related-objects-widget__tab-label').map((w) => w.text()))
			.toContain('Planned cases')
	})

	it('renders an empty section as nothing at all', async () => {
		global.fetch = mockFetchBySuffix(EMPTY_SELF_FETCH)
		const wrapper = mountTabbed({ extraSections: [{ key: 'planned', label: 'Planned cases', items: [] }] })
		await flush()
		expect(wrapper.findAll('.cn-related-objects-widget__tab').length).toBe(0)
		expect(wrapper.find('.cn-related-objects-widget__empty-state').exists()).toBe(true)
	})

	it('is not filtered out by includeGroups, which scopes the widget\'s own groups', async () => {
		global.fetch = mockFetchBySuffix(EMPTY_SELF_FETCH)
		const wrapper = mountTabbed({ extraSections: PLANNED, includeGroups: ['files'], hideSingleTabTitle: false })
		await flush()
		expect(wrapper.findAll('.cn-related-objects-widget__tab-label').map((w) => w.text()))
			.toContain('Planned cases')
	})
})

/**
 * Object rows name the object, never a bare number.
 *
 * OpenRegister's `/uses` and `/used` answer `@self.schema` as the numeric
 * schema id, and `@self.name` as the uuid when the schema configures no name
 * field. The row fell back to that schema id, so a learniq conference slot's
 * panel read "120", "43", "122" (lq-polish, 2026-10-03).
 */
describe('CnRelatedObjectsWidget — object rows name the object', () => {
	beforeEach(() => {
		integrations.__resetForTests()
		jest.clearAllMocks()
		global.OC = { requestToken: 'tok' }
	})

	afterEach(() => {
		delete global.fetch
		delete global.OC
	})

	const rowsOf = (wrapper) => wrapper.findAll('.cn-related-objects-widget__row').map((row) => ({
		label: row.find('.cn-related-objects-widget__label').text(),
		meta: row.find('.cn-related-objects-widget__meta').exists() ? row.find('.cn-related-objects-widget__meta').text() : '',
	}))

	it('shows the schema title, not its numeric id, for an object without a name', async () => {
		global.fetch = mockFetchBySuffix({
			relations: {},
			uses: { results: [{ id: 'aaaaaaaa-0000-4000-8000-000000000001', '@self': { name: 'aaaaaaaa-0000-4000-8000-000000000001', schema: '9120' } }], total: 1 },
			used: { results: [], total: 0 },
			files: { results: [], total: 0 },
			9120: { id: 9120, slug: 'conference-signup', title: 'Conference Signup' },
		})
		const wrapper = mount(CnRelatedObjectsWidget, { propsData: { objectData: SELF }, stubs })
		await flush()
		await flush()
		expect(rowsOf(wrapper)).toEqual([{ label: 'Conference Signup', meta: '' }])
	})

	it('names a person by given and family name, with the schema title beside it', async () => {
		global.fetch = mockFetchBySuffix({
			relations: {},
			uses: { results: [{ id: 'aaaaaaaa-0000-4000-8000-000000000002', givenName: 'Vera', familyName: 'Hulstkamp', '@self': { name: 'aaaaaaaa-0000-4000-8000-000000000002', schema: '9043' } }], total: 1 },
			used: { results: [], total: 0 },
			files: { results: [], total: 0 },
			9043: { id: 9043, slug: 'learner-profile', title: 'Learner profile' },
		})
		const wrapper = mount(CnRelatedObjectsWidget, { propsData: { objectData: SELF }, stubs })
		await flush()
		await flush()
		expect(rowsOf(wrapper)).toEqual([{ label: 'Vera Hulstkamp', meta: 'Learner profile' }])
	})

	it('translates the schema title through the host app catalogue', async () => {
		global.fetch = mockFetchBySuffix({
			relations: {},
			uses: { results: [{ id: 'r1', name: 'Oudergesprekken groep 7', '@self': { schema: '9118' } }], total: 1 },
			used: { results: [], total: 0 },
			files: { results: [], total: 0 },
			9118: { id: 9118, title: 'Conference Round' },
		})
		const wrapper = mount(CnRelatedObjectsWidget, {
			propsData: { objectData: SELF },
			stubs,
			provide: { cnTranslate: (key) => (key === 'Conference Round' ? 'Gespreksronde' : key) },
		})
		await flush()
		await flush()
		expect(rowsOf(wrapper)).toEqual([{ label: 'Oudergesprekken groep 7', meta: 'Gespreksronde' }])
	})

	it('shows no number when the schema cannot be read', async () => {
		global.fetch = jest.fn((url) => {
			const suffix = String(url).split('/').pop()
			if (suffix === '9999') {
				return Promise.resolve({ ok: false, json: () => Promise.resolve({}) })
			}
			const bodies = {
				uses: { results: [{ id: 'r2', title: 'A thing', '@self': { schema: '9999' } }], total: 1 },
			}
			return Promise.resolve({ ok: true, json: () => Promise.resolve(bodies[suffix] ?? {}) })
		})
		const wrapper = mount(CnRelatedObjectsWidget, { propsData: { objectData: SELF }, stubs })
		await flush()
		await flush()
		expect(rowsOf(wrapper)).toEqual([{ label: 'A thing', meta: '' }])
	})
})

describe('CnRelatedObjectsWidget — schema handed over as an object', () => {
	beforeEach(() => {
		integrations.__resetForTests()
		jest.clearAllMocks()
		global.OC = { requestToken: 'tok' }
	})

	afterEach(() => {
		delete global.fetch
		delete global.OC
	})

	it('asks for the sub-resources by the schema slug when a detail page passes the loaded schema', async () => {
		global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({}) }))
		mount(CnRelatedObjectsWidget, {
			propsData: { objectId: 'L1', register: 'crm', schema: { id: 7, slug: 'lead', title: 'Lead' }, objectData: {} },
			stubs,
		})
		await flush()
		const urls = global.fetch.mock.calls.map(([url]) => String(url))
		expect(urls.length).toBeGreaterThan(0)
		expect(urls.every((url) => url.includes('/api/objects/crm/lead/L1/'))).toBe(true)
		expect(urls.some((url) => url.includes('object%20Object'))).toBe(false)
	})

	it('falls back to the schema id when the loaded schema has no slug', async () => {
		global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({}) }))
		mount(CnRelatedObjectsWidget, {
			propsData: { objectId: 'L1', register: 'crm', schema: { id: 7 }, objectData: {} },
			stubs,
		})
		await flush()
		const urls = global.fetch.mock.calls.map(([url]) => String(url))
		expect(urls.every((url) => url.includes('/api/objects/crm/7/L1/'))).toBe(true)
	})
})
