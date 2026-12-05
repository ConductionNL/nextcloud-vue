/**
 * @copyright Copyright (c) 2026 Conduction B.V. <info@conduction.nl>
 * @license EUPL-1.2
 *
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 */

/**
 * The frame side of the expression evaluator (sandboxed-code-frame, design
 * D7 and D9). Built without imports into `dist/code-frame/evaluator-runtime.js`;
 * a host inlines it into the evaluator document it serves.
 *
 * It answers only messages whose `source` is `window.parent` and whose
 * `channel` matches the one from `connect`. Each `evaluate` item is compiled
 * with `new Function` in strict mode over `row`, `values`, `user` and
 * `route`, and answered as `{ key, value }` or `{ key, error }`. A value that
 * is not JSON is an error.
 *
 * This file imports nothing on purpose: the build emits it as one script.
 *
 * @spec openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-expressions-run-in-one-sandboxed-frame-per-page
 */

/** The names an expression can read. */
const SCOPE_NAMES = ['row', 'values', 'user', 'route']

/**
 * Evaluate one expression over its scope.
 *
 * @param {string} expression The expression text, e.g. `row.aantal * row.prijs`.
 * @param {object} [scope] `{ row, values, user, route }`.
 * @return {{value: unknown}|{error: string}} The JSON value or an error.
 */
export function evaluateExpression(expression, scope) {
	if (typeof expression !== 'string' || expression.trim() === '') {
		return { error: 'empty' }
	}
	let fn
	try {
		// eslint-disable-next-line no-new-func
		fn = new Function(...SCOPE_NAMES, '"use strict";\nreturn (\n' + expression + '\n);')
	} catch (e) {
		return { error: 'syntax' }
	}
	const input = scope && typeof scope === 'object' ? scope : {}
	let result
	try {
		result = fn(...SCOPE_NAMES.map((name) => input[name]))
	} catch (e) {
		return { error: 'thrown' }
	}
	let json
	try {
		json = JSON.stringify(result)
	} catch (e) {
		return { error: 'not-json' }
	}
	if (json === undefined) {
		return { error: 'not-json' }
	}
	return { value: JSON.parse(json) }
}

/**
 * Answer one `evaluate` message.
 *
 * @param {object} message `{ channel, batch, items: [{ key, expression, scope }] }`.
 * @return {{type: 'values', channel: string, batch: unknown, values: object[]}} The answer.
 */
export function answerEvaluate(message) {
	const items = Array.isArray(message.items) ? message.items : []
	const values = items.map((item) => {
		const key = item && (typeof item.key === 'string' || typeof item.key === 'number') ? item.key : null
		return { key, ...evaluateExpression(item && item.expression, item && item.scope) }
	})
	return { type: 'values', channel: message.channel, batch: message.batch, values }
}

/**
 * Install the evaluator's message listener on a window.
 *
 * @param {Window} win The frame's own window.
 * @return {Function} Removes the listener.
 */
export function installEvaluatorRuntime(win) {
	let channel = null
	const onMessage = (event) => {
		if (!event || event.source !== win.parent) {
			return
		}
		const data = event.data
		if (!data || typeof data !== 'object' || typeof data.channel !== 'string') {
			return
		}
		if (data.type === 'connect') {
			if (channel === null) {
				channel = data.channel
			}
			return
		}
		if (data.channel !== channel || data.type !== 'evaluate') {
			return
		}
		win.parent.postMessage(answerEvaluate(data), '*')
	}
	win.addEventListener('message', onMessage)
	return () => win.removeEventListener('message', onMessage)
}

if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
	installEvaluatorRuntime(window)
}
