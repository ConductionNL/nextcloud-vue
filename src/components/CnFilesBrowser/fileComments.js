/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The comments Nextcloud stores against a file, over its comments DAV
 * endpoint (`/remote.php/dav/comments/files/{fileId}`).
 *
 * Pure functions over an injected client, so every rule is testable without
 * a server. The library stores no comment of its own: the platform owns them.
 */
import axios from '@nextcloud/axios'
import { generateRemoteUrl } from '@nextcloud/router'

const OC_NS = 'http://owncloud.org/ns'
const DAV_NS = 'DAV:'

/**
 * The DAV property a PROPFIND asks for to learn how many comments a file has.
 *
 * @type {string}
 */
export const COMMENTS_COUNT_PROPERTY = '{http://owncloud.org/ns}comments-count'

/**
 * The comments collection of one file, relative to the DAV root.
 *
 * @param {number|string} fileId The Nextcloud file id.
 * @return {string} The path, e.g. `/comments/files/42`.
 */
export function commentsPath(fileId) {
	const id = String(fileId ?? '').replace(/[^0-9]/g, '')
	return `/comments/files/${id}`
}

/**
 * The REPORT body that lists a file's comments.
 *
 * @param {number} [limit] How many comments at most.
 * @return {string} The XML body.
 */
export function commentsReportBody(limit = 200) {
	return '<?xml version="1.0"?>'
		+ `<oc:filter-comments xmlns:d="${DAV_NS}" xmlns:oc="${OC_NS}">`
		+ `<oc:limit>${Number(limit) || 200}</oc:limit><oc:offset>0</oc:offset>`
		+ '</oc:filter-comments>'
}

/**
 * The PROPFIND body that reads one comment back after it was posted.
 *
 * @return {string} The XML body.
 */
export function commentPropfindBody() {
	const props = ['id', 'message', 'actorType', 'actorId', 'actorDisplayName', 'creationDateTime', 'verb']
		.map((name) => `<oc:${name} />`).join('')
	return `<?xml version="1.0"?><d:propfind xmlns:d="${DAV_NS}" xmlns:oc="${OC_NS}"><d:prop>${props}</d:prop></d:propfind>`
}

/**
 * The text of the first child of `element` with this namespace and local name.
 *
 * @param {Element} element The parent.
 * @param {string} ns The namespace.
 * @param {string} name The local name.
 * @return {string} The text, '' when absent.
 */
function textOf(element, ns, name) {
	const found = element.getElementsByTagNameNS(ns, name)
	return found.length > 0 ? (found[0].textContent || '') : ''
}

/**
 * The comments in a multistatus answer, newest first. A response with no
 * comment id (the collection itself) is skipped.
 *
 * @param {string} xml The REPORT or PROPFIND answer.
 * @return {Array<{id: string, message: string, actorType: string, actorId: string, actorDisplayName: string, creationDateTime: string, verb: string}>} The comments.
 */
export function parseComments(xml) {
	if (typeof xml !== 'string' || xml.trim() === '') {
		return []
	}
	const doc = new DOMParser().parseFromString(xml, 'application/xml')
	const out = []
	Array.from(doc.getElementsByTagNameNS(DAV_NS, 'response')).forEach((response) => {
		const id = textOf(response, OC_NS, 'id')
		if (id === '') {
			return
		}
		out.push({
			id,
			message: textOf(response, OC_NS, 'message'),
			actorType: textOf(response, OC_NS, 'actorType'),
			actorId: textOf(response, OC_NS, 'actorId'),
			actorDisplayName: textOf(response, OC_NS, 'actorDisplayName') || textOf(response, OC_NS, 'actorId'),
			creationDateTime: textOf(response, OC_NS, 'creationDateTime'),
			verb: textOf(response, OC_NS, 'verb'),
		})
	})
	return sortNewestFirst(out)
}

/**
 * Comments ordered newest first, on the server's moment; ties on the higher id.
 *
 * @param {Array<{id: string, creationDateTime: string}>} comments The comments.
 * @return {Array} A new, sorted array.
 */
export function sortNewestFirst(comments) {
	return [...comments].sort((a, b) => {
		const delta = (Date.parse(b.creationDateTime) || 0) - (Date.parse(a.creationDateTime) || 0)
		return delta !== 0 ? delta : (Number(b.id) || 0) - (Number(a.id) || 0)
	})
}

/**
 * An error carrying the HTTP status, so a caller can tell a refusal from an outage.
 *
 * @param {string} message What failed.
 * @param {number|null} status The HTTP status, null without an answer.
 * @return {Error} The error.
 */
function commentsError(message, status) {
	const error = new Error(message)
	error.status = status
	return error
}

/**
 * Send one request through the client and refuse anything outside 2xx.
 *
 * @param {object} client The client (see createCommentsClient).
 * @param {object} request `{ method, path, data, headers }`.
 * @return {Promise<{status: number, data: string, headers: object}>} The answer.
 */
