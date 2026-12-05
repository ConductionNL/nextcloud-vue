/**
 * @copyright Copyright (c) 2026 Conduction B.V. <info@conduction.nl>
 * @license EUPL-1.2
 *
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 */

import { getCurrentUser } from '@nextcloud/auth'
import { inject, provide } from 'vue'
import { checkCodeFrameMessage, codeFrameConnectMessage, createCodeFrameChannel } from '../codeFrame/protocol.js'
import { safeHref } from '../utils/safeHref.js'

/** The provide/inject key of the page's evaluator. */
export const EXPRESSION_EVALUATOR_KEY = 'cnExpressionEvaluator'

/** A batch without an answer after this many milliseconds counts as timed out (design D9). */
export const EXPRESSION_TIMEOUT_MS = 1000

/**
 * The evaluator document URL from the host's resolver, or '' when it may not
 * be loaded: no resolver, no signed-in user, not same-origin, or a scheme
 * `safeHref` refuses. The same rule `CnCodeFrame` applies (design D2).
 *
 * @param {Function|null} resolver `({ appId, pageId, widgetId, kind }) => string`.
 * @param {object} args `{ appId, pageId }`.
 * @return {string} The URL or ''.
 */
export function evaluatorDocumentUrl(resolver, args) {
	if (typeof resolver !== 'function' || !getCurrentUser()) {
		return ''
	}
	let url
	try {
		url = resolver({ ...args, widgetId: null, kind: 'evaluator' })
	} catch {
		return ''
	}
	if (typeof url !== 'string' || url === '' || safeHref(url) === '#') {
		return ''
	}
	try {
		const parsed = new URL(url, window.location.origin)
		return parsed.origin === window.location.origin && /^https?:$/.test(parsed.protocol) ? url : ''
	} catch {
		return ''
	}
}

/**
 * One evaluator for one page: a hidden sandboxed frame, created on the first
 * batch and not before. Each batch resolves to an answer per key,
 * `{ value }` or `{ error }`. A batch without an answer within the time
 * budget removes the frame and resolves every key it holds as
 * `{ error: 'timeout' }`; the next batch gets a fresh frame. Without a
 * document URL every key answers `{ error: 'unavailable' }`. No expression
 * runs in the page itself.
 *
 * @param {object} options Options.
 * @param {Function} options.url Returns the evaluator document URL, or '' (see `evaluatorDocumentUrl`).
 * @param {number} [options.timeoutMs] The time budget per batch.
 * @param {Document} [options.document] The page document (tests).
 * @return {{evaluate: Function, destroy: Function, hasFrame: Function}} The evaluator.
 * @spec openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-expressions-run-in-one-sandboxed-frame-per-page
 */
export function createExpressionEvaluator({ url, timeoutMs = EXPRESSION_TIMEOUT_MS, document: doc = globalThis.document } = {}) {
	let frame = null
	let channel = null
	let connected = false
	let batchSeq = 0
	const pending = new Map()
	const outbox = []

	const failAll = (error) => {
		for (const [, entry] of pending) {
			clearTimeout(entry.timer)
			entry.resolve(Object.fromEntries(entry.keys.map((key) => [key, { error }])))
		}
		pending.clear()
		outbox.length = 0
	}

	const removeFrame = () => {
		if (frame) {
			window.removeEventListener('message', onMessage)
			frame.remove()
		}
		frame = null
		channel = null
		connected = false
	}

	const post = (message) => {
		if (frame && frame.contentWindow) {
			frame.contentWindow.postMessage(message, '*')
		}
	}

	function onMessage(event) {
		const verdict = checkCodeFrameMessage(event, { frameWindow: frame && frame.contentWindow, channel, kind: 'evaluator' })
		if (!verdict.ok) {
			if (verdict.removeFrame) {
				removeFrame()
				failAll('refused')
			}
			return
		}
		const entry = pending.get(verdict.message.batch)
		if (!entry) {
			return
		}
		clearTimeout(entry.timer)
		pending.delete(verdict.message.batch)
		const answers = {}
		const values = Array.isArray(verdict.message.values) ? verdict.message.values : []
		for (const key of entry.keys) {
			const hit = values.find((v) => v && v.key === key)
			answers[key] = hit && Object.hasOwn(hit, 'value') && !Object.hasOwn(hit, 'error')
				? { value: hit.value }
				: { error: (hit && typeof hit.error === 'string') ? hit.error : 'missing' }
		}
		entry.resolve(answers)
	}

	const ensureFrame = (src) => {
		if (frame) {
			return
		}
		channel = createCodeFrameChannel()
		frame = doc.createElement('iframe')
		frame.setAttribute('sandbox', 'allow-scripts')
		frame.setAttribute('aria-hidden', 'true')
		frame.setAttribute('tabindex', '-1')
		frame.setAttribute('title', 'expression evaluator')
		frame.className = 'cn-expression-evaluator'
		frame.style.display = 'none'
		const own = frame
		frame.addEventListener('load', () => {
			if (frame !== own) {
				return
			}
			if (connected) {
				// A second load means the document navigated itself: stop it.
				removeFrame()
				failAll('refused')
				return
			}
			connected = true
			post(codeFrameConnectMessage(channel))
			while (outbox.length) {
				post({ ...outbox.shift(), channel })
			}
		})
		window.addEventListener('message', onMessage)
		frame.setAttribute('src', src)
		doc.body.appendChild(frame)
	}

	return {
		/**
		 * Evaluate one batch.
		 *
		 * @param {Array<{key: string, expression: string, scope: object}>} items The items.
		 * @return {Promise<Record<string, {value: unknown}|{error: string}>>} Answers by key.
		 */
		evaluate(items) {
			const list = (Array.isArray(items) ? items : []).filter((item) => item && typeof item.expression === 'string' && item.expression !== '')
			const keys = list.map((item) => item.key)
			if (list.length === 0) {
				return Promise.resolve({})
			}
			const src = typeof url === 'function' ? url() : ''
			if (!src) {
				return Promise.resolve(Object.fromEntries(keys.map((key) => [key, { error: 'unavailable' }])))
			}
			ensureFrame(src)
			const batch = ++batchSeq
			return new Promise((resolve) => {
				const timer = setTimeout(() => {
					if (!pending.has(batch)) {
						return
					}
					removeFrame()
					failAll('timeout')
				}, timeoutMs)
				pending.set(batch, { keys, resolve, timer })
				const message = { type: 'evaluate', batch, items: list.map(({ key, expression, scope }) => ({ key, expression, scope: scope || {} })) }
				if (connected) {
					post({ ...message, channel })
				} else {
					outbox.push(message)
				}
			})
		},

		/** Remove the frame and answer everything still open as an error. */
		destroy() {
			removeFrame()
			failAll('destroyed')
		},

		/**
		 * Whether a frame exists right now.
		 *
		 * @return {boolean} True with a frame.
		 */
		hasFrame() {
			return frame !== null
		},
	}
}

/**
 * Provide one evaluator for the page (called by `CnPageRenderer`).
 *
 * @param {object} options See `createExpressionEvaluator`.
 * @return {object} The evaluator.
 */
export function provideExpressionEvaluator(options) {
	const evaluator = createExpressionEvaluator(options)
	provide(EXPRESSION_EVALUATOR_KEY, evaluator)
	return evaluator
}

/**
 * The page's evaluator, or null outside a page that provides one.
 *
 * @return {object|null} The evaluator.
 * @spec openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-expressions-run-in-one-sandboxed-frame-per-page
 */
export function useExpressionEvaluator() {
	return inject(EXPRESSION_EVALUATOR_KEY, null)
}
