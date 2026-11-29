/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * One settings GET per target while it is in flight.
 *
 * An admin page with five declared sections that all read the app's
 * `/api/settings` sent five identical GETs on every load (dossiq #system 5,
 * #advanced 6; PERF-HANDOFF 29 Nov). Each section already asks a target once;
 * this shares the request across sections and any caller (an AdminRoot
 * reading its register ids) for as long as it is in flight.
 *
 * Only the in-flight PROMISE is shared, never a settled answer: a read that
 * starts after the first one answered is a new request, so a section that
 * reloads after its save, or a second visit, always sees the stored values.
 * A caller that must not join a read already in flight (a reload right after
 * a write) passes `fresh`.
 *
 * @spec openspec/changes/settings-reads-shared-across-sections/specs/settings-reads-shared-across-sections/spec.md
 * @module utils/sharedSettingsRead
 */

/** In-flight promise per URL. */
const inFlight = new Map()

/**
 * Read a settings target, joining an identical read that is still in flight.
 *
 * @param {string} url The URL as it is requested (already prefixed).
 * @param {() => Promise<unknown>} request Sends the GET.
 * @param {object} [options] Options.
 * @param {boolean} [options.fresh] Send a new request even when one is in flight; later readers join this one.
 * @return {Promise<unknown>} The response, or the request's rejection.
 * @spec openspec/changes/settings-reads-shared-across-sections/specs/settings-reads-shared-across-sections/spec.md
 */
export function sharedSettingsRead(url, request, { fresh = false } = {}) {
	if (!fresh && inFlight.has(url)) {
		return inFlight.get(url)
	}
	const promise = Promise.resolve().then(request)
	inFlight.set(url, promise)
	const forget = () => {
		if (inFlight.get(url) === promise) {
			inFlight.delete(url)
		}
	}
	promise.then(forget, forget)
	return promise
}
