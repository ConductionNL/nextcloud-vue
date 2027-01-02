/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnTimelineWidget related rows: `hostField` matches a field of the host
 * record instead of its id, and `via` reaches the rows through an
 * intermediate schema.
 *
 * @spec openspec/changes/timeline-related-host-field-via/specs/timeline-widget/spec.md
 */
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({
	generateUrl: jest.fn((path) => `/index.php${path}`),
}))

const axios = require('@nextcloud/axios').default
const { mount, flushPromises } = require('@vue/test-utils')
const CnTimelineWidget = require('../../src/components/CnTimelineWidget/CnTimelineWidget.vue').default

const learner = { id: 'l1', learnerId: 'u42', '@self': { created: '2026-09-01T09:00:00Z' } }
const row = (id, created) => ({ '@self': { id, created }, title: id })
const labels = (w) => w.findAll('.cn-timeline-widget__label').map((x) => x.text())

/**
 * Mount the widget on a host record.
 *
 * @param {Array<object>} related The related entries.
 * @return {object} The wrapper.
 */
function mountWith(related) {
	return mount(CnTimelineWidget, {
		props: { register: 'r', schema: 'learner', objectId: 'l1', object: learner, content: { related } },
	})
}

const callsTo = (suffix) => axios.get.mock.calls.filter((c) => c[0].endsWith(suffix))

describe('CnTimelineWidget related hostField and via', () => {
	beforeEach(() => axios.get.mockReset())

	it('matches the host record field named by hostField, not its id', async () => {
		axios.get.mockResolvedValue({ data: { results: [row('a', '2026-09-02T00:00:00Z')] } })
		const w = mountWith([{ schema: 'note', field: 'learner', hostField: 'learnerId', label: 'Note' }])
		await flushPromises()
		expect(callsTo('/objects/r/note')[0][1]).toEqual({ params: { learner: 'u42', _limit: 50 } })
		expect(labels(w)).toContain('Note')
	})

	it('reads the via rows first, then the rows linked to them', async () => {
		axios.get.mockImplementation((url, opts) => {
			if (url.endsWith('/objects/r/request')) {
				return Promise.resolve({ data: { results: [{ id: 'q1' }, { id: 'q2' }] } })
			}
			if (url.endsWith('/objects/r/deliberation')) {
				return Promise.resolve({ data: { results: [row(`d-${opts.params.request}`, '2026-09-03T00:00:00Z')] } })
			}
			return Promise.reject(new Error('unexpected ' + url))
		})
		const w = mountWith([{ schema: 'deliberation', field: 'request', label: 'Deliberation', via: { schema: 'request', field: 'learner', hostField: 'learnerId' } }])
		await flushPromises()
		expect(callsTo('/objects/r/request')[0][1].params).toEqual({ learner: 'u42', _limit: 50 })
		expect(callsTo('/objects/r/deliberation').map((c) => c[1].params.request)).toEqual(['q1', 'q2'])
		expect(labels(w).filter((l) => l === 'Deliberation')).toHaveLength(2)
	})

	it('behaves as before without hostField or via', async () => {
		axios.get.mockResolvedValue({ data: { results: [] } })
		mountWith([{ schema: 'payment', field: 'booking', label: 'Payment' }])
		await flushPromises()
		expect(callsTo('/objects/r/payment')[0][1]).toEqual({ params: { booking: 'l1', _limit: 50 } })
	})

	it('adds no rows when the via read fails or finds nothing, and the rest of the timeline shows', async () => {
		axios.get.mockRejectedValue(new Error('500'))
		const failing = mount(CnTimelineWidget, {
			props: { register: 'r', schema: 'learner', objectId: 'l1', object: learner, content: { fields: [{ field: '@self.created', label: 'Created' }], related: [{ schema: 'deliberation', field: 'request', label: 'Deliberation', via: { schema: 'request', field: 'learner', hostField: 'learnerId' } }] } },
		})
		await flushPromises()
		expect(labels(failing)).toEqual(['Created'])
		axios.get.mockReset()
		axios.get.mockResolvedValue({ data: { results: [] } })
		const empty = mountWith([{ schema: 'deliberation', field: 'request', label: 'Deliberation', via: { schema: 'request', field: 'learner', hostField: 'learnerId' } }])
		await flushPromises()
		expect(labels(empty)).not.toContain('Deliberation')
		expect(callsTo('/objects/r/deliberation')).toHaveLength(0)
	})
})
