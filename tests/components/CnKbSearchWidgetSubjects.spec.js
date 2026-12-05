/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnKbSearchWidget suggests on every subject of a record, merged one subject at
 * a time, and again when a subject changes.
 *
 * @spec openspec/changes/kb-suggest-on-subjects/specs/kb-search-suggestions/spec.md#requirement-suggestions-can-come-from-several-subjects
 * @spec openspec/changes/kb-suggest-on-subjects/specs/kb-search-suggestions/spec.md#requirement-suggestions-follow-the-records-subjects
 */
import { flushPromises, shallowMount } from '@vue/test-utils'
import { ref } from 'vue'
import CnKbSearchWidget from '../../src/components/CnKbSearchWidget/CnKbSearchWidget.vue'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (url) => url }))

const byText = {
	'Deregistration letter': [{ id: 'a1', title: 'Respond within four weeks' }, { id: 'a2', title: 'Undo a deregistration' }, { id: 'a4', title: 'Proof of activity' }],
	'Shield home address': [{ id: 'a3', title: 'Home address of a sole trader' }, { id: 'a2', title: 'Undo a deregistration' }],
}

/**
 * Mount on a record.
 *
 * @param {object} content The widget content.
 * @param {object} object The page record, in a ref.
 * @param {Function} search The provider search.
 * @return {object} The wrapper.
 */
function mount(content, object, search) {
	return shallowMount(CnKbSearchWidget, {
		propsData: { content },
		provide: {
			cnObjectContext: object,
			cnKbSearchProviders: { default: { search } },
			cnTranslate: (s) => (s === 'Found on the subjects of this conversation' ? 'Gevonden op de onderwerpen van dit gesprek' : s),
		},
	})
}

describe('CnKbSearchWidget suggestions on several subjects', () => {
	it('merges the matches one subject at a time, each article once', async () => {
		const search = jest.fn(async (text) => byText[text] || [])
		const ctx = ref({ objectId: 't-1', object: { subject: 'Deregistration letter', secondSubject: 'Shield home address' } })
		const w = mount({ suggestFrom: ['@object.subject', '@object.secondSubject'], suggestLimit: 4, suggestCaption: 'Found on the subjects of this conversation' }, ctx, search)
		await flushPromises()
		expect(search).toHaveBeenCalledTimes(2)
		const titles = w.findAll('.cn-kb-search-widget__suggestions a').map((a) => a.text())
		expect(titles).toEqual(['Respond within four weeks', 'Home address of a sole trader', 'Undo a deregistration', 'Proof of activity'])
		expect(w.find('.cn-kb-search-widget__caption').text()).toBe('Gevonden op de onderwerpen van dit gesprek')
	})

	it('searches only the subjects that have a text', async () => {
		const search = jest.fn(async (text) => byText[text] || [])
		const ctx = ref({ objectId: 't-1', object: { subject: 'Deregistration letter', secondSubject: '' } })
		mount({ suggestFrom: ['@object.subject', '@object.secondSubject'] }, ctx, search)
		await flushPromises()
		expect(search).toHaveBeenCalledTimes(1)
		expect(search).toHaveBeenCalledWith('Deregistration letter', expect.objectContaining({ limit: 2 }))
	})

	it('suggests again when a subject is filled in', async () => {
		const search = jest.fn(async (text) => byText[text] || [])
		const ctx = ref({ objectId: 't-1', object: { subject: '' } })
		const w = mount({ suggestFrom: ['@object.subject'] }, ctx, search)
		await flushPromises()
		expect(search).not.toHaveBeenCalled()
		ctx.value = { objectId: 't-1', object: { subject: 'Shield home address' } }
		await flushPromises()
		expect(search).toHaveBeenCalledWith('Shield home address', expect.anything())
		expect(w.findAll('.cn-kb-search-widget__suggestions a').map((a) => a.text())[0]).toBe('Home address of a sole trader')
	})
})
