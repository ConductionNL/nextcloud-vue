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
 * A page may also hand over answers it already has (`seedSettingsReads`,
 * the reads an admin page's PHP form put in its initial state): the first
 * read of a seeded URL takes that answer instead of sending a GET, and every
 * read joining it while it is in flight gets it too. A seed is used once and
 * is dropped by a `fresh` read, so a reload after a write still asks the
 * server.
 *
 * @spec openspec/changes/settings-reads-shared-across-sections/specs/settings-reads-shared-across-sections/spec.md
 * @spec openspec/changes/settings-reads-seeded-from-the-page/specs/settings-reads-seeded-from-the-page/spec.md
 * @module utils/sharedSettingsRead
 */

import { prefixUrl } from './headers.js'

/** In-flight promise per URL. */
const inFlight = new Map()

/** Answers the page handed over, per URL, each used by the first read. */
const seeds = new Map()

/**
 * Hand over settings answers the page already has, so their first read sends
 * no GET. Keys are app paths as a section names its `url`
 * (`/apps/<app>/api/settings`); each value is the body that GET would answer.
 * An entry whose value is `undefined` or `null` is ignored.
 *
 * @param {Record<string, unknown>} answers The body per path.
 * @return {void}
 * @spec openspec/changes/settings-reads-seeded-from-the-page/specs/settings-reads-seeded-from-the-page/spec.md
 */
export function seedSettingsReads(answers) {
	if (!answers || typeof answers !== 'object') {
		return
	}
	for (const [path, body] of Object.entries(answers)) {
		if (typeof path === 'string' && path !== '' && body !== undefined && body !== null) {
			seeds.set(prefixUrl(path), body)
		}
	}
}

/**
 * Read a settings target, joining an identical read that is still in flight.
 *
 * @param {string} url The URL as it is requested (already prefixed).
 * @param {() => Promise<unknown>} request Sends the GET.
 * @param {object} [options] Options.
 * @param {boolean} [options.fresh] Send a new request even when one is in flight; later readers join this one.
 * @param {boolean} [options.peek] Answer from the page's seed without using it up, so the read
 *   that owns the value still gets it; for reads that only list choices, such as a select's options.
 * @return {Promise<unknown>} The response, or the request's rejection.
 * @spec openspec/changes/settings-reads-shared-across-sections/specs/settings-reads-shared-across-sections/spec.md
 * @spec openspec/changes/settings-reads-seeded-from-the-page/specs/settings-reads-seeded-from-the-page/spec.md
 */
export function sharedSettingsRead(url, request, { fresh = false, peek = false } = {}) {
	if (!fresh && inFlight.has(url)) {
		return inFlight.get(url)
	}
	if (peek && !fresh && seeds.has(url)) {
		return Promise.resolve({ data: seeds.get(url) })
	}
	let send = request
	if (seeds.has(url)) {
		const body = seeds.get(url)
		seeds.delete(url)
		if (!fresh) {
			send = () => ({ data: body })
		}
	}
	const promise = Promise.resolve().then(send)
	inFlight.set(url, promise)
	const forget = () => {
		if (inFlight.get(url) === promise) {
			inFlight.delete(url)
		}
	}
	promise.then(forget, forget)
	return promise
}
