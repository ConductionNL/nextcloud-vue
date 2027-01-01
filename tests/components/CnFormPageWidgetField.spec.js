/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A form page `widget` field: a component the app registered, mounted with
 * the live answers, whose value is sent unless the field says `payload: false`.
 */
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn() },
}))

import axios from '@nextcloud/axios'
import { flush, mountForm } from '../support/formPageHarness.js'

const Placements = {
	name: 'Placements',
	props: ['value', 'answers', 'field', 'disabled'],
	emits: ['update:modelValue'],
	template: '<div class="placements-stub" :data-doc="answers.doc"><button class="placements-set" @click="$emit(\'update:modelValue\', [{ page: 1 }])" /></div>',
}

const DOC = { key: 'doc', label: 'Document', type: 'string' }

/**
 * Mount a form that posts to an endpoint, with the widget registered.
 *
 * @param {Array<object>} fields The form fields.
 * @param {object} registry Extra registry entries.
 * @return {object} The wrapper.
 */
function mountWidget(fields, registry = { Placements }) {
	return mountForm({ fields, submitHandler: '', submitEndpoint: '/api/sign', customComponents: registry })
}

describe('CnFormPage widget field', () => {
	beforeEach(() => {
		axios.post.mockReset()
		axios.post.mockResolvedValue({ data: {} })
	})

	it('mounts the registered component with the field, its value and the live answers', async () => {
		const w = mountWidget([DOC, { key: 'placements', type: 'widget', component: 'Placements' }])
		const widget = w.findComponent(Placements)
		expect(widget.exists()).toBe(true)
		expect(widget.props('field').key).toBe('placements')
		expect(widget.props('disabled')).toBe(false)
		w.vm.updateField('doc', 'contract.pdf')
		await flush()
		expect(w.find('.placements-stub').attributes('data-doc')).toBe('contract.pdf')
	})

	it('accepts a registry entry that carries the component under `component`', () => {
		const w = mountWidget([{ key: 'placements', type: 'widget', component: 'Placements' }], { Placements: { kind: 'widget', component: Placements } })
		expect(w.findComponent(Placements).exists()).toBe(true)
	})

	it('sends the value the widget emitted under the field key', async () => {
		const w = mountWidget([DOC, { key: 'placements', type: 'widget', component: 'Placements' }])
		await w.find('.placements-set').trigger('click')
		expect(w.vm.formData.placements).toEqual([{ page: 1 }])
		await w.vm.submit()
		await flush()
		expect(axios.post).toHaveBeenCalledTimes(1)
		expect(axios.post.mock.calls[0][1].placements).toEqual([{ page: 1 }])
	})

	it('leaves a `payload: false` widget out of what submit sends', async () => {
		const w = mountWidget([DOC, { key: 'bulk', type: 'widget', component: 'Placements', payload: false }])
		await w.find('.placements-set').trigger('click')
		await w.vm.submit()
		await flush()
		expect(axios.post).toHaveBeenCalledTimes(1)
		expect(axios.post.mock.calls[0][1]).not.toHaveProperty('bulk')
	})

	it('holds submit while a required widget field has no value', async () => {
		const w = mountWidget([{ key: 'placements', type: 'widget', component: 'Placements', validation: { required: true } }])
		await w.vm.submit()
		await flush()
		expect(axios.post).not.toHaveBeenCalled()
		expect(w.vm.fieldErrors.placements).toBeTruthy()
	})

	it('renders nothing for an unregistered component, warns once and keeps the form working', async () => {
		const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
		const w = mountWidget([DOC, { key: 'ghost', type: 'widget', component: 'NotRegistered' }])
		await flush()
		expect(w.find('[data-testid="cn-form-page-widget-field"]').exists()).toBe(false)
		expect(w.findAll('input.nc-textfield-stub')).toHaveLength(1)
		const calls = warn.mock.calls.filter((c) => String(c[0]).includes('NotRegistered'))
		expect(calls).toHaveLength(1)
		w.vm.updateField('doc', 'a.pdf')
		await w.vm.submit()
		await flush()
		expect(axios.post).toHaveBeenCalledTimes(1)
		warn.mockRestore()
	})
})
