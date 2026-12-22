/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * `includeGroups` entries of the form `{ key, label }` name a relation
 * property of the record (larpinq's character "Build & world": skills, items,
 * conditions, events). The Objects rows split into one group per entry by
 * `relation.property`, in declared order; incoming rows and rows no entry
 * names are left out.
 *
 * @spec openspec/specs/related-objects/spec.md#requirement-related-objects-can-be-grouped-by-the-property-that-holds-them
 */
import { mount } from '@vue/test-utils'
import CnRelatedObjectsWidget from '../../src/components/CnRelatedObjectsWidget/CnRelatedObjectsWidget.vue'
import { integrations } from '../../src/integrations/registry.js'

jest.mock('@nextcloud/event-bus', () => ({ emit: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (tpl, params = {}) => tpl.replace(/\{(\w+)\}/g, (_, k) => params[k]) }))

const stubs = {
	CnWidgetWrapper: { template: '<div class="cn-widget-wrapper-stub"><slot /><slot name="footer" /></div>' },
	CnIcon: true,
	FileTreeOutline: true,
	Paperclip: true,
	ChevronRight: true,
}

const SELF = { '@self': { register: 'larpinq', schema: 'character', id: 'ch1' } }

const BODIES = {
	relations: {},
	uses: {
		results: [
			{ id: 'it1', title: 'Healing kit', relation: { property: 'items', direction: 'outgoing', displayLabel: 'Items' } },
			{ id: 'sk1', title: 'Herbalism', relation: { property: 'skills', direction: 'outgoing', displayLabel: 'Skills' } },
			{ id: 'st1', title: 'The old keep', relation: { property: 'setting', direction: 'outgoing', displayLabel: 'Setting' } },
			{ id: 'sk2', title: 'Tracking', relation: { path: 'skills.1' } },
		],
		total: 4,
	},
	used: { results: [{ id: 'xp1', title: 'XP award', relation: { property: 'character', direction: 'incoming', displayLabel: 'referenced by' } }], total: 1 },
	files: { results: [], total: 0 },
}

/** Drain the fetches. */
async function flush() {
	await new Promise((resolve) => setTimeout(resolve, 0))
	await new Promise((resolve) => setTimeout(resolve, 0))
}

/**
 * Mount the widget.
 *
 * @param {object} props Extra props.
 * @param {object} [provide] Values to provide.
 * @return {Promise<import('@vue/test-utils').VueWrapper>} The widget.
 */
async function mountWidget(props, provide = {}) {
	global.fetch = jest.fn((url) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(BODIES[String(url).split('/').pop()] ?? {}) }))
	const w = mount(CnRelatedObjectsWidget, { props: { objectData: SELF, ...props }, global: { stubs, provide } })
	await flush()
	return w
}

const BUILD = [
	{ key: 'skills', label: 'Skills' },
	{ key: 'items', label: 'Items' },
	{ key: 'conditions', label: 'Conditions' },
]

describe('CnRelatedObjectsWidget property groups', () => {
	beforeEach(() => {
		integrations.__resetForTests()
	})

	afterEach(() => {
		delete global.fetch
	})

	it('splits Objects by the property that holds each record, in declared order, translated', async () => {
		const nl = { Skills: 'Vaardigheden', Items: 'Voorwerpen' }
		const w = await mountWidget({ includeGroups: BUILD }, { cnTranslate: (key) => nl[key] ?? key })
		expect(w.vm.visibleGroups.map((group) => [group.key, group.label, group.items.map((item) => item.label)])).toEqual([
			['property:skills', 'Vaardigheden', ['Herbalism', 'Tracking']],
			['property:items', 'Voorwerpen', ['Healing kit']],
		])
		expect(w.text()).not.toContain('No relations yet')
		expect(w.vm.addableGroups).toEqual([])
	})

	it('keeps plain keys working beside property entries', async () => {
		const w = await mountWidget({ includeGroups: ['files', { key: 'items', label: 'Items' }] })
		expect(w.vm.visibleGroups.map((group) => group.key)).toEqual(['property:items'])
		expect(w.vm.addableGroups.map((group) => group.key)).toEqual(['files'])
	})

	it('shows the empty state when no entry holds a record', async () => {
		const w = await mountWidget({ includeGroups: [{ key: 'conditions', label: 'Conditions' }] })
		expect(w.vm.visibleGroups).toEqual([])
		expect(w.vm.resolvedEmptyLabel).toBe('No relations yet')
	})
})
