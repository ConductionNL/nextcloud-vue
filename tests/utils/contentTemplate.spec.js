/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A content template offered where a note or a task is written fills only
 * what is still empty.
 */
import { contentTemplateOption, noteAfterTemplate, taskAfterTemplate, templateBody, templateSourceParams } from '../../src/utils/contentTemplate.js'

describe('contentTemplateOption', () => {
	it('reads id, name, body and presets', () => {
		expect(contentTemplateOption({ id: 't1', name: 'Aanvraag compleet', body: 'Alle stukken zijn binnen.', presets: { title: 'Bellen' } }))
			.toEqual({ id: 't1', name: 'Aanvraag compleet', body: 'Alle stukken zijn binnen.', presets: { title: 'Bellen' } })
	})

	it('takes a uuid as the id and always carries presets', () => {
		expect(contentTemplateOption({ uuid: 'u1', name: 'Kort' })).toEqual({ id: 'u1', name: 'Kort', body: '', presets: {} })
	})

	it('is no option without an id', () => {
		expect(contentTemplateOption({ name: 'Geen id' })).toBeNull()
		expect(contentTemplateOption(null)).toBeNull()
	})
})

describe('noteAfterTemplate', () => {
	const option = { id: 't1', name: 'Kort', body: 'Gebeld met aanvrager.', presets: {} }

	it('fills an empty note', () => {
		expect(noteAfterTemplate('', option)).toBe('Gebeld met aanvrager.')
		expect(noteAfterTemplate('  ', option)).toBe('Gebeld met aanvrager.')
	})

	it('never writes over what was typed', () => {
		expect(noteAfterTemplate('Eigen tekst', option)).toBe('Eigen tekst')
	})

	it('leaves the note alone for a cleared select or an empty template', () => {
		expect(noteAfterTemplate('', null)).toBe('')
		expect(noteAfterTemplate('', { id: 'x', name: 'Leeg', body: '', presets: {} })).toBe('')
	})

	it('reads a preset body when the template has no body of its own', () => {
		expect(templateBody({ body: '', presets: { body: 'Uit de presets' } })).toBe('Uit de presets')
	})
})

describe('taskAfterTemplate', () => {
	const today = new Date(2026, 11, 5)

	it('fills an empty title from the preset and the deadline from the lead days', () => {
		expect(taskAfterTemplate({ title: '', due: '' }, { name: 'Stukken', presets: { title: 'Stukken opvragen', leadDays: 10 } }, today))
			.toEqual({ title: 'Stukken opvragen', due: '2026-12-15' })
	})

	it('takes the template name as the title without a preset title', () => {
		expect(taskAfterTemplate({ title: '', due: '' }, { name: 'Advies vragen', presets: {} }, today))
			.toEqual({ title: 'Advies vragen', due: '' })
	})

	it('never writes over a typed title or a picked deadline', () => {
		expect(taskAfterTemplate({ title: 'Eigen taak', due: '2027-01-01' }, { name: 'Stukken', presets: { title: 'Stukken opvragen', leadDays: 3 } }, today))
			.toEqual({ title: 'Eigen taak', due: '2027-01-01' })
	})

	it('ignores lead days that are no number', () => {
		expect(taskAfterTemplate({ title: 'x', due: '' }, { name: 'n', presets: { leadDays: 'soon' } }, today).due).toBe('')
	})
})

describe('templateSourceParams', () => {
	it('resolves @objectId to the record', () => {
		expect(templateSourceParams({ url: '/x', params: { case: '@objectId', kind: 'note' } }, 'case-1')).toEqual({ case: 'case-1', kind: 'note' })
	})

	it('is empty without params', () => {
		expect(templateSourceParams(null, 'case-1')).toEqual({})
	})
})
