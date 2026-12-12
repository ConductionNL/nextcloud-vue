/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A list row that opens a page of another app (`content.rowLink`:
 * `{ app, path }`, the path with `{field}` tokens filled from the row):
 * `{ app: 'pipelinq', path: '/leads/{id}' }` opens the lead in pipelinq.
 *
 * @module utils/rowAppLink
 * @spec openspec/changes/object-list-totals-next-step-links/specs/object-list/spec.md#requirement-an-object-list-row-can-open-a-page-of-another-app
 */

import { generateUrl } from '@nextcloud/router'
import { readPath } from './readPath.js'

/**
 * The URL a row opens in another app, or '' when the config is unusable or
 * a token has no value on the row. `{id}` reads the row's id.
 *
 * @param {object|null|undefined} rowLink The `rowLink` config.
 * @param {object} row The row.
 * @return {string} The URL, or ''.
 */
export function rowAppHref(rowLink, row) {
	if (!rowLink || typeof rowLink !== 'object' || typeof rowLink.app !== 'string' || !/^[a-z0-9_-]+$/i.test(rowLink.app)) {
		return ''
	}
	if (typeof rowLink.path !== 'string' || !rowLink.path.startsWith('/')) {
		return ''
	}
	let missing = false
	const path = rowLink.path.replace(/\{([\w.@-]+)\}/g, (match, field) => {
		const raw = field === 'id' ? (row && (row.id ?? (row['@self'] && row['@self'].id))) : readPath(row, field)
		if (raw === null || raw === undefined || raw === '' || typeof raw === 'object') {
			missing = true
			return ''
		}
		return encodeURIComponent(String(raw))
	})
	if (missing) {
		return ''
	}
	return generateUrl(`/apps/${rowLink.app}${path}`)
}
