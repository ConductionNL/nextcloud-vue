/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A menu entry's count with `@myTeam` in its filter waits for the team and
 * counts the cases of every team the app answers, as the list does (the team
 * queue's badge, tile and list read one definition). A reader in no team gets
 * the filter without the team, as the list does.
 *
 * @spec openspec/specs/schema-utilities/spec.md
 */
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (path) => path }))

const axios = require('@nextcloud/axios').default
const { registerMyTeamSource } = require('../../src/utils/myTeam.js')
const CnAppRoot = require('../../src/components/CnAppRoot/CnAppRoot.vue').default

const item = { id: 'Queue', count: { register: 'dossiq', schema: 'case', filter: { assignee: 'IS NULL', assignedGroup: '@myTeam' } } }

afterEach(() => {
	registerMyTeamSource(null)
	axios.get.mockReset()
})

describe('a menu count on @myTeam', () => {
	it('counts every team the app answers', async () => {
		registerMyTeamSource(() => Promise.resolve(['woo', 'vergunningen']))
		axios.get.mockResolvedValue({ data: { total: 11 } })
		const ctx = { cnMenuItemCounts: {} }
		await CnAppRoot.methods._fetchMenuItemCount.call(ctx, item)
		expect(axios.get.mock.calls[0][1].params).toEqual({ _limit: 1, assignee: 'IS NULL', assignedGroup: ['woo', 'vergunningen'] })
		expect(ctx.cnMenuItemCounts.Queue).toBe(11)
	})

	it('drops the team for a reader in no team', async () => {
		registerMyTeamSource(() => Promise.resolve(''))
		axios.get.mockResolvedValue({ data: { total: 3 } })
		await CnAppRoot.methods._fetchMenuItemCount.call({ cnMenuItemCounts: {} }, item)
		expect(axios.get.mock.calls[0][1].params).toEqual({ _limit: 1, assignee: 'IS NULL' })
	})
})

describe('badges asked with a @myTeam badge', () => {
	const mine = { id: 'WorkGroup', count: { register: 'dossiq', schema: 'case', filter: { assignee: '@me' } } }

	function hydrate(menu) {
		const fetched = []
		const ctx = {
			manifest: { menu },
			savedViewMenu: null,
			_savedViewMenuCountItems: CnAppRoot.methods._savedViewMenuCountItems,
			_fetchMenuItemCount: (entry) => fetched.push(entry.id),
		}
		CnAppRoot.methods._hydrateMenuItemCounts.call(ctx)
		return fetched
	}

	it('start together once the team is read, so they share one counts batch', async () => {
		let answer
		registerMyTeamSource(() => new Promise((resolve) => {
			answer = resolve
		}))
		const fetched = hydrate([mine, item])
		expect(fetched).toEqual([])
		await Promise.resolve()
		answer('woo')
		await new Promise((resolve) => setTimeout(resolve, 0))
		expect(fetched).toEqual(['WorkGroup', 'Queue'])
	})

	it('start at once when no badge counts the team', () => {
		expect(hydrate([mine])).toEqual(['WorkGroup'])
	})

	it('still start when the team read fails', async () => {
		registerMyTeamSource(() => Promise.reject(new Error('down')))
		const fetched = hydrate([mine, item])
		await new Promise((resolve) => setTimeout(resolve, 0))
		expect(fetched).toEqual(['WorkGroup', 'Queue'])
	})
})
