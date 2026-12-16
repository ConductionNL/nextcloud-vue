/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A history card names the order it reads in: DqTask's Historie card lists a
 * flow task's trail newest first ("Taak opgepakt" above "Taak aangemaakt"),
 * where a `source` trail otherwise reads oldest first. The widget hands
 * `content.order` to its card; anything but `newest` or `oldest` leaves the
 * card's own default.
 *
 * @spec openspec/specs/audit-trail/spec.md#requirement-a-history-card-can-read-newest-first
 */
import { shallowMount } from '@vue/test-utils'

const CnAuditTrailWidget = require('../../src/components/CnAuditTrailWidget/CnAuditTrailWidget.vue').default

function orderOf(content) {
	const w = shallowMount(CnAuditTrailWidget, {
		props: { content: { source: { kind: 'flow-task' }, ...content } },
		global: {
			provide: {
				cnTranslate: (text) => text,
				cnObjectContext: { value: { register: 'openregister', schema: 'task', objectId: 't-1', object: {} } },
			},
		},
	})
	return w.findComponent({ name: 'CnAuditTrailCard' }).props('order')
}

describe('CnAuditTrailWidget order', () => {
	it('hands newest or oldest to its card', () => {
		expect(orderOf({ order: 'newest' })).toBe('newest')
		expect(orderOf({ order: 'oldest' })).toBe('oldest')
	})

	it('leaves the card its own default for anything else', () => {
		expect(orderOf({})).toBe('')
		expect(orderOf({ order: 'sideways' })).toBe('')
	})
})
