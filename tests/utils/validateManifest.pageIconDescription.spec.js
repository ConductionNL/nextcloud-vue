import v2 from '../../src/schemas/app-manifest-v2.schema.json'
import v1 from '../../src/schemas/app-manifest.schema.json'
/**
 * Page-level `icon` and `description` are declared (#598): CnPageRenderer
 * forwards both to the dispatched page, and `$defs/page` has
 * `additionalProperties: false`, so editors and schema validators refused them.
 */
import { validateManifest } from '../../src/utils/validateManifest.js'

describe.each([['1.0.0', v1], ['2.0.0', v2]])('page icon and description (v%s)', (version, schema) => {
	it('declares both as strings on $defs/page', () => {
		const page = schema.$defs.page

		expect(page.additionalProperties).toBe(false)
		expect(page.properties.icon.type).toBe('string')
		expect(page.properties.description.type).toBe('string')
	})

	it('validates a page that carries them', () => {
		const manifest = {
			version,
			menu: [],
			pages: [{ id: 't', route: '/t', type: 'index', title: 'T', icon: 'Ticket', description: 'All tickets', config: { register: 'r', schema: 's' } }],
		}

		expect(validateManifest(manifest).errors).toEqual([])
	})
})
