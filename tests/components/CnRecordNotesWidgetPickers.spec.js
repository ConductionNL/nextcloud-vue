/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * record-notes pickers: selects above the text that each write their own
 * field as soon as a value is chosen (PqContactMoment: Onderwerp, Tweede onderwerp).
 *
 * @spec openspec/changes/record-notes-pickers/specs/record-notes-widget/spec.md#requirement-pickers-above-the-text-save-on-choice
 */
var mockPatch = jest.fn()

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { patch: (...args) => mockPatch(...args) },
}))

jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateUrl: (url) => `/index.php${url}`,
}))

import { flushPromises, mount } from '@vue/test-utils'
import CnRecordNotesWidget from '../../src/components/CnRecordNotesWidget/CnRecordNotesWidget.vue'

const RECORD = { id: 't-1', notes: '', category: 'uitschrijven', disposition_subject: '', '@self': { id: 't-1', register: 'pipelinq', schema: 'ticket' } }

const CONTENT = {
	field: 'notes',
	pickers: [
		{ field: 'category', label: 'Onderwerp', options: [{ value: 'uitschrijven', label: 'Deregistratie: brief ontvangen' }] },
		{ field: 'disposition_subject', label: 'Tweede onderwerp', placeholder: 'Kies', options: [{ value: 'afschermen-woonadres', label: 'Afschermen woonadres' }] },
	],
}

/**
 * @param {object} record The record.
 * @param {object} content The widget content.
 * @return {object} Wrapper.
 */
function mountNotes(record = RECORD, content = CONTENT) {
	return mount(CnRecordNotesWidget, {
		props: { objectData: record, content },
		global: { provide: { cnTranslate: (key) => key } },
	})
}

describe('CnRecordNotesWidget pickers', () => {
	beforeEach(() => {
		mockPatch.mockReset()
		mockPatch.mockResolvedValue({ data: {} })
	})

	it('draws one labelled select per picker, showing the record value', () => {
		const wrapper = mountNotes()
		const selects = wrapper.findAll('[data-testid="cn-record-notes-picker"]')
		expect(selects).toHaveLength(2)
		expect(wrapper.text()).toContain('Onderwerp')
		expect(wrapper.text()).toContain('Tweede onderwerp')
		expect(selects[0].element.value).toBe('uitschrijven')
		expect(selects[0].text()).toContain('Deregistratie: brief ontvangen')
		expect(selects[1].element.value).toBe('')
		expect(selects[1].text()).toContain('Kies')
	})

	it('patches only the picked field as soon as a value is chosen', async () => {
		const wrapper = mountNotes()
		const select = wrapper.findAll('[data-testid="cn-record-notes-picker"]')[1]
		await select.setValue('afschermen-woonadres')
		await flushPromises()
		expect(mockPatch).toHaveBeenCalledTimes(1)
		expect(mockPatch).toHaveBeenCalledWith('/index.php/apps/openregister/api/objects/pipelinq/ticket/t-1', { disposition_subject: 'afschermen-woonadres' })
		expect(wrapper.emitted('saved')[0][0].changes).toEqual({ disposition_subject: 'afschermen-woonadres' })
	})

	it('keeps a stored value that is not among the options', () => {
		const wrapper = mountNotes({ ...RECORD, category: 'other-topic' })
		const select = wrapper.findAll('[data-testid="cn-record-notes-picker"]')[0]
		expect(select.element.value).toBe('other-topic')
		expect(select.text()).toContain('other-topic')
	})

	it('draws no pickers without the setting', () => {
		const wrapper = mountNotes(RECORD, { field: 'notes' })
		expect(wrapper.find('[data-testid="cn-record-notes-pickers"]').exists()).toBe(false)
	})
})
