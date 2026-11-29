/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A page whose config filters on `@myGroups` starts the group lookup when
 * the page is entered.
 */
jest.mock('../../src/utils/userGroupsPeek.js', () => {
	const actual = jest.requireActual('../../src/utils/userGroupsPeek.js')
	return { ...actual, loadCurrentUserGroups: jest.fn(() => Promise.resolve([])) }
})

const { loadCurrentUserGroups } = require('../../src/utils/userGroupsPeek.js')
const CnPageRenderer = require('../../src/components/CnPageRenderer/CnPageRenderer.vue').default

const handler = CnPageRenderer.watch.currentPage.handler
const ctx = { autoRegisterCustomTypes: () => {} }

describe('CnPageRenderer @myGroups prefetch', () => {
	beforeEach(() => loadCurrentUserGroups.mockClear())

	it('starts the lookup for a page that filters on @myGroups', () => {
		handler.call(ctx, { id: 'Dashboard', type: 'dashboard', config: { layout: [{ widget: { content: { filter: { assignedGroup: '@myGroups' } } } }] } })
		expect(loadCurrentUserGroups).toHaveBeenCalledTimes(1)
	})

	it('asks nothing for other pages, a page without config, or no page', () => {
		handler.call(ctx, { id: 'Cases', type: 'index', config: { filter: { assignee: '@me', note: 'see @myGroupsX' } } })
		handler.call(ctx, { id: 'Settings', type: 'custom' })
		handler.call(ctx, null)
		expect(loadCurrentUserGroups).not.toHaveBeenCalled()
	})
})
