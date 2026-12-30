/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * The admin shell keeps the open tab in the address fragment with
 * `tabInFragment`: read on mount, written on pick, followed on hashchange.
 *
 * @spec openspec/specs/settings-board-look/spec.md#requirement-the-admin-shell-can-keep-the-open-tab-in-the-fragment
 */
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { post: jest.fn() } }))
jest.mock('@nextcloud/dialogs', () => ({ showSuccess: jest.fn(), showError: jest.fn() }))
jest.mock('@nextcloud/initial-state', () => ({ loadState: jest.fn((app, key, def) => def) }))
jest.mock('@nextcloud/router', () => ({ generateUrl: jest.fn((url) => url) }))

const { mount } = require('@vue/test-utils')
const CnAdminSettingsShell = require('../../src/components/CnAdminSettingsShell/CnAdminSettingsShell.vue').default

const TABS = [
	{ id: 'algemeen', label: 'Algemeen' },
	{ id: 'sjablonen', label: 'Sjablonen' },
	{ id: 'delen', label: 'Delen' },
]

/**
 * @param {object} props Extra props.
 * @return {Promise<object>} The wrapper, once the tabs registered.
 */
async function mountShell(props = {}) {
	const wrapper = mount(CnAdminSettingsShell, {
		props: { appId: 'myapp', appName: 'My app', look: 'board', tabs: TABS, tabInFragment: true, ...props },
		slots: {
			'tab-sjablonen': '<p data-testid="sjablonen">Sjablonen</p>',
			'tab-delen': '<p data-testid="delen">Delen</p>',
		},
		global: { stubs: { CnVersionInfoCard: true, CnBuildiqEditButton: true, CnEnvironmentBanner: true } },
	})
	await wrapper.vm.$nextTick()
	return wrapper
}

/**
 * @param {object} wrapper The mounted shell.
 * @param {string} label The tab label to click.
 * @return {Promise<void>}
 */
async function pick(wrapper, label) {
	const tab = wrapper.findAll('[role="tab"]').find((el) => el.text().includes(label))
	await tab.trigger('click')
	await wrapper.vm.$nextTick()
}

/**
 * @param {string} hash The new fragment, with `#`.
 * @return {Promise<void>}
 */
async function changeFragment(hash) {
	window.history.replaceState(null, '', `/settings/admin/myapp${hash}`)
	window.dispatchEvent(new Event('hashchange'))
	await Promise.resolve()
}

beforeEach(() => {
	window.history.replaceState(null, '', '/settings/admin/myapp')
})

describe('CnAdminSettingsShell tabInFragment', () => {
	it('opens the tab the fragment names', async () => {
		window.history.replaceState(null, '', '/settings/admin/myapp#delen')
		const wrapper = await mountShell()
		expect(wrapper.vm.activeTabId).toBe('delen')
		expect(wrapper.find('[data-testid="delen"]').exists()).toBe(true)
		expect(wrapper.emitted('tab-change')).toEqual([['delen']])
	})

	it('writes the picked tab to the fragment and leaves the query alone', async () => {
		window.history.replaceState(null, '', '/settings/admin/myapp?x=1')
		const wrapper = await mountShell()
		await pick(wrapper, 'Sjablonen')
		expect(window.location.hash).toBe('#sjablonen')
		expect(window.location.search).toBe('?x=1')
		expect(wrapper.emitted('tab-change')).toEqual([['sjablonen']])
	})

	it('adds a history entry per picked tab, so Back returns to the previous tab', async () => {
		const wrapper = await mountShell()
		const push = jest.spyOn(window.history, 'pushState')
		const replace = jest.spyOn(window.history, 'replaceState')
		await pick(wrapper, 'Sjablonen')
		await pick(wrapper, 'Delen')
		expect(push.mock.calls.map((call) => new URL(call[2]).hash)).toEqual(['#sjablonen', '#delen'])
		expect(replace).not.toHaveBeenCalled()
		await changeFragment('#sjablonen')
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.activeTabId).toBe('sjablonen')
		push.mockRestore()
		replace.mockRestore()
	})

	it('returns to the landing tab when Back empties the fragment', async () => {
		const wrapper = await mountShell()
		await pick(wrapper, 'Delen')
		expect(wrapper.vm.activeTabId).toBe('delen')
		await changeFragment('')
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.activeTabId).toBe('algemeen')
		expect(wrapper.emitted('tab-change')).toEqual([['delen'], ['algemeen']])
	})

	it('returns to the remembered landing tab when Back empties the fragment', async () => {
		window.localStorage.setItem('myapp-tab', 'sjablonen')
		const wrapper = await mountShell({ tabStorageKey: 'myapp-tab' })
		expect(wrapper.vm.activeTabId).toBe('sjablonen')
		await pick(wrapper, 'Delen')
		await changeFragment('')
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.activeTabId).toBe('sjablonen')
		window.localStorage.removeItem('myapp-tab')
	})

	it('follows a fragment change', async () => {
		const wrapper = await mountShell()
		await changeFragment('#delen')
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.activeTabId).toBe('delen')
		expect(wrapper.emitted('tab-change')).toEqual([['delen']])
	})

	it('ignores a fragment that names no tab', async () => {
		const wrapper = await mountShell()
		await changeFragment('#elsewhere')
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.activeTabId).toBe('algemeen')
		expect(wrapper.emitted('tab-change')).toBeUndefined()
	})

	it('stops following the fragment once unmounted', async () => {
		const wrapper = await mountShell()
		const spy = jest.spyOn(window, 'removeEventListener')
		wrapper.unmount()
		expect(spy).toHaveBeenCalledWith('hashchange', expect.any(Function))
		spy.mockRestore()
	})

	it('keeps the query parameter without the prop', async () => {
		window.history.replaceState(null, '', '/settings/admin/myapp#delen')
		const wrapper = await mountShell({ tabInFragment: false })
		expect(wrapper.vm.activeTabId).toBe('algemeen')
		await pick(wrapper, 'Delen')
		expect(window.location.search).toBe('?tab=delen')
	})
	it('opens the query\'s tab when the fragment is an anchor on it, not a tab', async () => {
		window.history.replaceState(null, '', '/settings/admin/myapp?tab=delen#section-kadaster')
		const wrapper = await mountShell()
		expect(wrapper.vm.activeTabId).toBe('delen')
		expect(wrapper.find('[data-testid="delen"]').exists()).toBe(true)
		expect(window.location.hash).toBe('#section-kadaster')
	})

	it('opens the remembered tab when the fragment is an anchor and the query names no tab', async () => {
		window.localStorage.setItem('myapp.admin.tab', 'sjablonen')
		window.history.replaceState(null, '', '/settings/admin/myapp#section-kadaster')
		const wrapper = await mountShell({ tabStorageKey: 'myapp.admin.tab' })
		expect(wrapper.vm.activeTabId).toBe('sjablonen')
		window.localStorage.removeItem('myapp.admin.tab')
	})

	it('still prefers a fragment that names a tab over the query', async () => {
		window.history.replaceState(null, '', '/settings/admin/myapp?tab=delen#sjablonen')
		const wrapper = await mountShell()
		expect(wrapper.vm.activeTabId).toBe('sjablonen')
	})
})
