/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Reading a chat page's app endpoints: the thread list, one thread's messages
 * in the shape CnConversationThread draws, and the `{thread}` token.
 *
 * @spec openspec/changes/chat-page-endpoint/specs/chat-page/spec.md#requirement-a-chat-page-reads-its-threads-and-messages-from-an-app-endpoint
 */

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
		.map((row) => ({ id: row.id, title: String(row.title || row.name || row.id) }))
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
