/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A typed signature is sent as a PNG image in the signature font, never as
 * the typed text.
 *
 * @spec openspec/changes/form-signature-audio-location-fields/specs/manifest-form-logic/spec.md#requirement-a-signature-is-sent-as-a-png-image
 */
import { cnRenderFormField, signatureValue } from '../../src/composables/cnFormFieldRenderer.js'
import { typedSignatureImage } from '../../src/utils/signatureImage.js'

/**
 * A document whose canvas records what is drawn on it.
 *
 * @return {{doc: object, drawn: Array}} The fake document and its draw log.
 */
function fakeDocument() {
	const drawn = []
	const ctx = {
		fillText: (text, x, y) => drawn.push({ text, x, y, font: ctx.font }),
	}
	const doc = {
		createElement: () => ({
			getContext: () => ctx,
			toDataURL: (type) => `data:${type};base64,${Buffer.from(drawn.map((d) => d.text).join('')).toString('base64')}`,
		}),
	}
	return { doc, drawn }
}

describe('typedSignatureImage', () => {
	it('draws the name in the signature font and returns a PNG data URL', () => {
		const { doc, drawn } = fakeDocument()
		const url = typedSignatureImage('J. de Vries', { doc, font: 'Caveat' })
		expect(url.startsWith('data:image/png;base64,')).toBe(true)
		expect(drawn).toHaveLength(1)
		expect(drawn[0].text).toBe('J. de Vries')
		expect(drawn[0].font).toContain('Caveat')
	})

	it('returns null for an empty name or a browser without a canvas', () => {
		const { doc } = fakeDocument()
		expect(typedSignatureImage('  ', { doc })).toBeNull()
		expect(typedSignatureImage('J. de Vries', { doc: { createElement: () => ({ getContext: () => null }) } })).toBeNull()
	})
})

describe('a signature field stores an image', () => {
	afterEach(() => {
		jest.restoreAllMocks()
	})

	it('sends a typed signature as a PNG, not as the typed text', () => {
		const { doc } = fakeDocument()
		jest.spyOn(document, 'createElement').mockImplementation(doc.createElement)
		const onInput = jest.fn()
		const r = cnRenderFormField({ field: { key: 'handtekening', label: 'Handtekening', type: 'signature', allowTyped: true, allowDrawn: false }, value: null, onInput })
		r.listeners.change({ mode: 'typed', value: 'J. de Vries' })
		const sent = onInput.mock.calls[0][0]
		expect(sent).not.toBe('J. de Vries')
		expect(sent.startsWith('data:image/png;base64,')).toBe(true)
	})

	it('passes a drawn PNG through and clears to null', () => {
		expect(signatureValue({ mode: 'drawn', value: 'data:image/png;base64,AAA' })).toBe('data:image/png;base64,AAA')
		expect(signatureValue({ mode: 'typed', value: '' })).toBeNull()
		expect(signatureValue(null)).toBeNull()
	})

	it('forwards the typed font to the capture', () => {
		const r = cnRenderFormField({ field: { key: 's', label: 'S', type: 'signature', allowTyped: true, typedFont: 'Caveat' }, value: null, onInput: () => {} })
		expect(r.props.typedFont).toBe('Caveat')
	})
})
