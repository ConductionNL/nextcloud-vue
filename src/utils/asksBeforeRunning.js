// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

/**
 * Whether an action is confirmed in a dialog before it runs: it says
 * `confirm: true`, or it is an `api-call` that asks for a reason or shows a
 * preview, which only the confirm dialog can do.
 *
 * @param {object} action The action.
 * @return {boolean}
 * @spec openspec/changes/endpoint-verb-actions/specs/manifest-actions/spec.md#requirement-an-api-call-action-can-ask-for-a-reason
 * @spec openspec/changes/endpoint-verb-actions/specs/manifest-actions/spec.md#requirement-an-api-call-action-can-show-a-preview-before-it-commits
 */
export function asksBeforeRunning(action) {
	if (!action || typeof action !== 'object') {
		return false
	}
	if (action.confirm === true) {
		return true
	}
	if (action.type !== 'api-call') {
		return false
	}
	const reason = action.reason
	const hasReason = reason === true || (Boolean(reason) && typeof reason === 'object')
	const hasPreview = Boolean(action.preview) && typeof action.preview === 'object' && Boolean(action.preview.url)
	return hasReason || hasPreview
}
