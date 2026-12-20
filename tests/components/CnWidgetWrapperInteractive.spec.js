/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * One hover and focus edge for every widget that acts: the wrapper carries
 * `--interactive` for the `interactive` prop or a header link; the stylesheet
 * matches a clickable stat card and linked rows.
 *
 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md#requirement-one-hover-and-focus-for-every-widget
 */
import { mount } from '@vue/test-utils'
import { readFileSync } from 'fs'
import { join } from 'path'

jest.mock('@nextcloud/event-bus', () => ({ emit: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() }))

import CnWidgetWrapper from '../../src/components/CnWidgetWrapper/CnWidgetWrapper.vue'

function mountWrapper(propsData = {}) {
	return mount(CnWidgetWrapper, {
		propsData: { title: 'Mijn taken', showTitle: true, showActions: false, ...propsData },
		provide: { cnAppId: 'launchpad', cnTranslate: (key) => key },
	})
}

const INTERACTIVE = 'cn-widget-wrapper--interactive'

describe('CnWidgetWrapper — one hover for every widget', () => {
	it('is not interactive by default', () => {
		expect(mountWrapper().classes()).not.toContain(INTERACTIVE)
	})

	it('is interactive with the prop', () => {
		expect(mountWrapper({ interactive: true }).classes()).toContain(INTERACTIVE)
	})

	it('is interactive with a header link', () => {
		expect(mountWrapper({ headerLink: { label: 'Alle taken', href: '/apps/tasks' } }).classes()).toContain(INTERACTIVE)
	})

	it('draws the hover on the wrapper for clickable stat cards and linked rows, and the KPI card draws none of its own', () => {
		const wrapperSource = readFileSync(join(__dirname, '../../src/components/CnWidgetWrapper/CnWidgetWrapper.vue'), 'utf8')
		expect(wrapperSource).toContain('.cn-widget-wrapper:has(.cn-kpi-card--clickable):hover')
		expect(wrapperSource).toContain('.cn-widget-wrapper:has(.cn-table-row--linked):hover')
		const kpiCss = readFileSync(join(__dirname, '../../src/css/kpi-card.css'), 'utf8')
		expect(kpiCss).not.toMatch(/\.cn-kpi-card--clickable:hover\s*\{/)
	})
})
