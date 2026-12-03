/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * actionPermission: whether the reader may do what an action's `requires`
 * block names, asked of OpenRegister's effective-scope endpoint
 * (`/api/scopes?register=&schema=`) before the action writes. One promise per
 * register/schema pair for the page lifetime; a press asks with `force`. A
 * failed read counts as refused, because the check exists to stop a write.
 *
 * @module utils/actionPermission
 * @spec openspec/changes/cross-app-quick-actions/specs/manifest-actions/spec.md#requirement-an-action-can-require-a-permission-before-it-writes
 */

const SCOPE_ACTIONS = ['create', 'read', 'update', 'delete', 'list']

const cache = new Map()

/**
 * The requirement an action declares, normalised.
 *
 * `requires: true` takes the action's own `register` and `schema` (an
 * `open-form` that creates there); an object names them itself.
 *
 * @param {object} action The manifest action.
 * @return {{register: string, schema: string, action: string, whenDenied: string}|null} The requirement, or null when there is none.
 * @spec openspec/changes/cross-app-quick-actions/specs/manifest-actions/spec.md#requirement-an-action-can-require-a-permission-before-it-writes
 */
export function actionRequirement(action) {
	if (!action || !action.requires) {
		return null
	}
	const block = action.requires === true ? {} : action.requires
	if (typeof block !== 'object' || Array.isArray(block)) {
		return null
	}
	const register = block.register || action.register || ''
	const schema = block.schema || action.schema || ''
	if (typeof register !== 'string' || register === '' || typeof schema !== 'string' || schema === '') {
		return null
	}
	return {
		register,
		schema,
		action: SCOPE_ACTIONS.includes(block.action) ? block.action : 'create',
		whenDenied: block.whenDenied === 'hide' ? 'hide' : 'disable',
	}
}

/**
 * Read the reader's scopes for one register/schema pair.
 *
 * @param {string} register The register slug or id.
 * @param {string} schema The schema slug or id.
 * @return {Promise<{isAdmin: boolean, actions: Array<string>}>} The actions the reader holds there.
 */
async function readScopes(register, schema) {
	const [{ default: axios }, { generateUrl }] = await Promise.all([
		import('@nextcloud/axios'),
		import('@nextcloud/router'),
	])
	const { data } = await axios.get(generateUrl('/apps/openregister/api/scopes'), { params: { register, schema } })
	const scopes = data && Array.isArray(data.scopes) ? data.scopes : []
	const actions = new Set()
	for (const scope of scopes) {
		for (const held of (scope && Array.isArray(scope.actions) ? scope.actions : [])) {
			actions.add(held)
		}
	}
	return { isAdmin: Boolean(data && data.isAdmin), actions: [...actions] }
}

/**
 * Whether the reader holds the action a requirement names.
 *
 * @param {{register: string, schema: string, action: string}} requirement From `actionRequirement`.
 * @param {{force?: boolean}} [options] `force` skips the cache (a press).
 * @return {Promise<boolean>} True when held; false when not, or when the scopes cannot be read.
 * @spec openspec/changes/cross-app-quick-actions/specs/manifest-actions/spec.md#requirement-an-action-can-require-a-permission-before-it-writes
 */
export async function checkActionPermission(requirement, { force = false } = {}) {
	if (!requirement) {
		return true
	}
	const key = `${requirement.register}|${requirement.schema}`
	if (force || !cache.has(key)) {
		const pending = readScopes(requirement.register, requirement.schema)
		cache.set(key, pending)
		pending.catch(() => cache.delete(key))
	}
	try {
		const held = await cache.get(key)
		return held.isAdmin || held.actions.includes(requirement.action)
	} catch {
		return false
	}
}

/**
 * Forget every cached answer (tests, and a reader who switches account).
 *
 * @return {void}
 */
export function clearActionPermissionCache() {
	cache.clear()
}
