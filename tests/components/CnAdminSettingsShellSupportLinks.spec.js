/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * The support and SLA addresses sit in running text wherever the shell draws
 * them (version card footer, board fact row, card at the end), so each is
 * underlined and not told apart by colour alone (WCAG 1.4.1, axe
 * link-in-text-block). Found live on stackiq's admin page once the library
 * stylesheet was linked.
 *
 * @spec openspec/changes/admin-shell-support-end/specs/settings-board-look/spec.md#requirement-support-can-be-its-own-card-at-the-end
 */
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { post: jest.fn() } }))
jest.mock('@nextcloud/dialogs', () => ({ showSuccess: jest.fn(), showError: jest.fn() }))
jest.mock('@nextcloud/initial-state', () => ({ loadState: jest.fn((app, key, def) => def) }))
jest.mock('@nextcloud/router', () => ({ generateUrl: jest.fn((url) => url) }))
jest.mock('@nextcloud/l10n', () => ({
	translate: (app, text, params = {}) => text.replace(/\{(\w+)\}/g, (_, k) => params[k] ?? `{${k}}`),
}))

const { mount } = require('@vue/test-utils')
const fs = require('fs')
const path = require('path')
const CnAdminSettingsShell = require('../../src/components/CnAdminSettingsShell/CnAdminSettingsShell.vue').default

const SOURCE = fs.readFileSync(path.join(__dirname, '../../src/components/CnAdminSettingsShell/CnAdminSettingsShell.vue'), 'utf8')
const STYLE = SOURCE.slice(SOURCE.indexOf('<style')).replace(/\/\*[\s\S]*?\*\//g, '')
const SECTION = { template: '<div class="settings-section"><h2 class="settings-section__name"><slot name="name" /></h2><slot /></div>' }
const stubs = { NcSettingsSection: SECTION, CnBuildiqEditButton: true, CnEnvironmentBanner: true, CnCredentials: true }

/**
 * The declarations of every rule whose selector list names `selector`.
 *
 * @param {string} selector A selector as written in the style block.
 * @return {string} The joined declaration blocks.
 */
function declarationsFor(selector) {
	const rules = [...STYLE.matchAll(/([^{}]+)\{([^}]*)\}/g)]
	return rules
		.filter(([, selectors]) => selectors.split(',').map((s) => s.trim()).includes(selector))
		.map(([, , body]) => body)
		.join('\n')
}

/**
 * @param {object} props Shell props.
 * @return {object} The mounted shell.
 */
function mountShell(props = {}) {
	return mount(CnAdminSettingsShell, {
		props: { appId: 'stackiq', appName: 'Stackiq', environment: 'production', ...props },
		global: { stubs },
	})
}

describe('CnAdminSettingsShell support addresses are underlined', () => {
	it.each([
		['the version card footer', {}, '.cn-support-info a'],
		['the board fact row', { look: 'board', compact: true }, '.cn-version-info__value a'],
		['the card at the end', { supportPosition: 'end' }, '.cn-admin-settings-shell__support-line a'],
	])('in %s', (where, props, selector) => {
		const wrapper = mountShell(props)
		const container = selector.replace(/ a$/, '')
		expect(wrapper.find(`${container} a[href="mailto:support@conduction.nl"]`).exists()).toBe(true)
		expect(declarationsFor(selector)).toMatch(/text-decoration:\s*underline/)
	})
})
