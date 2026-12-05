/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * Board DqSupervisionPlan: a header action that ends the description line as
 * a link, a year page filter that offers the coming year too, and a record
 * list row with its bar between its name and its figure.
 *
 * @spec openspec/changes/supervision-plan-board-gaps/specs/supervision-plan-board-gaps/spec.md
 */

import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import CnDashboardPage from '../../src/components/CnDashboardPage/CnDashboardPage.vue'
import CnRecordListWidget from '../../src/components/CnRecordListWidget/CnRecordListWidget.vue'
import { generatedPageFilterDefault, generatedPageFilterOptions, yearOptions } from '../../src/utils/periodOptions.js'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateUrl: jest.fn((p) => `/nc/index.php${p}`),
	getRootUrl: jest.fn(() => '/nc'),
	generateOcsUrl: jest.fn((p) => `/nc/ocs/v2.php${p}`),
	imagePath: jest.fn((app, file) => `/nc/${app}/img/${file}`),
}))

const NcButtonStub = { props: ['href', 'target', 'variant', 'disabled'], emits: ['click'], template: '<component :is="href ? \'a\' : \'button\'" :href="href" :target="target" v-bind="$attrs" @click="$emit(\'click\', $event)"><slot /></component>' }

async function flush() {
	for (let i = 0; i < 6; i++) {
		await new Promise((resolve) => setTimeout(resolve, 0))
		await nextTick()
	}
}

describe('A header action can end the description line as a link', () => {
	it('draws a placement description action on the line, not among the header buttons', () => {
		const wrapper = mount(CnDashboardPage, {
			propsData: {
				title: 'Toezichtplan 2026',
				description: 'Jaarplan voor toezicht',
				headerActions: [
					{ id: 'download', label: 'Downloaden', href: '/apps/x/download' },
					{ id: 'settings', label: 'Categorieën en capaciteit instellen', href: '/settings/admin/x', placement: 'description' },
				],
			},
			global: { stubs: { CnDashboardGrid: true, CnBuildiqEditButton: true, NcButton: NcButtonStub } },
		})
		const line = wrapper.find('[data-testid="cn-dashboard-page-subtitle"]')
		expect(line.text()).toContain('Jaarplan voor toezicht')
		const onLine = line.find('[data-testid="cn-action-settings"]')
		expect(onLine.exists()).toBe(true)
		expect(onLine.attributes('href')).toBe('/nc/index.php/settings/admin/x')
		const header = wrapper.find('[data-testid="cn-dashboard-page-header-actions"]')
		expect(header.find('[data-testid="cn-action-download"]').exists()).toBe(true)
		expect(header.find('[data-testid="cn-action-settings"]').exists()).toBe(false)
	})

	it('keeps the plain description paragraph without such an action', () => {
		const wrapper = mount(CnDashboardPage, {
			propsData: { title: 'T', description: 'Line', headerActions: [{ id: 'a', label: 'A', href: '/a' }] },
			global: { stubs: { CnDashboardGrid: true, CnBuildiqEditButton: true, NcButton: NcButtonStub } },
		})
		expect(wrapper.find('[data-testid="cn-dashboard-page-description-actions"]').exists()).toBe(false)
		expect(wrapper.find('p[data-testid="cn-dashboard-page-subtitle"]').text()).toBe('Line')
	})
})

describe('A year page filter can offer the coming years', () => {
	const today = new Date(2026, 11, 5)

	it('offers the coming year above the current one and still starts on the current year', () => {
		expect(yearOptions(3, today, 1).map((o) => o.value)).toEqual(['2027', '2026', '2025', '2024'])
		expect(generatedPageFilterOptions({ type: 'year', count: 2, ahead: 1 }, today).map((o) => o.value)).toEqual(['2027', '2026', '2025'])
		expect(generatedPageFilterDefault({ type: 'year', ahead: 1 }, today)).toBe('2026')
		expect(generatedPageFilterDefault({ type: 'quarter' }, today)).toBe('2026-Q4')
		expect(generatedPageFilterDefault({ type: 'select' }, today)).toBeNull()
	})

	it('seeds the workspace with the current year on the page', () => {
		const wrapper = mount(CnDashboardPage, {
			propsData: { title: 'T', pageFilters: [{ key: 'year', type: 'year', ahead: 1, placement: 'description' }] },
			global: { stubs: { CnDashboardGrid: true, CnBuildiqEditButton: true } },
		})
		expect(wrapper.vm.workspaceContext.year).toBe(String(new Date().getFullYear()))
	})
})

describe('A record list row can draw its bar between its title and its figure', () => {
	const CATEGORIES = [
		{ id: 'h', name: 'Horeca', completed: 15, planned: 40, note: '3 geannuleerd' },
		{ id: 'b', name: 'Bouw', completed: 22, planned: 60, note: '4 geannuleerd' },
	]

	beforeEach(() => {
		axios.get.mockReset()
		axios.get.mockResolvedValue({ data: { results: CATEGORIES, total: 2 } })
	})

	function mountList(bar) {
		return mount(CnRecordListWidget, {
			props: { content: { register: 'r', schema: 's', presentation: 'rows', title: '{name}', meta: '{note}', trailing: '{completed} van {planned}', bar } },
			global: { stubs: { NcLoadingIcon: true } },
		})
	}

	it('puts the bar and the meta line in a middle column with placement middle', async () => {
		const w = mountList({ valueField: 'completed', maxField: 'planned', placement: 'middle' })
		await flush()
		const rows = w.findAll('.cn-record-list__row')
		expect(rows).toHaveLength(2)
		const middle = rows[0].find('[data-testid="cn-record-list-middle"]')
		expect(middle.exists()).toBe(true)
		expect(middle.find('[data-testid="cn-record-list-bar"] .cn-record-list__bar-fill').attributes('style')).toContain('width: 37.5%')
		expect(middle.find('.cn-record-list__meta').text()).toBe('3 geannuleerd')
		expect(rows[0].find('.cn-record-list__main .cn-record-list__meta').exists()).toBe(false)
		expect(w.findAll('[data-testid="cn-record-list-bar"]')).toHaveLength(2)
	})

	it('keeps the bar under the row without a placement', async () => {
		const w = mountList({ valueField: 'completed', maxField: 'planned' })
		await flush()
		expect(w.find('[data-testid="cn-record-list-middle"]').exists()).toBe(false)
		expect(w.findAll('.cn-record-list__main .cn-record-list__meta')).toHaveLength(2)
		expect(w.findAll('[data-testid="cn-record-list-bar"]')).toHaveLength(2)
	})
})
