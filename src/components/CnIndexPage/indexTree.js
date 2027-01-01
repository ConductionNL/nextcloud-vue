/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The tree view of an index page whose schema declares a hierarchy
 * (`configuration['x-openregister-hierarchy'].parent`). One level loads at a
 * time: the roots with `_roots=true`, and a branch, by the parent property, the
 * first time it is opened. A node with children carries one placeholder child
 * until then. Ported from OpenRegister's records tree.
 *
 * @spec openspec/changes/records-tree-view/specs/saved-search-views/spec.md#requirement-a-saved-view-can-present-hierarchical-records-as-a-tree
 */

export const HIERARCHY_ANNOTATION = 'x-openregister-hierarchy'
export const PLACEHOLDER_PREFIX = '__loading__:'
export const LEVEL_LIMIT = 50

const openBranches = new Map()

/**
 * The property that points at a record's parent, or null without a hierarchy.
 *
 * @param {object|null} schema The schema.
 * @return {string|null}
 */
export function hierarchyParentField(schema) {
	const block = schema?.configuration?.[HIERARCHY_ANNOTATION]
	if (!block || typeof block !== 'object') {
		return null
	}
	const parent = String(block.parent ?? block.parentField ?? '').trim()
	return parent === '' ? null : parent
}

/**
 * Query parameters for one page of roots.
 *
 * @param {number} page The page.
 * @return {object}
 */
export function rootParams(page = 1) {
	return { _roots: true, _childCount: true, _limit: LEVEL_LIMIT, _page: page }
}

/**
 * Query parameters for one page of a branch.
 *
 * @param {string} parentField The parent property.
 * @param {string} parentId The opened record.
 * @param {number} page The page.
 * @return {object}
 */
export function branchParams(parentField, parentId, page = 1) {
	return { [parentField]: parentId, _childCount: true, _limit: LEVEL_LIMIT, _page: page }
}

/**
 * A record's id.
 *
 * @param {object} object The record.
 * @return {string}
 */
export function recordId(object) {
	return String(object?.['@self']?.id ?? object?.id ?? '')
}

/**
 * Tree nodes for a page of records.
 *
 * @param {Array<object>} objects The records.
 * @param {string} labelField The property shown as the label; empty uses the record's name.
 * @return {Array<object>}
 */
export function treeNodes(objects, labelField = '') {
	return (objects || [])
		.map((object) => {
			const id = recordId(object)
			const childCount = Number(object?.['@self']?.childCount ?? 0) || 0
			return {
				id,
				label: labelOf(object, labelField) || id,
				childCount,
				parentHidden: object?.['@self']?.parentHidden === true,
				object,
				children: childCount > 0 ? [placeholder(id)] : [],
			}
		})
		.filter((node) => node.id !== '')
}

/**
 * Tree nodes for an answer that nests its rows, such as an app endpoint that
 * returns a whole account tree in one request (`sourceConfig.childrenPath`).
 * Every branch is there already, so no node carries a placeholder. A row
 * without an id gets one from its place in the tree, so the open branches
 * can still be remembered.
 *
 * @param {Array<object>} rows The root rows, each holding its children at `childrenPath`.
 * @param {string} childrenPath The field that holds a row's children.
 * @param {string} labelField The property shown as the label; empty uses the row's name.
 * @param {string} [path] The place of these rows in the tree, for rows without an id.
 * @return {Array<object>}
 */
export function nestedTreeNodes(rows, childrenPath, labelField = '', path = '') {
	return (Array.isArray(rows) ? rows : [])
		.filter((row) => row && typeof row === 'object')
		.map((row, index) => {
			const id = recordId(row) || `#${path}${index}`
			const children = Array.isArray(row[childrenPath])
				? nestedTreeNodes(row[childrenPath], childrenPath, labelField, `${path}${index}.`)
				: []
			return {
				id,
				label: labelOf(row, labelField) || id,
				childCount: children.length,
				parentHidden: false,
				object: row,
				children,
			}
		})
}

/**
 * Whether a node is the stand-in for a branch not loaded yet.
 *
 * @param {object} node The node.
 * @return {boolean}
 */
export function isPlaceholder(node) {
	return String(node?.id ?? '').startsWith(PLACEHOLDER_PREFIX)
}

/**
 * Whether a node's branch still has to be loaded.
 *
 * @param {object} node The node.
 * @return {boolean}
 */
export function needsBranch(node) {
	return Array.isArray(node?.children) && node.children.length === 1 && isPlaceholder(node.children[0])
}

/**
 * The tree with one node's children replaced.
 *
 * @param {Array<object>} nodes The tree.
 * @param {string} id The node.
 * @param {Array<object>} children Its loaded children.
 * @return {Array<object>}
 */
export function withChildren(nodes, id, children) {
	return (nodes || []).map((node) => {
		if (node.id === id) {
			return { ...node, children }
		}
		if (Array.isArray(node.children) && node.children.length > 0 && !needsBranch(node)) {
			const next = withChildren(node.children, id, children)
			return next === node.children ? node : { ...node, children: next }
		}
		return node
	})
}

/**
 * A node by id, anywhere in the tree.
 *
 * @param {Array<object>} nodes The tree.
 * @param {string} id The id.
 * @return {object|null}
 */
export function findNode(nodes, id) {
	for (const node of nodes || []) {
		if (node.id === id) {
			return node
		}
		const found = findNode(node.children, id)
		if (found) {
			return found
		}
	}
	return null
}

/**
 * The ids opened between two expanded lists.
 *
 * @param {Array<string>} before Expanded before.
 * @param {Array<string>} after Expanded now.
 * @return {Array<string>}
 */
export function newlyOpened(before, after) {
	const was = new Set(before || [])
	return (after || []).filter((id) => !was.has(id))
}

/**
 * The branches open the last time this tree was shown in this page load.
 *
 * @param {string} key The tree's key.
 * @return {Array<string>}
 */
export function rememberedBranches(key) {
	return [...(openBranches.get(String(key)) || [])]
}

/**
 * Remember the open branches, so going back from a record shows the tree as it was.
 *
 * @param {string} key The tree's key.
 * @param {Array<string>} ids The open branches.
 * @return {void}
 */
export function rememberBranches(key, ids) {
	openBranches.set(String(key), [...(ids || [])].filter((id) => !String(id).startsWith(PLACEHOLDER_PREFIX)))
}

/**
 * The stand-in child of a branch not loaded yet.
 *
 * @param {string} parentId The parent.
 * @return {object}
 */
function placeholder(parentId) {
	return { id: PLACEHOLDER_PREFIX + parentId, label: '', placeholder: true, children: [] }
}

/**
 * A record's label.
 *
 * @param {object} object The record.
 * @param {string} labelField The label property.
 * @return {string}
 */
function labelOf(object, labelField) {
	const value = labelField !== '' ? object?.[labelField] : undefined
	return displayValue(value ?? object?.['@self']?.name ?? object?.name ?? object?.title ?? '')
}

/**
 * A value as text.
 *
 * @param {unknown} value The value.
 * @return {string}
 */
function displayValue(value) {
	if (value === undefined || value === null) {
		return ''
	}
	if (Array.isArray(value)) {
		return value.map(displayValue).join(', ')
	}
	if (typeof value === 'object') {
		return String(value.name ?? value.title ?? value.id ?? '')
	}
	return String(value)
}
