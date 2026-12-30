/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Page-kit PK4 (#3254): the Tasks, Week strip and Stacked bar forms speak of
 * pages and examples in the reader's words, not route names or raw values.
 */

import { shallowMount } from '@vue/test-utils'
import CnStackedBarWidgetForm from '@/components/CnStackedBarWidgetForm/CnStackedBarWidgetForm.vue'
import CnTasksWidgetForm from '@/components/CnTasksWidgetForm/CnTasksWidgetForm.vue'
import CnWeekStripWidgetForm from '@/components/CnWeekStripWidgetForm/CnWeekStripWidgetForm.vue'

jest.mock('@/utils/fetchSchemaProperties.js', () => ({ fetchSchemaProperties: jest.fn(async () => []), fetchSchemaPropertyDetails: jest.fn(async () => []) }))

describe('page-kit PK4 route wording (#3254)', () => {
	it.each([
		[CnTasksWidgetForm, ['TaskDetail', 'route', 'task id']],
		[CnWeekStripWidgetForm, ['page id']],
		[CnStackedBarWidgetForm, ['in_progress']],
	])('%#: shows no developer words', (component, words) => {
		const html = shallowMount(component, { propsData: {} }).html()
		for (const word of words) {
			expect(html).not.toContain(word)
		}
	})
})
