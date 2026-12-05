/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 */

/**
 * Draw a typed signature onto an image, so a typed signature is stored the
 * same way a drawn one is: as a PNG `data:` URL a file property can hold.
 *
 * @param {string} text The typed name.
 * @param {object} [options] Drawing options.
 * @param {string} [options.font] CSS font family, the signature font of the preview.
 * @param {number} [options.width] Image width in pixels.
 * @param {number} [options.height] Image height in pixels.
 * @param {string} [options.color] Ink colour.
 * @param {Document} [options.doc] Document to create the canvas in (tests).
 * @return {string|null} A `data:image/png` URL, or null for empty text or no canvas.
 * @spec openspec/changes/form-signature-audio-location-fields/specs/manifest-form-logic/spec.md#requirement-a-signature-is-sent-as-a-png-image
 */
export function typedSignatureImage(text, options = {}) {
	const name = typeof text === 'string' ? text.trim() : ''
	const doc = options.doc || (typeof document !== 'undefined' ? document : null)
	if (name === '' || !doc) {
		return null
	}
	const width = options.width || 360
	const height = options.height || 120
	const canvas = doc.createElement('canvas')
	canvas.width = width
	canvas.height = height
	const ctx = canvas.getContext ? canvas.getContext('2d') : null
	if (!ctx) {
		return null
	}
	ctx.fillStyle = options.color || '#000'
	ctx.textAlign = 'center'
	ctx.textBaseline = 'middle'
	ctx.font = `${Math.round(height * 0.45)}px ${options.font || '"Brush Script MT", cursive'}`
	ctx.fillText(name, width / 2, height / 2, width - 16)
	const url = canvas.toDataURL('image/png')
	return typeof url === 'string' && url.startsWith('data:image/png') ? url : null
}
