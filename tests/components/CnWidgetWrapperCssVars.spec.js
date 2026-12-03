/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * styleConfig.cssVars: one widget sets `--cn-widget-*` custom properties, so a
 * theme that draws every widget the same way can let one widget differ.
 */

import { mount } from '@vue/test-utils'
import CnWidgetWrapper from '../../src/components/CnWidgetWrapper/CnWidgetWrapper.vue'

const stubs = { CnActionsMenu: { template: '<div class="menu-stub" />' } }

function styles(styleConfig) {
	return mount(CnWidgetWrapper, { propsData: { title: 'Termijnen', styleConfig }, stubs }).vm.wrapperStyles
}

describe('CnWidgetWrapper — styleConfig.cssVars', () => {
	it('sets the --cn-widget-* properties it is given', () => {
		expect(styles({ cssVars: { '--cn-widget-accent-color': 'var(--color-error)', '--cn-widget-title-size': '18px' } }))
			.toEqual({ '--cn-widget-accent-color': 'var(--color-error)', '--cn-widget-title-size': '18px' })
	})

	it('reaches the rendered element', () => {
		const w = mount(CnWidgetWrapper, { propsData: { title: 'T', styleConfig: { cssVars: { '--cn-widget-radius': '8px' } } }, stubs })
		expect(w.element.style.getPropertyValue('--cn-widget-radius')).toBe('8px')
	})

	it('sets the hooks of the widget inside it, under the library --cn- namespace', () => {
		expect(styles({ cssVars: { '--cn-links-widget-badge-background': 'var(--color-warning)', '--cn-people-avatars-bg': '#e6f2f5' } }))
			.toEqual({ '--cn-links-widget-badge-background': 'var(--color-warning)', '--cn-people-avatars-bg': '#e6f2f5' })
	})

	it('ignores other names, objects, empty values and values that load a resource', () => {
		expect(styles({
			cssVars: {
				color: 'red',
				'--other-var': '1px',
				'--color-primary-element': 'red',
				'--cn-': '1px',
				'--CN-widget-a': '1px',
				'--cn-widget-x': { a: 1 },
				'--cn-widget-y': '',
				'--cn-widget-z': 'url(https://example.com/a.png)',
				'--cn-widget-w': 'red; color: blue',
				'--cn-widget-n': 0,
			},
		})).toEqual({ '--cn-widget-n': '0' })
	})

	it('changes nothing without cssVars', () => {
		expect(styles({})).toEqual({})
		expect(styles({ cssVars: ['--cn-widget-a'] })).toEqual({})
	})
})
