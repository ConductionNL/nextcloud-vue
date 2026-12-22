/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A page header can carry a short line over its title (page-header-eyebrow):
 * "Dossiq · Dienstverlening" over "Mijn zaken" on board conduction/Shell.
 *
 * @spec openspec/changes/page-header-eyebrow/specs/page-header/spec.md#requirement-a-page-header-can-carry-a-line-over-its-title
 */
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(() => Promise.resolve({ data: {} })), put: jest.fn() } }))

import { mount } from '@vue/test-utils'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'
import CnPageHeader from '../../src/components/CnPageHeader/CnPageHeader.vue'

const global = { mocks: { $router: { push: jest.fn() }, $route: { query: {}, name: 'x' } } }

describe('CnPageHeader eyebrow', () => {
	it('draws the eyebrow before the title', () => {
		const w = mount(CnPageHeader, { props: { title: 'Mijn zaken', eyebrow: 'Dossiq · Dienstverlening' }, global })
		const eyebrow = w.find('[data-testid="cn-page-eyebrow"]')
		expect(eyebrow.text()).toBe('Dossiq · Dienstverlening')
		expect(eyebrow.classes()).toContain('cn-page-header__eyebrow')
		const text = w.find('.cn-page-header__text').element
		expect(text.firstElementChild).toBe(eyebrow.element)
		expect(eyebrow.element.nextElementSibling.tagName).toBe('H1')
	})

	it('draws nothing without an eyebrow, and nothing in the visually-hidden mode', () => {
		const none = mount(CnPageHeader, { props: { title: 'Mijn zaken' }, global })
		expect(none.find('[data-testid="cn-page-eyebrow"]').exists()).toBe(false)
		const hidden = mount(CnPageHeader, { props: { title: 'Mijn zaken', eyebrow: 'Dossiq', visuallyHidden: true }, global })
		expect(hidden.find('[data-testid="cn-page-eyebrow"]').exists()).toBe(false)
		expect(hidden.find('h1').text()).toBe('Mijn zaken')
	})

	it('translates the eyebrow', () => {
		const w = mount(CnPageHeader, {
			props: { title: 'Cases', eyebrow: 'Cases of your team', translate: (k) => (k === 'Cases of your team' ? 'Zaken van je team' : k) },
			global,
		})
		expect(w.find('[data-testid="cn-page-eyebrow"]').text()).toBe('Zaken van je team')
	})
})

describe('CnIndexPage eyebrow', () => {
	it('passes config.eyebrow to its header', () => {
		const w = mount(CnIndexPage, {
			props: { title: 'Mijn zaken', showTitle: true, eyebrow: 'Dossiq · Dienstverlening', objects: [], schema: { properties: {} } },
			global,
		})
		expect(w.findComponent(CnPageHeader).props('eyebrow')).toBe('Dossiq · Dienstverlening')
	})
})
