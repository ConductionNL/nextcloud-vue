// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

/**
 * How many conditions a group tree holds and how many of its nodes are
 * unfinished: a condition without a field, an operator or (unless its
 * operator takes none) a value, or a group without children. The root group
 * being empty counts as no conditions, not as unfinished.
 *
 * @param {object|Array|null} tree The group tree (or a bare list of nodes).
 * @param {Array<string>} [valueless] Operators that take no value.
 * @return {{conditions: number, unfinished: number}} The counts.
 */
export function conditionTreeTally(tree, valueless = []) {
	const children = Array.isArray(tree) ? tree : (Array.isArray(tree?.children) ? tree.children : null)
	if (children === null) {
		return tree && typeof tree === 'object' ? nodeTally(tree, valueless) : { conditions: 0, unfinished: 0 }
	}
	return sumTally(children, valueless)
}

/**
 * @param {object} node A condition or a group.
 * @param {Array<string>} valueless Operators that take no value.
 * @return {{conditions: number, unfinished: number}} The counts.
 */
function nodeTally(node, valueless) {
	if (Array.isArray(node?.children)) {
		if (node.children.length === 0) {
			return { conditions: 0, unfinished: 1 }
		}
		return sumTally(node.children, valueless)
	}
	const noValue = node?.value === '' || node?.value === null || node?.value === undefined
		|| (Array.isArray(node?.value) && node.value.length === 0)
	const unfinished = !node?.field || !node?.operator || (noValue && !valueless.includes(node.operator))
	return { conditions: 1, unfinished: unfinished ? 1 : 0 }
}

/**
 * @param {Array<object>} children The nodes.
 * @param {Array<string>} valueless Operators that take no value.
 * @return {{conditions: number, unfinished: number}} The summed counts.
 */
function sumTally(children, valueless) {
	return children.reduce((sum, child) => {
		const sub = nodeTally(child, valueless)
		return { conditions: sum.conditions + sub.conditions, unfinished: sum.unfinished + sub.unfinished }
	}, { conditions: 0, unfinished: 0 })
}
