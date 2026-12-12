import axios from '@nextcloud/axios'
/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The Mijn leads card (board conduction/LpToday): the sum line beside the
 * footer link, the next step per lead and rows that open the lead in
 * another app.
 *
 * @spec openspec/changes/object-list-totals-next-step-links/specs/object-list/spec.md
 */
import { flushPromises, shallowMount } from '@vue/test-utils'
import CnObjectListWidget from '../../src/components/CnObjectListWidget/CnObjectListWidget.vue'
import { openRowTarget } from '../../src/utils/linkNavigation.js'

jest.mock('../../src/utils/linkNavigation.js', () => ({
	...jest.requireActual('../../src/utils/linkNavigation.js'),
	openRowTarget: jest.fn(() => true),
}))

const pipeline = { stages: [{ name: 'Offerte', probability: 50 }, { name: 'Intake', probability: 30 }] }
const leads = [
	{ id: 'l1', title: 'Decidiq', value: 24000, stage: 'Offerte', currency: 'EUR', pipeline },
	{ id: 'l2', title: 'Learniq', value: 18500, stage: 'Intake', currency: 'EUR', pipeline },
]
const nextStep = { register: 'pipelinq', schema: 'crmTask', foreignKey: 'leadId', filter: { status: 'open' }, titleField: 'subject', dateField: 'deadline' }

async function mountList(content, results = { lead: leads, crmTask: [] }) {
	axios.get = jest.fn((url, options) => {
		const schema = url.split('/').pop()
		const rows = results[schema] || []
		const limit = options && options.params ? options.params._limit : rows.length
		return Promise.resolve({ data: { results: rows.slice(0, limit), total: rows.length } })
	})
	const w = shallowMount(CnObjectListWidget, {
		propsData: {
			content: {
				register: 'pipelinq',
				schema: 'lead',
				columns: [{ key: 'title', label: 'Lead' }],
				...content,
			},
		},
		global: { provide: { cnTranslate: (key) => key }, stubs: { CnDataTable: true } },
	})
	await flushPromises()
	await flushPromises()
	return w
}

describe('CnObjectListWidget sum, next step and row link', () => {
	beforeEach(() => openRowTarget.mockClear())

	it('writes the sum and the weighted sum beside the footer link', async () => {
		const w = await mountList({
			footerSum: { text: 'Open: {sum} · gewogen {weighted}', field: 'value', currency: 'EUR', weight: { path: 'pipeline.stages', match: { name: 'stage' }, field: 'probability' } },
			footerLinks: [{ label: 'Alle leads', href: '/index.php/apps/pipelinq/leads' }],
		})
		const sum = w.find('[data-testid="cn-object-list-widget-sum"]')
		expect(sum.exists()).toBe(true)
		expect(sum.text()).toMatch(/^Open: .*42.?500 · gewogen .*17.?550$/)
		expect(w.find('[data-testid="cn-object-list-widget-links"]').classes()).toContain('cn-object-list-widget__links--with-sum')
		expect(w.findAll('[data-testid="cn-object-list-widget-link"]')).toHaveLength(1)
	})

	it('sums every row of the list, not only the page it shows', async () => {
		const w = await mountList({ limit: 1, footerSum: { field: 'value', currency: 'EUR' } })
		expect(w.vm.rows).toHaveLength(1)
		expect(w.find('[data-testid="cn-object-list-widget-sum"]').text()).toMatch(/42.?500/)
		const sumCall = axios.get.mock.calls.find(([, options]) => options.params._limit === 2)
		expect(sumCall).toBeTruthy()
	})

	it('shows no sum without footerSum', async () => {
		const w = await mountList({})
		expect(w.find('[data-testid="cn-object-list-widget-sum"]').exists()).toBe(false)
		expect(w.find('[data-testid="cn-object-list-widget-links"]').exists()).toBe(false)
	})

	it('reads the earliest open task of every lead in one request', async () => {
		const tasks = [
			{ id: 't1', leadId: 'l1', subject: 'Offerte versturen', deadline: '2026-12-15T17:00:00Z' },
			{ id: 't2', leadId: 'l1', subject: 'Later', deadline: '2026-12-30T17:00:00Z' },
		]
		const column = { key: 'next', label: 'Volgende stap', nextStep }
		const w = await mountList({ columns: [{ key: 'title', label: 'Lead' }, column] }, { lead: leads, crmTask: tasks })
		const taskCalls = axios.get.mock.calls.filter(([url]) => url.endsWith('/crmTask'))
		expect(taskCalls).toHaveLength(1)
		expect(taskCalls[0][1].params.leadId).toEqual(['l1', 'l2'])
		expect(taskCalls[0][1].params.status).toBe('open')
		expect(w.vm.nextStepOf(column, leads[0])).toMatch(/^Offerte versturen · /)
		expect(w.vm.nextStepOf(column, leads[1])).toBeNull()
	})

	it('opens a row in another app through rowLink', async () => {
		const w = await mountList({ rowLink: { app: 'pipelinq', path: '/leads/{id}' } })
		const event = { button: 0 }
		w.vm.onRowClick(leads[0], event)
		expect(openRowTarget).toHaveBeenCalledTimes(1)
		expect(openRowTarget.mock.calls[0][1]).toMatch(/\/apps\/pipelinq\/leads\/l1$/)
	})
})
