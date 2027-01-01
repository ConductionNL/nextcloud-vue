/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnCellRenderer's `format: { style: 'pill' }` and `format: { style: 'basisPoints' }`
 * (nextcloud-vue#3785): a value as a mapped, coloured pill, and a value in basis
 * points as a percentage in the reader's locale.
 *
 * @spec openspec/changes/pill-and-basis-point-formatters/specs/cell-pill-and-basis-point-formats/spec.md#requirement-a-column-or-field-can-show-a-pill-or-a-basis-point-percentage
 */

import { mount } from '@vue/test-utils'

let mockLocale = 'nl-NL'

jest.mock('@nextcloud/l10n', () => {
	const actual = jest.requireActual('@nextcloud/l10n')
	return { ...actual, getCanonicalLocale: () => mockLocale, getLanguage: () => mockLocale.slice(0, 2) }
})

const CnCellRenderer = require('../../src/components/CnCellRenderer/CnCellRenderer.vue').default

/**
 * Mount the renderer.
 *
 * @param {object} propsData The props.
 * @param {object} [provide] The provide map.
 * @return {object} The wrapper.
 */
function render(propsData, provide) {
	return mount(CnCellRenderer, { propsData, ...(provide !== undefined ? { provide } : {}) })
}

const VALUES = {
	preferred: { label: 'Preferred supplier', variant: 'success' },
	blocked: { label: 'Blocked', variant: 'error' },
	watch: 'warning',
}

describe('CnCellRenderer — format pill', () => {
	it('shows a mapped value as a pill with the mapped label and variant', () => {
		const wrapper = render({ value: 'preferred', property: { type: 'string' }, format: { style: 'pill', values: VALUES } })
		const pill = wrapper.findComponent({ name: 'CnStatusBadge' })

		expect(pill.exists()).toBe(true)
		expect(pill.props('label')).toBe('Preferred supplier')
		expect(pill.props('variant')).toBe('success')
	})

	it('translates the mapped label through the host', () => {
		const wrapper = render(
			{ value: 'blocked', property: { type: 'string' }, format: { style: 'pill', values: VALUES } },
			{ cnTranslate: (key) => (key === 'Blocked' ? 'Geblokkeerd' : key) },
		)

		expect(wrapper.findComponent({ name: 'CnStatusBadge' }).props('label')).toBe('Geblokkeerd')
	})

	it('keeps the value as label for an entry that only names a variant', () => {
		const pill = render({ value: 'watch', property: { type: 'string' }, format: { style: 'pill', values: VALUES } })
			.findComponent({ name: 'CnStatusBadge' })

		expect(pill.props('label')).toBe('watch')
		expect(pill.props('variant')).toBe('warning')
	})

	it('shows an unmapped value as a neutral pill with the value itself', () => {
		const pill = render({ value: 'new', property: { type: 'string' }, format: { style: 'pill', values: VALUES } })
			.findComponent({ name: 'CnStatusBadge' })

		expect(pill.props('label')).toBe('new')
		expect(pill.props('variant')).toBe('default')
	})

	it('renders nothing for an empty value', () => {
		const wrapper = render({ value: null, property: { type: 'string' }, format: { style: 'pill', values: VALUES } })

		expect(wrapper.findComponent({ name: 'CnStatusBadge' }).exists()).toBe(false)
		expect(wrapper.text()).toBe('')
	})
})

describe('CnCellRenderer — format basisPoints', () => {
	afterEach(() => {
		mockLocale = 'nl-NL'
	})

	it('renders 1250 as 12,5% for a Dutch reader', () => {
		const wrapper = render({ value: 1250, property: { type: 'integer' }, format: { style: 'basisPoints' } })

		expect(wrapper.text()).toBe('12,5%')
	})

	it('renders 1250 as 12.5% for an English reader', () => {
		mockLocale = 'en-US'
		const wrapper = render({ value: 1250, property: { type: 'integer' }, format: { style: 'basisPoints' } })

		expect(wrapper.text()).toBe('12.5%')
	})

	it('shows whole percentages without fraction digits and fixes them with decimals', () => {
		expect(render({ value: 1200, property: { type: 'integer' }, format: { style: 'basisPoints' } }).text()).toBe('12%')
		expect(render({ value: 1200, property: { type: 'integer' }, format: { style: 'basisPoints', decimals: 1 } }).text()).toBe('12,0%')
		expect(render({ value: 1234, property: { type: 'integer' }, format: { style: 'basisPoints' } }).text()).toBe('12,34%')
	})

	it('renders a missing value as an empty cell', () => {
		expect(render({ value: null, property: { type: 'integer' }, format: { style: 'basisPoints' } }).text()).toBe('')
		expect(render({ value: undefined, property: { type: 'integer' }, format: { style: 'basisPoints' } }).text()).toBe('')
	})
})
