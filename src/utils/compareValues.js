/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * compareValues — the per-item difference of two values, for the compare widget.
 */

/**
 * Whether a value is a plain object (not null, not a list).
 *
 * @param {*} value The value to test.
 * @return {boolean} True for a plain object.
 */
function isObject(value) {
	return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/**
 * Compare two values. Lists are compared item by item and objects key by key, so a
 * difference is reported where it is, not as one changed blob.
 *
 * @param {*} left The left value.
 * @param {*} right The right value.
 * @return {{kind: 'same'|'changed'|'list'|'object', left: *, right: *, children?: Array<{key: string, diff: object}>}} The comparison.
 */
export function compareValues(left, right) {
	if (Array.isArray(left) && Array.isArray(right)) {
		const length = Math.max(left.length, right.length)
		const children = []
		for (let i = 0; i < length; i++) {
			children.push({ key: String(i), diff: compareValues(left[i], right[i]) })
		}
		const same = children.every((child) => child.diff.kind === 'same')
		return { kind: same ? 'same' : 'list', left, right, children }
	}
	if (isObject(left) && isObject(right)) {
		const keys = [...new Set([...Object.keys(left), ...Object.keys(right)])]
		const children = keys.map((key) => ({ key, diff: compareValues(left[key], right[key]) }))
		const same = children.every((child) => child.diff.kind === 'same')
		return { kind: same ? 'same' : 'object', left, right, children }
	}
	return { kind: left === right ? 'same' : 'changed', left, right }
}
