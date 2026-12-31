/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */
import { buildInlineCreatePayload, inlineCreateUrl } from '../../src/utils/inlineCreate.js'

describe('inlineCreateUrl', () => {
	it('posts to the register and schema collection, escaped', () => {
		expect(inlineCreateUrl('crm', 'task')).toBe('/apps/openregister/api/objects/crm/task')
		expect(inlineCreateUrl('a b', 'x/y')).toBe('/apps/openregister/api/objects/a%20b/x%2Fy')
	})
})

describe('buildInlineCreatePayload', () => {
	const base = { fields: ['title', 'due'], linkField: 'project', pageObjectId: 'p-1' }

	it('links the new record to the page record and trims what was typed', () => {
		const result = buildInlineCreatePayload({ ...base, values: { title: '  Call  ', due: '2026-12-31' } })
		expect(result).toEqual({ payload: { title: 'Call', due: '2026-12-31', project: 'p-1' }, missing: [] })
	})

	it('ignores fields the inline row does not offer', () => {
		const result = buildInlineCreatePayload({ ...base, values: { title: 'A', owner: 'x' } })
		expect(result.payload).toEqual({ title: 'A', project: 'p-1' })
	})

	it('never lets a typed value override the link', () => {
		const result = buildInlineCreatePayload({ ...base, fields: ['title', 'project'], values: { title: 'A', project: 'other' } })
		expect(result.payload.project).toBe('p-1')
	})

	it('names the required fields that are blank and sends nothing', () => {
		const result = buildInlineCreatePayload({ ...base, required: ['title', 'due'], values: { title: '   ' } })
		expect(result).toEqual({ payload: null, missing: ['title', 'due'] })
	})

	it('keeps falsy values that are real, such as 0 and false', () => {
		const result = buildInlineCreatePayload({ ...base, fields: ['hours', 'done'], values: { hours: 0, done: false } })
		expect(result.payload).toEqual({ hours: 0, done: false, project: 'p-1' })
	})

	it('sends nothing without a page record to link to', () => {
		expect(buildInlineCreatePayload({ ...base, pageObjectId: '', values: { title: 'A' } }).payload).toBeNull()
	})
})
