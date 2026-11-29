/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * An admin settings page is not edited in Buildiq, so the shell's header
 * holds the Documentation button only, in both looks.
 *
 * @spec openspec/changes/admin-buildiq-square/specs/admin-buildiq-square/spec.md
 */
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { post: jest.fn(), get: jest.fn(() => Promise.resolve({ data: {} })) } }))
jest.mock('@nextcloud/dialogs', () => ({ showSuccess: jest.fn(), showError: jest.fn() }))
jest.mock('@nextcloud/initial-state', () => ({ loadState: jest.fn((app, key, def) => def) }))
jest.mock('@nextcloud/router', () => ({ generateUrl: jest.fn((url) => url) }))
jest.mock('@nextcloud/l10n', () => ({
	translate: (app, text, params = {}) => text.replace(/\{(\w+)\}/g, (_, k) => params[k] ?? `{${k}}`),
}))

const { shallowMount } = require('@vue/test-utils')
const CnAdminSettingsShell = require('../../src/components/CnAdminSettingsShell/CnAdminSettingsShell.vue').default

describe('CnAdminSettingsShell without the buildiq square', () => {
	it('draws no buildiq square next to Documentation under the board look', () => {
		const wrapper = shallowMount(CnAdminSettingsShell, {
			propsData: { appId: 'launchpad', appName: 'Launchpad', showVersionCard: false, look: 'board', docUrl: 'https://example.org/docs' },
		})
		const buttons = wrapper.find('.cn-admin-settings-shell__header-buttons')
		expect(buttons.exists()).toBe(true)
		expect(buttons.find('[data-testid="cn-admin-settings-documentation"]').exists()).toBe(true)
		expect(wrapper.findComponent({ name: 'CnBuildiqEditButton' }).exists()).toBe(false)
		expect(wrapper.html()).not.toContain('cn-buildiq-edit')
	})

	it('does not register the buildiq square at all', () => {
		expect(Object.keys(CnAdminSettingsShell.components || {})).not.toContain('CnBuildiqEditButton')
	})
})
