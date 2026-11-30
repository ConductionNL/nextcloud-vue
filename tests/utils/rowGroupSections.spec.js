/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * rowGroupSections and CnDataTable `rowGroups`: a table's rows in sections
 * by one field, each opened by a head named from the record that describes it.
 */

jest.mock('@nextcloud/router', () => ({
	generateUrl: (p) => `/index.php${p}`,
}))
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(), post: jest.fn() },
}))

const { mount } = require('@vue/test-utils')
const axios = jest.requireMock('@nextcloud/axios').default
const { rowGroupSections } = require('../../src/utils/rowGroupSections.js')
const CnDataTable = require('../../src/components/CnDataTable/CnDataTable.vue').default

const packages = [
	{ id: 'registration', title: 'Registration', summary: 'First registrations.', version: '1.2.0' },
	{ id: 'changes', title: 'Changes', summary: 'Changes and removals.', version: '1.1.0' },
]
const rows = [
	{ id: 'a', title: 'Change address', package: 'changes' },
	{ id: 'b', title: 'Own type', package: '' },
	{ id: 'c', title: 'Register sole trader', package: 'registration' },
	{ id: 'd', title: 'Remove', package: 'changes' },
	{ id: 'e', title: 'Unknown package type', package: 'other' },
]
const config = { field: 'package', descriptionField: 'summary', metaTemplate: '{count} types · version {version}', ungroupedTitle: 'Own case types' }

beforeEach(() => {
	axios.get.mockReset()
})

describe('rowGroupSections', () => {
	it('orders the sections by the describing records, unknown groups next, empty last', () => {
		const out = rowGroupSections({ rows, rowKey: 'id', config, records: packages, fill: (template, record) => template.replace('{count}', record.count).replace('{version}', record.version ?? '') })

		expect(out.rows.map((row) => row.id)).toEqual(['c', 'a', 'd', 'e', 'b'])
		expect(Object.keys(out.heads)).toEqual(['c', 'a', 'e', 'b'])
		expect(out.heads.c).toMatchObject({ key: 'registration', title: 'Registration', description: 'First registrations.', meta: '1 types · version 1.2.0', count: 1 })
		expect(out.heads.a).toMatchObject({ title: 'Changes', count: 2 })
		expect(out.heads.e).toMatchObject({ title: 'other', description: '' })
		expect(out.heads.b).toMatchObject({ title: 'Own case types' })
	})

	it('leaves the rows alone without a field', () => {
		expect(rowGroupSections({ rows, config: {} })).toEqual({ rows, heads: {} })
	})
})

describe('CnDataTable rowGroups', () => {
	it('reads the group records once and draws a head before each section', async () => {
		axios.get.mockResolvedValue({ data: { results: packages } })
		const wrapper = mount(CnDataTable, {
			propsData: {
				rows,
				columns: [{ key: 'title', label: 'Case type' }],
				rowGroups: { ...config, source: { url: '/apps/dossiq/api/packages' } },
			},
		})
		await new Promise((resolve) => setTimeout(resolve))
		await wrapper.vm.$nextTick()

		expect(axios.get).toHaveBeenCalledWith('/index.php/apps/dossiq/api/packages')
		const heads = wrapper.findAll('[data-testid="cn-table-group"]')
		expect(heads).toHaveLength(4)
		expect(heads.at(0).text()).toContain('Registration')
		expect(heads.at(0).find('[data-testid="cn-table-group-description"]').text()).toBe('First registrations.')
		expect(heads.at(0).find('[data-testid="cn-table-group-meta"]').text()).toBe('1 types · version 1.2.0')
		expect(wrapper.findAll('[data-testid="cn-object-row"]').at(0).attributes('data-testid-row-id')).toBe('c')
	})

	it('keeps the raw group value as the head when the source fails', async () => {
		axios.get.mockRejectedValue(new Error('403'))
		const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
		const wrapper = mount(CnDataTable, {
			propsData: { rows, columns: [{ key: 'title', label: 'Case type' }], rowGroups: { ...config, source: { url: '/apps/dossiq/api/packages' } } },
		})
		await new Promise((resolve) => setTimeout(resolve))
		await wrapper.vm.$nextTick()

		expect(wrapper.findAll('[data-testid="cn-table-group"]').at(0).text()).toContain('changes')
		warn.mockRestore()
	})

	it('draws no heads without rowGroups', () => {
		const wrapper = mount(CnDataTable, { propsData: { rows, columns: [{ key: 'title', label: 'Case type' }] } })
		expect(wrapper.findAll('[data-testid="cn-table-group"]')).toHaveLength(0)
	})
})
