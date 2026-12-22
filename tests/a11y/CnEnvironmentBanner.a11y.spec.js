/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * Accessibility coverage for the environment banner (environment-banner task 4):
 * each marked environment renders a labelled note that axe finds no violation in.
 * The colour only accents the words, so the environment is never told by colour alone.
 */

const CnEnvironmentBanner = require('../../src/components/CnEnvironmentBanner/CnEnvironmentBanner.vue').default
const { expectAccessible } = require('../../src/testing/a11y.js')
const { mountAttached } = require('./support/mountAttached.js')

describe('CnEnvironmentBanner: accessibility', () => {
	let wrapper

	afterEach(() => {
		wrapper?.unmount()
	})

	it.each(['development', 'test', 'acceptance'])('has no WCAG 2.1 AA violations as the %s banner', async (environment) => {
		wrapper = mountAttached(CnEnvironmentBanner, { propsData: { environment } })
		const banner = wrapper.find('[data-testid="cn-environment-banner"]')
		expect(banner.exists()).toBe(true)
		expect(banner.attributes('role')).toBe('note')
		expect(banner.attributes('aria-label')).toBe(banner.text())
		expect(banner.classes()).toContain(`cn-environment-banner--${environment}`)
		await expectAccessible(wrapper)
	})

	it('renders nothing for production', () => {
		wrapper = mountAttached(CnEnvironmentBanner, { propsData: { environment: 'production' } })
		expect(wrapper.find('[data-testid="cn-environment-banner"]').exists()).toBe(false)
	})
})
