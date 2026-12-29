/**
 * Tests for the multipart body of an action form with a file field.
 *
 * Spec: openspec/changes/form-page-action-mode
 */

import { buildMultipartPayload } from '../../src/utils/multipartPayload.js'

const fields = [
	{ key: 'file', type: 'file' },
	{ key: 'year', type: 'string' },
]

describe('buildMultipartPayload', () => {
	it('returns null when no file field holds a file', () => {
		expect(buildMultipartPayload({ year: '2026', file: '' }, fields)).toBeNull()
		expect(buildMultipartPayload({ year: '2026' }, [{ key: 'year', type: 'string' }])).toBeNull()
	})

	it('turns a base64 data URL into a file part and sends the rest as text', async () => {
		const body = buildMultipartPayload({ file: 'data:text/plain;base64,aGVsbG8=', year: '2026', tags: ['a', 'b'] }, fields)

		expect(body).toBeInstanceOf(FormData)
		const part = body.get('file')
		expect(part.size).toBe(5)
		expect(part.type).toBe('text/plain')
		expect(body.get('year')).toBe('2026')
		expect(body.get('tags')).toBe('["a","b"]')
	})

	it('decodes a plain data URL and skips empty values', () => {
		const body = buildMultipartPayload({ file: 'data:text/csv,a%2Cb', year: null }, fields)

		expect(body.get('file').type).toBe('text/csv')
		expect(body.get('file').size).toBe(3)
		expect(body.has('year')).toBe(false)
	})
})
