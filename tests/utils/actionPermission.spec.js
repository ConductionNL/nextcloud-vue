/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/cross-app-quick-actions/specs/manifest-actions/spec.md#requirement-an-action-can-require-a-permission-before-it-writes
 */
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: (url) => '/index.php' + url }))

const axios = require('@nextcloud/axios').default
const { actionRequirement, checkActionPermission, clearActionPermissionCache } = require('../../src/utils/actionPermission.js')

describe('actionRequirement', () => {
	it('takes the action\'s own register and schema for requires: true', () => {
		expect(actionRequirement({ type: 'open-form', register: 'cases', schema: 'note', requires: true }))
			.toEqual({ register: 'cases', schema: 'note', action: 'create', whenDenied: 'disable' })
	})

	it('reads a block, and is null without a pair or a requirement', () => {
		expect(actionRequirement({ requires: { register: 'r', schema: 's', action: 'update', whenDenied: 'hide' } }))
			.toEqual({ register: 'r', schema: 's', action: 'update', whenDenied: 'hide' })
		expect(actionRequirement({ requires: true })).toBeNull()
		expect(actionRequirement({ register: 'r', schema: 's' })).toBeNull()
	})
})

describe('checkActionPermission', () => {
	const req = { register: 'cases', schema: 'note', action: 'create' }

	beforeEach(() => {
		clearActionPermissionCache()
		axios.get.mockReset()
	})

	it('holds when the scopes list the action, and asks once per pair', async () => {
		axios.get.mockResolvedValue({ data: { isAdmin: false, scopes: [{ register: 'cases', schema: 'note', actions: ['read', 'create'] }] } })
		expect(await checkActionPermission(req)).toBe(true)
		expect(await checkActionPermission(req)).toBe(true)
		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(axios.get).toHaveBeenCalledWith('/index.php/apps/openregister/api/scopes', { params: { register: 'cases', schema: 'note' } })
	})

	it('refuses when the action is missing, and asks again with force', async () => {
		axios.get.mockResolvedValue({ data: { scopes: [{ actions: ['read'] }] } })
		expect(await checkActionPermission(req)).toBe(false)
		await checkActionPermission(req, { force: true })
		expect(axios.get).toHaveBeenCalledTimes(2)
	})

	it('holds for an administrator', async () => {
		axios.get.mockResolvedValue({ data: { isAdmin: true, scopes: [] } })
		expect(await checkActionPermission(req)).toBe(true)
	})

	it('refuses when the scopes cannot be read', async () => {
		axios.get.mockRejectedValue(new Error('down'))
		expect(await checkActionPermission(req)).toBe(false)
	})
})
