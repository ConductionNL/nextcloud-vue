/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A board drop that calls an endpoint: the request it builds, and that a
 * refused call comes back as the server's own words so the card returns.
 */

const { isBoardDropCall, resolveBoardDropCall, runBoardDropCall } = require('../../src/utils/boardDropCall.js')
const { DROP_OUTCOMES, runBoardDrop } = require('../../src/utils/boardTransition.js')

const onDrop = { type: 'api-call', url: '/apps/pipelinq/api/leads/@row.id/move', payload: { to: '@column', note: 'moved to @columnKey' } }
const card = { id: 12, stage: 'new', '@self': { id: 'uuid-12' } }

describe('isBoardDropCall', () => {
	it('accepts an api-call with a url and nothing else', () => {
		expect(isBoardDropCall(onDrop)).toBe(true)
		expect(isBoardDropCall({ type: 'api-call' })).toBe(false)
		expect(isBoardDropCall({ type: 'patch', url: '/x' })).toBe(false)
		expect(isBoardDropCall(null)).toBe(false)
	})
})

describe('resolveBoardDropCall', () => {
	it('fills the card and the column into the address and the body', () => {
		const request = resolveBoardDropCall(onDrop, { card, toKey: 'won', value: 'stage-won' })

		expect(request).toEqual({
			method: 'POST',
			url: '/apps/pipelinq/api/leads/12/move',
			body: { to: 'stage-won', note: 'moved to won' },
		})
	})

	it('sends the column key when the column stands for no separate value', () => {
		const request = resolveBoardDropCall(onDrop, { card, toKey: 'won' })

		expect(request.body.to).toBe('won')
	})

	it('reads a nested card field and encodes it in the address', () => {
		const request = resolveBoardDropCall({ type: 'api-call', url: '/x/@row.@self.id/to/@columnKey' }, { card, toKey: 'a b' })

		expect(request.url).toBe('/x/uuid-12/to/a%20b')
	})

	it('adds a drop form answers to the body, over the declared payload', () => {
		const request = resolveBoardDropCall(onDrop, { card, toKey: 'won', values: { note: 'signed', reason: 'price' } })

		expect(request.body).toEqual({ to: 'won', note: 'signed', reason: 'price' })
	})

	it('builds no request when the address names a field the card lacks', () => {
		expect(resolveBoardDropCall({ type: 'api-call', url: '/x/@row.missing' }, { card, toKey: 'won' })).toBeNull()
	})

	it('builds no request when a payload token resolves to nothing', () => {
		const withToken = { type: 'api-call', url: '/apps/x/api/move', payload: { owner: '@row.owner', nested: { note: 'for @row.missing' } } }

		expect(resolveBoardDropCall(withToken, { card, toKey: 'won' })).toBeNull()
		expect(resolveBoardDropCall(withToken, { card: { ...card, owner: 'ann', missing: 'x' }, toKey: 'won' })).not.toBeNull()
	})

	it('keeps the declared verb for PUT and PATCH, and posts otherwise', () => {
		expect(resolveBoardDropCall({ ...onDrop, method: 'patch' }, { card, toKey: 'won' }).method).toBe('PATCH')
		expect(resolveBoardDropCall({ ...onDrop, method: 'DELETE' }, { card, toKey: 'won' }).method).toBe('POST')
	})
})

describe('runBoardDropCall', () => {
	it('sends the call and answers what the server answered', async () => {
		const http = { post: jest.fn().mockResolvedValue({ data: { id: 12, stage: 'won' } }) }

		const answer = await runBoardDropCall(onDrop, { card, toKey: 'won' }, http)

		expect(http.post).toHaveBeenCalledWith(expect.stringContaining('/apps/pipelinq/api/leads/12/move'), { to: 'won', note: 'moved to won' })
		expect(answer).toEqual({ id: 12, stage: 'won' })
	})

	it('throws the server message when the call is refused', async () => {
		const http = { post: jest.fn().mockRejectedValue({ response: { data: { message: 'A won lead needs a value.' } } }) }

		await expect(runBoardDropCall(onDrop, { card, toKey: 'won' }, http)).rejects.toThrow('A won lead needs a value.')
	})

	it('sends nothing when the address cannot be built', async () => {
		const http = { post: jest.fn() }

		await expect(runBoardDropCall({ type: 'api-call', url: '/x/@row.missing' }, { card, toKey: 'won' }, http)).rejects.toThrow()
		expect(http.post).not.toHaveBeenCalled()
	})

	it('puts the card back with the server words through the board drop', async () => {
		const http = { post: jest.fn().mockRejectedValue({ response: { data: { error: 'Not while the quote is open.' } } }) }

		const result = await runBoardDrop({
			card,
			fromKey: 'new',
			toKey: 'won',
			statusField: 'stage',
			runTransition: ({ card: moved, toKey }) => runBoardDropCall(onDrop, { card: moved, toKey }, http),
		})

		expect(result.outcome).toBe(DROP_OUTCOMES.REFUSED)
		expect(result.message).toBe('Not while the quote is open.')
	})
})