async function send(client, request) {
	let answer
	try {
		answer = await client.request(request)
	} catch (err) {
		const status = err?.response?.status ?? err?.status ?? null
		throw commentsError(`${request.method} ${request.path} failed`, status)
	}
	if (!answer || answer.status < 200 || answer.status >= 300) {
		throw commentsError(`${request.method} ${request.path} failed`, answer?.status ?? null)
	}
	return answer
}

/**
 * A file's comments, newest first.
 *
 * @param {object} client The client.
 * @param {number|string} fileId The file id.
 * @return {Promise<Array>} The comments.
 */
export async function readComments(client, fileId) {
	const answer = await send(client, {
		method: 'REPORT',
		path: commentsPath(fileId),
		data: commentsReportBody(),
		headers: { 'Content-Type': 'application/xml; charset=utf-8' },
	})
	return parseComments(answer.data)
}

/**
 * The comment id in a Content-Location header (`.../comments/files/42/17` gives `17`).
 *
 * @param {object} headers The answer's headers.
 * @return {string} The id, '' when the header is missing.
 */
export function commentIdFromLocation(headers) {
	const location = headers?.['content-location'] ?? headers?.['Content-Location'] ?? ''
	const match = /\/(\d+)\/?$/.exec(String(location))
	return match ? match[1] : ''
}

/**
 * Post a comment on a file and return it as the server stored it, so its
 * author and moment come from the server, never from the browser's clock.
 *
 * @param {object} client The client.
 * @param {number|string} fileId The file id.
 * @param {string} message The text.
 * @return {Promise<object>} The stored comment.
 */
export async function postComment(client, fileId, message) {
	const text = String(message ?? '').trim()
	if (text === '') {
		throw commentsError('An empty comment is not posted', null)
	}
	const answer = await send(client, {
		method: 'POST',
		path: commentsPath(fileId),
		data: JSON.stringify({ actorType: 'users', verb: 'comment', message: text }),
		headers: { 'Content-Type': 'application/json' },
	})
	const id = commentIdFromLocation(answer.headers)
	if (id === '') {
		throw commentsError('The server did not say where the comment was stored', answer.status)
	}
	const stored = await send(client, {
		method: 'PROPFIND',
		path: `${commentsPath(fileId)}/${id}`,
		data: commentPropfindBody(),
		headers: { 'Content-Type': 'application/xml; charset=utf-8', Depth: '0' },
	})
	const [comment] = parseComments(stored.data)
	if (!comment) {
		throw commentsError('The stored comment could not be read back', stored.status)
	}
	return comment
}

/**
 * Delete a comment. A refusal (somebody else's comment) is thrown with its
 * status, never swallowed.
 *
 * @param {object} client The client.
 * @param {number|string} fileId The file id.
 * @param {string} commentId The comment id.
 * @return {Promise<void>}
 */
export async function deleteComment(client, fileId, commentId) {
	const id = String(commentId ?? '').replace(/[^0-9]/g, '')
	await send(client, { method: 'DELETE', path: `${commentsPath(fileId)}/${id}`, data: null, headers: {} })
}

const availability = new Map()

/**
 * Whether this instance answers on the comments endpoint, asked once per
 * browser (per DAV root) and remembered. A 404 or 405 (Comments app off)
 * means no comments here; any other failure is not taken as an answer about
 * the instance, so the action stays and a click surfaces the error.
 *
 * @param {object} client The client.
 * @return {Promise<boolean>} True when the comments endpoint answers.
 */
export function commentsAvailable(client) {
	const key = client?.root || 'default'
	if (!availability.has(key)) {
		const probe = send(client, {
			method: 'PROPFIND',
			path: '/comments/files',
			data: null,
			headers: { Depth: '0' },
		}).then(() => true, (err) => !(err.status === 404 || err.status === 405))
		availability.set(key, probe)
	}
	return availability.get(key)
}

/**
 * Forget what was learned about availability (tests, a sign-in change).
 *
 * @return {void}
 */
export function resetCommentsAvailability() {
	availability.clear()
}

/**
 * The default client: requests under the signed-in user's DAV root through
 * Nextcloud's axios (CSRF token included).
 *
 * @param {string} [root] The DAV root URL; defaults to `/remote.php/dav`.
 * @return {{root: string, request: function(object): Promise<object>}} The client.
 */
export function createCommentsClient(root = generateRemoteUrl('dav')) {
	const base = String(root).replace(/\/+$/, '')
	return {
		root: base,
		async request({ method, path, data, headers }) {
			const response = await axios.request({
				method,
				url: `${base}${path}`,
				data: data ?? undefined,
				headers,
				responseType: 'text',
				transformResponse: [(body) => body],
			})
			return { status: response.status, data: response.data, headers: response.headers || {} }
		},
	}
}

/**
 * The comment count a node carries from its PROPFIND, 0 when absent.
 *
 * @param {object} node A files node.
 * @return {number} The count.
 */
export function commentsCountOf(node) {
	const attributes = node?.attributes
	if (!attributes || typeof attributes !== 'object') {
		return 0
	}
	const raw = attributes['comments-count'] ?? attributes[COMMENTS_COUNT_PROPERTY]
	const count = Number(raw)
	return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0
}
