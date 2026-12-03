/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The empty agenda names its window in words: one day ahead is today and
 * tomorrow, never "the next 1 days".
 *
 * @spec openspec/changes/agenda-empty-one-day-text/specs/calendar-widget/spec.md
 */
import { mount } from '@vue/test-utils'
import CnCalendarWidget from '@/components/CnCalendarWidget/CnCalendarWidget.vue'

/**
 * Mount an agenda that finds no events.
 *
 * @param {number} daysAhead The look-ahead.
 * @return {Promise<string>} The empty-state text.
 */
async function emptyText(daysAhead) {
	const dataSource = { fetchEvents: jest.fn().mockResolvedValue({ events: [], failures: [] }) }
	const wrapper = mount(CnCalendarWidget, { propsData: { content: { daysAhead }, dataSource } })
	await wrapper.vm.$nextTick()
	await Promise.resolve()
	await wrapper.vm.$nextTick()
	return wrapper.find('.cn-calendar-widget__state').text()
}

describe('CnCalendarWidget empty agenda text', () => {
	it('says today for a look-ahead of 0', async () => {
		expect(await emptyText(0)).toContain('No events today')
	})

	it('says today or tomorrow for a look-ahead of 1', async () => {
		const text = await emptyText(1)
		expect(text).toContain('No events today or tomorrow')
		expect(text).not.toContain('1 days')
	})

	it('counts the days for a longer look-ahead', async () => {
		expect(await emptyText(7)).toContain('No events in the next 7 days')
	})
})
