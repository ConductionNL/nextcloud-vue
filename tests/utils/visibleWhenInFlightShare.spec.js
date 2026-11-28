/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Identical condition reads that run at the same time are asked once: a detail
 * page evaluates its grid widgets', tab stacks' and header actions' conditions
 * at the same moment, and a case page asked the same terms endpoint three
 * times per open. Once a read settles the url is forgotten, so a later
 * evaluation asks again.
 */
import { evaluateVisibleWhen } from '../../src/utils/visibleWhen.js'

function deferredFetch() {
	const pending = []
	global.fetch = jest.fn(() => new Promise((resolve) => {
		pending.push(resolve)
	}))
	return (body, ok = true, status = 200) => pending.splice(0).forEach((resolve) => resolve({ ok, status, json: () => Promise.resolve(body) }))
}

describe('visibleWhen reads shared while in flight', () => {
	afterEach(() => {
		delete global.fetch
	})

	it('asks one url once for evaluations that run at the same time', async () => {
		const settle = deferredFetch()
		const terms = { endpoint: '/apps/dossiq/api/case-types/t-1/terms', field: 'noticeOfDefault', op: 'eq', value: true }
		const other = { endpoint: '/apps/dossiq/api/case-types/t-1/terms', field: 'objection', op: 'notEmpty' }
		const answers = Promise.all([
			evaluateVisibleWhen(terms, {}),
			evaluateVisibleWhen(other, {}),
			evaluateVisibleWhen(terms, { remoteReads: new Map() }),
		])
		await Promise.resolve()
		expect(global.fetch).toHaveBeenCalledTimes(1)
		settle({ noticeOfDefault: true, objection: [] })
		expect(await answers).toEqual([true, false, true])
	})

	it('asks again once the read has settled, and different urls each once', async () => {
		global.fetch = jest.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ open: true }) })
		const cond = { endpoint: '/apps/dossiq/api/cases/c-1/completeness', field: 'open', op: 'eq', value: true }
		expect(await evaluateVisibleWhen(cond, {})).toBe(true)
		expect(await evaluateVisibleWhen(cond, {})).toBe(true)
		expect(global.fetch).toHaveBeenCalledTimes(2)
		await Promise.all([
			evaluateVisibleWhen(cond, {}),
			evaluateVisibleWhen({ ...cond, endpoint: '/apps/dossiq/api/cases/c-2/completeness' }, {}),
		])
		expect(global.fetch).toHaveBeenCalledTimes(4)
	})

	it('a refused shared read hides every condition on it and is asked again next time', async () => {
		const settle = deferredFetch()
		const cond = { endpoint: '/apps/dossiq/api/cases/c-9/completeness', field: 'open', op: 'eq', value: true }
		const answers = Promise.all([evaluateVisibleWhen(cond, {}), evaluateVisibleWhen(cond, {})])
		await Promise.resolve()
		settle({}, false, 503)
		expect(await answers).toEqual([false, false])
		expect(global.fetch).toHaveBeenCalledTimes(1)
		global.fetch = jest.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ open: true }) })
		expect(await evaluateVisibleWhen(cond, {})).toBe(true)
		expect(global.fetch).toHaveBeenCalledTimes(1)
	})
})
