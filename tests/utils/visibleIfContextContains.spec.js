// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

import { passesContextPredicates, validateContextPredicates } from '../../src/utils/visibleIfContext.js'

describe('visibleIf contains on a list such as user.groups', () => {
	const visibleIf = { 'user.groups': { contains: 'admin' } }

	it('passes when the list holds the item', () => {
		expect(passesContextPredicates(visibleIf, { user: { groups: ['staff', 'admin'] } })).toBe(true)
	})

	it('fails when the list lacks the item, or the value is not a list', () => {
		expect(passesContextPredicates(visibleIf, { user: { groups: ['staff'] } })).toBe(false)
		expect(passesContextPredicates(visibleIf, { user: { groups: 'admin' } })).toBe(false)
		expect(passesContextPredicates(visibleIf, { user: {} })).toBe(false)
	})

	it('reads user.isAdmin with the boolean shorthand', () => {
		expect(passesContextPredicates({ 'user.isAdmin': true }, { user: { isAdmin: true } })).toBe(true)
		expect(passesContextPredicates({ 'user.isAdmin': true }, { user: { isAdmin: false } })).toBe(false)
	})

	it('is a known operator for the validator', () => {
		expect(validateContextPredicates(visibleIf, '/pages/0/visibleIf').join(' ')).not.toMatch(/contains/)
	})
})
