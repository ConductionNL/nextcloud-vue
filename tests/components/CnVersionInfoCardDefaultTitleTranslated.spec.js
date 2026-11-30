/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * The version card's default titles are translated at render, after
 * `ensureTranslations()` mockRegistered the catalogue in setup(), not in a prop
 * default factory that runs before it (buildiq BqBeheerInstellingen, nl).
 *
 * @spec openspec/changes/version-card-default-title-translated/specs/version-card-default-title-translated/spec.md#requirement-the-version-cards-default-titles-read-in-the-users-language
 */
const mockNl = {
	'Version information': 'Versie-informatie',
	'Information about the current application installation': 'Informatie over de huidige installatie van de applicatie',
	'Application information': 'Applicatie-informatie',
}
// The catalogue is only there once ensureTranslations() has run, as on a page
// where the shell is the first library surface.
let mockRegistered = false
jest.mock('../../src/l10n/index.js', () => ({
	ensureTranslations: () => {
		mockRegistered = true
	},
}))
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { post: jest.fn() } }))
jest.mock('@nextcloud/dialogs', () => ({ showSuccess: jest.fn(), showError: jest.fn() }))
jest.mock('@nextcloud/initial-state', () => ({ loadState: jest.fn((app, key, def) => def) }))
jest.mock('@nextcloud/router', () => ({ generateUrl: jest.fn((url) => url) }))
jest.mock('@nextcloud/l10n', () => ({
	translate: (app, text, params = {}) => ((mockRegistered && mockNl[text]) || text).replace(/\{(\w+)\}/g, (_, k) => params[k] ?? `{${k}}`),
}))

const { mount } = require('@vue/test-utils')
const CnAdminSettingsShell = require('../../src/components/CnAdminSettingsShell/CnAdminSettingsShell.vue').default
const CnVersionInfoCard = require('../../src/components/CnVersionInfoCard/CnVersionInfoCard.vue').default

const SECTION = { props: ['name', 'description'], template: '<div class="settings-section"><h2 class="settings-section__name">{{ name }}</h2><p class="settings-section__desc">{{ description }}</p><slot /></div>' }

beforeEach(() => {
	mockRegistered = false
})

describe('version card default titles', () => {
	it('the shell\'s version card reads Dutch when the shell registers the catalogue', () => {
		const wrapper = mount(CnAdminSettingsShell, {
			props: { appName: 'Buildiq', appVersion: '0.4.1' },
			global: { stubs: { NcSettingsSection: SECTION } },
		})
		const card = wrapper.findComponent(CnVersionInfoCard)
		expect(card.exists()).toBe(true)
		expect(card.find('.settings-section__name').text()).toBe('Versie-informatie')
	})

	it('a card on its own translates title, description and heading at render', () => {
		const wrapper = mount(CnVersionInfoCard, {
			props: { appName: 'Buildiq', appVersion: '0.4.1' },
			global: { stubs: { NcSettingsSection: SECTION } },
		})
		expect(wrapper.find('.settings-section__name').text()).toBe('Versie-informatie')
		expect(wrapper.find('.settings-section__desc').text()).toBe('Informatie over de huidige installatie van de applicatie')
		expect(wrapper.text()).toContain('Applicatie-informatie')
	})

	it('a title the app passes stays as given', () => {
		const wrapper = mount(CnAdminSettingsShell, {
			props: { appName: 'Buildiq', appVersion: '0.4.1', versionTitle: 'Over Buildiq' },
			global: { stubs: { NcSettingsSection: SECTION } },
		})
		expect(wrapper.findComponent(CnVersionInfoCard).find('.settings-section__name').text()).toBe('Over Buildiq')
	})
})
