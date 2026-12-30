/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A lens is not undone by a field filter that still holds the page's default
 * (dossiq#5393: "This week" listed the whole month while it counted the week).
 *
 * @spec openspec/specs/index-page/spec.md
 */
import { fieldParamsUnderLens } from '../../src/components/CnIndexPage/useNamedSource.js'

const MONTH = { dueAfter: '2026-11-01', dueBefore: '2026-11-30' }
const WEEK = { dueAfter: '2026-11-10', dueBefore: '2026-11-17' }

describe('fieldParamsUnderLens', () => {
	it('drops a default the lens also sets, so the lens window holds', () => {
		expect(fieldParamsUnderLens({ ...MONTH }, WEEK, MONTH)).toEqual({})
		expect({ ...WEEK, ...fieldParamsUnderLens({ ...MONTH }, WEEK, MONTH) }).toEqual(WEEK)
	})

	it('keeps a range the person chose, which narrows within the lens as before', () => {
		const chosen = { dueAfter: '2026-11-12', dueBefore: '2026-11-14' }
		expect(fieldParamsUnderLens(chosen, WEEK, MONTH)).toEqual(chosen)
	})

	it('keeps a default the lens does not set', () => {
		expect(fieldParamsUnderLens({ ...MONTH, assignee: 'anna' }, { assignee: 'me' }, MONTH)).toEqual({ ...MONTH, assignee: 'anna' })
	})

	it('keeps everything without a lens or without defaults', () => {
		expect(fieldParamsUnderLens({ ...MONTH }, {}, MONTH)).toEqual(MONTH)
		expect(fieldParamsUnderLens({ ...MONTH }, WEEK, {})).toEqual(MONTH)
	})
})
