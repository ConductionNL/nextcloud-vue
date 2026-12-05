import { commentIdFromLocation, commentsAvailable, commentsCountOf, commentsPath, deleteComment, parseComments, postComment, readComments, resetCommentsAvailability } from '../../src/components/CnFilesBrowser/fileComments.js'
/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The comments DAV client: pure functions over an injected client.
 *
 * @spec openspec/changes/file-comments-in-the-files-browser/specs/files-browser/spec.md
 */
import { multistatus } from '../fixtures/commentsMultistatus.js'

const OLD = { id: '7', message: 'First look', actorId: 'lars', name: 'Lars de Koning', at: 'Mon, 30 Nov 2026 09:00:00 GMT' }
const NEW = { id: '9', message: 'Signed copy attached', actorId: 'karin', name: 'Karin de Wit', at: 'Fri, 04 Dec 2026 14:30:00 GMT' }

/**
 * A client answering from a table of handlers by method.
 *
 * @param {object} handlers `{ METHOD: (request) => answer }`.
 * @return {{request: Function, calls: Array}} The client.
 */
function fakeClient(handlers) {
	const calls = []
	return {
		root: `fake-${Math.random()}`,
		calls,
		async request(request) {
			calls.push(request)
			return handlers[request.method](request)
		},
	}
}

describe('the comments DAV client', () => {
	beforeEach(() => resetCommentsAvailability())

	it('reads a file\'s comments newest first', async () => {
		const client = fakeClient({ REPORT: () => ({ status: 207, data: multistatus([OLD, NEW]), headers: {} }) })
		const comments = await readComments(client, 42)
		expect(client.calls[0].path).toBe('/comments/files/42')
		expect(client.calls[0].data).toContain('oc:filter-comments')
		expect(comments.map((c) => c.id)).toEqual(['9', '7'])
		expect(comments[0]).toMatchObject({ message: 'Signed copy attached', actorId: 'karin', actorDisplayName: 'Karin de Wit' })
	})

	it('returns the stored comment after a post, author and moment from the server', async () => {
		const client = fakeClient({
			POST: () => ({ status: 201, data: '', headers: { 'content-location': '/remote.php/dav/comments/files/42/9' } }),
			PROPFIND: () => ({ status: 207, data: multistatus([NEW]), headers: {} }),
		})
		const stored = await postComment(client, 42, '  Signed copy attached ')
		expect(JSON.parse(client.calls[0].data)).toEqual({ actorType: 'users', verb: 'comment', message: 'Signed copy attached' })
		expect(client.calls[1]).toMatchObject({ method: 'PROPFIND', path: '/comments/files/42/9' })
		expect(stored).toMatchObject({ id: '9', actorId: 'karin', creationDateTime: NEW.at })
	})

	it('surfaces a refused delete of somebody else\'s comment', async () => {
		const client = fakeClient({
			DELETE: () => {
				throw Object.assign(new Error('no'), { response: { status: 403 } })
			},
		})
		await expect(deleteComment(client, 42, '7')).rejects.toMatchObject({ status: 403 })
		expect(client.calls[0]).toMatchObject({ method: 'DELETE', path: '/comments/files/42/7' })
	})

	it('treats a 404 on the comments endpoint as no comments here, asked once', async () => {
		const client = fakeClient({ PROPFIND: () => ({ status: 404, data: '', headers: {} }) })
		const answers = await Promise.all([1, 2, 3, 4, 5].map(() => commentsAvailable(client)))
		expect(answers).toEqual([false, false, false, false, false])
		expect(client.calls).toHaveLength(1)
	})

	it('keeps the action on a failure that says nothing about the instance', async () => {
		const client = fakeClient({ PROPFIND: () => ({ status: 500, data: '', headers: {} }) })
		expect(await commentsAvailable(client)).toBe(true)
		const ok = fakeClient({ PROPFIND: () => ({ status: 207, data: '', headers: {} }) })
		expect(await commentsAvailable(ok)).toBe(true)
	})

	it('reads the parts it needs', () => {
		expect(commentsPath('42')).toBe('/comments/files/42')
		expect(commentIdFromLocation({ 'content-location': '/remote.php/dav/comments/files/42/17' })).toBe('17')
		expect(commentIdFromLocation({})).toBe('')
		expect(parseComments('')).toEqual([])
		expect(commentsCountOf({ attributes: { 'comments-count': 3 } })).toBe(3)
		expect(commentsCountOf({ attributes: { '{http://owncloud.org/ns}comments-count': '11' } })).toBe(11)
		expect(commentsCountOf({ attributes: {} })).toBe(0)
		expect(commentsCountOf({})).toBe(0)
	})
})
