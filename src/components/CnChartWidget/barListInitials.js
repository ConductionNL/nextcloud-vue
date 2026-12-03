/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

/**
 * The initials of a bar-list label: the first letter of the first word and
 * of the next word that starts with a capital ("Lotte de Graaf" is LG,
 * "Noor El Idrissi" NE); one word gives its first letter.
 *
 * @param {string|number|null|undefined} label The row label.
 * @return {string} Up to two upper-case letters, '' for an empty label.
 */
export function barListInitials(label) {
	const words = String(label ?? '').trim().split(/\s+/).filter(Boolean)
	if (words.length === 0) {
		return ''
	}
	const first = Array.from(words[0])[0]
	const next = words.slice(1).find((word) => /^\p{Lu}/u.test(word))
	return (first + (next ? Array.from(next)[0] : '')).toUpperCase()
}
