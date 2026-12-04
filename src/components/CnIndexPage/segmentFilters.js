// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2

/**
 * The index page's segment switch (`segmentFilters`): which entry is pressed.
 *
 * @module components/CnIndexPage/segmentFilters
 * @spec openspec/changes/index-page-segment-switch/specs/index-page/spec.md#requirement-an-index-page-can-narrow-its-list-with-a-segment-switch-beside-the-quick-filters
 */

/** The route query key that keeps the pressed entry; `_` keys never filter. */
export const SEGMENT_QUERY_KEY = '_segment'

/**
 * The usable entries of `segmentFilters`: objects with a label.
 *
 * @param {unknown} segments The prop.
 * @return {Array<object>} The entries, empty without any.
 */
export function segmentEntriesOf(segments) {
	if (!Array.isArray(segments)) {
		return []
	}
	return segments.filter((entry) => entry !== null && typeof entry === 'object' && typeof entry.label === 'string' && entry.label !== '')
}

/**
 * The pressed entry: the route's index when it names one, else the entry
 * marked `default`, else the first. Null without entries.
 *
 * @param {unknown} segments The prop.
 * @param {unknown} queryValue The route's `_segment` value.
 * @return {number|null} The index.
 */
export function resolveSegmentIndex(segments, queryValue) {
	const entries = segmentEntriesOf(segments)
	if (entries.length === 0) {
		return null
	}
	const fromRoute = Number(Array.isArray(queryValue) ? queryValue[0] : queryValue)
	if (queryValue !== undefined && queryValue !== null && queryValue !== '' && Number.isInteger(fromRoute) && fromRoute >= 0 && fromRoute < entries.length) {
		return fromRoute
	}
	const marked = entries.findIndex((entry) => entry.default === true)
	return marked >= 0 ? marked : 0
}
