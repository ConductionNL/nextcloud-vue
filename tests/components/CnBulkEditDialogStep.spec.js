/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnBulkEditDialog, Run a step: the lifecycle actions the selected rows
 * allow, each with how many allow it, run as one transition job.
 *
 * @spec openspec/changes/index-bulk-edit-and-transitions/specs/index-page/spec.md#requirement-the-selection-strip-runs-one-lifecycle-step-on-every-selected-row
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnBulkEditDialog from '../../src/components/CnBulkEditDialog/CnBulkEditDialog.vue'
import { unionOfAvailableActions } from '../../src/components/CnBulkEditDialog/bulkEdit.js'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: (p, params) => `/nc${p.replace('{id}', params && params.id)}` }))
jest.mock('@nextcloud/event-bus', () => ({ emit: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() }))

/** Twelve publications: ten published (withdraw allowed), two withdrawn already (publish allowed, withdraw absent). */
const ROWS = Array.from({ length: 12 }, (_, i) => `p-${i + 1}`)
const AVAILABLE = Object.fromEntries(ROWS.map((id, i) => [id, i < 10
	? [{ action: 'withdraw', to: 'withdrawn' }]
	: [{ action: 'publish', to: 'published' }, { action: 'archive', to: 'archived', blocked: true, description: 'Not before the term ends' }]]))

/**
 * Mount the step dialog over the twelve rows.
 *
 * @return {Promise<import('@vue/test-utils').VueWrapper>} The dialog.
 */
async function dialog() {
	const w = mount(CnBulkEditDialog, {
		props: { mode: 'step', register: 4, schemaRef: 21, selectedIds: ROWS },
		global: {
			stubs: {
				CnBulkJobProgress: { name: 'CnBulkJobProgress', props: ['job', 'rowHref'], template: '<div class="progress" />' },
				CnDialog: { name: 'CnDialog', props: ['name'], template: '<div class="dialog"><slot /><slot name="actions" /></div>' },
				NcCheckboxRadioSwitch: { props: ['modelValue', 'value', 'type'], emits: ['update:modelValue'], template: '<label class="radio"><slot /></label>' },
			},
		},
	})
	await flushPromises()
	return w
}

beforeEach(() => {
	axios.get.mockReset()
	axios.post.mockReset()
	axios.get.mockImplementation(async (url) => {
		const id = url.split('/objects/')[1].split('/')[0]
		return { data: { actions: AVAILABLE[id] } }
	})
	axios.post.mockResolvedValue({ data: { id: 3, state: 'previewed', total: 12, counts: { applied: 10, skipped: 2, refused: 0, failed: 0 } } })
})

describe('CnBulkEditDialog: Run a step', () => {
	it('offers the union of what the rows allow, with how many allow each', async () => {
		const w = await dialog()
		const steps = w.findAll('.radio').map((r) => r.text())

		expect(steps).toEqual(['Withdraw (10 of 12)', 'Publish (2 of 12)', 'Archive (0 of 12)'])
		expect(axios.get).toHaveBeenCalledTimes(12)
	})

	it('runs the chosen step as one transition job over the whole selection', async () => {
		const w = await dialog()
		await w.get('[data-testid="cn-bulk-edit-preview"]').trigger('click')
		await flushPromises()

		expect(axios.post).toHaveBeenCalledTimes(1)
		expect(axios.post).toHaveBeenCalledWith('/nc/apps/openregister/api/bulk-jobs', {
			action: 'openregister:transition',
			parameters: { action: 'withdraw' },
			selection: { ids: ROWS },
			register: 4,
			schema: 21,
		})
		expect(w.find('.progress').exists()).toBe(true)
	})

	it('says so when no row allows any step', async () => {
		axios.get.mockResolvedValue({ data: { actions: [] } })
		const w = await dialog()

		expect(w.find('[data-testid="cn-bulk-edit-no-steps"]').exists()).toBe(true)
		expect(w.get('[data-testid="cn-bulk-edit-preview"]').attributes('disabled')).toBeDefined()
	})

	it('a blocked action counts no row', () => {
		expect(unionOfAvailableActions([{ actions: [{ action: 'archive', blocked: true }] }])).toEqual([{ action: 'archive', label: 'Archive', count: 0 }])
	})
})
