/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `content.gradient: true` runs the band from the theme's deep primary to its
 * primary, framed, with an 18px 24px inset and a 4px gap (LpDemoKcc
 * "Klantcontactcentrum"). Without the key, on the ground or over an image the
 * header renders as before.
 *
 * @spec openspec/changes/header-gradient-band/specs/header-gradient-band/spec.md
 */
import { mount } from '@vue/test-utils'
import CnHeaderWidget from '../../src/components/CnHeaderWidget/CnHeaderWidget.vue'

function mountHeader(content) {
	return mount(CnHeaderWidget, {
		propsData: { content, now: new Date('2026-11-30T10:00:00') },
		global: { mocks: { $route: { name: 'Dashboard' } } },
	})
}
const contentStyle = (w) => w.find('.cn-header-widget__content').attributes('style')
const BAND = { title: 'Klantcontactcentrum', subtitle: 'De wachtrij, de wachttijd en de kennisbank op één scherm' }

describe('CnHeaderWidget: gradient band', () => {
	it('draws the gradient band with its inset and gap', () => {
		const w = mountHeader({ ...BAND, gradient: true })
		expect(w.classes()).toContain('cn-header-widget--gradient')
		expect(w.attributes('style')).toContain('background-color: transparent')
		expect(contentStyle(w)).toContain('padding: 18px 24px;')
		expect(contentStyle(w)).toContain('gap: 4px;')
	})

	it('keeps the coloured band without the key', () => {
		const w = mountHeader(BAND)
		expect(w.classes()).not.toContain('cn-header-widget--gradient')
		expect(w.attributes('style')).not.toContain('background-color: transparent')
		expect(contentStyle(w)).toContain('padding: 16px 24px;')
	})

	it('draws no gradient on the page ground or over a colour of its own', () => {
		expect(mountHeader({ ...BAND, gradient: true, ground: true }).classes()).not.toContain('cn-header-widget--gradient')
		expect(mountHeader({ ...BAND, gradient: true, backgroundColor: '#123456' }).classes()).not.toContain('cn-header-widget--gradient')
	})
})
