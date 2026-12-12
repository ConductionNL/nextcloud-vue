/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `content.rowLink`: a row opens a page of another app.
 *
 * @spec openspec/changes/object-list-totals-next-step-links/specs/object-list/spec.md
 */
import { rowAppHref } from '../../src/utils/rowAppLink.js'

jest.mock('@nextcloud/router', () => ({
	generateUrl: (path) => `/index.php${path}`,
}))

describe('rowAppHref', () => {
	it('fills the path from the row under the app\'s base', () => {
		expect(rowAppHref({ app: 'pipelinq', path: '/leads/{id}' }, { id: 'l 1' })).toBe('/index.php/apps/pipelinq/leads/l%201')
		expect(rowAppHref({ app: 'pipelinq', path: '/clients/{client.id}' }, { client: { id: 'c1' } })).toBe('/index.php/apps/pipelinq/clients/c1')
		expect(rowAppHref({ app: 'pipelinq', path: '/leads/{id}' }, { '@self': { id: 'l2' } })).toBe('/index.php/apps/pipelinq/leads/l2')
	})

	it('answers nothing for an unusable config or a missing value', () => {
		expect(rowAppHref(null, { id: 'a' })).toBe('')
		expect(rowAppHref({ app: '../x', path: '/a' }, { id: 'a' })).toBe('')
		expect(rowAppHref({ app: 'pipelinq', path: 'leads/{id}' }, { id: 'a' })).toBe('')
		expect(rowAppHref({ app: 'pipelinq', path: '/leads/{id}' }, {})).toBe('')
	})
})
