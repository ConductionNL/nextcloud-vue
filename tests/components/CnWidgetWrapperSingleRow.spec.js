/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `singleRow` lays a widget card out as one row (title group, body, header
 * actions at the end). Without it the card is unchanged.
 *
 * @spec openspec/changes/widget-wrapper-single-row/specs/cn-widget-library/spec.md#requirement-a-widget-card-can-lay-out-as-one-row
 */
import { mount } from '@vue/test-utils'

jest.mock('@nextcloud/event-bus', () => ({ emit: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() }))

import CnWidgetWrapper from '../../src/components/CnWidgetWrapper/CnWidgetWrapper.vue'

const stubs = {
	NcActions: { name: 'NcActions', template: '<div class="nc-actions-stub"><slot /></div>' },
	NcActionButton: { name: 'NcActionButton', template: '<button><slot /></button>' },
	NcActionLink: { name: 'NcActionLink', template: '<a><slot /></a>' },
	DotsHorizontal: true,
	Refresh: true,
	LightbulbOutline: true,
	BookOpenVariant: true,
}

function mountWrapper(propsData = {}) {
	return mount(CnWidgetWrapper, {
		propsData: {
			title: 'Team registratie Utrecht',
			showTitle: true,
			showActions: false,
			headerLink: { label: 'weekstart', href: '/apps/calendar', lead: 'Ruud is teamleider · ' },
			...propsData,
		},
		stubs,
		slots: { default: '<div class="body-probe">RH SV</div>' },
		provide: { cnAppId: 'launchpad', cnTranslate: (key) => key },
	})
}

describe('CnWidgetWrapper — singleRow', () => {
	it('carries the single-row modifier and keeps title, body and link in the card', () => {
		const wrapper = mountWrapper({ singleRow: true })
		expect(wrapper.classes()).toContain('cn-widget-wrapper--single-row')
		expect(wrapper.find('.cn-widget-wrapper__title').text()).toBe('Team registratie Utrecht')
		expect(wrapper.find('.cn-widget-wrapper__content .body-probe').exists()).toBe(true)
		expect(wrapper.find('.cn-widget-wrapper__actions [data-testid="cn-widget-wrapper-header-link"]').exists()).toBe(true)
	})

	it('has no single-row modifier by default', () => {
		expect(mountWrapper().classes()).not.toContain('cn-widget-wrapper--single-row')
	})
})

/**
 * @spec openspec/changes/widget-single-row-title-grow/specs/cn-widget-library/spec.md#requirement-a-single-row-card-can-give-the-free-space-to-its-actions
 */
describe('CnWidgetWrapper — singleRow title grow hook', () => {
	const fs = require('fs')
	const path = require('path')
	const sfc = fs.readFileSync(path.join(__dirname, '../../src/components/CnWidgetWrapper/CnWidgetWrapper.vue'), 'utf8')

	it('reads the title group grow from --cn-widget-single-row-title-grow, default 1', () => {
		const rule = /\.cn-widget-wrapper--single-row > \.cn-widget-wrapper__header > \.cn-widget-wrapper__header-left \{\s*flex-grow: var\(--cn-widget-single-row-title-grow, 1\);\s*\}/
		expect(sfc).toMatch(rule)
	})

	it('places the hook after the base title group rule, so it wins', () => {
		const base = sfc.indexOf('.cn-widget-wrapper__header-left {\n')
		const hook = sfc.indexOf('flex-grow: var(--cn-widget-single-row-title-grow, 1)')
		expect(base).toBeGreaterThan(-1)
		expect(hook).toBeGreaterThan(base)
	})
})
