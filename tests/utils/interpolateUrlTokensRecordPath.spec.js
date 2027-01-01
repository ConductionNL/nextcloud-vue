/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

import { hasEmptyUrlToken, interpolateUrlTokens } from '../../src/utils/interpolateUrlTokens.js'

describe('interpolateUrlTokens record paths', () => {
	const ctx = { object: { id: 'abc', '@self': { uri: 'https://other.example:8443/index.php/apps/x/api/objects/abc?q=1' } } }

	it('fills a field of @self and keeps only the origin with |origin', () => {
		expect(interpolateUrlTokens('@object.@self.uri|origin/index.php/apps/opencatalogi/publications/@object.id', ctx))
			.toBe('https://other.example:8443/index.php/apps/opencatalogi/publications/abc')
	})

	it('reads a nested @self path without a filter', () => {
		expect(interpolateUrlTokens('@object.@self.uri', ctx)).toBe(ctx.object['@self'].uri)
	})

	it('leaves a missing @self field empty, and |origin of a non-absolute value empty', () => {
		expect(interpolateUrlTokens('@object.@self.directory|origin/x', { object: { '@self': {} } })).toBe('/x')
		expect(interpolateUrlTokens('@object.@self.uri|origin/x', { object: { '@self': { uri: '/relative' } } })).toBe('/x')
	})

	it('keeps a plain field token working', () => {
		expect(interpolateUrlTokens('/publications/@object.id.html', ctx)).toBe('/publications/abc.html')
	})
})

describe('hasEmptyUrlToken', () => {
	const ctx = { objectId: '7', object: { id: 'abc', '@self': { uri: 'https://other.example/x' } } }

	it('is false when every token fills', () => {
		expect(hasEmptyUrlToken('@object.@self.uri|origin/publications/@object.id', ctx)).toBe(false)
		expect(hasEmptyUrlToken('/static/path', ctx)).toBe(false)
	})

	it('is true when a record field is missing', () => {
		expect(hasEmptyUrlToken('@object.@self.directory|origin/x', ctx)).toBe(true)
		expect(hasEmptyUrlToken('/p/@object.slug', ctx)).toBe(true)
	})

	it('is true when the origin filter meets a relative value', () => {
		expect(hasEmptyUrlToken('@object.@self.uri|origin/x', { object: { '@self': { uri: '/relative' } } })).toBe(true)
	})

	it('is false for a non-string', () => {
		expect(hasEmptyUrlToken(undefined, ctx)).toBe(false)
	})
})
