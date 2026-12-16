/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * rowGroupSections: a table's rows as sections by one field, each opened by a
 * head that names the group from the record that describes it (a package's
 * title and summary over the case types it placed).
 *
 * Sections follow the order of the describing records; a group no record
 * describes follows them, and the rows without a value come last. Within a
 * section the rows keep their order. Pure: no store, no fetch, no Vue.
 *
 * @module utils/rowGroupSections
 */

import { groupRows, UNGROUPED_KEY } from './groupRows.js'
import { readPath } from './readPath.js'

/**
 * Text of a record field, or ''.
 *
 * @param {object|null} record The record.
 * @param {string} field The dot-path.
 * @return {string}
 */
function text(record, field) {
	const value = record && field ? readPath(record, field) : undefined
	return value === undefined || value === null ? '' : String(value)
}

/**
 * Split rows into sections by `config.field`.
 *
 * @param {object} options The call.
 * @param {Array<object>} options.rows The rows, in display order.
 * @param {string} options.rowKey The row field that identifies a row.
 * @param {object} options.config The `rowGroups` declaration: `{ field, keyField?, titleField?, descriptionField?, metaTemplate?, ungroupedTitle? }`.
 * @param {Array<object>} [options.records] The records that describe the groups.
 * @param {(template: string, record: object) => string} [options.fill] Fills `metaTemplate` from the group record plus `count`.
 * @return {{rows: Array<object>, heads: Object<string, {key: string, id: string, title: string, description: string, meta: string, count: number}>}}
 *   The rows ordered by section, and the head of each section by the key of its first row.
 * @spec openspec/changes/archive/2026-12-05-table-row-groups/specs/index-page/spec.md#requirement-a-table-can-show-its-rows-in-sections-by-a-field
 */
export function rowGroupSections({ rows = [], rowKey = 'id', config = {}, records = [], fill = () => '' } = {}) {
	const field = config && typeof config.field === 'string' ? config.field : ''
	if (field === '' || !Array.isArray(rows) || rows.length === 0) {
		return { rows: Array.isArray(rows) ? rows : [], heads: {} }
	}
	const keyField = config.keyField || 'id'
	const titleField = config.titleField || 'title'
	const descriptionField = config.descriptionField || 'description'
	const byKey = new Map()
	for (const record of Array.isArray(records) ? records : []) {
		const key = text(record, keyField)
		if (key !== '' && !byKey.has(key)) {
			byKey.set(key, { record, position: byKey.size })
		}
	}

	const { groups } = groupRows({ rows, field })
	const position = (group) => {
		if (group.key === UNGROUPED_KEY) {
			return Number.MAX_SAFE_INTEGER
		}
		return byKey.has(group.key) ? byKey.get(group.key).position : byKey.size
	}
	const ordered = groups
		.map((group, index) => ({ group, index }))
		.sort((left, right) => (position(left.group) - position(right.group)) || (left.index - right.index))
		.map(({ group }) => group)

	const out = []
	const heads = {}
	for (const group of ordered) {
		const record = byKey.has(group.key) ? byKey.get(group.key).record : null
		const ungrouped = group.key === UNGROUPED_KEY
		const title = text(record, titleField) || (ungrouped ? String(config.ungroupedTitle || '') : group.key)
		heads[String(group.rows[0][rowKey])] = {
			key: group.key,
			id: `cn-table-group-${String(group.key).replace(/[^A-Za-z0-9_-]/g, '-')}`,
			title,
			description: text(record, descriptionField),
			meta: config.metaTemplate ? fill(config.metaTemplate, { ...(record || {}), count: group.count }) : '',
			count: group.count,
		}
		out.push(...group.rows)
	}
	return { rows: out, heads }
}
