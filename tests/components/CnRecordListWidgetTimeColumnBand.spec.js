/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Board vaartveld/LqToday "Mijn lessen vandaag": each lesson leads with its
 * hour and then its time, in columns of their own, and the teacher's next
 * lesson sits on a tinted band.
 *
 * @spec openspec/changes/record-list-time-column-and-band/specs/record-list-time-column-and-band/spec.md#requirement-a-record-list-row-can-lead-with-a-second-column
 * @spec openspec/changes/record-list-time-column-and-band/specs/record-list-time-column-and-band/spec.md#requirement-a-record-list-row-can-stand-on-a-tinted-band
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnRecordListWidget from '../../src/components/CnRecordListWidget/CnRecordListWidget.vue'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (path) => path }))

const LESSONS = [
	{ id: 'l1', hour: '1', time: '08:30 - 09:20', title: 'Nederlands · H4b', next: false },
	{ id: 'l4', hour: '4', time: '11:20 - 12:10', title: 'Nederlands · V4c', next: true },
	{ id: 'l5', hour: '5', time: '', title: 'Nederlands · H4a', next: false },
]

/**
 * @param {object} content The content.
 * @return {Promise<import('@vue/test-utils').VueWrapper>} The list.
 */
async function mountList(content) {
	axios.get.mockResolvedValue({ data: { lessons: LESSONS } })
	const w = mount(CnRecordListWidget, {
		props: { content: { endpointSource: { url: '/apps/learniq/api/today/lessons', responsePath: 'lessons' }, title: '{title}', leading: '{hour}', ...content } },
		global: { stubs: { NcLoadingIcon: true, CnIcon: true } },
	})
	await flushPromises()
	return w
}

describe('CnRecordListWidget second leading column and band', () => {
	it('draws the time after the hour, before the title, and nothing where it is empty', async () => {
		const w = await mountList({ secondLeading: '{time}' })
		const rows = w.findAll('[data-testid="cn-record-list-item"]')
		expect(rows).toHaveLength(3)
		const order = [...rows[0].element.querySelectorAll('.cn-record-list__leading, .cn-record-list__second-leading, .cn-record-list__title')].map((e) => e.className.split(' ')[0])
		expect(order).toEqual(['cn-record-list__leading', 'cn-record-list__second-leading', 'cn-record-list__title'])
		expect(rows[0].find('[data-testid="cn-record-list-second-leading"]').text()).toBe('08:30 - 09:20')
		expect(rows[0].classes()).toContain('cn-record-list__item--lead-pair')
		expect(rows[2].find('[data-testid="cn-record-list-second-leading"]').exists()).toBe(false)
	})

	it('puts the rows where bandWhen holds on a band, and only those', async () => {
		const w = await mountList({ bandWhen: { field: 'next', op: 'eq', value: true } })
		const rows = w.findAll('[data-testid="cn-record-list-item"]')
		expect(rows.map((r) => r.classes().includes('cn-record-list__item--band'))).toEqual([false, true, false])
	})

	it('draws neither without the keys', async () => {
		const w = await mountList({})
		expect(w.find('[data-testid="cn-record-list-second-leading"]').exists()).toBe(false)
		expect(w.find('.cn-record-list__item--band').exists()).toBe(false)
		expect(w.find('.cn-record-list__item--lead-pair').exists()).toBe(false)
	})
})
