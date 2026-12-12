/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/journey-runtime/tasks.md#task-3
 * @spec openspec/changes/journey-run-store-openregister-api/tasks.md#task-2
 * @spec openspec/changes/archive/2026-12-07-journey-run-store-host-headers/tasks.md#task-2
 */
import { createJourneyRunStore } from '../../src/store/journeyRun.js'
import { fakeRunApi, journey } from '../support/journeyHarness.js'

jest.mock('../../src/utils/cnFetch.js', () => ({
	cnFetchJson: (...args) => global.__runApi(...args),
}))

let server
beforeEach(() => {
	server = fakeRunApi()
	global.__runApi = server.api
})

describe('createJourneyRunStore', () => {
	it('writes nothing until a step completes, then saves the run as a draft on OpenRegister\'s journey route', async () => {
		const store = createJourneyRunStore({ journeyId: 'permit', journey })
		expect(server.calls).toHaveLength(0)
		await store.save('who', { name: 'Jan' }, 'kind')
		expect(server.calls[0]).toMatchObject({ method: 'POST', url: '/apps/openregister/api/journeys/permit/runs/save', body: { step: 'who', answers: { name: 'Jan' } } })
		expect(store.state.runId).toBe('run-1')
		await store.save('kind', { kind: 'a' }, 'small')
		expect(server.calls[1]).toMatchObject({ method: 'POST', body: { step: 'kind', answers: { name: 'Jan', kind: 'a' }, _draft: 'run-1' } })
	})

	it('never sends a later step\'s answers with an earlier step (the API refuses them)', async () => {
		const store = createJourneyRunStore({ journeyId: 'permit', journey })
		await store.save('who', { name: 'Jan' }, 'kind')
		await store.save('kind', { kind: 'a' }, 'small')
		await store.save('who', { name: 'Piet' }, 'kind')
		expect(server.calls[2].body.answers).toEqual({ name: 'Piet' })
	})

	it('answers a step that writes, with the draft it leaves, and keeps what it committed', async () => {
		server.api = ((inner) => async (url, options) => {
			const answer = await inner(url, options)
			return /answer$/.test(url) ? { ...answer, committed: { objects: [{ as: 'permit', id: 'obj-1' }] } } : answer
		})(server.api)
		global.__runApi = server.api
		const store = createJourneyRunStore({ journeyId: 'permit', journey })
		await store.save('who', { name: 'Jan' }, 'kind')
		await store.save('kind', { kind: 'a' }, 'check')
		const result = await store.submit()
		const last = server.calls[server.calls.length - 1]
		expect(last).toMatchObject({ method: 'POST', url: '/apps/openregister/api/journeys/permit/runs/answer', body: { step: 'check', answers: { name: 'Jan', kind: 'a' }, _draft: 'run-1' } })
		expect(result.committed.objects[0].id).toBe('obj-1')
		expect(store.state.written.permit.id).toBe('obj-1')
		expect(store.state.status).toBe('submitted')
	})

	it('saves no draft once a step has committed, and sends a payment outcome nowhere', async () => {
		const paying = { id: 'pay', steps: [
			{ id: 'apply', type: 'form', form: { fields: [{ key: 'name' }] }, writes: [{ as: 'application' }] },
			{ id: 'pay', type: 'payment', provider: 'shillinq', subject: 'application' },
			{ id: 'more', type: 'form', form: { fields: [{ key: 'note' }] } },
		] }
		server.api = ((inner) => async (url, options) => {
			const answer = await inner(url, options)
			return /answer$/.test(url) ? { ...answer, committed: { objects: [{ as: 'application', id: 'case-1' }] } } : answer
		})(server.api)
		global.__runApi = server.api
		const store = createJourneyRunStore({ journeyId: 'pay', journey: paying })
		await store.save('apply', { name: 'Jan' }, 'pay')
		await store.save('pay', { outcome: 'complete', requestId: 'r-1' }, 'more')
		await store.save('more', { note: 'x' }, 'more')
		expect(server.calls).toHaveLength(1)
		expect(store.state.written.application.id).toBe('case-1')
		expect(store.state.answers.pay).toEqual({ outcome: 'complete', requestId: 'r-1' })
	})

	it('keeps an anonymous run\'s resume token and presents it on the next call', async () => {
		server.api = ((inner) => async (url, options) => {
			const answer = await inner(url, options)
			return /save$/.test(url) ? { ...answer, token: 'tok-1' } : answer
		})(server.api)
		global.__runApi = server.api
		const store = createJourneyRunStore({ journeyId: 'permit', journey })
		await store.save('who', { name: 'Jan' }, 'kind')
		expect(store.state.token).toBe('tok-1')
		await store.save('kind', { kind: 'a' }, 'small')
		expect(server.calls[1].headers['X-Journey-Run-Token']).toBe('tok-1')
	})

	it('sends a host\'s headers with every run request, read afresh each time, under its own', async () => {
		let bearer = 'session-1'
		const store = createJourneyRunStore({
			journeyId: 'permit',
			journey,
			endpoint: '/apps/portaliq/portal/api/journeys/permit/runs',
			headers: () => ({ Authorization: `Bearer ${bearer}`, 'Content-Type': 'text/plain' }),
		})
		await store.save('who', { name: 'Jan' }, 'kind')
		bearer = 'session-2'
		await store.save('kind', { kind: 'a' }, 'small')
		const resumed = createJourneyRunStore({ journeyId: 'permit', journey, endpoint: '/apps/portaliq/portal/api/journeys/permit/runs', headers: { Authorization: 'Bearer session-3' } })
		await resumed.resume('run-1')

		expect(server.calls[0]).toMatchObject({ url: '/apps/portaliq/portal/api/journeys/permit/runs/save', headers: { Authorization: 'Bearer session-1', 'Content-Type': 'application/json' } })
		expect(server.calls[1].headers.Authorization).toBe('Bearer session-2')
		expect(server.calls[2]).toMatchObject({ method: 'GET', url: '/apps/portaliq/portal/api/journeys/permit/runs/resume', headers: { Authorization: 'Bearer session-3' } })
	})

	it('lets the run token win over a host header of the same name, and ignores headers that are not an object', async () => {
		server.api = ((inner) => async (url, options) => {
			const answer = await inner(url, options)
			return /save$/.test(url) ? { ...answer, token: 'tok-1' } : answer
		})(server.api)
		global.__runApi = server.api
		const store = createJourneyRunStore({ journeyId: 'permit', journey, headers: () => ({ 'X-Journey-Run-Token': 'forged' }) })
		await store.save('who', { name: 'Jan' }, 'kind')
		await store.save('kind', { kind: 'a' }, 'small')
		expect(server.calls[1].headers['X-Journey-Run-Token']).toBe('tok-1')

		const odd = createJourneyRunStore({ journeyId: 'permit', journey, headers: () => ['Authorization'] })
		await odd.save('who', { name: 'Jan' }, 'kind')
		expect(server.calls[2].headers).toEqual({ 'Content-Type': 'application/json' })
	})

	it('a second store resumes the run at the step it reached with the same answers', async () => {
		const first = createJourneyRunStore({ journeyId: 'permit', journey })
		await first.save('who', { name: 'Jan' }, 'kind')
		const second = createJourneyRunStore({ journeyId: 'permit', journey })
		await second.resume(first.state.runId)
		const call = server.calls[server.calls.length - 1]
		expect(call).toMatchObject({ method: 'GET', url: '/apps/openregister/api/journeys/permit/runs/resume', query: { run: 'run-1' } })
		expect(second.state.position).toBe('kind')
		expect(second.state.answers).toEqual({ who: { name: 'Jan' } })
	})

	it('does not refetch a run it already holds, nor ask without a run or token', async () => {
		const store = createJourneyRunStore({ journeyId: 'permit', journey })
		await store.resume(null)
		expect(server.calls).toHaveLength(0)
		await store.save('who', { name: 'Jan' }, 'kind')
		const before = server.calls.length
		await store.resume(store.state.runId)
		expect(server.calls).toHaveLength(before)
	})

	it('refuses to submit a run that has no answers', async () => {
		await expect(createJourneyRunStore({ journeyId: 'permit', journey }).submit()).rejects.toThrow()
	})

	it('keeps a reported failure on the store and sends it nowhere', async () => {
		const store = createJourneyRunStore({ journeyId: 'permit', journey })
		await store.report(new Error('boom'), { field: 'x' })
		expect(store.state.failures[0].message).toBe('boom')
		expect(server.calls).toHaveLength(0)
	})
})
