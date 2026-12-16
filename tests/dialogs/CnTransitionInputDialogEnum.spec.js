/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * #1384 remainder: a transition input over a schema enum is picked from the
 * enum, labelled by `x-enum-labels` through the host translate; an optional
 * input left blank is not sent; CnObjectListWidget passes `content.formTitle`
 * to its form dialog.
 */
import { mount } from '@vue/test-utils'
import CnObjectListWidget from '../../src/components/CnObjectListWidget/CnObjectListWidget.vue'
import CnTransitionInputDialog from '../../src/dialogs/CnTransitionInputDialog.vue'
import { resolveInputFields } from '../../src/utils/transitionInputs.js'

const SCHEMA = {
	properties: {
		outcome: { type: 'string', title: 'Outcome', enum: ['granted', 'refused', ''], 'x-enum-labels': { granted: 'Granted', refused: 'Refused' } },
		channel: { type: 'string', title: 'Channel', enum: ['mail', 'phone'] },
		note: { type: 'string', title: 'Note' },
	},
}

const DUTCH = { Granted: 'Toegekend', Refused: 'Afgewezen' }

describe('transition input over a schema enum (#1384)', () => {
	it('resolves to a select with labelled, translated options', () => {
		const [outcome, channel] = resolveInputFields([{ field: 'outcome', required: true }, { field: 'channel' }], { schema: SCHEMA, translate: (k) => DUTCH[k] ?? k })
		expect(outcome.widget).toBe('select')
		expect(outcome.options).toEqual([{ value: 'granted', label: 'Toegekend' }, { value: 'refused', label: 'Afgewezen' }])
		expect(channel.widget).toBe('select')
		expect(channel.options).toEqual([{ value: 'mail', label: 'mail' }, { value: 'phone', label: 'phone' }])
	})

	it('the dialog draws the picker with the host translate', () => {
		const wrapper = mount(CnTransitionInputDialog, {
			propsData: { transition: { action: 'decide', label: 'Decide', inputs: [{ field: 'outcome', required: true }] }, schema: SCHEMA },
			global: {
				provide: { cnTranslate: (k) => DUTCH[k] ?? k },
				stubs: { NcSelect: { name: 'NcSelect', props: ['modelValue', 'options', 'label', 'inputLabel', 'clearable'], template: '<div />' } },
			},
		})
		const select = wrapper.findComponent({ name: 'NcSelect' })
		expect(select.exists()).toBe(true)
		expect(select.props('options').map((o) => o.label)).toEqual(['Toegekend', 'Afgewezen'])
	})
})

describe('blank optional inputs are not sent (#1384)', () => {
	it('leaves out an optional blank and keeps required and filled ones', async () => {
		const wrapper = mount(CnTransitionInputDialog, {
			propsData: { transition: { action: 'decide', label: 'Decide', inputs: [{ field: 'outcome', required: true }, { field: 'note' }, { field: 'channel' }] }, schema: SCHEMA },
		})
		await wrapper.setData({ values: { outcome: 'granted', note: '', channel: 'phone' } })
		wrapper.vm.onConfirm()
		expect(wrapper.emitted('confirm')[0][0]).toEqual({ outcome: 'granted', channel: 'phone' })
	})

	it('still sends an optional the person filled and then cleared', async () => {
		const wrapper = mount(CnTransitionInputDialog, {
			propsData: { transition: { action: 'decide', label: 'Decide', inputs: [{ field: 'outcome', required: true }, { field: 'note' }] }, schema: SCHEMA },
		})
		await wrapper.setData({ values: { outcome: 'granted', note: 'typed' } })
		await wrapper.setData({ values: { outcome: 'granted', note: '' } })
		wrapper.vm.onConfirm()
		expect(wrapper.emitted('confirm')[0][0]).toEqual({ outcome: 'granted', note: '' })
	})
})

describe('CnObjectListWidget formTitle (#1384)', () => {
	const title = (content, editingRow = null) => CnObjectListWidget.computed.formTitle.call({ content, editingRow })

	it('passes a string for both modes', () => {
		expect(title({ formTitle: 'New contact moment' })).toBe('New contact moment')
		expect(title({ formTitle: 'New contact moment' }, { id: 1 })).toBe('New contact moment')
	})

	it('picks create or edit from an object', () => {
		expect(title({ formTitle: { create: 'New note', edit: 'Edit note' } })).toBe('New note')
		expect(title({ formTitle: { create: 'New note', edit: 'Edit note' } }, { id: 1 })).toBe('Edit note')
	})

	it('is empty without one, so the dialog keeps its own title', () => {
		expect(title({})).toBe('')
		expect(title(null)).toBe('')
	})
})
