/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnAppNav `activeWhen`: a view of another page that belongs under an entry
 * marks that entry, and the page's own bare entry steps back (dossiq#5303:
 * "Assigned to me" is a Cases view that belongs under My work).
 */
import { mount } from '@vue/test-utils'
import CnAppNav from '../../src/components/CnAppNav/CnAppNav.vue'

jest.mock('@nextcloud/capabilities', () => ({
	getCapabilities: jest.fn(() => ({})),
}))

const manifest = {
	version: '1.0.0',
	pages: [{ id: 'Dashboard', route: '/' }, { id: 'Cases', route: '/cases' }],
	menu: [
		{ id: 'work', label: 'My work', route: 'Dashboard', activeWhen: [{ route: 'Cases', query: { savedView: 'default:my-work' } }], order: 1 },
		{ id: 'queue', label: 'Team queue', route: 'Cases', query: { savedView: 'default:team-queue' }, order: 2 },
		{ id: 'all', label: 'All cases', route: 'Cases', order: 3 },
	],
}

/**
 * @param {object} $route The current route.
 * @return {string[]} Ids of the entries marked active.
 */
function activeIds($route) {
	const wrapper = mount(CnAppNav, {
		global: { provide: { cnManifest: manifest, cnTranslate: (k) => k }, mocks: { $route } },
	})
	return manifest.menu.map((item) => item.id).filter((id) => wrapper.vm.isActive(manifest.menu.find((m) => m.id === id)))
}

describe('CnAppNav activeWhen', () => {
	it('marks the entry a view belongs under, and only that one', () => {
		expect(activeIds({ name: 'Cases', path: '/cases', query: { savedView: 'default:my-work' } })).toEqual(['work'])
	})

	it('keeps a view with its own entry on that entry', () => {
		expect(activeIds({ name: 'Cases', path: '/cases', query: { savedView: 'default:team-queue' } })).toEqual(['queue'])
	})

	it('keeps the bare entry for the plain page and its other views', () => {
		expect(activeIds({ name: 'Cases', path: '/cases', query: {} })).toEqual(['all'])
		expect(activeIds({ name: 'Cases', path: '/cases', query: { savedView: 'default:archived' } })).toEqual(['all'])
	})

	it('marks the entry on its own route as before', () => {
		expect(activeIds({ name: 'Dashboard', path: '/', query: {} })).toEqual(['work'])
	})
})
