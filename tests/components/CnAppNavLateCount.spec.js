/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A filtered count that lands after the navigation's first render (an
 * `@myTeam` count waits for the team read) remounts its entry once, so the
 * counter is in place from that entry's first render.
 *
 * @spec openspec/changes/nav-late-count-renders/specs/nav-late-count-renders/spec.md#requirement-a-count-that-arrives-after-the-first-render-shows
 */
import { mount } from '@vue/test-utils'
import { nextTick, reactive } from 'vue'
import CnAppNav from '../../src/components/CnAppNav/CnAppNav.vue'

jest.mock('@nextcloud/capabilities', () => ({ getCapabilities: jest.fn(() => ({})) }))

const pages = [{ id: 'Cases', route: '/cases' }, { id: 'Home', route: '/' }]
const count = { register: 'r', schema: 's', filter: { assignedGroup: '@myTeam' } }
const menu = [
	{ id: 'Home', label: 'Home', route: 'Home', order: 1 },
	{ id: 'Mine', label: 'Mine', route: 'Home', order: 2, count },
	{ id: 'Queue', label: 'Queue', route: 'Cases', query: { savedView: 'team' }, order: 3, count, counterVariant: 'attention' },
	{ id: 'Late', label: 'Late', href: '#late', section: 'footer', count },
]

function mountNav(counts) {
	return mount(CnAppNav, {
		props: { look: 'board' },
		global: {
			provide: { cnManifest: { version: '1.0.0', pages, menu }, cnTranslate: (k) => k, cnMenuItemCounts: counts },
			mocks: { $route: { name: 'Home', path: '/', query: {} }, $router: { resolve: () => ({ href: '#' }), push: jest.fn() } },
		},
	})
}

const entry = (w, id) => w.findAllComponents({ name: 'NcAppNavigationItem' }).find((c) => c.attributes('data-testid') === `cn-nav-entry-${id}`)

describe('CnAppNav: a count that arrives late', () => {
	it('draws the badge of an entry whose count lands after the first render', async () => {
		const counts = reactive({})
		const w = mountNav(counts)
		expect(w.find('[data-testid="cn-nav-count-Queue"]').exists()).toBe(false)
		counts.Mine = 7
		await nextTick()
		counts.Queue = 40
		counts.Late = 2
		await nextTick()
		expect(w.find('[data-testid="cn-nav-count-Mine"]').text()).toBe('7')
		expect(w.find('[data-testid="cn-nav-count-Queue"]').text()).toBe('40')
		expect(w.find('[data-testid="cn-nav-count-Late"]').text()).toBe('2')
	})

	it('remounts an entry once when its count appears, and leaves other entries alone', async () => {
		const counts = reactive({})
		const w = mountNav(counts)
		const homeBefore = entry(w, 'Home').vm
		const queueBefore = entry(w, 'Queue').vm
		counts.Queue = 40
		await nextTick()
		const queueAfter = entry(w, 'Queue').vm
		expect(queueAfter).not.toBe(queueBefore)
		expect(entry(w, 'Home').vm).toBe(homeBefore)
		counts.Queue = 41
		await nextTick()
		expect(entry(w, 'Queue').vm).toBe(queueAfter)
		expect(w.find('[data-testid="cn-nav-count-Queue"]').text()).toBe('41')
	})

	it('keys an entry by its id while it shows no count', () => {
		const w = mountNav(reactive({ Mine: 0 }))
		expect(w.vm.renderKey(menu[1])).toBe('Mine')
		expect(w.vm.renderKey(menu[0])).toBe('Home')
	})
})
