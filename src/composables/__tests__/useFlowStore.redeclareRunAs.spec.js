/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `redeclareRunAs` posts the flows to OpenRegister's redeclare endpoint and
 * makes the open flow and the list follow every flow the server took over.
 */
import axios from '@nextcloud/axios'
import { redeclaredNodes, useFlowStore } from '../useFlowStore.js'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({ generateUrl: (u) => `/index.php${u}` }))

const trigger = (config) => ({ id: 'trigger', type: 'openregister.trigger-schedule', config })

describe('useFlowStore.redeclareRunAs', () => {
	beforeEach(() => axios.post.mockReset())

	it('changes only the flows the server took over', async () => {
		const store = useFlowStore()
		store.flows = [
			{ id: 'a', uuid: 'a', nodes: [trigger({ runAs: 'admin', runAsDeclaredBy: 'temp' })] },
			{ id: 'b', uuid: 'b', nodes: [trigger({ runAs: 'svc', runAsDeclaredBy: 'temp' })] },
		]
		store.flow = { ...store.flows[0] }
		axios.post.mockResolvedValueOnce({ data: { results: [
			{ flow: 'a', status: 'ok', reason: null, detail: null },
			{ flow: 'b', status: 'refused', reason: 'no-grant', detail: 'No grant.' },
		] } })

		const results = await store.redeclareRunAs(['a', 'b', 'a'], 'ruben')

		expect(axios.post).toHaveBeenCalledWith('/index.php/apps/openregister/api/flows/redeclare', { flows: ['a', 'b'] })
		expect(results.map((r) => r.status)).toEqual(['ok', 'refused'])
		expect(store.flows[0].nodes[0].config.runAsDeclaredBy).toBe('ruben')
		expect(store.flows[1].nodes[0].config.runAsDeclaredBy).toBe('temp')
		expect(store.flow.nodes[0].config.runAsDeclaredBy).toBe('ruben')
	})

	it('answers refused for every flow when the request fails', async () => {
		axios.post.mockRejectedValueOnce({ response: { data: { error: 'You do not have the "flow.update" right.' } } })

		const results = await useFlowStore().redeclareRunAs(['a'], 'ruben')

		expect(results).toEqual([{ flow: 'a', status: 'refused', reason: 'request-failed', detail: 'You do not have the "flow.update" right.' }])
	})

	it('drops the declarer when the caller is the runAs account', () => {
		const [node] = redeclaredNodes([trigger({ cron: '0 3 * * *', runAs: 'admin', runAsDeclaredBy: 'temp' })], 'admin')

		expect(node.config).toEqual({ cron: '0 3 * * *', runAs: 'admin' })
	})
})
