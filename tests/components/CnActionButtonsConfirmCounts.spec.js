/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A confirmation names what the act touches: counts fetched when it opens,
 * filled into the message, and a plain fallback when one cannot be read.
 *
 * @spec openspec/specs/manifest-actions/spec.md#requirement-a-confirmation-can-name-what-the-act-touches
 */
jest.mock('@nextcloud/dialogs', () => ({ __esModule: true, showSuccess: jest.fn(), showError: jest.fn() }))
jest.mock('@nextcloud/event-bus', () => ({ __esModule: true, emit: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() }))

const { countOfAnswer, fetchConfirmCounts, fillConfirmMessage } = require('../../src/utils/confirmCounts.js')

const ctx = { objectId: 'p-1', object: { id: 'p-1', fullName: 'Sanne de Vries', masterEntityRef: 'm-9' } }

function answer(body, ok = true) {
	return Promise.resolve({ ok, status: ok ? 200 : 503, json: () => Promise.resolve(body), body: null })
}

describe('confirmCounts', () => {
	afterEach(() => {
		delete global.fetch
	})

	it('reads a list total, else its rows', () => {
		expect(countOfAnswer({ total: 8, results: [{}] })).toBe(8)
		expect(countOfAnswer({ results: [{}, {}] })).toBe(2)
		expect(countOfAnswer([{}, {}, {}])).toBe(3)
		expect(countOfAnswer({})).toBeNull()
	})

	it('counts an OpenRegister list and an endpoint with resolved tokens', async () => {
		global.fetch = jest.fn((url) => (url.includes('/objects/dossiq/case') ? answer({ total: 8, results: [{}] }) : answer({ results: [{}, {}, {}, {}] })))
		const counts = await fetchConfirmCounts({
			cases: { register: 'dossiq', schema: 'case', filter: { requester: '@objectId' } },
			tickets: { url: '/apps/dossiq/api/parties/open-tickets/list', params: { key: '@object.masterEntityRef' } },
		}, ctx)
		expect(counts).toEqual({ cases: 8, tickets: 4 })
		const urls = global.fetch.mock.calls.map((call) => call[0])
		expect(urls.some((url) => url.includes('requester=p-1') && url.includes('_limit=1'))).toBe(true)
		expect(urls.some((url) => url.includes('open-tickets/list') && url.includes('key=m-9'))).toBe(true)
	})

	it('leaves out a count it cannot read', async () => {
		global.fetch = jest.fn(() => answer({}, false))
		expect(await fetchConfirmCounts({ tickets: { url: '/apps/x/list' } }, ctx)).toEqual({})
	})

	it('counts a missing key or a 404 as zero when the source says so', async () => {
		global.fetch.mockImplementation(() => Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}), body: null }))
		const counts = await fetchConfirmCounts({
			gone: { url: '/apps/x/list', params: { key: '@object.masterEntityRef' }, zeroWhenMissing: true },
			unset: { url: '/apps/x/list', params: { key: '@object.nothing' }, zeroWhenMissing: true },
			strict: { url: '/apps/x/list', params: { key: '@object.masterEntityRef' } },
		}, ctx)
		expect(counts).toEqual({ gone: 0, unset: 0 })
	})

	it('fills the counts and the record into the message', () => {
		expect(fillConfirmMessage('{object.fullName} is on {count.cases} cases and {count.tickets} tickets.', { cases: 8, tickets: 4 }, ctx))
			.toBe('Sanne de Vries is on 8 cases and 4 tickets.')
	})

	it('shows the fallback when a count is missing', () => {
		expect(fillConfirmMessage('{object.fullName} is on {count.cases} cases.', {}, ctx, 'Delete this contact?'))
			.toBe('Delete this contact?')
	})
})
