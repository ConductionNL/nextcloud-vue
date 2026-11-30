/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * primeCellNames: start the user and group name lookups a table's cells will
 * make, before the cells render.
 *
 * A `group` cell and an `avatar` cell holding a user or group id each look
 * the name up when they mount, which is after the whole page of rows has
 * rendered. Called when the rows arrive, this sends those lookups first, so
 * they run beside that render; the cells then share them through the name
 * caches.
 *
 * @module utils/primeCellNames
 */

import { primeGroupDisplayName } from './groupAutocomplete.js'
import { objectFieldValue } from './objectName.js'
import { primeUserDisplayName } from './userDisplayName.js'

/**
 * The ids a value holds: a string or number, or a list of them.
 *
 * @param {unknown} value The cell value.
 * @return {string[]} The ids, empty ones dropped.
 */
function idsOf(value) {
	const list = Array.isArray(value) ? value : [value]
	return list
		.filter((id) => (typeof id === 'string' && id !== '') || typeof id === 'number')
		.map(String)
}

/**
 * Start the name lookups the rows' `group` and `avatar` cells will ask for.
 * Columns that build their value another way (a template, `firstOf`, an
 * aggregate) are left to their cells.
 *
 * @param {Array<object>} rows The rows about to render.
 * @param {Array<object>} columns The table's columns.
 * @return {void}
 */
export function primeCellNameLookups(rows, columns) {
	if (!Array.isArray(rows) || rows.length === 0 || !Array.isArray(columns)) {
		return
	}
	const groups = new Set()
	const users = new Set()
	for (const col of columns) {
		if (!col || typeof col !== 'object' || col.template || col.firstOf || col.aggregate) {
			continue
		}
		const field = typeof col.valueField === 'string' && col.valueField !== '' ? col.valueField : col.key
		const props = col.widgetProps && typeof col.widgetProps === 'object' ? col.widgetProps : {}
		if (col.widget === 'group') {
			for (const row of rows) {
				idsOf(objectFieldValue(row, field)).forEach((id) => groups.add(id))
			}
		} else if (col.widget === 'avatar') {
			// Mirrors CnCellRenderer's avatarUserId / avatarName / avatarGroupId.
			const userField = typeof props.userField === 'string' && props.userField !== '' ? props.userField : ''
			const nameField = typeof props.nameField === 'string' && props.nameField !== '' ? props.nameField : ''
			for (const row of rows) {
				const value = objectFieldValue(row, field)
				const rawUser = userField !== '' ? objectFieldValue(row, userField) : (props.user === true ? value : '')
				const userId = (typeof rawUser === 'string' || typeof rawUser === 'number') ? String(rawUser) : ''
				const name = nameField !== '' ? objectFieldValue(row, nameField) : ''
				if (props.user === true && userId !== '' && !(typeof name === 'string' && name !== '')) {
					users.add(userId)
				}
				const hasValue = value !== null && value !== undefined && value !== '' && typeof value !== 'object'
				if (typeof props.groupField === 'string' && props.groupField !== '' && userId === '' && !hasValue) {
					const first = idsOf(objectFieldValue(row, props.groupField)).find((gid) => typeof gid === 'string')
					if (first) {
						groups.add(first)
					}
				}
			}
		}
	}
	groups.forEach((gid) => primeGroupDisplayName(gid))
	users.forEach((uid) => primeUserDisplayName(uid))
}
