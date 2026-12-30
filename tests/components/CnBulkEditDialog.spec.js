/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnBulkEditDialog, Change a field: one value on every selected row, as one
 * previewed OpenRegister job.
 *
 * @spec openspec/specs/index-page/spec.md#requirement-the-selection-strip-changes-one-field-on-every-selected-row
 * @spec openspec/specs/index-page/spec.md#requirement-a-bulk-act-is-previewed-and-committed-as-one-openregister-job
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnBulkEditDialog from '../../src/components/CnBulkEditDialog/CnBulkEditDialog.vue'
import { resetBulkActionCache } from '../../src/composables/useBulkJob.js'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: (p, params) => `/nc${p.replace('{id}', params && params.id)}` }))
jest.mock('@nextcloud/event-bus', () => ({ emit: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() }))

const SCHEMA = {
	id: 21,
	properties: {
		title: { type: 'string', title: 'Title' },
		theme: { type: 'string', title: 'Theme', enum: ['wonen', 'werk'] },
		owner: { type: 'string', title: 'Owner' },
		identifier: { type: 'string', title: 'Identifier', readOnly: true },
	},
}

const Progress = {
	name: 'CnBulkJobProgress',
	props: ['job', 'rowHref'],
	emits: ['update:job', 'finished'],
	template: '<div class="progress" :data-state="job.state" />',
}

const PREVIEWED = { id: 9, state: 'previewed', total: 3, processed: 0, counts: { applied: 3, skipped: 0, refused: 0, failed: 0 } }

/**
 * Mount the dialog over three selected rows.
 *
 * @param {object} [props] More props.
 * @return {Promise<import('@vue/test-utils').VueWrapper>} The dialog.
 */
async function dialog(props = {}) {
	const w = mount(CnBulkEditDialog, {
		props: { mode: 'field', fields: ['theme', 'owner', 'missing', 'identifier'], schema: SCHEMA, register: 'publications', selectedIds: ['a', 'b', 'c'], ...props },
		global: {
			stubs: {
				CnBulkJobProgress: Progress,
				CnDialog: { name: 'CnDialog', props: ['name'], template: '<div class="dialog" :data-name="name"><slot /><slot name="actions" /></div>' },
			},
		},
	})
	await flushPromises()
	return w
}

beforeEach(() => {
	axios.get.mockReset()
	axios.post.mockReset()
	resetBulkActionCache()
	axios.get.mockImplementation(async (url) => ({ data: { id: url.includes('/registers/') ? 4 : 21 } }))
	axios.post.mockResolvedValue({ data: PREVIEWED })
})

