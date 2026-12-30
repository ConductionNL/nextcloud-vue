/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Signal that objects changed outside the surface showing them, such as files
 * uploaded or an object saved from an app's own modal. CnIndexPage listens and
 * refreshes its list when the register and schema match.
 *
 * @module utils/objectSignals
 */

export const OBJECTS_CHANGED_EVENT = 'cn:objects-changed'

/**
 * Announce that objects of a register and schema changed.
 *
 * Pass the same register and schema identifiers (slug or id) the listing page
 * uses. Leaving one out matches every page on that part.
 *
 * @param {object} [payload] What changed.
 * @param {string|number} [payload.register] The register slug or id.
 * @param {string|number} [payload.schema] The schema slug or id.
 * @param {string} [payload.id] The changed object's id, when there is one.
 * @return {boolean} True when the event was dispatched.
 */
export function dispatchObjectsChanged({ register, schema, id } = {}) {
	if (typeof window === 'undefined') {
		return false
	}
	const detail = {
		register: register === undefined || register === null || register === '' ? null : String(register),
		schema: schema === undefined || schema === null || schema === '' ? null : String(schema),
		id: id ? String(id) : null,
	}
	try {
		window.dispatchEvent(new CustomEvent(OBJECTS_CHANGED_EVENT, { detail }))
		return true
	} catch {
		return false
	}
}

/**
 * Whether a `cn:objects-changed` detail concerns a source: same register and
 * schema, where a part the change leaves out matches. A source without a
 * schema reads nothing a change can name.
 *
 * @param {{register?: (string|null), schema?: (string|null)}|null} detail The event's detail.
 * @param {{register?: (string|number), schema?: (string|number)}|null} source A source the surface reads.
 * @return {boolean} True when the change concerns the source.
 */
export function changeConcerns(detail, source) {
	if (!source || typeof source !== 'object' || !source.schema) {
		return false
	}
	const change = detail || {}
	return (!change.register || change.register === String(source.register))
		&& (!change.schema || change.schema === String(source.schema))
}

/**
 * Call `handler` when a `cn:objects-changed` event concerns one of the sources
 * `sources()` names at that moment.
 *
 * @param {function(): Array<object>} sources The register and schema pairs read now.
 * @param {function(object): void} handler Reads again; gets the event's detail.
 * @return {function(): void} Stop listening; call it on unmount.
 */
export function followObjectChanges(sources, handler) {
	if (typeof window === 'undefined') {
		return () => {}
	}
	const listener = (event) => {
		const detail = (event && event.detail) || {}
		const read = sources()
		if (Array.isArray(read) && read.some((source) => changeConcerns(detail, source))) {
			handler(detail)
		}
	}
	window.addEventListener(OBJECTS_CHANGED_EVENT, listener)
	return () => window.removeEventListener(OBJECTS_CHANGED_EVENT, listener)
}
