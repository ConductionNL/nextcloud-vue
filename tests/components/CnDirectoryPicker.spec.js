/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The user and group picker of a form page field.
 *
 * @spec openspec/changes/form-page-action-mode/specs/manifest-form-page-type/spec.md
 */

jest.mock('@/utils/userAutocomplete.js', () => ({
	__esModule: true,
	searchNextcloudUsers: jest.fn(),
	searchNextcloudGroups: jest.fn(),
}))

import { mount } from '@vue/test-utils'
import CnDirectoryPicker from '@/components/CnDirectoryPicker/CnDirectoryPicker.vue'
import { cnRenderFormField } from '@/composables/cnFormFieldRenderer.js'
import { searchNextcloudGroups, searchNextcloudUsers } from '@/utils/userAutocomplete.js'
import { validateManifest } from '@/utils/validateManifest.js'

const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0))

const NcSelectStub = {
	name: 'NcSelect',
	props: ['options', 'modelValue', 'multiple', 'inputLabel', 'labelOutside', 'clearable', 'loading'],
	template: '<div class="nc-select-stub" />',
}

function mountPicker(props) {
	return mount(CnDirectoryPicker, { props, global: { stubs: { NcSelect: NcSelectStub } } })
}

describe('CnDirectoryPicker', () => {
	beforeEach(() => {
		searchNextcloudUsers.mockReset().mockResolvedValue([{ id: 'ann', label: 'Ann' }, { id: 'bob', label: 'Bob' }])
		searchNextcloudGroups.mockReset().mockResolvedValue([{ id: 'staff', label: 'Staff' }])
	})

	it('loads users on mount and offers them as options', async () => {
		const wrapper = mountPicker({ kind: 'user' })
		await flushPromises()

		expect(searchNextcloudUsers).toHaveBeenCalledWith('')
		expect(wrapper.findComponent(NcSelectStub).props('options')).toEqual([{ id: 'ann', label: 'Ann' }, { id: 'bob', label: 'Bob' }])
	})

	it('searches groups for a group picker', async () => {
		const wrapper = mountPicker({ kind: 'group' })
		await flushPromises()

		expect(searchNextcloudGroups).toHaveBeenCalled()
		expect(searchNextcloudUsers).not.toHaveBeenCalled()
		expect(wrapper.findComponent(NcSelectStub).props('options')).toEqual([{ id: 'staff', label: 'Staff' }])
	})

	it('sends the id of the picked user, not the option', async () => {
		const wrapper = mountPicker({ kind: 'user' })
		await flushPromises()

		wrapper.findComponent(NcSelectStub).vm.$emit('update:modelValue', { id: 'bob', label: 'Bob' })

		expect(wrapper.emitted('update:modelValue')).toEqual([['bob']])
	})

	it('sends null when the pick is cleared', async () => {
		const wrapper = mountPicker({ kind: 'user' })
		await flushPromises()

		wrapper.findComponent(NcSelectStub).vm.$emit('update:modelValue', null)

		expect(wrapper.emitted('update:modelValue')).toEqual([[null]])
	})

	it('sends a list of ids when more than one can be picked', async () => {
		const wrapper = mountPicker({ kind: 'user', multiple: true, modelValue: ['ann'] })
		await flushPromises()

		wrapper.findComponent(NcSelectStub).vm.$emit('update:modelValue', [{ id: 'ann', label: 'Ann' }, { id: 'bob', label: 'Bob' }])

		expect(wrapper.emitted('update:modelValue')).toEqual([[['ann', 'bob']]])
	})

	it('shows an id that no search returned, so a stored value is not lost', async () => {
		const wrapper = mountPicker({ kind: 'user', modelValue: 'zed' })
		await flushPromises()

		expect(wrapper.findComponent(NcSelectStub).props('modelValue')).toEqual({ id: 'zed', label: 'zed' })
	})

	it('searches again after a pause in typing', async () => {
		const wrapper = mountPicker({ kind: 'user', debounce: 1 })
		await flushPromises()
		searchNextcloudUsers.mockClear()

		wrapper.findComponent(NcSelectStub).vm.$emit('search', 'bo')
		await new Promise((resolve) => setTimeout(resolve, 20))

		expect(searchNextcloudUsers).toHaveBeenCalledTimes(1)
		expect(searchNextcloudUsers).toHaveBeenCalledWith('bo')
	})

	it('keeps the answer to the newest search when an older one arrives later', async () => {
		let answerOld
		searchNextcloudUsers.mockReset()
			.mockImplementationOnce(() => new Promise((resolve) => { answerOld = resolve }))
			.mockResolvedValueOnce([{ id: 'bob', label: 'Bob' }])
		const wrapper = mountPicker({ kind: 'user' })
		await wrapper.vm.search('bo')
		answerOld([{ id: 'ann', label: 'Ann' }])
		await flushPromises()

		expect(wrapper.vm.found).toEqual([{ id: 'bob', label: 'Bob' }])
		expect(wrapper.vm.loading).toBe(false)
	})

	it('offers no options and stops loading when a search fails', async () => {
		searchNextcloudUsers.mockReset().mockRejectedValue(new Error('down'))
		const wrapper = mountPicker({ kind: 'user' })
		await flushPromises()

		expect(wrapper.vm.found).toEqual([])
		expect(wrapper.vm.loading).toBe(false)
		await expect(wrapper.vm.search('x')).resolves.toBeUndefined()
	})
})

describe('a user or group form field', () => {
	const t = (s) => s

	it('renders a user field as the picker with the stored id', () => {
		const out = cnRenderFormField({ field: { key: 'assignee', type: 'user', label: 'Assignee' }, value: 'ann', values: {}, onInput: () => {}, t })

		expect(out.kind).toBe('user')
		expect(out.tag).toBe(CnDirectoryPicker)
		expect(out.props).toMatchObject({ kind: 'user', multiple: false, modelValue: 'ann' })
	})

	it('renders a multiple group field with a list', () => {
		const out = cnRenderFormField({ field: { key: 'teams', type: 'group', label: 'Teams', multiple: true }, value: undefined, values: {}, onInput: () => {}, t })

		expect(out.kind).toBe('group')
		expect(out.props).toMatchObject({ kind: 'group', multiple: true, modelValue: [] })
	})

	it('passes the picked value to onInput', () => {
		const onInput = jest.fn()
		const out = cnRenderFormField({ field: { key: 'assignee', type: 'user', label: 'Assignee' }, value: null, values: {}, onInput, t })

		out.listeners['update:modelValue']('bob')

		expect(onInput).toHaveBeenCalledWith('bob')
	})

	it('is accepted in a form page manifest', () => {
		const manifest = {
			version: '1.5.0',
			menu: [{ id: 'f', label: 'Form', route: 'f', order: 10 }],
			pages: [{ id: 'f', route: '/f', type: 'form', title: 'Form', config: { submitEndpoint: '/apps/x/api/y', fields: [{ key: 'a', label: 'A', type: 'user' }, { key: 'g', label: 'G', type: 'group', multiple: true }] } }],
		}

		const out = validateManifest(manifest)

		expect(out.errors).toEqual([])
		expect(out.valid).toBe(true)
	})
})
