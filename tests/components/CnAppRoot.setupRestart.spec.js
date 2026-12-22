/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

/**
 * "Run the setup wizard again" in CnAppRoot's user settings dialog.
 *
 * Example data used to load only from occ. An admin now reopens the app's
 * setup wizard from the settings modal in the user menu; the wizard opens
 * the same way `?setup=open` opens it, and changes nothing by itself.
 *
 * @spec openspec/changes/setup-wizard-restart-from-user-settings/specs/setup-wizard/spec.md
 */

import { mount } from '@vue/test-utils'

jest.mock('@nextcloud/capabilities', () => ({
	getCapabilities: jest.fn(() => ({})),
}))
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: {
		post: jest.fn().mockRejectedValue(new Error('no batch route')),
		get: jest.fn().mockRejectedValue(new Error('no route')),
	},
}))
const mockUser = { uid: 'admin', isAdmin: true }
jest.mock('@nextcloud/auth', () => ({
	getCurrentUser: jest.fn(() => mockUser),
}))
jest.mock('../../src/utils/appInstalled.js', () => ({
	isAppInstalled: () => true,
}))

const CnAppRoot = require('../../src/components/CnAppRoot/CnAppRoot.vue').default

const BASE = {
	version: '1.0.0',
	menu: [{ id: 'home', label: 'Home', route: 'home' }],
	pages: [{ id: 'home', route: '/', type: 'index', title: 'Home' }],
}
const WITH_SETUP = {
	...BASE,
	setup: { version: 1, steps: [{ id: 'example-data', type: 'choice', display: 'cards', configKey: 'example_set', options: [] }] },
}

/**
 * Mount the root with the user settings dialog open.
 *
 * @param {object} manifest The app manifest.
 * @param {object} [slots] Slot content.
 * @return {Promise<object>} The mounted wrapper.
 */
async function openDialog(manifest, slots = {}) {
	const wrapper = mount(CnAppRoot, {
		propsData: { manifest, appId: 'myapp', requiresApps: [] },
		mocks: { $route: { name: 'home', params: {}, query: {} } },
		stubs: {
			'router-view': { template: '<div class="router-view-stub" />' },
			CnNotificationPreferences: { template: '<div id="notifications" />' },
			CnCredentials: { template: '<div class="credentials-stub" />' },
			CnWalkthrough: true,
			CnSetupWizard: { template: '<div class="setup-wizard-stub" />' },
		},
		slots,
	})
	wrapper.vm.userSettingsOpen = true
	await wrapper.vm.$nextTick()
	return wrapper
}

describe('CnAppRoot: run the setup wizard again', () => {
	beforeEach(() => {
		mockUser.isAdmin = true
		jest.useFakeTimers()
	})
	afterEach(() => {
		jest.useRealTimers()
	})

	it('offers the entry to an admin of an app with setup steps', async () => {
		const wrapper = await openDialog(WITH_SETUP)
		expect(wrapper.html()).toContain('id="cn-setup-wizard"')
		expect(wrapper.find('[data-testid="cn-setup-wizard-restart"]').exists()).toBe(true)
	})

	it('does not offer it to a user who is not an admin', async () => {
		mockUser.isAdmin = false
		const wrapper = await openDialog(WITH_SETUP)
		expect(wrapper.html()).not.toContain('id="cn-setup-wizard"')
	})

	it('does not offer it for an app without setup steps', async () => {
		const wrapper = await openDialog(BASE)
		expect(wrapper.html()).not.toContain('id="cn-setup-wizard"')
		const disabled = await openDialog({ ...WITH_SETUP, setup: { ...WITH_SETUP.setup, enabled: false } })
		expect(disabled.html()).not.toContain('id="cn-setup-wizard"')
	})

	it('also offers it to an app that fills the older #user-settings slot', async () => {
		const wrapper = await openDialog(WITH_SETUP, { 'user-settings': '<div id="app-own" />' })
		expect(wrapper.html()).toContain('id="cn-setup-wizard"')
	})

	it('closes the dialog and opens the wizard at its own start', async () => {
		const wrapper = await openDialog(WITH_SETUP)
		wrapper.vm.setupWizardOpen = false
		wrapper.vm.setupStartStep = 'example-data'
		wrapper.vm.restartSetupWizardFromSettings()
		expect(wrapper.vm.userSettingsOpen).toBe(false)
		jest.advanceTimersByTime(60)
		expect(wrapper.vm.setupWizardOpen).toBe(true)
		expect(wrapper.vm.setupStartStep).toBe('')
	})

	it('opens nothing for a user who is not an admin', async () => {
		mockUser.isAdmin = false
		const wrapper = await openDialog(WITH_SETUP)
		wrapper.vm.setupWizardOpen = false
		wrapper.vm.restartSetupWizardFromSettings()
		jest.advanceTimersByTime(60)
		expect(wrapper.vm.userSettingsOpen).toBe(false)
		expect(wrapper.vm.setupWizardOpen).toBe(false)
	})
})
