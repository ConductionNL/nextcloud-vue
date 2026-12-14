/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The dots strip (the default variant) draws the day each passed and current
 * stage was reached under its label, as dossiq's case page asks (case-management
 * CM-07b): "Ontvangen" with its date, "In behandeling" with its date, and no
 * date under a stage still ahead. Before, only the bars variant drew `dateField`.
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
		{ id: 'st-new', name: 'Ontvangen', order: 1, reachedAt: '2026-01-15' },
		{ id: 'st-work', name: 'In behandeling', order: 2, reachedAt: '2026-02-01' },
		{ id: 'st-decide', name: 'Besluitvorming', order: 3, reachedAt: '' },
		{ id: 'st-done', name: 'Afgehandeld', order: 4, isFinal: true, reachedAt: '2026-03-01' },
	],
}

function mountWidget(dateField = 'reachedAt') {
	const content = {
		currentField: 'status',
		orientation: 'vertical',
		size: 'small',
		stagesEndpoint: { url: '/apps/dossiq/api/case-types/@object.caseType/blueprint', path: 'statusTypes', labelField: 'name', orderField: 'order', finalField: 'isFinal', dateField },
	}
	const context = ref({ objectId: 'case-1', object: { id: 'case-1', caseType: 'ct-1', status: 'st-work' }, register: 'dossiq', schema: 'case' })
	return mount(CnStagesWidget, { props: { content }, global: { provide: { cnObjectContext: context } } })
}

function dateOf(w, id) {
	const d = w.find(`[data-testid="cn-stages-widget-date-${id}"]`)
	return d.exists() ? d.text() : null
}

beforeAll(() => {
	Element.prototype.scrollIntoView = jest.fn()
})

beforeEach(() => {
	invalidateEndpointSourceCache()
	axios.get.mockImplementation((url) => (url.includes('blueprint') ? Promise.resolve({ data: BLUEPRINT }) : Promise.reject(new Error('unexpected GET ' + url))))
})

describe('CnStagesWidget dots: reached dates', () => {
	it('draws the date under passed and current stages, none under stages ahead', async () => {
		const w = mountWidget()
		await flush()
		expect(w.find('.cn-stages-widget__bars').exists()).toBe(false)
		expect(dateOf(w, 'st-new')).toBe('2026-01-15')
		expect(dateOf(w, 'st-work')).toBe('2026-02-01')
		expect(dateOf(w, 'st-decide')).toBeNull()
		expect(dateOf(w, 'st-done')).toBeNull()
	})

	it('draws no date line without a dateField', async () => {
		const w = mountWidget('')
		await flush()
		expect(w.findAll('.cn-stages-widget__stage-date')).toHaveLength(0)
	})
})
