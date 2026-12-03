/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A secondary line can count what points at the row itself (`secondaryRefs`
 * alias with `self: true`) and keeps the column's `secondaryLabels` while it
 * reads references: board DqCaseTypes draws "Meegeleverd · Omgevingsvergunning
 * · 19 lopende zaken" under a case type.
 *
 * @spec openspec/changes/secondary-line-counts-on-the-row/specs/data-table/spec.md
 */
jest.mock('@nextcloud/router', () => ({ generateUrl: (p) => `/index.php${p}` }))
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }))

const { mount } = require('@vue/test-utils')
const axios = jest.requireMock('@nextcloud/axios').default
const CnDataTable = require('../../src/components/CnDataTable/CnDataTable.vue').default

const ROWS = [
	{ id: 't1', title: 'Omgevingsvergunning', subject: 'Omgevingsvergunning', '@self': { owner: '__system__' } },
	{ id: 't2', title: 'Eigen klacht', subject: 'Klacht', '@self': { owner: 'admin' } },
	{ id: 't3', title: 'Nieuw', subject: 'Nieuw', '@self': { owner: '__system__' } },
]

const COLUMN = {
	key: 'title',
	label: 'Case type',
	secondary: '{@self.owner} · {subject} · {own.openCases}',
	secondaryLabels: {
		'@self.owner': { __system__: 'Shipped', '*': 'Own case type' },
		'own.openCases': { 0: 'No open cases', 1: 'One open case', '*': '{n} open cases' },
	},
	secondaryRefs: {
		own: {
			self: true,
			counts: { openCases: { register: 'dossiq', schema: 'case', where: { caseType: '@self.id', isFinalStatus: false } } },
		},
	},
}

const COUNTS = { t1: 19, t2: 1, t3: 0 }

async function flush(wrapper) {
	for (let i = 0; i < 4; i++) {
		await new Promise((resolve) => setTimeout(resolve))
		await wrapper.vm.$nextTick()
	}
}

function mountTable(column = COLUMN) {
	return mount(CnDataTable, {
		propsData: { rows: ROWS, columns: [column], rowKey: 'id' },
		provide: { cnTranslate: (key) => ({ Shipped: 'Meegeleverd', '{n} open cases': '{n} lopende zaken', 'One open case': '1 lopende zaak' }[key] || key) },
		stubs: { CnCellRenderer: { props: ['value'], template: '<span class="cell">{{ value }}</span>' } },
	})
}

beforeEach(() => {
	axios.get.mockReset()
	axios.post.mockReset()
	axios.post.mockImplementation((url, body) => Promise.resolve({
		data: { results: body.counts.map((entry) => ({ count: COUNTS[entry.filter.caseType] })) },
	}))
	axios.get.mockImplementation(() => Promise.reject(new Error('no single read expected')))
})

describe('CnDataTable secondary line counting what points at the row', () => {
	it('names the owner and the count in words, in the host language', async () => {
		const w = mountTable()
		await flush(w)
		const lines = w.findAll('[data-testid="cn-cell-secondary"]').map((s) => s.text())
		expect(lines).toEqual([
			'Meegeleverd · Omgevingsvergunning · 19 lopende zaken',
			'Own case type · Klacht · 1 lopende zaak',
			'Meegeleverd · Nieuw · No open cases',
		])
	})

	it('counts every row in one batched request and never reads the row again', async () => {
		const w = mountTable()
		await flush(w)
		expect(axios.post).toHaveBeenCalledTimes(1)
		const [url, body] = axios.post.mock.calls[0]
		expect(url).toBe('/index.php/apps/openregister/api/objects/counts')
		expect(body.counts.map((entry) => entry.filter.caseType)).toEqual(['t1', 't2', 't3'])
		expect(body.counts[0]).toMatchObject({ register: 'dossiq', schema: 'case' })
		expect(axios.get).not.toHaveBeenCalled()
	})

	it('leaves the count out while it cannot be read, keeping the rest of the line', async () => {
		axios.post.mockImplementation(() => Promise.reject(new Error('down')))
		const w = mountTable()
		await flush(w)
		const lines = w.findAll('[data-testid="cn-cell-secondary"]').map((s) => s.text())
		expect(lines[0]).toBe('Meegeleverd · Omgevingsvergunning')
		expect(lines[1]).toBe('Own case type · Klacht')
	})
})
