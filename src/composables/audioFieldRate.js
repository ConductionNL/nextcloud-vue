/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 */

/**
 * The bit rate an audio form field records at: 32 kbit/s, clear for speech
 * and small enough that a 120-second clip, base64-encoded, stays under the
 * 1 MB cap of a file carried inline in a payload.
 *
 * @type {number}
 * @spec openspec/changes/form-signature-audio-location-fields/specs/manifest-form-logic/spec.md#requirement-an-audio-field-records-a-clip-no-longer-than-its-limit
 */
export const AUDIO_FIELD_BITS_PER_SECOND = 32000

/**
 * The size in bytes of a clip of the given length at the field's rate.
 *
 * @param {number} seconds Length of the clip.
 * @param {number} [bitsPerSecond] The rate; defaults to AUDIO_FIELD_BITS_PER_SECOND.
 * @return {number} Bytes of audio, before any `data:` URL encoding.
 */
export function audioClipBytes(seconds, bitsPerSecond = AUDIO_FIELD_BITS_PER_SECOND) {
	const length = Number(seconds)
	if (!Number.isFinite(length) || length <= 0) {
		return 0
	}
	return Math.ceil((length * bitsPerSecond) / 8)
}
