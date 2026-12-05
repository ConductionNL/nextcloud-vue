/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * CnChartWidget `dataSource.groupBy.flag`: a bar list marks the rows that
 * have records matching a second filter (cases over their deadline) with a
 * toned bar and the flagged count before the value.
 *
 * @spec openspec/changes/chart-bar-list-flag/specs/chart-bar-list-flag/spec.md
 */

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateUrl: jest.fn((p) => `/nc${p}`),
	generateOcsUrl: jest.fn((p) => `/ocs${p}`),
}))

/* Imports below the mocks they rely on. */
import axios from '@nextcloud/axios'
import { shallowMount } from '@vue/test-utils'
import CnChartWidget from '../../src/components/CnChartWidget/CnChartWidget.vue'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

function source(flag) {
	return {
		register: 'dossiq',
		schema: 'case',
		filter: { isFinalStatus: false },
		groupBy: { field: 'assignee', sort: 'desc', limit: 2, ...(flag ? { flag } : {}) },
	}
}

async function mount(flag) {
	const wrapper = shallowMount(CnChartWidget, { propsData: { type: 'bar-list', dataSource: source(flag) } })
	await flush()
	await wrapper.vm.$nextTick()
	return wrapper
}

describe('CnChartWidget — groupBy.flag', () => {
	beforeEach(() => {
		axios.get.mockReset()
		axios.get.mockImplementation((url, { params }) => Promise.resolve({
			data: {
				groups: params['filter[deadline][lt]']
					? [{ key: 'iris', value: 1 }, { key: 'gone', value: 3 }]
					: [{ key: 'yusuf', value: 9 }, { key: 'iris', value: 6 }, { key: 'noor', value: 2 }],
			},
		}))
	})

	it('reads a second count with the flag filter and flags the matching rows', async () => {
		const wrapper = await mount({ filter: { deadline: { lt: '2026-12-02' } }, label: '{n} over tijd' })
		expect(axios.get).toHaveBeenCalledTimes(2)
		const flagParams = axios.get.mock.calls.map((c) => c[1].params).find((p) => p['filter[deadline][lt]'])
		expect(flagParams).toMatchObject({ groupBy: 'assignee', metric: 'count', 'filter[isFinalStatus]': false })
		expect(flagParams.limit).toBeUndefined()
		expect(wrapper.vm.groupByData.flagged).toEqual([0, 1])
		const rows = wrapper.findAll('.cn-chart-widget__bar-row')
		expect(rows).toHaveLength(2)
		expect(rows.at(0).classes()).not.toContain('cn-chart-widget__bar-row--flagged')
		expect(rows.at(0).find('[data-testid="cn-chart-widget-bar-flag-count"]').exists()).toBe(false)
		expect(rows.at(1).classes()).toEqual(expect.arrayContaining(['cn-chart-widget__bar-row--flagged', 'cn-chart-widget__bar-row--flag-error']))
		const count = rows.at(1).find('[data-testid="cn-chart-widget-bar-flag-count"]')
		expect(count.text()).toBe('1')
		expect(count.attributes('title')).toBe('1 over tijd')
		expect(rows.at(1).find('.cn-chart-widget__bar-value').text().replace(/\s+/g, ' ')).toBe('1 6')
	})

	it('takes the warning tone', async () => {
		const wrapper = await mount({ filter: { deadline: { lt: 'x' } }, tone: 'warning' })
		expect(wrapper.findAll('.cn-chart-widget__bar-row').at(1).classes()).toContain('cn-chart-widget__bar-row--flag-warning')
	})

	it('draws rows unflagged when the flag read fails', async () => {
		axios.get.mockImplementation((url, { params }) => (params['filter[deadline][lt]']
			? Promise.reject(new Error('boom'))
			: Promise.resolve({ data: { groups: [{ key: 'yusuf', value: 9 }, { key: 'iris', value: 6 }] } })))
		const wrapper = await mount({ filter: { deadline: { lt: 'x' } } })
		expect(wrapper.findAll('.cn-chart-widget__bar-row')).toHaveLength(2)
		expect(wrapper.findAll('.cn-chart-widget__bar-row--flagged')).toHaveLength(0)
	})

	it('makes one read and flags nothing without flag', async () => {
		const wrapper = await mount(null)
		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(wrapper.findAll('.cn-chart-widget__bar-row--flagged')).toHaveLength(0)
	})
})
