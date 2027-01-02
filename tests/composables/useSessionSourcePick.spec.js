/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The session pick of a register and schema: written, read, forgotten, and
 * harmless when session storage is missing or throws.
 */
import {
	readSessionSourcePick,
	SESSION_SOURCE_PICK_KEY,
	useSessionSourcePick,
	writeSessionSourcePick,
} from '../../src/composables/useSessionSourcePick.js'

describe('useSessionSourcePick', () => {
	beforeEach(() => {
		window.sessionStorage.clear()
	})

	it('reads nothing before a pick is made', () => {
		expect(readSessionSourcePick()).toEqual({ register: '', schema: '' })
	})

	it('reads back what was written', () => {
		writeSessionSourcePick({ register: 'r1', schema: 's1' })
		expect(readSessionSourcePick()).toEqual({ register: 'r1', schema: 's1' })
	})

	it('keeps a register alone when the schema is blank, and a later write replaces the pick', () => {
		writeSessionSourcePick({ register: 'r1', schema: 's1' })
		writeSessionSourcePick({ register: 'r2' })
		expect(readSessionSourcePick()).toEqual({ register: 'r2', schema: '' })
	})

	it('forgets the pick when the register is blank', () => {
		writeSessionSourcePick({ register: 'r1', schema: 's1' })
		writeSessionSourcePick({ register: '', schema: 's1' })
		expect(window.sessionStorage.getItem(SESSION_SOURCE_PICK_KEY)).toBeNull()
		expect(readSessionSourcePick()).toEqual({ register: '', schema: '' })
	})

	it('reads a malformed or schema-only value as no pick', () => {
		window.sessionStorage.setItem(SESSION_SOURCE_PICK_KEY, '{not json')
		expect(readSessionSourcePick()).toEqual({ register: '', schema: '' })
		window.sessionStorage.setItem(SESSION_SOURCE_PICK_KEY, JSON.stringify({ schema: 's1' }))
		expect(readSessionSourcePick()).toEqual({ register: '', schema: '' })
	})

	it('does not throw when session storage throws', () => {
		const get = jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('denied')
		})
		const set = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('denied')
		})
		expect(readSessionSourcePick()).toEqual({ register: '', schema: '' })
		expect(() => writeSessionSourcePick({ register: 'r1', schema: 's1' })).not.toThrow()
		get.mockRestore()
		set.mockRestore()
	})

	it('hands the two helpers out as one object', () => {
		const { read, write } = useSessionSourcePick()
		expect(read).toBe(readSessionSourcePick)
		expect(write).toBe(writeSessionSourcePick)
	})
})
