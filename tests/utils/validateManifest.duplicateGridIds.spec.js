/**
 * Tests for the non-fatal warning on grid items of one page that share an id.
 */

import { validateManifest } from '../../src/utils/validateManifest.js'

const V2_SCHEMA_URL = 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json'

/**
 * A minimal v2 manifest with one detail page of the given config.
 *
 * @param {object} config The page's config.
 * @return {object} The manifest.
 */
function manifestWith(config) {
	return {
		$schema: V2_SCHEMA_URL,
		version: '1.0.0',
		menu: [{ id: 'agents', label: 'Agents', route: 'agents', order: 10 }],
		pages: [{ id: 'agents', route: '/agents/:id', type: 'detail', title: 'Agent', config: { register: 'app', schema: 'agent', ...config } }],
	}
}

const cell = (id, widgetId, gridY) => ({ id, widgetId, gridX: 0, gridY, gridWidth: 12, gridHeight: 4 })

describe('validateManifest — grid items sharing an id', () => {
	it('warns once per shared layout id, without failing the manifest', () => {
		const result = validateManifest(manifestWith({
			layout: [cell('11', 'agent-eval-baseline', 0), cell('11', 'agent-tool-activity', 4), cell(11, 'agent-builds', 8), cell('12', 'agent-ratings', 12)],
		}))
		const shared = result.warnings.filter((w) => w.includes('more than one item'))
		expect(shared).toEqual(['pages[0]/config/layout: id "11" is used by more than one item; give every grid item its own id, or the grid swaps their places'])
	})

	it('says nothing when every layout id is its own', () => {
		const result = validateManifest(manifestWith({
			layout: [cell('1', 'agent-core', 0), cell('2', 'agent-builds', 4)],
		}))
		expect((result.warnings || []).filter((w) => w.includes('more than one item'))).toEqual([])
	})
})
