/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The renderers of `payment` journey steps, one per provider (ADR-085
 * Decision 8). The step kind is the library's; what a payment step asks for is
 * answered by the app that owns the money, which registers one renderer under
 * its app id. A host registers nothing here and adds no step kind.
 *
 * A renderer receives `step`, `subject` (the earlier write the fee is raised
 * on: `{ as, id, register?, schema?, reference? }`), `runId` and `previous`
 * (what this run recorded for the step before: `{ requestId, outcome }` or
 * null, so a resumed run reuses its request), and emits `outcome` with
 * `{ outcome, requestId? }`, `outcome` one of `noFee`, `complete`, `blocked`
 * or `unpriced`.
 *
 * @spec openspec/changes/journey-payment-step/tasks.md#task-2
 */

const renderers = new Map()

/**
 * Register the renderer of `payment` steps for one provider.
 *
 * @param {string} provider The provider's app id, e.g. `shillinq`.
 * @param {object} component The renderer component (or async component).
 * @return {() => void} Unregisters it again.
 */
export function registerJourneyPaymentRenderer(provider, component) {
	if (typeof provider !== 'string' || provider.trim() === '') {
		throw new Error('A payment renderer is registered under the provider\'s app id.')
	}
	if (!component) {
		throw new Error(`The payment renderer for "${provider}" is empty.`)
	}
	renderers.set(provider, component)
	return () => {
		if (renderers.get(provider) === component) {
			renderers.delete(provider)
		}
	}
}

/**
 * The renderer registered for a provider.
 *
 * @param {string} provider The provider's app id.
 * @return {object|null} The renderer, or null when none is registered.
 */
export function journeyPaymentRenderer(provider) {
	return renderers.get(provider) || null
}
