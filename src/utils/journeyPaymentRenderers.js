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
 * or `unpriced`. A renderer from another bundle registers a mount pair
 * instead (see `isJourneyPaymentMountRenderer`).
 *
 * @spec openspec/changes/journey-payment-step/tasks.md#task-2
 * @spec openspec/changes/journey-payment-step/tasks.md#task-7
 */

/**
 * Where the renderers live: one map on the page's global object, shared by
 * every bundle that carries this library. Each Nextcloud app bundles its own
 * copy of the library, so a module-level map would only ever be seen by the
 * bundle that registered into it: a provider app's init script (shillinq)
 * could never reach the journey another app (portaliq) mounts.
 *
 * @type {string}
 */
export const JOURNEY_PAYMENT_RENDERERS_KEY = '__cnJourneyPaymentRenderers'

/**
 * The shared renderer map, created on first use.
 *
 * @param {object} [globalRef] The global to keep it on, `globalThis` by default.
 * @return {Map<string, object>} The map.
 */
function renderers(globalRef = globalThis) {
	if (!(globalRef[JOURNEY_PAYMENT_RENDERERS_KEY] instanceof Map)) {
		globalRef[JOURNEY_PAYMENT_RENDERERS_KEY] = new Map()
	}
	return globalRef[JOURNEY_PAYMENT_RENDERERS_KEY]
}

/**
 * Whether a renderer is a mount pair rather than a component.
 *
 * A renderer registered from another bundle cannot be a component: it was
 * compiled against that bundle's own Vue copy and renders blank (or throws)
 * under the host's. Such a renderer is `{ mount(el, props), unmount(el) }`,
 * as a `renderMode: 'mount'` integration leaf is: CnJourney hands it an
 * element it owns and `props` = `{ step, subject, runId, previous,
 * onOutcome }`, and the renderer roots its own app there and calls
 * `onOutcome({ outcome, requestId })` where a component would emit `outcome`.
 *
 * @param {object|null} renderer A registered renderer.
 * @return {boolean} True for a mount pair.
 */
export function isJourneyPaymentMountRenderer(renderer) {
	return !!renderer && typeof renderer.mount === 'function' && typeof renderer.unmount === 'function'
}

/**
 * Register the renderer of `payment` steps for one provider.
 *
 * @param {string} provider The provider's app id, e.g. `shillinq`.
 * @param {object} renderer The renderer: a component (or async component) from the same bundle, or a `{ mount, unmount }` pair from any bundle.
 * @return {() => void} Unregisters it again.
 */
export function registerJourneyPaymentRenderer(provider, renderer) {
	if (typeof provider !== 'string' || provider.trim() === '') {
		throw new Error('A payment renderer is registered under the provider\'s app id.')
	}
	if (!renderer) {
		throw new Error(`The payment renderer for "${provider}" is empty.`)
	}
	const map = renderers()
	map.set(provider, renderer)
	return () => {
		if (map.get(provider) === renderer) {
			map.delete(provider)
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
	return renderers().get(provider) || null
}
