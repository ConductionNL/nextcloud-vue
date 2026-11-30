/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The stages widget draws a missed step: one the record skipped
 * (`missedWhenSkipped`), one its row marks missed (`missedField`), or one
 * whose deadline passed (`deadlineField`). Red, and the word "Missed" beside
 * it, so the colour is not the only signal.
 *
 * @spec openspec/changes/step-progress/specs/step-progress/spec.md#requirement-the-stages-widget-shows-a-missed-step
 */
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: jest.fn((path) => path) }))

import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import { nextTick, ref } from 'vue'
import CnStagesWidget from '../../src/components/CnStagesWidget/CnStagesWidget.vue'
import { invalidateEndpointSourceCache } from '../../src/composables/useEndpointSource.js'

async function flush() {
	for (let i = 0; i < 12; i++) {
		await new Promise((resolve) => setTimeout(resolve, 0))
		await nextTick()
	}
}

const BLUEPRINT = {
	statusTypes: [
		{ id: 'st-1', name: 'Termijn bewaken', order: 1, reachedAt: '2026-01-01' },
		{ id: 'st-2', name: 'Deponering', order: 2, reachedAt: '', notReceived: true },
		{ id: 'st-3', name: 'Te laat gesignaleerd', order: 3, reachedAt: '2026-11-09' },
		{ id: 'st-4', name: 'Signaal aan het OM', order: 4, reachedAt: '2026-11-20' },
		{ id: 'st-5', name: 'Afgesloten', order: 5, reachedAt: '', due: '2020-01-01' },
	],
}

function stagesEndpoint(extra = {}) {
	return {
		url: '/apps/dossiq/api/case-types/@object.caseType/blueprint?case=@objectId',
		path: 'statusTypes',
		labelField: 'name',
		orderField: 'order',
		dateField: 'reachedAt',
		...extra,
	}
}

function mountWidget(content) {
	const context = ref({ objectId: 'case-1', object: { id: 'case-1', caseType: 'ct-1', status: 'st-4' }, register: 'dossiq', schema: 'case' })
	return mount(CnStagesWidget, { props: { content }, global: { provide: { cnObjectContext: context } } })
}

function barStates(w) {
	return w.findAll('.cn-stages-widget__bar-step')
		.map((s) => s.classes().find((c) => c.startsWith('cn-stages-widget__bar-step--')).replace('cn-stages-widget__bar-step--', ''))
}

beforeAll(() => {
	Element.prototype.scrollIntoView = jest.fn()
})

beforeEach(() => {
	invalidateEndpointSourceCache()
	axios.get.mockImplementation((url) => (url.includes('blueprint') ? Promise.resolve({ data: BLUEPRINT }) : Promise.reject(new Error('unexpected GET ' + url))))
})

describe('CnStagesWidget — missed steps', () => {
	it('draws a skipped step as missed in the bars, with the word beside it', async () => {
		const w = mountWidget({ variant: 'bars', currentField: 'status', missedWhenSkipped: true, stagesEndpoint: stagesEndpoint() })
		await flush()
		expect(barStates(w)).toEqual(['done', 'missed', 'done', 'current', 'todo'])
		expect(w.find('[data-testid="cn-stages-widget-bar-st-2"] .cn-stages-widget__bar-date').text()).toBe('Missed')
	})

	it('keeps a skipped step done without the option', async () => {
		const w = mountWidget({ variant: 'bars', currentField: 'status', stagesEndpoint: stagesEndpoint() })
		await flush()
		expect(barStates(w)).toEqual(['done', 'done', 'done', 'current', 'todo'])
	})

	it('reads the missed flag and the deadline off the stage rows', async () => {
		const w = mountWidget({ variant: 'bars', currentField: 'status', stagesEndpoint: stagesEndpoint({ missedField: 'notReceived', deadlineField: 'due' }) })
		await flush()
		expect(barStates(w)).toEqual(['done', 'missed', 'done', 'current', 'missed'])
	})

	it('draws a missed step in the dot strip with a cross and the word', async () => {
		const w = mountWidget({ currentField: 'status', missedWhenSkipped: true, stagesEndpoint: stagesEndpoint() })
		await flush()
		const stages = w.findAll('.cn-timeline-stages__stage')
		expect(stages[1].classes()).toContain('cn-timeline-stages__stage--missed')
		expect(stages[1].find('.cn-timeline-stages__cross').exists()).toBe(true)
		expect(stages[1].find('[data-testid="cn-stages-widget-missed"]').text()).toBe('Missed')
		expect(stages[3].classes()).toContain('cn-timeline-stages__stage--current')
	})

	it('names a missed step in the list variant', async () => {
		const w = mountWidget({ variant: 'list', currentField: 'status', missedWhenSkipped: true, stagesEndpoint: stagesEndpoint() })
		await flush()
		const step = w.find('[data-testid="cn-stages-widget-list-st-2"]')
		expect(step.classes()).toContain('cn-stages-widget__list-step--missed')
		expect(step.find('.cn-stages-widget__list-note--missed').text()).toBe('Missed')
	})
})

describe('CnStagesWidget — missedWhenSkipped read from the response', () => {
	it('turns on where the response path holds true, and stays off where it does not', async () => {
		axios.get.mockImplementation(() => Promise.resolve({ data: { ...BLUEPRINT, caseType: { stepProgress: true } } }))
		const on = mountWidget({ variant: 'bars', currentField: 'status', missedWhenSkipped: 'caseType.stepProgress', stagesEndpoint: stagesEndpoint() })
		await flush()
		expect(barStates(on)[1]).toBe('missed')

		invalidateEndpointSourceCache()
		axios.get.mockImplementation(() => Promise.resolve({ data: { ...BLUEPRINT, caseType: { stepProgress: false } } }))
		const off = mountWidget({ variant: 'bars', currentField: 'status', missedWhenSkipped: 'caseType.stepProgress', stagesEndpoint: stagesEndpoint() })
		await flush()
		expect(barStates(off)[1]).toBe('done')
	})
})
