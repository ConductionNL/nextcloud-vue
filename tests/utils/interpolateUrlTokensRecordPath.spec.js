/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

import { describe, it, expect } from 'vitest'
import { interpolateUrlTokens } from '../../src/utils/interpolateUrlTokens.js'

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
