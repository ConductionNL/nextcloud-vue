/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A `connect` row action starts a hosted sign-in: it asks the app what to
 * connect, posts that answer to the start endpoint and follows the consent
 * URL the start answer names (nextcloud-vue#4005).
 *
 * @spec openspec/changes/index-connect-action/specs/manifest-actions/spec.md
 */
import axios from '@nextcloud/axios'
import { showError } from '@nextcloud/dialogs'
import { dispatchAction } from '../../src/utils/actionsDispatcher.js'
import { validateManifestV2 } from '../../src/utils/validateManifest.js'

jest.mock('@nextcloud/event-bus', () => ({ emit: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() }))
jest.mock('@nextcloud/dialogs', () => ({ __esModule: true, showSuccess: jest.fn(), showError: jest.fn() }))
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { post: jest.fn(), put: jest.fn(), patch: jest.fn(), get: jest.fn(), delete: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: jest.fn((p) => `/nc${p}`) }))

const action = {
	type: 'connect',
	prepare: '/apps/pipelinq/api/social-accounts/@objectId/connect',
	start: '/apps/openregister/api/connections/start',
	followField: 'consent.url',
}

describe('a connect action', () => {
	let assign
	beforeEach(() => {
		axios.post.mockReset()
		axios.get.mockReset()
		showError.mockReset()
		assign = jest.fn()
	})

	it('runs prepare, then start with the prepared request, then follows the consent URL', async () => {
		axios.post
			.mockResolvedValueOnce({ data: { provider: 'linkedin', scopes: ['w_member_social'] } })
			.mockResolvedValueOnce({ data: { consent: { url: 'https://www.linkedin.com/oauth/v2/authorization?state=s1' } } })

		const result = await dispatchAction(action, { tokenCtx: { objectId: 'acc-1' }, navigate: assign })

		expect(result.ok).toBe(true)
		expect(axios.post.mock.calls[0][0]).toBe('/nc/apps/pipelinq/api/social-accounts/acc-1/connect')
		expect(axios.post.mock.calls[1]).toEqual(['/nc/apps/openregister/api/connections/start', { provider: 'linkedin', scopes: ['w_member_social'] }])
		expect(assign).toHaveBeenCalledWith('https://www.linkedin.com/oauth/v2/authorization?state=s1')
	})

	it('reads the prepare step with GET when it says so, and follows `url` by default', async () => {
		axios.get.mockResolvedValueOnce({ data: { provider: 'x' } })
		axios.post.mockResolvedValueOnce({ data: { url: '/index.php/apps/openregister/consent/1' } })

		const result = await dispatchAction({ ...action, prepare: { url: '/apps/pipelinq/api/connect/@objectId', method: 'GET' }, followField: undefined }, { tokenCtx: { objectId: 'a' }, navigate: assign })

		expect(result.ok).toBe(true)
		expect(axios.get).toHaveBeenCalledWith('/nc/apps/pipelinq/api/connect/a')
		expect(axios.post).toHaveBeenCalledWith('/nc/apps/openregister/api/connections/start', { provider: 'x' })
		expect(assign).toHaveBeenCalledWith('/index.php/apps/openregister/consent/1')
	})

	it('stops at a failed prepare with its message, and never calls start', async () => {
		axios.post.mockRejectedValueOnce({ response: { data: { message: 'No network configured' } } })

		const result = await dispatchAction(action, { tokenCtx: { objectId: 'acc-1' }, navigate: assign })

		expect(result.ok).toBe(false)
		expect(axios.post).toHaveBeenCalledTimes(1)
		expect(showError).toHaveBeenCalledWith('No network configured')
		expect(assign).not.toHaveBeenCalled()
	})

	it('stops at a failed start, and follows nothing', async () => {
		axios.post
			.mockResolvedValueOnce({ data: { provider: 'linkedin' } })
			.mockRejectedValueOnce({ response: { data: { error: 'Consent refused' } } })

		const result = await dispatchAction(action, { tokenCtx: { objectId: 'acc-1' }, navigate: assign })

		expect(result.ok).toBe(false)
		expect(showError).toHaveBeenCalledWith('Consent refused')
		expect(assign).not.toHaveBeenCalled()
	})

	it('follows no unsafe or missing address, and says so', async () => {
		axios.post
			.mockResolvedValueOnce({ data: {} })
			.mockResolvedValueOnce({ data: { consent: { url: 'javascript:alert(1)' } } })

		const result = await dispatchAction(action, { tokenCtx: { objectId: 'acc-1' }, navigate: assign })

		expect(result.ok).toBe(false)
		expect(assign).not.toHaveBeenCalled()
		expect(showError).toHaveBeenCalledTimes(1)
	})

	it('calls nothing while a URL token is unresolved', async () => {
		const result = await dispatchAction(action, { tokenCtx: {}, navigate: assign })

		expect(result.ok).toBe(false)
		expect(axios.post).not.toHaveBeenCalled()
		expect(assign).not.toHaveBeenCalled()
	})

	it('is accepted by the manifest schema with prepare and start, and refused without start', () => {
		const manifest = (extra) => ({
			$schema: 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json',
			version: '1.0.0',
			menu: [],
			pages: [{ id: 'Accounts', route: '/social-accounts', type: 'index', title: 'Accounts', config: { register: 'r', schema: 's' }, actions: [{ id: 'connect', label: 'Connect', type: 'connect', ...extra }] }],
		})
		expect(validateManifestV2(manifest({ prepare: '/apps/x/api/@objectId/connect', start: { url: '/apps/openregister/api/connect', method: 'POST' }, followField: 'consent.url' })).valid).toBe(true)
		expect(validateManifestV2(manifest({ prepare: '/apps/x/api/connect' })).valid).toBe(false)
		expect(validateManifestV2(manifest({ prepare: '/apps/x/api/connect', start: { method: 'POST' } })).valid).toBe(false)
	})
})
