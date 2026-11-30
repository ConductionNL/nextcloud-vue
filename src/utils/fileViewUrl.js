/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * fileViewUrl: the host app's own view path for one file of an object, from a
 * template such as `/apps/decidiq/api/papers/{schema}/{objectId}/{fileId}/view`.
 * A host that must see every opening of a file (an audit, a watermark) names
 * that path, and the files card and tab open the file only through it.
 *
 * @module utils/fileViewUrl
 * @spec openspec/changes/files-open-through-the-hosts-view-path/specs/files-browser/spec.md#requirement-a-host-can-name-the-only-path-a-file-opens-through
 */

import { generateUrl } from '@nextcloud/router'

/**
 * The url a file opens at, or '' when there is no template or no file id.
 *
 * Every placeholder is filled from the object's context and the file id, each
 * url-encoded by `generateUrl`.
 *
 * @param {string} template The path with `{register}`, `{schema}`, `{objectId}` and `{fileId}` placeholders.
 * @param {{register?: string, schema?: string, objectId?: string}} context The object the file belongs to.
 * @param {{id?: string|number}} file The file row.
 * @return {string} The url, or ''.
 */
export function fileViewUrl(template, context, file) {
	if (typeof template !== 'string' || template.trim() === '' || file?.id === undefined || file?.id === null || file?.id === '') {
		return ''
	}
	return generateUrl(template.trim(), {
		register: String(context?.register ?? ''),
		schema: String(context?.schema ?? ''),
		objectId: String(context?.objectId ?? ''),
		fileId: String(file.id),
	})
}
