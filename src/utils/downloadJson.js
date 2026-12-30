/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 */

/**
 * A file name from a title: letters, digits, dashes and underscores only.
 *
 * @param {string} title The title.
 * @return {string} The base name, never empty.
 */
export function jsonFileName(title) {
	const base = String(title || '').trim().toLowerCase().replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '')

	return `${base || 'export'}.json`
}

/**
 * Hand the viewer a JSON document as a file to save.
 *
 * @param {object} data The document.
 * @param {string} title The name the file is called after.
 * @return {void}
 */
export function downloadJson(data, title) {
	const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
	const url = URL.createObjectURL(blob)
	const link = document.createElement('a')
	link.href = url
	link.download = jsonFileName(title)
	document.body.appendChild(link)
	link.click()
	link.remove()
	URL.revokeObjectURL(url)
}
