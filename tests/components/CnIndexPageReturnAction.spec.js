/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An index page finishes a hosted sign-in on return (nextcloud-vue#4005).
 *
 * @spec openspec/changes/index-connect-action/specs/manifest-actions/spec.md
 */
import { finishReturn, returnApiCall } from '../../src/components/CnIndexPage/returnAction.js'

jest.mock('@nextcloud/dialogs', () => ({ __esModule: true, showSuccess: jest.fn(), showError: jest.fn() }))

const returnAction = '/apps/pipelinq/api/social-accounts/@objectId/attach'
const route = (query) => ({ path: '/social-accounts/acc-1', params: { id: 'acc-1' }, query })

describe('finishReturn', () => {
	let dispatch
	let router
	let notifyError
	beforeEach(() => {
		dispatch = jest.fn().mockResolvedValue({ ok: true })
		router = { replace: jest.fn() }
		notifyError = jest.fn()
	})

	it('calls the returnAction once with the route id on connected=ok, and drops connected from the query', async () => {
		const result = await finishReturn({ returnAction, route: route({ connected: 'ok', tab: 'x' }), router, notifyError, dispatch })

		expect(result).toBe('called')
		expect(dispatch).toHaveBeenCalledTimes(1)
		expect(dispatch.mock.calls[0][0]).toMatchObject({ type: 'api-call', url: returnAction, method: 'POST', refresh: true })
		expect(dispatch.mock.calls[0][1]).toEqual({ tokenCtx: { objectId: 'acc-1' } })
		expect(router.replace).toHaveBeenCalledWith({ path: '/social-accounts/acc-1', params: { id: 'acc-1' }, query: { tab: 'x' } })
		expect(notifyError).not.toHaveBeenCalled()
	})

	it('shows an error and calls nothing for any other connected value', async () => {
		const result = await finishReturn({ returnAction, route: route({ connected: 'denied' }), router, notifyError, dispatch })

		expect(result).toBe('refused')
		expect(dispatch).not.toHaveBeenCalled()
		expect(notifyError).toHaveBeenCalledTimes(1)
		expect(router.replace).toHaveBeenCalledTimes(1)
	})

	it('does nothing without connected in the query or without a returnAction', async () => {
		expect(await finishReturn({ returnAction, route: route({}), router, notifyError, dispatch })).toBe('none')
		expect(await finishReturn({ returnAction: null, route: route({ connected: 'ok' }), router, notifyError, dispatch })).toBe('none')
		expect(dispatch).not.toHaveBeenCalled()
		expect(router.replace).not.toHaveBeenCalled()
	})
})

describe('returnApiCall', () => {
	it('takes a URL or an object with a method and messages', () => {
		expect(returnApiCall('/apps/x/api/@objectId')).toMatchObject({ url: '/apps/x/api/@objectId', method: 'POST' })
		expect(returnApiCall({ url: '/apps/x/api', method: 'PUT', successMessage: 'Linked' })).toMatchObject({ method: 'PUT', successMessage: 'Linked' })
		expect(returnApiCall({ method: 'PUT' })).toBeNull()
		expect(returnApiCall('')).toBeNull()
	})
})
