/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A "what now" checklist item can name record fields and what the stage's
 * `source` endpoint answers: board DqTender reads "5 inschrijvingen ontvangen
 * voor de sluiting op 13 okt" and "2 van de 3 beoordelaars hebben hun scores
 * ingevuld", counts the tender case does not hold. A candidate whose value is
 * missing gives way to the next; an item none of whose candidates fills is
 * left out.
 *
 * @spec openspec/specs/next-step-checklist-tokens/spec.md#requirement-a-what-now-checklist-item-can-name-record-fields-and-counts
 * @spec openspec/specs/next-step-checklist-tokens/spec.md#requirement-a-what-now-stage-can-read-its-counts-from-an-endpoint
 */
import { emit } from '@nextcloud/event-bus'
import { flushPromises, mount, shallowMount } from '@vue/test-utils'
import CnDetailPage from '../../src/components/CnDetailPage/CnDetailPage.vue'
import CnNextStepWidget from '../../src/components/CnNextStepCard/CnNextStepWidget.vue'
import { nextStepSourceOf, resolveNextStep } from '../../src/utils/detailActionModel.js'
import { fillTemplate } from '../../src/utils/fillTemplate.js'

jest.mock('../../src/utils/cnFetch.js', () => {
	const actual = jest.requireActual('../../src/utils/cnFetch.js')
	return { ...actual, cnFetchJson: async () => null }
})

const mockFetchEndpointSource = jest.fn()
jest.mock('../../src/composables/useEndpointSource.js', () => {
	const actual = jest.requireActual('../../src/composables/useEndpointSource.js')
	return { ...actual, fetchEndpointSource: (...args) => mockFetchEndpointSource(...args) }
})

const SOURCE = { url: '/apps/dossiq/api/cases/@objectId/scoring/matrix' }

const STAGES = {
	beoordeling: {
		title: 'Wat nu? Stap 5: beoordeling',
		source: SOURCE,
		checklist: [
			{
				label: ['{@source.submissions} inschrijvingen ontvangen voor de sluiting op {closesAt|date}', '{@source.submissions} inschrijvingen ontvangen', 'De inschrijvingen zijn ontvangen'],
				doneWhen: { field: '@source.submissions', op: 'gt', value: 0 },
			},
			{ label: 'Uitsluitingsgronden en geschiktheid gecontroleerd', done: true },
			{ label: ['{@source.evaluators} van de {@source.expectedEvaluators} beoordelaars hebben hun scores ingevuld', 'De beoordelaars hebben hun scores ingevuld'] },
			{ label: ['{@source.lateBids} te late inschrijvingen gemarkeerd'] },
		],
	},
}

const ANSWER = { submissions: 5, evaluators: 2, expectedEvaluators: 3 }

describe('the plural token format', () => {
	it('writes the number with the noun that agrees with it', () => {
		expect(fillTemplate('{n|plural:inschrijving:inschrijvingen} ontvangen', { n: 1 })).toBe('1 inschrijving ontvangen')
		expect(fillTemplate('{n|plural:inschrijving:inschrijvingen} ontvangen', { n: 5 })).toBe('5 inschrijvingen ontvangen')
		expect(fillTemplate('{n|plural:inschrijving:inschrijvingen} ontvangen', { n: 0 })).toBe('0 inschrijvingen ontvangen')
	})

	it('leaves the template empty without a number or a noun', () => {
		expect(fillTemplate('{n|plural:bid:bids}', { n: 'many' })).toBe('')
		expect(fillTemplate('{n|plural:bid:bids}', {})).toBe('')
		expect(fillTemplate('{n|plural}', { n: 2 })).toBe('')
	})
})

