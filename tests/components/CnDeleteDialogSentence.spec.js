/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The app sets the question the board look asks (`sentence`), so a removal
 * that destroys nothing does not say "permanently delete". Without the prop
 * the built-in question stays.
 *
 * @spec exclude library prop without an OpenSpec change (ConductionNL/nextcloud-vue#3950)
 */
import { mount } from '@vue/test-utils'
import CnDeleteDialog from '../../src/components/CnDeleteDialog/CnDeleteDialog.vue'

const board = { global: { provide: { cnLook: 'board' } } }
const sentenceOf = (wrapper) => wrapper.find('[data-testid="cn-delete-sentence"]')
const normalise = (text) => text.replace(/\s+/g, ' ').trim()

describe('CnDeleteDialog sentence', () => {
	it('asks the question the app sets, with the name in bold', () => {
		const w = mount(CnDeleteDialog, {
			...board,
			props: {
				item: { id: 'a1', title: 'Rondvraag' },
				sentence: 'Are you sure you want to remove {name} from the agenda?',
				irreversible: false,
			},
		})
		const sentence = sentenceOf(w)
		expect(sentence.find('strong').text()).toBe('Rondvraag')
		expect(normalise(sentence.text())).toBe('Are you sure you want to remove Rondvraag from the agenda?')
		expect(sentence.text()).not.toContain('permanently delete')
	})

	it('asks the permanent-delete question without the prop and does not repeat the default warning', () => {
		const w = mount(CnDeleteDialog, { ...board, props: { item: { id: 'a1', title: 'Rondvraag' } } })
		const sentence = sentenceOf(w)
		expect(sentence.find('strong').text()).toBe('Rondvraag')
		expect(normalise(sentence.text())).toBe('Are you sure you want to permanently delete Rondvraag? This action cannot be undone.')
		expect(w.find('[data-testid="cn-delete-note"]').exists()).toBe(false)
	})
})