describe('CnBulkEditDialog: Change a field', () => {
	it('offers only the declared fields the schema has and lets a user write', async () => {
		const w = await dialog()
		const offered = w.findAll('[data-testid="cn-bulk-edit-field"] option').map((o) => o.attributes('value'))

		expect(offered).toEqual(['theme', 'owner'])
	})

	it('offers nothing undeclared, even when the schema has it', async () => {
		const w = await dialog({ fields: ['owner'] })
		const offered = w.findAll('[data-testid="cn-bulk-edit-field"] option').map((o) => o.attributes('value'))

		expect(offered).toEqual(['owner'])
		expect(offered).not.toContain('title')
	})

	it('renders an enum property with the form select over its values', async () => {
		const w = await dialog()

		expect(w.vm.rendered.kind).toBe('enum')
		expect(w.vm.rendered.props.options.map((o) => o.value)).toEqual(['wonen', 'werk'])
	})

	it('sends nothing for an untouched empty value', async () => {
		const w = await dialog()

		expect(w.get('[data-testid="cn-bulk-edit-preview"]').attributes('disabled')).toBeDefined()
		await w.vm.preview()
		expect(axios.post).not.toHaveBeenCalled()
	})

	it('previews one set-properties job for the selection, with ids resolved', async () => {
		const w = await dialog()
		w.vm.rendered.listeners['update:modelValue']({ value: 'wonen', label: 'wonen' })
		await w.vm.$nextTick()
		await w.get('[data-testid="cn-bulk-edit-preview"]').trigger('click')
		await flushPromises()

		expect(axios.post).toHaveBeenCalledTimes(1)
		expect(axios.post).toHaveBeenCalledWith('/nc/apps/openregister/api/bulk-jobs', {
			action: 'openregister:set-properties',
			parameters: { properties: { theme: 'wonen' } },
			selection: { ids: ['a', 'b', 'c'] },
			register: 4,
			schema: 21,
		})
		expect(w.find('.progress').attributes('data-state')).toBe('previewed')
	})

	it('writes nothing until the preview is applied: closing after the preview commits nothing', async () => {
		const w = await dialog()
		w.vm.rendered.listeners['update:modelValue']({ value: 'wonen' })
		await w.get('[data-testid="cn-bulk-edit-preview"]').trigger('click')
		await flushPromises()
		await w.get('[data-testid="cn-bulk-edit-cancel"]').trigger('click')

		expect(w.emitted('close')).toHaveLength(1)
		expect(axios.post.mock.calls.map((c) => c[0])).not.toContain('/nc/apps/openregister/api/bulk-jobs/9/commit')
	})

	it('hands a job that still writes to the page when it closes, and only such a job', async () => {
		const w = await dialog()
		w.vm.rendered.listeners['update:modelValue']({ value: 'wonen' })
		await w.get('[data-testid="cn-bulk-edit-preview"]').trigger('click')
		await flushPromises()
		await w.get('[data-testid="cn-bulk-edit-cancel"]').trigger('click')
		expect(w.emitted('running')).toBeUndefined()

		const running = { ...PREVIEWED, state: 'running', processed: 1 }
		w.findComponent({ name: 'CnBulkJobProgress' }).vm.$emit('update:job', running)
		await w.vm.$nextTick()
		await w.get('[data-testid="cn-bulk-edit-cancel"]').trigger('click')
		expect(w.emitted('running')).toEqual([[running]])

		w.findComponent({ name: 'CnBulkJobProgress' }).vm.$emit('update:job', { ...running, state: 'completed' })
		await w.vm.$nextTick()
		await w.get('[data-testid="cn-bulk-edit-cancel"]').trigger('click')
		expect(w.emitted('running')).toHaveLength(1)
		expect(w.emitted('close')).toHaveLength(3)
	})

	it('sends null when the user chose to clear the field', async () => {
		const w = await dialog()
		w.vm.clear = true
		await w.vm.$nextTick()
		await w.get('[data-testid="cn-bulk-edit-preview"]').trigger('click')
		await flushPromises()

		expect(axios.post.mock.calls[0][1].parameters).toEqual({ properties: { theme: null } })
	})

	it('sends the page query when every matching row was chosen', async () => {
		const w = await dialog({ query: { _search: 'park', theme: 'werk' }, total: 260 })
		expect(w.get('[data-testid="cn-bulk-edit-scope"]').text()).toBe('All 260 matching items')
		w.vm.rendered.listeners['update:modelValue']({ value: 'wonen' })
		await w.get('[data-testid="cn-bulk-edit-preview"]').trigger('click')
		await flushPromises()

		expect(axios.post.mock.calls[0][1].selection).toEqual({ query: { _search: 'park', theme: 'werk' } })
	})

	it('shows the ceiling and the count when the instance refuses the size', async () => {
		axios.post.mockRejectedValue({ response: { status: 422, data: { error: 'too many', reason: 'ceiling', details: { ceiling: 1000, count: 4000 } } } })
		const w = await dialog({ query: {}, total: 4000 })
		w.vm.rendered.listeners['update:modelValue']({ value: 'wonen' })
		await w.get('[data-testid="cn-bulk-edit-preview"]').trigger('click')
		await flushPromises()

		const refusal = w.get('[data-testid="cn-bulk-edit-refusal"]').text()
		expect(refusal).toContain('1000')
		expect(refusal).toContain('4000')
		expect(w.find('.progress').exists()).toBe(false)
	})
})
