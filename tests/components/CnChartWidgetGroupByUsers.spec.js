/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * CnChartWidget's categorical `dataSource.groupBy` with `users: true`: the
 * group keys are Nextcloud user ids (an assignee), drawn as display names.
 * A workload chart per employee drew `iris.brouwer` where the board draws
 * "Iris Brouwer".
 *
 * @spec openspec/changes/chart-groupby-user-names/specs/chart-groupby-user-names/spec.md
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
jest.mock('../../src/utils/userAutocomplete.js', () => ({
	__esModule: true,
	resolveNextcloudUser: jest.fn((uid) => Promise.resolve({ id: uid, label: ({ 'iris.brouwer': 'Iris Brouwer', 'yusuf.demir': 'Yusuf Demir' })[uid] || uid })),
}))

/* Imports below the mocks they rely on. */
import axios from '@nextcloud/axios'
import { shallowMount } from '@vue/test-utils'
import CnChartWidget from '../../src/components/CnChartWidget/CnChartWidget.vue'
import { resolveNextcloudUser } from '../../src/utils/userAutocomplete.js'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('CnChartWidget — dataSource.groupBy users', () => {
	beforeEach(() => {
		axios.get.mockReset()
		resolveNextcloudUser.mockClear()
		axios.get.mockResolvedValue({
			data: { groups: [{ key: 'yusuf.demir', value: 9 }, { key: 'iris.brouwer', value: 6 }, { key: 'gone.user', value: 2 }, { key: null, value: 1 }] },
		})
	})

	it('draws each user id as the person\'s display name, keeping an unknown id and the empty group', async () => {
		const wrapper = shallowMount(CnChartWidget, {
			propsData: { type: 'bar-list', dataSource: { register: 'dossiq', schema: 'case', groupBy: { field: 'assignee', sort: 'desc', users: true } } },
		})
		await flush()
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.groupByData.categories).toEqual(['Yusuf Demir', 'Iris Brouwer', 'gone.user', '—'])
		expect(wrapper.vm.groupByData.rawKeys).toEqual(['yusuf.demir', 'iris.brouwer', 'gone.user', ''])
		expect(resolveNextcloudUser).toHaveBeenCalledTimes(3)
	})

	it('leaves the keys alone without users', async () => {
		const wrapper = shallowMount(CnChartWidget, {
			propsData: { type: 'bar-list', dataSource: { register: 'dossiq', schema: 'case', groupBy: { field: 'assignee', sort: 'desc' } } },
		})
		await flush()
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.groupByData.categories).toEqual(['yusuf.demir', 'iris.brouwer', 'gone.user', '—'])
		expect(resolveNextcloudUser).not.toHaveBeenCalled()
	})
})
