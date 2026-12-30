/**
 * #1420 case 3: in a collectionUrl list the copy dialogs read a foreign
 * row's links under that row's own register and schema, not the page's.
 */
import CnIndexPage from '@/components/CnIndexPage/CnIndexPage.vue'

function context(target) {
	const ctx = {
		copyRegisterSlug: 'page-register',
		copySchemaSlug: 'page-schema',
		rowTypeTarget: () => target,
	}
	ctx.copyPair = CnIndexPage.methods.copyPair.bind(ctx)
	return ctx
}

describe('CnIndexPage copy dialog pair (#1420)', () => {
	it('uses a foreign row\'s own pair', () => {
		const ctx = context({ register: 'other-register', schema: 'other-schema', type: 'other-register-other-schema' })
		expect(ctx.copyPair({ id: '1' })).toEqual({ register: 'other-register', schema: 'other-schema' })
	})

	it('uses the page\'s pair for its own rows and without an item', () => {
		const ctx = context(null)
		expect(ctx.copyPair({ id: '1' })).toEqual({ register: 'page-register', schema: 'page-schema' })
		expect(ctx.copyPair(undefined)).toEqual({ register: 'page-register', schema: 'page-schema' })
	})
})
