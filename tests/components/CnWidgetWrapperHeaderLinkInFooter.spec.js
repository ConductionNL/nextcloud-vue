/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A header link can sit at the foot of the card under a rule
 * (`placement: "footer"`): LpVandaag and the LpDemo boards draw "Agenda openen"
 * and "Mail openen" there, not in the title row.
 *
 * @spec openspec/specs/header-link-in-footer/spec.md
 */
import { mount } from '@vue/test-utils'

jest.mock('@nextcloud/event-bus', () => ({ emit: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() }))

import CnWidgetWrapper from '../../src/components/CnWidgetWrapper/CnWidgetWrapper.vue'

const stubs = {
	NcActions: { name: 'NcActions', template: '<div class="nc-actions-stub"><slot /></div>' },
	NcActionButton: { name: 'NcActionButton', template: '<button><slot /></button>' },
	NcActionLink: { name: 'NcActionLink', template: '<a><slot /></a>' },
}

function mountWrapper(headerLink, extra = {}) {
	return mount(CnWidgetWrapper, {
		propsData: { title: 'Mail', showTitle: true, showActions: false, headerLink, ...extra },
		global: { stubs, provide: { cnTranslate: (key) => (key === 'Open mail' ? 'Mail openen' : key) } },
	})
}

const LINK = '[data-testid="cn-widget-wrapper-header-link"]'

describe('CnWidgetWrapper — a header link in the footer', () => {
	it('draws the link in the footer after the content and leaves the header without actions', () => {
		const wrapper = mountWrapper({ label: 'Open mail', href: '/apps/mail/', placement: 'footer' })
		const footer = wrapper.find('.cn-widget-wrapper__link-footer')
		expect(footer.exists()).toBe(true)
		const link = footer.find(LINK)
		expect(link.text()).toBe('Mail openen')
		expect(link.attributes('href')).toBe('/apps/mail/')
		expect(link.classes()).toContain('cn-widget-wrapper__header-link--footer')
		expect(wrapper.find('.cn-widget-wrapper__actions').exists()).toBe(false)
		expect(wrapper.findAll(LINK)).toHaveLength(1)
		const children = wrapper.element.children
		expect(children[children.length - 1].classList.contains('cn-widget-wrapper__link-footer')).toBe(true)
	})

	it('draws no footer while the card is folded', () => {
		const wrapper = mountWrapper({ label: 'Open mail', href: '/apps/mail/', placement: 'footer' }, { collapsible: true, collapsed: true })
		expect(wrapper.find('.cn-widget-wrapper__link-footer').exists()).toBe(false)
	})

	it('puts the link centred in the footer without a placement, so only the menu is in the header corner', () => {
		const wrapper = mountWrapper({ label: 'Open mail', href: '/apps/mail/' })
		expect(wrapper.find('.cn-widget-wrapper__link-footer').find(LINK).exists()).toBe(true)
		expect(wrapper.findAll(`.cn-widget-wrapper__actions ${LINK}`)).toHaveLength(0)
	})

	it('keeps the link in the header actions with placement actions', () => {
		const wrapper = mountWrapper({ ...{ label: 'Open mail', href: '/apps/mail/' }, placement: 'actions' })
		expect(wrapper.find('.cn-widget-wrapper__actions').find(LINK).exists()).toBe(true)
		expect(wrapper.find('.cn-widget-wrapper__link-footer').exists()).toBe(false)
	})
})
