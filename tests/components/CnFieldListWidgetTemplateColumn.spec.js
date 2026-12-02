/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnFieldListWidget: a table column written from a template, falling back to
 * a shorter template when a token has no value (organisation-page-template).
 */
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(), patch: jest.fn(), post: jest.fn() },
}))

jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateUrl: (url) => `/index.php${url}`,
}))

import { mount } from '@vue/test-utils'

const CnFieldListWidget = require('../../src/components/CnFieldListWidget/CnFieldListWidget.vue').default

const company = {
	id: 'c-1',
	establishments: [
		{ identifier: '990000733101', name: 'Groenwerk', address: { street: 'Polderweg', houseNumber: '5', postcode: '8021PD', place: 'Zwolle' }, main: true },
		{ identifier: '990000733102', name: 'Depot', address: { place: 'Kampen' }, main: false },
	],
}

const content = {
	field: 'establishments',
	readOnly: true,
	variant: 'table',
	columns: [
		{ path: 'identifier', header: 'Number', code: true },
		{ header: 'Visiting address', template: ['{address.street} {address.houseNumber}, {address.postcode} {address.place}', '{address.place}'] },
		{ path: 'main', header: 'Kind', map: { true: 'Main establishment', false: 'Branch' } },
	],
}

/**
 * Mount the widget over the company.
 *
 * @return {object} The wrapper.
 */
function mountTable() {
	return mount(CnFieldListWidget, {
		props: { content, objectData: company, objectId: 'c-1', register: 'crm', schema: 'company' },
		global: { provide: { cnTranslate: (key) => key } },
	})
}

describe('CnFieldListWidget template column', () => {
	it('draws a column without a path from its template, and the first template that fills wins', () => {
		const w = mountTable()
		const rows = w.findAll('[data-testid="cn-field-list-table"] tbody tr')
		expect(rows.length).toBe(2)
		const cells = rows.map((row) => row.findAll('td').map((cell) => cell.text()))
		expect(cells[0]).toEqual(['990000733101', 'Polderweg 5, 8021PD Zwolle', 'Main establishment'])
		expect(cells[1]).toEqual(['990000733102', 'Kampen', 'Branch'])
	})

	it('heads the template column like any other', () => {
		const w = mountTable()
		expect(w.findAll('th').map((cell) => cell.text())).toEqual(expect.arrayContaining(['Number', 'Visiting address', 'Kind']))
	})
})
