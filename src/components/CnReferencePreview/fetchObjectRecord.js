/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

import { generateUrl } from '@nextcloud/router'

/**
 * Load one OpenRegister object for a reference preview. OpenRegister answers
 * with its own access checks, so a record the reader may not read answers
 * nothing and the card shows nothing of it.
 *
 * @param {{recordId: string, register: string, schema: string}} ref The reference.
 * @return {Promise<object|null>} The record, or null.
 * @spec openspec/changes/reference-preview-from-page/specs/reference-preview-from-page/spec.md#requirement-a-page-can-turn-on-reference-previews
 */
export async function fetchObjectRecord({ recordId, register, schema }) {
	if (!recordId || !register || !schema) {
		return null
	}
	try {
		const { default: axios } = await import('@nextcloud/axios')
		const { data } = await axios.get(generateUrl('/apps/openregister/api/objects/{register}/{schema}/{id}', { register, schema, id: recordId }))
		return data && typeof data === 'object' ? data : null
	} catch {
		return null
	}
}
