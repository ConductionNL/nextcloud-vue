/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/form-signature-audio-location-fields/specs/manifest-form-logic/spec.md#requirement-an-audio-field-records-a-clip-no-longer-than-its-limit
 */
import { AUDIO_FIELD_BITS_PER_SECOND, audioClipBytes } from '../../src/index.js'
import { FALLBACK_MAX_BYTES } from '../../src/utils/widgetUpload.js'

describe('audio field rate', () => {
	it('records at 32 kbit/s', () => {
		expect(AUDIO_FIELD_BITS_PER_SECOND).toBe(32000)
	})

	it('sizes a clip from its length', () => {
		expect(audioClipBytes(1)).toBe(4000)
		expect(audioClipBytes(30, 64000)).toBe(240000)
		expect(audioClipBytes(0)).toBe(0)
		expect(audioClipBytes('x')).toBe(0)
	})

	it('keeps the longest clip under the inline cap, also base64-encoded', () => {
		expect(audioClipBytes(120)).toBeLessThan(FALLBACK_MAX_BYTES)
		expect(Math.ceil(audioClipBytes(120) / 3) * 4).toBeLessThan(FALLBACK_MAX_BYTES)
	})
})
