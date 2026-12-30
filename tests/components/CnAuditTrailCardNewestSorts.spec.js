/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * DqTask Historie reads newest first: 'Taak opgepakt' above 'Taak aangemaakt'.
 * A flow task's trail (a `source`) arrives oldest first, so `order: newest`
 * sorts it; left empty an object's trail keeps the server's order.
 *
 * @spec openspec/specs/audit-trail/spec.md#requirement-a-history-card-can-read-newest-first
 */
const { mount, flushPromises } = require('@vue/test-utils')
const CnAuditTrailCard = require('../../src/components/CnAuditTrailCard/CnAuditTrailCard.vue').default

const ENTRIES = [
	{ id: '1', action: 'create', creationDateTime: '2026-10-05T16:20:00' },
	{ id: '2', action: 'claim', creationDateTime: '2026-10-06T09:05:00' },
]

function mountCard(props) {
	global.fetch = jest.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ results: ENTRIES }) })
	return mount(CnAuditTrailCard, { propsData: { actionLabels: { create: 'Created', claim: 'Picked up' }, ...props } })
}

const actions = (w) => w.findAll('.cn-audit-card__action').map((node) => node.text())

describe('CnAuditTrailCard order', () => {
	it('reads a source trail newest first when told newest', async () => {
		const w = mountCard({ source: { kind: 'flow-task', id: 't-1' }, order: 'newest' })
		await flushPromises()
		expect(actions(w)).toEqual(['Picked up', 'Created'])
		w.unmount()
	})

	it('reads a source trail oldest first by default', async () => {
		const w = mountCard({ source: { kind: 'flow-task', id: 't-1' } })
		await flushPromises()
		expect(actions(w)).toEqual(['Created', 'Picked up'])
		w.unmount()
	})
})
