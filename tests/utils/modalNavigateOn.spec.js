/**
 * Tests for `navigateOn` on a modal registry entry: the route a finished modal opens.
 */

import { resolveModalNavigateTarget } from '../../src/utils/modalNavigateOn.js'

const navigateOn = { event: 'saved', route: 'ArticleDetail', params: { id: '@payload.id' } }

describe('resolveModalNavigateTarget', () => {
	it('opens the route with the id from the payload', () => {
		expect(resolveModalNavigateTarget(navigateOn, { id: 'a-1', uuid: 'u-1' }))
			.toEqual({ name: 'ArticleDetail', params: { id: 'a-1' } })
	})

	it('falls back to the uuid when the payload has no id', () => {
		expect(resolveModalNavigateTarget(navigateOn, { uuid: 'u-2' }))
			.toEqual({ name: 'ArticleDetail', params: { id: 'u-2' } })
	})

	it('stays put when the payload has no id or uuid', () => {
		expect(resolveModalNavigateTarget(navigateOn, {})).toBeNull()
		expect(resolveModalNavigateTarget(navigateOn, { id: '' })).toBeNull()
		expect(resolveModalNavigateTarget(navigateOn, null)).toBeNull()
	})

	it('reads a nested payload path and keeps a literal param as written', () => {
		const nested = { event: 'done', route: 'Thing', params: { id: '@payload.object.key', tab: 'files' } }
		expect(resolveModalNavigateTarget(nested, { object: { key: 7 } }))
			.toEqual({ name: 'Thing', params: { id: '7', tab: 'files' } })
	})

	it('has no target without a route', () => {
		expect(resolveModalNavigateTarget(undefined, {})).toBeNull()
		expect(resolveModalNavigateTarget({ event: 'saved' }, {})).toBeNull()
	})
})
