/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnFieldListWidget, a table column with `format: 'currency'`.
 *
 * Guarded: pipelinq PqPriceList "Prijzen op deze lijst" reads a price as
 * money ("€ 95,00") in the list's currency, which sits on the record, not on
 * each entry; a literal `currency` wins; an empty amount stays empty.
 */
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), patch: jest.fn(), post: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: (url) => `/index.php${url}` }))

import { mount } from '@vue/test-utils'

const CnFieldListWidget = require('../../src/components/CnFieldListWidget/CnFieldListWidget.vue').default

const money = (text) => text.replace(/\s/g, ' ')

function mountWith(columns, objectData) {
	return mount(CnFieldListWidget, {
		propsData: {
			objectData,
			register: 'pipelinq',
			schema: 'priceList',
			objectId: 'pl-1',
			content: { field: 'entries', variant: 'table', readOnly: true, columns },
		},
		mocks: { t: (app, s) => s },
	})
}

describe('CnFieldListWidget currency column', () => {
	it('reads a price in the record\'s currency', () => {
		const w = mountWith(
			[{ header: 'Product', path: 'product', strong: true }, { header: 'Price', path: 'unitPrice', format: 'currency', currencyField: 'currency' }],
			{ id: 'pl-1', currency: 'EUR', entries: [{ product: 'Licentie', unitPrice: 95 }, { product: 'Pas', unitPrice: 10.5 }] },
		)
		const cells = w.findAll('tbody tr').map((row) => money(row.findAll('td')[1].text()))
		expect(cells[0]).toMatch(/€.?95[.,]00/)
		expect(cells[1]).toMatch(/€.?10[.,]50/)
	})

	it('takes a literal currency and leaves an empty amount empty', () => {
		const w = mountWith(
			[{ header: 'Product', path: 'product' }, { header: 'Price', path: 'unitPrice', format: 'currency', currency: 'USD' }],
			{ id: 'pl-1', currency: 'EUR', entries: [{ product: 'A', unitPrice: 12 }, { product: 'B', unitPrice: null }] },
		)
		const cells = w.findAll('tbody tr').map((row) => money(row.findAll('td')[1].text()))
		expect(cells[0]).toMatch(/(US)?\$.?12[.,]00/)
		expect(cells[1]).not.toMatch(/\d/)
	})
})
