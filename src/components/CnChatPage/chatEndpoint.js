/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Reading a chat page's app endpoints: the thread list, one thread's messages
 * in the shape CnConversationThread draws, and the `{thread}` token.
 *
 * @spec openspec/changes/chat-page-endpoint/specs/chat-page/spec.md#requirement-a-chat-page-reads-its-threads-and-messages-from-an-app-endpoint
 */

import { safeHref } from '../../utils/safeHref.js'

/**
 * The rows of an answer: a bare array, else its `results`.
 *
 * @param {unknown} body The response body.
 * @return {Array<object>} The rows.
 */
function rowsOf(body) {
	if (Array.isArray(body)) {
		return body
	}
	if (body && typeof body === 'object' && Array.isArray(body.results)) {
		return body.results
	}
	return []
}

/**
 * The threads of an answer, as `{ id, title }`; a row without an id is left out.
 *
 * @param {unknown} body The response body.
 * @return {Array<{id: (string|number), title: string}>} The threads.
 */
export function chatThreadsOf(body) {
	return rowsOf(body)
		.filter((row) => row && (typeof row.id === 'string' || typeof row.id === 'number') && row.id !== '')
		.map((row) => ({
			id: row.id,
			title: String(row.title || row.name || row.id),
			...(row.unread === undefined ? {} : { unread: Number.isFinite(Number(row.unread)) ? Math.max(0, Number(row.unread)) : 0 }),
		}))
}

/**
 * The messages of an answer, in CnConversationThread's shape. A `role` of
 * `user` is our side and any other role (`assistant`, `agent`) theirs; an
 * explicit `side` wins. `content` is read when there is no `text`.
 *
 * @param {unknown} body The response body.
 * @return {Array<object>} The messages.
 */
export function chatMessagesOf(body) {
	return rowsOf(body)
		.filter((row) => row && typeof row === 'object')
		.map((row, index) => ({
			id: row.id ?? index,
			side: row.side === 'us' || row.side === 'them' ? row.side : (row.role === 'user' ? 'us' : 'them'),
			author: row.author || '',
			time: row.time || row.created || '',
			text: String(row.text ?? row.content ?? ''),
		}))
}

/**
 * A messages endpoint with `{thread}` filled, encoded; '' while it names
 * `{thread}` and no thread is open. A url without the token is kept.
 *
 * @param {string} url The declared endpoint.
 * @param {string|number|null} thread The open thread's id.
 * @return {string} The url to read and post to.
 */
export function fillThreadToken(url, thread) {
	if (!url) {
		return ''
	}
	if (!url.includes('{thread}')) {
		return url
	}
	if (thread === null || thread === undefined || thread === '') {
		return ''
	}
	return url.replace(/\{thread\}/g, encodeURIComponent(String(thread)))
}

/**
 * A server-sent-event stream parser: feed it text chunks as they arrive and
 * it calls `onEvent({ event, data })` for each complete event, `data` parsed
 * as JSON when it is JSON. An event without an `event:` line is `message`.
 *
 * @param {function({event: string, data: unknown}): void} onEvent Called per event.
 * @return {{push: function(string): void, end: function(): void}} The parser.
 */
export function createSseParser(onEvent) {
	let buffer = ''

	const dispatch = (block) => {
		let event = 'message'
		const data = []
		for (const line of block.split(/\r?\n/)) {
			if (line.startsWith('event:')) {
				event = line.slice(6).trim()
			} else if (line.startsWith('data:')) {
				data.push(line.slice(5).replace(/^ /, ''))
			}
		}
		if (data.length === 0) {
			return
		}
		const raw = data.join('\n')
		let parsed = raw
		try {
			parsed = JSON.parse(raw)
		} catch {
			// Plain text data stays a string.
		}
		onEvent({ event, data: parsed })
	}

	return {
		push(chunk) {
			buffer += chunk
			let index = buffer.search(/\r?\n\r?\n/)
			while (index !== -1) {
				const match = buffer.slice(index).match(/^\r?\n\r?\n/)
				dispatch(buffer.slice(0, index))
				buffer = buffer.slice(index + match[0].length)
				index = buffer.search(/\r?\n\r?\n/)
			}
		},
		end() {
			if (buffer.trim() !== '') {
				dispatch(buffer)
			}
			buffer = ''
		},
	}
}

/**
 * Apply one streamed event to the answer being built: `token` (or `message`)
 * appends its `text`, `tool_call` adds a step `{ id, name, input }`,
 * `tool_result` fills that step's `output`, `citation` adds `{ title, url }`
 * when its url has a safe scheme (see safeHref).
 * Unknown events are ignored.
 *
 * @param {{text: string, steps: Array<object>, citations: Array<object>}} answer The answer, changed in place.
 * @param {{event: string, data: unknown}} streamed The event.
 * @return {void}
 */
export function applyStreamEvent(answer, streamed) {
	const data = streamed.data && typeof streamed.data === 'object' ? streamed.data : { text: streamed.data }
	switch (streamed.event) {
		case 'token':
		case 'message':
			answer.text += typeof data.text === 'string' ? data.text : (typeof data.content === 'string' ? data.content : '')
			break
		case 'tool_call':
			answer.steps.push({ id: data.id ?? answer.steps.length, name: String(data.name || ''), input: data.input ?? null, output: null })
			break
		case 'tool_result': {
			const step = answer.steps.find((candidate) => candidate.id === data.id)
			if (step) {
				step.output = data.output ?? null
			}
			break
		}
		case 'citation':
			// A citation comes from the answer, so only a safe scheme becomes a link.
			if (typeof data.url === 'string' && safeHref(data.url) !== '#') {
				answer.citations.push({ title: String(data.title || data.url), url: data.url })
			}
			break
		default:
			break
	}
}
