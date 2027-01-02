/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An endpoint index reads a declared switch's flag off its answer and saves a
 * change with a PUT of `{ enabled }`; a 409 keeps the old value and names the
 * blocking entries (integriq's EU-only switch over its outbound destinations).
 *
 * @spec openspec/changes/archive/2027-01-01-endpoint-index-summary-and-switch/specs/index-page/spec.md#requirement-an-endpoint-index-saves-a-flag-with-a-switch
 */
const mockGet = jest.fn()
const mockPut = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a), put: (...a) => mockPut(...a) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (url) => `/index.php${url}` }))

import { resolveIndexSource } from '../../src/composables/indexSources.js'

const config = {
	url: '/apps/integriq/api/egress/destinations',
	flagSwitch: { label: 'EU only', path: 'euOnly', url: '/apps/integriq/api/egress/eu-only' },
}

/**
 * A loaded source whose answer holds `euOnly: false`.
 *
 * @return {Promise<object>} The source.
 */
async function loaded() {
	mockGet.mockResolvedValue({ data: { results: [{ id: 'a' }], euOnly: false } })
	const source = resolveIndexSource('endpoint')
	await source.load(config)
	return source
}

beforeEach(() => {
	mockGet.mockReset()
	mockPut.mockReset()
})

describe('endpoint source flag switch', () => {
	it('reads the flag off the answer and never sends the declaration as a parameter', async () => {
		const source = await loaded()
		expect(source.flag()).toBe(false)
		expect(mockGet.mock.calls[0][1].params).toEqual({})
	})

	it('has no flag without a declaration', async () => {
		mockGet.mockResolvedValue({ data: { results: [], euOnly: true } })
		const source = resolveIndexSource('endpoint')
		await source.load({ url: '/apps/x/api/y' })
		expect(source.flag()).toBeNull()
	})

	it('forgets the flag when a later load is refused or has no url', async () => {
		const source = await loaded()
		mockGet.mockRejectedValueOnce({ response: { status: 403, data: {} } })
		await source.load(config)
		expect(source.flag()).toBeNull()

		const again = await loaded()
		await again.load({ flagSwitch: config.flagSwitch })
		expect(again.flag()).toBeNull()
	})

	it('saves a change with a PUT of { enabled }', async () => {
		const source = await loaded()
		mockPut.mockResolvedValue({ data: { euOnly: true } })
		await expect(source.setFlag(config, true)).resolves.toBe(true)
		expect(mockPut).toHaveBeenCalledWith('/index.php/apps/integriq/api/egress/eu-only', { enabled: true })
		expect(source.flag()).toBe(true)
		expect(source.flagRefusal()).toBe('')
	})

	it('keeps the old value on a 409 and names the blocking entries', async () => {
		const source = await loaded()
		mockPut.mockRejectedValue({ response: { status: 409, data: { message: 'Not every destination is in the EU.', blocking: [{ name: 'Mailgun' }, 'S3 backup', { id: 7 }] } } })
		await expect(source.setFlag(config, true)).resolves.toBe(false)
		expect(source.flag()).toBe(false)
		expect(source.flagRefusal()).toBe('Not every destination is in the EU. Blocked by: Mailgun, S3 backup, 7')
	})

	it('falls back to the declared refusedText when the endpoint says nothing', async () => {
		const source = await loaded()
		mockPut.mockRejectedValue({ response: { status: 409, data: { blocking: [] } } })
		await source.setFlag({ ...config, flagSwitch: { ...config.flagSwitch, refusedText: 'Turn it off first.' } }, true)
		expect(source.flagRefusal()).toBe('Turn it off first.')
	})

	it('keeps the old value and rethrows another failure', async () => {
		const source = await loaded()
		mockPut.mockRejectedValue(Object.assign(new Error('boom'), { response: { status: 500 } }))
		await expect(source.setFlag(config, true)).rejects.toThrow('boom')
		expect(source.flag()).toBe(false)
		expect(source.flagSaving()).toBe(false)
	})
})
