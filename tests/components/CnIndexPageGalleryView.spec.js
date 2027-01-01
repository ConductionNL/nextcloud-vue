/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnIndexPage offers a gallery view when `viewModes` lists it and the page declares `gallery`.
 *
 * @spec openspec/changes/index-page-gallery-view
 */
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'
import { COVER_KEY } from '../../src/components/CnIndexPage/galleryCards.js'

jest.mock('@nextcloud/router', () => ({ generateUrl: (route, params = {}) => route.replace(/\{(\w+)\}/g, (_, key) => String(params[key])) }))

const { computed } = CnIndexPage

/**
 * The view-toggle modes for a page context.
 *
 * @param {object} ctx The page context.
 * @return {Array<string>}
 */
function toggleModes(ctx) {
	return computed.effectiveToggleModes.call({ customViewEntries: [], availableViewModes: ['cards', 'table'], treeAvailable: false, viewGallery: ctx.gallery || null, ...ctx })
}

describe('the gallery view of CnIndexPage', () => {
	it('is offered when viewModes lists it and the page declares a gallery', () => {
		expect(toggleModes({ viewModes: ['table', 'gallery'], gallery: { coverField: 'photo' } })).toEqual(['table', 'gallery'])
	})

	it('is not offered without a gallery block', () => {
		expect(toggleModes({ viewModes: ['table', 'gallery'], gallery: null })).toEqual(['table'])
	})

	it('accepts gallery as a view mode', () => {
		expect(CnIndexPage.props.availableViewModes.validator(['gallery', 'table'])).toBe(true)
	})

	it('draws the rows with their cover, title field and card fields', () => {
		const ctx = {
			gallery: { coverField: 'photo', titleField: 'name', cardFields: ['a', 'b', 'c', 'd', 'e'], cardSize: 'large' },
			displayObjects: [{ id: 'r1', name: 'Bridge', photo: 'https://example.org/bridge.png' }, { id: 'r2', name: 'Tower' }],
			effectiveSchema: { configuration: {} },
		}
		// The computeds read `viewGallery`, the page gallery merged under a saved view's own.
		ctx.viewGallery = ctx.gallery
		const cards = computed.galleryObjects.call(ctx)
		expect(cards[0][COVER_KEY]).toBe('https://example.org/bridge.png')
		expect(cards[1][COVER_KEY]).toBeUndefined()
		expect(computed.galleryCardSchema.call(ctx).configuration).toEqual({ objectImageField: COVER_KEY, objectNameField: 'name' })
		expect(computed.galleryFields.call(ctx)).toEqual(['a', 'b', 'c', 'd'])
		expect(computed.galleryCardSize.call(ctx)).toBe('large')
		expect(computed.galleryCardSize.call({ viewGallery: {} })).toBe('medium')
	})

	it('hands the record without its cover to a click', () => {
		const card = { id: 'r1', [COVER_KEY]: 'x' }
		expect(CnIndexPage.methods.recordOfCard(card)).toEqual({ id: 'r1' })
	})
})

describe('the gallery template of CnIndexPage', () => {
	it('hands the schema icon to the cards as the empty-cover fallback', () => {
		const source = require('fs').readFileSync(require.resolve('../../src/components/CnIndexPage/CnIndexPage.vue'), 'utf8')
		const gallery = source.slice(source.indexOf('class="cn-index-page__gallery"'), source.indexOf('<CnObjectCalendar'))
		expect(gallery).toContain(':imageFallbackIcon="resolvedIcon || \'ImageOutline\'"')
		expect(computed.resolvedIcon.call({ icon: '', effectiveSchema: { icon: 'Bridge' } })).toBe('Bridge')
	})
})
