/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 */

const KINDS = ['logic', 'human', 'messaging', 'objects', 'ai', 'integrations']

/**
 * The kind a step's chip is drawn for: the role wins for a trigger or an end,
 * otherwise the catalogue category, else `other`.
 *
 * @param {string} category The catalogue category (`triggers`, `logic`, ...).
 * @param {string} role The catalogue role: `trigger`, `step` or `end`.
 * @return {string} One of trigger, logic, human, messaging, objects, ai, integrations, end, other.
 */
export function flowStepKind(category, role) {
	if (role === 'trigger' || category === 'triggers') {
		return 'trigger'
	}
	if (role === 'end') {
		return 'end'
	}

	return KINDS.includes(category) ? category : 'other'
}
