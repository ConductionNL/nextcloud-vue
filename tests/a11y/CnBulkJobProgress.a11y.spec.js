/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * Accessibility coverage for `CnBulkJobProgress`, the outcome panel every bulk
 * job renders in: the preview, and an outcome list whose rows link to their
 * records (index-bulk-edit-and-transitions task 2).
 *
 * @spec openspec/changes/index-bulk-edit-and-transitions/specs/index-page/spec.md#requirement-one-outcome-panel-renders-every-bulk-job
 */

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }))

const { flushPromises } = require('@vue/test-utils')
const { expectAccessible } = require('../../src/testing/a11y.js')
const { mountAttached } = require('./support/mountAttached.js')
const CnBulkJobProgress = require('../../src/components/CnBulkJobProgress/CnBulkJobProgress.vue').default

const JOB = { id: 7, state: 'completed', total: 40, processed: 40, counts: { applied: 38, skipped: 1, refused: 1, failed: 0 } }

describe('CnBulkJobProgress — accessibility', () => {
	let wrapper

	afterEach(() => {
		wrapper?.unmount()
	})

	it('has no WCAG 2.1 AA violations in the preview', async () => {
		wrapper = mountAttached(CnBulkJobProgress, { props: { job: { ...JOB, state: 'previewed', processed: 0 } } })
		await flushPromises()

		await expectAccessible(wrapper)
	})

	it('has no WCAG 2.1 AA violations with an open outcome list of linked rows', async () => {
		wrapper = mountAttached(CnBulkJobProgress, {
			props: { job: JOB, source: 'local', rows: [{ id: 1, label: 'Woonvisie', outcome: 'refused', reason: 'You may not write this publication' }], rowHref: () => '/apps/opencatalogi/publications/1' },
		})
		await flushPromises()
		await wrapper.get('[data-testid="bulk-job-count-refused"]').trigger('click')
		await flushPromises()

		await expectAccessible(wrapper)
	})
})