describe('next-step checklist tokens', () => {
	beforeEach(() => {
		mockFetchEndpointSource.mockReset()
	})

	it('keeps a label and its candidates for the host to fill', () => {
		const card = resolveNextStep({ stages: STAGES }, { status: 'beoordeling' })
		expect(card.items[0].label).toEqual(STAGES.beoordeling.checklist[0].label)
		expect(card.items[1].label).toBe('Uitsluitingsgronden en geschiktheid gecontroleerd')
	})

	it('reads doneWhen over the source answer', () => {
		expect(resolveNextStep({ stages: STAGES }, { status: 'beoordeling', '@source': ANSWER }).items[0].done).toBe(true)
		expect(resolveNextStep({ stages: STAGES }, { status: 'beoordeling', '@source': { submissions: 0 } }).items[0].done).toBe(false)
	})

	it('finds the stage source, else the card source', () => {
		expect(nextStepSourceOf({ stages: STAGES }, { status: 'beoordeling' })).toBe(SOURCE)
		expect(nextStepSourceOf({ source: { url: '/x' }, stages: { a: { checklist: [{ label: 'x' }] } } }, { status: 'a' })).toEqual({ url: '/x' })
		expect(nextStepSourceOf({ stages: { a: { checklist: [{ label: 'x' }] } } }, { status: 'a' })).toBe(null)
		expect(nextStepSourceOf({ stages: STAGES }, { status: 'other' })).toBe(null)
	})

	it('fills the labels from the record and the source in the widget', async () => {
		mockFetchEndpointSource.mockResolvedValue(ANSWER)
		const w = mount(CnNextStepWidget, { props: { content: { stages: STAGES }, objectData: { id: 'case-1', status: 'beoordeling', closesAt: '2026-10-13' } } })
		await flushPromises()
		expect(mockFetchEndpointSource).toHaveBeenCalledWith(SOURCE, expect.objectContaining({ objectId: 'case-1' }), { force: true })
		const labels = w.findAll('.cn-next-step-card__label').map((node) => node.text())
		expect(labels[0]).toMatch(/^5 inschrijvingen ontvangen voor de sluiting op \S/)
		expect(labels[2]).toBe('2 van de 3 beoordelaars hebben hun scores ingevuld')
		expect(labels).toHaveLength(3)
	})

	it('falls back to the plain label while the source is unknown or failed', async () => {
		mockFetchEndpointSource.mockRejectedValue(new Error('403'))
		const w = mount(CnNextStepWidget, { props: { content: { stages: STAGES }, objectData: { id: 'case-1', status: 'beoordeling' } } })
		await flushPromises()
		const labels = w.findAll('.cn-next-step-card__label').map((node) => node.text())
		expect(labels).toEqual(['De inschrijvingen zijn ontvangen', 'Uitsluitingsgronden en geschiktheid gecontroleerd', 'De beoordelaars hebben hun scores ingevuld'])
	})

	it('reads the source again in the widget on a page refresh', async () => {
		mockFetchEndpointSource.mockResolvedValueOnce({ submissions: 0 }).mockResolvedValueOnce(ANSWER)
		const w = mount(CnNextStepWidget, { props: { content: { stages: STAGES }, objectData: { id: 'case-1', status: 'beoordeling' } } })
		await flushPromises()
		expect(w.vm.step.items[0].done).toBe(false)

		const work = []
		emit('cn:page:refresh', { waitUntil: (p) => work.push(p) })
		await flushPromises()
		expect(mockFetchEndpointSource).toHaveBeenCalledTimes(2)
		expect(work.length).toBeGreaterThan(0)
		expect(w.vm.step.items[0].done).toBe(true)
		w.unmount()
	})

	it('reads the source again on the detail page on a page refresh, while the record is unchanged', async () => {
		mockFetchEndpointSource.mockResolvedValueOnce({ submissions: 0 }).mockResolvedValueOnce(ANSWER)
		const w = shallowMount(CnDetailPage, detailPageOptions())
		await flushPromises()
		expect(w.vm.nextStepCard.items[0].done).toBe(false)
		const reads = mockFetchEndpointSource.mock.calls.length

		emit('cn:page:refresh', {})
		await flushPromises()
		expect(mockFetchEndpointSource.mock.calls.length).toBe(reads + 1)
		expect(w.vm.nextStepCard.items[0].done).toBe(true)
		w.unmount()
	})

	it('fills the labels on the detail page after translating them', async () => {
		mockFetchEndpointSource.mockResolvedValue(ANSWER)
		const w = shallowMount(CnDetailPage, {
			props: {
				title: 'Case',
				register: 'dossiq',
				schema: 'case',
				objectId: 'case-1',
				objectStore: {
					objects: { 'dossiq-case': { 'case-1': { id: 'case-1', statusStage: 'beoordeling' } } },
					schemas: {},
					objectTypeRegistry: {},
					registerObjectType: jest.fn(),
					fetchObject: jest.fn(async () => null),
					fetchSchema: jest.fn(async () => null),
				},
				widgets: [{ id: 'facts', type: 'facts' }],
				layout: [{ id: '0', widgetId: 'facts', gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 2 }],
				stageField: 'statusStage',
				nextStep: { stages: STAGES },
			},
			global: {
				provide: { cnTranslate: (text) => ({ '{@source.submissions} inschrijvingen ontvangen': '{@source.submissions} bids received' }[text] || text) },
				mocks: { t: (_a, s) => s, $route: { params: {}, query: {}, name: 'case' }, $router: { push: jest.fn(), replace: jest.fn() } },
			},
		})
		await flushPromises()
		const items = w.vm.nextStepCard.items
		expect(items[0]).toEqual(expect.objectContaining({ label: '5 bids received', done: true }))
		expect(items[2].label).toBe('2 van de 3 beoordelaars hebben hun scores ingevuld')
		expect(items).toHaveLength(3)
	})
})

/**
 * A detail page on a tender case in evaluation, with the STAGES card.
 *
 * @return {object} The mount options.
 */
function detailPageOptions() {
	return {
		props: {
			title: 'Case',
			register: 'dossiq',
			schema: 'case',
			objectId: 'case-1',
			objectStore: {
				objects: { 'dossiq-case': { 'case-1': { id: 'case-1', statusStage: 'beoordeling' } } },
				schemas: {},
				objectTypeRegistry: {},
				registerObjectType: jest.fn(),
				fetchObject: jest.fn(async () => null),
				fetchSchema: jest.fn(async () => null),
			},
			widgets: [{ id: 'facts', type: 'facts' }],
			layout: [{ id: '0', widgetId: 'facts', gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 2 }],
			stageField: 'statusStage',
			nextStep: { stages: STAGES },
		},
		global: {
			mocks: { t: (_a, s) => s, $route: { params: {}, query: {}, name: 'case' }, $router: { push: jest.fn(), replace: jest.fn() } },
		},
	}
}
