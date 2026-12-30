/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/specs/form-dialog/spec.md#requirement-a-record-template-can-hold-a-date-relative-to-today
 */
import { isTemplateDateToken, resolveTemplateDate } from '../../src/utils/templateDate.js'

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

describe('templateDate', () => {
	// Thursday 10 December 2026, 10:30 local.
	const thursday = new Date(2026, 11, 10, 10, 30)

	it('knows the tokens', () => {
		expect(['@today', '@today+2d', '@today-1d', '@today+2wd', '@today-3wd'].every(isTemplateDateToken)).toBe(true)
		expect(['@today+2', '@me', 'today', '@today+2w', 2, null].some(isTemplateDateToken)).toBe(false)
	})

	it('counts calendar days and keeps the time of day', () => {
		expect(ymd(resolveTemplateDate('@today', thursday))).toBe('2026-12-10')
		expect(ymd(resolveTemplateDate('@today+3d', thursday))).toBe('2026-12-13')
		expect(ymd(resolveTemplateDate('@today-10d', thursday))).toBe('2026-11-30')
		expect(resolveTemplateDate('@today+3d', thursday).getHours()).toBe(10)
	})

	it('counts working days over the weekend', () => {
		expect(ymd(resolveTemplateDate('@today+2wd', thursday))).toBe('2026-12-14')
		expect(ymd(resolveTemplateDate('@today+1wd', thursday))).toBe('2026-12-11')
		expect(ymd(resolveTemplateDate('@today+5wd', thursday))).toBe('2026-12-17')
		expect(ymd(resolveTemplateDate('@today-4wd', thursday))).toBe('2026-12-04')
		// From Saturday, Monday is the first working day.
		expect(ymd(resolveTemplateDate('@today+1wd', new Date(2026, 11, 12, 9, 0)))).toBe('2026-12-14')
	})

	it('answers null for anything else', () => {
		expect(resolveTemplateDate('2026-12-14', thursday)).toBeNull()
		expect(resolveTemplateDate(undefined, thursday)).toBeNull()
	})
})
