/**
 * Tests for the app-manifest JSON Schema and the FE validator that
 * checks against it. Covers REQ-JMR-001 from the json-manifest-renderer
 * spec, exercised against the fixtures in tests/fixtures.
 *
 * Note: the FE validator is the hand-rolled `validateManifest` (see
 * src/utils/validateManifest.js) which covers the rules that matter at
 * runtime (required fields, semver, closed page-type enum, page id
 * uniqueness, dependencies type, custom-page component requirement).
 * The full schema with `additionalProperties:false` and `format` URI
 * checks is enforced by Ajv in the BE / hydra CI validators that
 * consume the same JSON Schema file (see ConductionNL/hydra#195).
 */

import schema from '../../src/schemas/app-manifest.schema.json'
import { COMPUTE_KINDS } from '../../src/utils/computeField.js'
import { validateManifest } from '../../src/utils/validateManifest.js'
import allTypes from '../fixtures/manifest-all-types.json'
import invalidTypeConfig from '../fixtures/manifest-invalid-type-config.json'
import invalid from '../fixtures/manifest-invalid.json'
import valid from '../fixtures/manifest-valid.json'

describe('app-manifest.schema.json (metadata)', () => {
	it('declares JSON Schema draft 2020-12', () => {
		expect(schema.$schema).toBe('https://json-schema.org/draft/2020-12/schema')
	})

	it('uses the GitHub raw URL on `main` as $id', () => {
		expect(schema.$id).toBe('https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest.schema.json')
	})

	it('has a title and description', () => {
		expect(schema.title).toBe('Conduction App Manifest')
		expect(typeof schema.description).toBe('string')
	})

	it('declares page.type as a free-form string (extensible via the pageTypes registry)', () => {
		expect(schema.$defs.page.properties.type).toMatchObject({ type: 'string' })
		expect(schema.$defs.page.properties.type.enum).toBeUndefined()
	})

	it('lists version, menu, pages as top-level required fields', () => {
		expect(schema.required).toEqual(expect.arrayContaining(['version', 'menu', 'pages']))
	})

	it('disallows additional top-level properties', () => {
		expect(schema.additionalProperties).toBe(false)
	})

	it('menu item section enum is the three-section model (main / footer / settings)', () => {
		expect(schema.$defs.menuItem.properties.section.enum).toEqual(['main', 'footer', 'settings'])
	})

	it('child menu item section enum also includes footer', () => {
		expect(schema.$defs.menuItemLeaf.properties.section.enum).toEqual(['main', 'footer', 'settings'])
	})

	it('declares the nav block with includePersonalSettings + settingsLabel', () => {
		expect(schema.properties.nav).toBeDefined()
		expect(schema.properties.nav.properties.includePersonalSettings).toMatchObject({ type: 'boolean' })
		expect(schema.properties.nav.properties.settingsLabel).toMatchObject({ type: 'string' })
	})
})

describe('validateManifest (FE)', () => {
	it('passes a valid fixture exercising all four page types and nested children', () => {
		const result = validateManifest(valid)
		expect(result.valid).toBe(true)
		expect(result.errors).toEqual([])
	})

	it('rejects a non-semver version', () => {
		const result = validateManifest(invalid)
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('/version') && e.includes('semver'))).toBe(true)
	})

	it('accepts any non-empty type string by default; restrict via options.allowedTypes', () => {
		const restricted = validateManifest(invalid, { allowedTypes: ['index', 'detail', 'dashboard'] })
		expect(restricted.valid).toBe(false)
		expect(restricted.errors.some((e) => e.includes('"wizard"') && e.includes('must be one of'))).toBe(true)

		// Without the option the same fixture's "wizard" type passes the type
		// check (other rules still fire — duplicate id, missing component, etc.).
		const lenient = validateManifest(invalid)
		expect(lenient.errors.some((e) => e.includes('/pages/0/type'))).toBe(false)
	})

	it('rejects an empty page type', () => {
		const result = validateManifest({ version: '1.0.0', menu: [], pages: [{ id: 'x', route: '/x', type: '', title: 'x' }] })
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('/type must be a non-empty string'))).toBe(true)
	})

	it('rejects duplicate page ids', () => {
		const result = validateManifest(invalid)
		expect(result.errors.some((e) => e.includes('unique within pages[]'))).toBe(true)
	})

	it('rejects a custom-type page that is missing the `component` field', () => {
		const result = validateManifest(invalid)
		expect(result.errors.some((e) => e.includes('component is required when type is "custom"'))).toBe(true)
	})

	it('rejects a menu item missing its label', () => {
		const result = validateManifest(invalid)
		expect(result.errors.some((e) => e.includes('/menu/0/label'))).toBe(true)
	})

	it('returns a single error when manifest is not an object', () => {
		const result = validateManifest('not an object')
		expect(result).toEqual({ valid: false, errors: ['manifest must be an object'] })
	})
})

describe('validateManifest — extended page types (manifest-page-type-extensions)', () => {
	it('passes a fixture covering all 8 built-in page types', () => {
		const result = validateManifest(allTypes)
		expect(result.errors).toEqual([])
		expect(result.valid).toBe(true)
	})

	it('still validates v1.0 manifests against the bumped schema (backwards-compat)', () => {
		// `valid` fixture uses the original four types only.
		const result = validateManifest(valid)
		expect(result.valid).toBe(true)
	})

	it('rejects a logs page missing register+schema or source', () => {
		const result = validateManifest(invalidTypeConfig)
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('pages[0].config') && e.includes('register+schema or source'))).toBe(true)
	})

	it('rejects a settings page with empty sections', () => {
		const result = validateManifest(invalidTypeConfig)
		expect(result.errors.some((e) => e.includes('pages[1].config.sections') && e.includes('at least 1 section'))).toBe(true)
	})

	it('rejects a chat page missing both URL fields', () => {
		const result = validateManifest(invalidTypeConfig)
		expect(result.errors.some((e) => e.includes('pages[2].config') && e.includes('conversationSource, postUrl or messagesEndpoint'))).toBe(true)
	})

	it('rejects a files page missing folder', () => {
		const result = validateManifest(invalidTypeConfig)
		expect(result.errors.some((e) => e.includes('pages[3].config.folder') && e.includes('required'))).toBe(true)
	})

	it('accepts a logs page with only `source` set', () => {
		const result = validateManifest({
			version: '1.1.0',
			menu: [],
			pages: [{ id: 'l', route: '/l', type: 'logs', title: 't', config: { source: '/api/my-logs' } }],
		})
		expect(result.valid).toBe(true)
	})

	it('accepts a chat page with only `postUrl` set', () => {
		const result = validateManifest({
			version: '1.1.0',
			menu: [],
			pages: [{ id: 'c', route: '/c', type: 'chat', title: 't', config: { postUrl: '/api/post' } }],
		})
		expect(result.valid).toBe(true)
	})

	it('error path uses the JSON-path style for all four new types', () => {
		const result = validateManifest(invalidTypeConfig)
		// Each type reports a /pages/N/... style path so consumers can find the offending field.
		expect(result.errors.some((e) => e.startsWith('/pages/0/config'))).toBe(true)
		expect(result.errors.some((e) => e.startsWith('/pages/1/config/sections'))).toBe(true)
		expect(result.errors.some((e) => e.startsWith('/pages/2/config'))).toBe(true)
		expect(result.errors.some((e) => e.startsWith('/pages/3/config/folder'))).toBe(true)
	})

	it('schema declares its version as 1.9.0', () => {
		expect(schema.version).toBe('1.9.0')
	})
})

describe('validateManifest — manifest-map-widget', () => {
	const baseMap = (config) => ({
		version: '1.1.0',
		menu: [],
		pages: [{ id: 'm', route: '/m', type: 'map', title: 't', config }],
	})

	it('accepts a minimal map page', () => {
		const result = validateManifest(baseMap({ center: [52.13, 5.29] }))
		expect(result.valid).toBe(true)
	})

	it('accepts a map page with tile + wms layers and a marker dataSource.url', () => {
		const result = validateManifest(baseMap({
			center: [52.13, 5.29],
			zoom: 7,
			layers: [
				{ type: 'tile', url: 'https://x/{z}/{x}/{y}.png' },
				{ type: 'wms', url: 'https://x/wms', options: { layers: 'pand' } },
			],
			markers: {
				dataSource: { url: '/api/markers' },
				latField: 'lat',
				lngField: 'lng',
			},
		}))
		expect(result.errors).toEqual([])
		expect(result.valid).toBe(true)
	})

	it('rejects a map page missing center', () => {
		const result = validateManifest(baseMap({ zoom: 7 }))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('/center') && e.includes('length-2 array of finite numbers'))).toBe(true)
	})

	it('rejects a map page with non-finite center', () => {
		const result = validateManifest(baseMap({ center: [Number.NaN, 5.29] }))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('/center') && e.includes('finite'))).toBe(true)
	})

	it('rejects a map page with wrong-length center', () => {
		const result = validateManifest(baseMap({ center: [52.13] }))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('/center'))).toBe(true)
	})

	it('rejects a map page with non-finite zoom', () => {
		const result = validateManifest(baseMap({ center: [52, 5], zoom: 'far' }))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('/zoom') && e.includes('finite'))).toBe(true)
	})

	it('rejects a layer with an invalid type', () => {
		const result = validateManifest(baseMap({
			center: [52, 5],
			layers: [{ type: 'kml', url: 'https://x/layer.kml' }],
		}))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('layers[0]/type') && e.includes('tile | wms | wfs | geojson'))).toBe(true)
	})

	it('rejects a layer missing url (and not inline geojson)', () => {
		const result = validateManifest(baseMap({
			center: [52, 5],
			layers: [{ type: 'tile' }],
		}))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('layers[0]/url'))).toBe(true)
	})

	it('accepts an inline geojson layer with `data` instead of `url`', () => {
		const result = validateManifest(baseMap({
			center: [52, 5],
			layers: [{ type: 'geojson', data: { type: 'FeatureCollection', features: [] } }],
		}))
		expect(result.valid).toBe(true)
	})

	it('rejects a markers.dataSource that sets both url and register', () => {
		const result = validateManifest(baseMap({
			center: [52, 5],
			markers: { dataSource: { url: '/x', register: 'r', schema: 's' } },
		}))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('markers/dataSource') && e.includes('exactly one'))).toBe(true)
	})

	it('accepts a markers.dataSource with register+schema (resolver deferred but spec round-trips)', () => {
		const result = validateManifest(baseMap({
			center: [52, 5],
			markers: { dataSource: { register: 'procest', schema: 'case' } },
		}))
		expect(result.valid).toBe(true)
	})

	it('accepts inline markers.features[] without dataSource', () => {
		const result = validateManifest(baseMap({
			center: [52, 5],
			markers: { features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [5, 52] }, properties: {} }] },
		}))
		expect(result.valid).toBe(true)
	})

	it('schema description enumerates map among built-in types', () => {
		expect(schema.$defs.page.properties.type.description).toContain('map')
	})
})

describe('validateManifest — manifest-abstract-sidebar additions', () => {
	const baseManifest = (page) => ({
		version: '1.1.0',
		menu: [],
		pages: [page],
	})

	describe('index page sidebar config', () => {
		it('accepts a valid sidebar object', () => {
			const result = validateManifest(baseManifest({
				id: 'i',
				route: '/',
				type: 'index',
				title: 't',
				config: { sidebar: { enabled: true, columnGroups: [], facets: {}, showMetadata: true, search: {} } },
			}))
			expect(result.valid).toBe(true)
		})

		it('rejects sidebar that is not an object', () => {
			const result = validateManifest(baseManifest({
				id: 'i',
				route: '/',
				type: 'index',
				title: 't',
				config: { sidebar: 'enabled' },
			}))
			expect(result.errors.some((e) => e.includes('/pages/0/config/sidebar') && e.includes('must be an object'))).toBe(true)
		})

		it('rejects sidebar.enabled that is not boolean', () => {
			const result = validateManifest(baseManifest({
				id: 'i',
				route: '/',
				type: 'index',
				title: 't',
				config: { sidebar: { enabled: 'yes' } },
			}))
			expect(result.errors.some((e) => e.includes('/sidebar/enabled'))).toBe(true)
		})

		it('rejects sidebar.columnGroups that is not an array', () => {
			const result = validateManifest(baseManifest({
				id: 'i',
				route: '/',
				type: 'index',
				title: 't',
				config: { sidebar: { columnGroups: 'extra' } },
			}))
			expect(result.errors.some((e) => e.includes('/sidebar/columnGroups'))).toBe(true)
		})

		it('rejects sidebar.facets that is not an object', () => {
			const result = validateManifest(baseManifest({
				id: 'i',
				route: '/',
				type: 'index',
				title: 't',
				config: { sidebar: { facets: ['x'] } },
			}))
			expect(result.errors.some((e) => e.includes('/sidebar/facets'))).toBe(true)
		})

		it('does NOT validate index-shape sub-fields on non-index pages', () => {
			// A detail page with a `sidebar` Boolean is the legacy
			// shape — accepted as-is, no `enabled/columnGroups/...`
			// sub-field rules apply (those are index-only).
			//
			// Note: the post-`manifest-detail-sidebar-config` contract
			// requires detail `config.sidebar` to be Boolean OR Object;
			// strings are rejected. The previous behaviour (string
			// silently accepted) is INTENTIONALLY tightened here so
			// the new Object form is unambiguous.
			const result = validateManifest(baseManifest({
				id: 'd',
				route: '/d/:id',
				type: 'detail',
				title: 't',
				config: { sidebar: true },
			}))
			expect(result.valid).toBe(true)
			// And no index-only sub-field errors fired against the boolean.
			expect(result.errors.some((e) => e.includes('/sidebar/columnGroups'))).toBe(false)
		})
	})

	describe('detail page sidebarProps.tabs config', () => {
		it('accepts a valid tabs array', () => {
			const result = validateManifest(baseManifest({
				id: 'd',
				route: '/d/:id',
				type: 'detail',
				title: 't',
				config: {
					sidebarProps: {
						tabs: [
							{ id: 'a', label: 'A', widgets: [{ type: 'data' }] },
							{ id: 'b', label: 'B', component: 'X' },
						],
					},
				},
			}))
			expect(result.valid).toBe(true)
		})

		it('rejects tabs that is not an array', () => {
			const result = validateManifest(baseManifest({
				id: 'd',
				route: '/d/:id',
				type: 'detail',
				title: 't',
				config: { sidebarProps: { tabs: 'oops' } },
			}))
			expect(result.errors.some((e) => e.includes('/sidebarProps/tabs') && e.includes('must be an array'))).toBe(true)
		})

		it('rejects a tab missing id', () => {
			const result = validateManifest(baseManifest({
				id: 'd',
				route: '/d/:id',
				type: 'detail',
				title: 't',
				config: { sidebarProps: { tabs: [{ label: 'A', component: 'X' }] } },
			}))
			expect(result.errors.some((e) => e.includes('/tabs/0/id'))).toBe(true)
		})

		it('rejects a tab missing label', () => {
			const result = validateManifest(baseManifest({
				id: 'd',
				route: '/d/:id',
				type: 'detail',
				title: 't',
				config: { sidebarProps: { tabs: [{ id: 'a', component: 'X' }] } },
			}))
			expect(result.errors.some((e) => e.includes('/tabs/0/label'))).toBe(true)
		})

		it('rejects duplicate tab ids', () => {
			const result = validateManifest(baseManifest({
				id: 'd',
				route: '/d/:id',
				type: 'detail',
				title: 't',
				config: {
					sidebarProps: {
						tabs: [
							{ id: 'same', label: 'A', component: 'X' },
							{ id: 'same', label: 'B', component: 'Y' },
						],
					},
				},
			}))
			expect(result.errors.some((e) => e.includes('/tabs/1/id') && e.includes('unique'))).toBe(true)
		})

		it('rejects a tab declaring both widgets and component', () => {
			const result = validateManifest(baseManifest({
				id: 'd',
				route: '/d/:id',
				type: 'detail',
				title: 't',
				config: {
					sidebarProps: {
						tabs: [{ id: 'a', label: 'A', widgets: [{ type: 'data' }], component: 'X' }],
					},
				},
			}))
			expect(result.errors.some((e) => e.includes('/tabs/0') && e.includes('widgets OR component'))).toBe(true)
		})

		it('does NOT validate tabs on non-detail pages', () => {
			const result = validateManifest(baseManifest({
				id: 'i',
				route: '/',
				type: 'index',
				title: 't',
				config: { sidebarProps: { tabs: 'oops-but-not-checked' } },
			}))
			// No error about pages[0].config.sidebarProps.tabs because the page is not type=detail.
			expect(result.errors.some((e) => e.includes('/sidebarProps/tabs'))).toBe(false)
		})
	})

	describe('schema metadata bump', () => {
		it('bumps the schema version field to at least 1.3.0 (current: 1.9.0)', () => {
			// 1.3.0 introduced sidebarComponent/slots; 1.4.0 adds runtime + visibleIf context predicates.
			// 1.5.0 adds the `action` field (closed enum: "user-settings") to menuItem + menuItemLeaf.
			// 1.6.0 adds the `dateChip` boolean to the layoutItem $def (custom-widget date chip opt-in).
			// 1.7.0 adds the top-level `credentials[]` array (credential-broker capability).
			expect(schema.version).toBe('1.9.0')
		})

		it("page.config description references the new 'sidebar' field", () => {
			expect(schema.$defs.page.properties.config.description).toContain('sidebar')
		})
	})
})

// `manifest-settings-rich-sections` — extending the settings section
// shape with `component` and `widgets[]` body kinds (REQ-MSRS-1..6).
describe('validateManifest — settings rich sections (manifest-settings-rich-sections)', () => {
	const richFixture = require('../fixtures/manifest-settings-rich.json')

	const settingsPage = (sections) => ({
		version: '1.1.0',
		menu: [],
		pages: [{
			id: 'app-settings',
			route: '/settings',
			type: 'settings',
			title: 'myapp.settings.title',
			config: { saveEndpoint: '/api/x', sections },
		}],
	})

	it('REQ-MSRS-1: bare-fields section keeps validating (back-compat)', () => {
		const result = validateManifest(settingsPage([
			{ title: 'g', fields: [{ key: 'x', type: 'boolean', label: 'X' }] },
		]))
		expect(result.valid).toBe(true)
	})

	it('REQ-MSRS-1: component-only section is valid', () => {
		const result = validateManifest(settingsPage([
			{ title: 'g', component: 'MyPanel', props: { foo: 1 } },
		]))
		expect(result.valid).toBe(true)
	})

	it('REQ-MSRS-1: widgets-only section is valid', () => {
		const result = validateManifest(settingsPage([
			{
				title: 'g',
				widgets: [{ type: 'version-info', props: { appName: 'X', appVersion: '1' } }],
			},
		]))
		expect(result.valid).toBe(true)
	})

	it('REQ-MSRS-1: section declaring fields + widgets is rejected (mixed body)', () => {
		const result = validateManifest(settingsPage([
			{
				title: 'g',
				fields: [{ key: 'x', type: 'boolean', label: 'X' }],
				widgets: [{ type: 'version-info', props: { appName: 'X', appVersion: '1' } }],
			},
		]))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('must declare exactly one of fields | component | widgets'))).toBe(true)
	})

	it('REQ-MSRS-1: section declaring component + widgets is rejected (mixed body)', () => {
		const result = validateManifest(settingsPage([
			{
				title: 'g',
				component: 'MyPanel',
				widgets: [{ type: 'version-info', props: { appName: 'X', appVersion: '1' } }],
			},
		]))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('must declare exactly one of fields | component | widgets'))).toBe(true)
	})

	it('REQ-MSRS-1: empty-body section is rejected', () => {
		const result = validateManifest(settingsPage([
			{ title: 'g' },
		]))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('must declare exactly one of fields | component | widgets'))).toBe(true)
	})

	it('REQ-MSRS-2: widgets[] entry without `type` is rejected', () => {
		const result = validateManifest(settingsPage([
			{ title: 'g', widgets: [{ props: { foo: 1 } }] },
		]))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('/widgets/0/type'))).toBe(true)
	})

	it('REQ-MSRS-2: widgets[] entry with empty-string `type` is rejected', () => {
		const result = validateManifest(settingsPage([
			{ title: 'g', widgets: [{ type: '' }] },
		]))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('/widgets/0/type'))).toBe(true)
	})

	it('REQ-MSRS-5: rich fixture validates with errors=[] (covers all flavors)', () => {
		const result = validateManifest(richFixture)
		expect(result.errors).toEqual([])
		expect(result.valid).toBe(true)
	})

	it('REQ-MSRS-6: schema description names the new section keys + built-in widget types', () => {
		const description = schema.$defs.page.properties.config.description
		expect(description).toContain('component')
		expect(description).toContain('widgets')
		expect(description).toContain('version-info')
		expect(description).toContain('register-mapping')
	})

	it('REQ-MSRS-6: schema top-level version field is at 1.9.0 (1.4.0 adds runtime+visibleIf; 1.5.0 adds menuItem.action; 1.6.0 adds layoutItem.dateChip; 1.7.0 adds top-level credentials[]; 1.8.0 adds HARD/SOFT dependency entries; 1.9.0 adds widgetDef.placeholder)', () => {
		expect(schema.version).toBe('1.9.0')
	})
})

// REQ-MDSC-7 / REQ-MDSC-8 — manifest-detail-sidebar-config.
//
// Adds:
//   - Per-page top-level `sidebar` field (sibling of `config`,
//     applies to every page type including `type:"custom"`).
//   - Object form for `config.sidebar` on detail pages.
//   - `config.sidebar.show` boolean on index pages.
describe('validateManifest — manifest-detail-sidebar-config additions', () => {
	const baseManifest = (page) => ({
		version: '1.1.0',
		menu: [],
		pages: [page],
	})

	describe('per-page top-level sidebar field', () => {
		it('accepts sidebar.show: false on an index page', () => {
			const result = validateManifest(baseManifest({
				id: 'i',
				route: '/',
				type: 'index',
				title: 't',
				sidebar: { show: false },
			}))
			expect(result.valid).toBe(true)
		})

		it('accepts sidebar.show: false on a detail page', () => {
			const result = validateManifest(baseManifest({
				id: 'd',
				route: '/d/:id',
				type: 'detail',
				title: 't',
				sidebar: { show: false },
			}))
			expect(result.valid).toBe(true)
		})

		it('accepts sidebar.show: false on a custom page', () => {
			const result = validateManifest(baseManifest({
				id: 'c',
				route: '/c',
				type: 'custom',
				title: 't',
				component: 'X',
				sidebar: { show: false },
			}))
			expect(result.valid).toBe(true)
		})

		it('rejects non-object top-level sidebar', () => {
			const result = validateManifest(baseManifest({
				id: 'i',
				route: '/',
				type: 'index',
				title: 't',
				sidebar: 'no',
			}))
			expect(result.errors.some((e) => e.includes('/pages/0/sidebar') && e.includes('must be an object'))).toBe(true)
		})

		it('rejects non-boolean sidebar.show', () => {
			const result = validateManifest(baseManifest({
				id: 'i',
				route: '/',
				type: 'index',
				title: 't',
				sidebar: { show: 'maybe' },
			}))
			expect(result.errors.some((e) => e.includes('/pages/0/sidebar/show'))).toBe(true)
		})

		it('tolerates unknown sub-fields for forward-compat', () => {
			const result = validateManifest(baseManifest({
				id: 'i',
				route: '/',
				type: 'index',
				title: 't',
				sidebar: { show: false, position: 'left' },
			}))
			expect(result.valid).toBe(true)
		})

		it('schema declares the page.sidebar property', () => {
			expect(schema.$defs.page.properties.sidebar).toBeDefined()
			expect(schema.$defs.page.properties.sidebar.properties.show.type).toBe('boolean')
		})
	})

	describe('config.sidebar.show on index pages', () => {
		it('accepts show: false on the index sidebar config', () => {
			const result = validateManifest(baseManifest({
				id: 'i',
				route: '/',
				type: 'index',
				title: 't',
				config: { sidebar: { enabled: true, show: false } },
			}))
			expect(result.valid).toBe(true)
		})

		it('rejects show as a string', () => {
			const result = validateManifest(baseManifest({
				id: 'i',
				route: '/',
				type: 'index',
				title: 't',
				config: { sidebar: { enabled: true, show: 'no' } },
			}))
			expect(result.errors.some((e) => e.includes('/config/sidebar/show'))).toBe(true)
		})
	})

	describe('config.sidebar Object form on detail pages', () => {
		it('accepts the legacy Boolean form (back-compat)', () => {
			const trueResult = validateManifest(baseManifest({
				id: 'd',
				route: '/d/:id',
				type: 'detail',
				title: 't',
				config: { sidebar: true },
			}))
			expect(trueResult.valid).toBe(true)
			const falseResult = validateManifest(baseManifest({
				id: 'd',
				route: '/d/:id',
				type: 'detail',
				title: 't',
				config: { sidebar: false },
			}))
			expect(falseResult.valid).toBe(true)
		})

		it('accepts a full Object form', () => {
			const result = validateManifest(baseManifest({
				id: 'd',
				route: '/d/:id',
				type: 'detail',
				title: 't',
				config: {
					sidebar: {
						show: false,
						enabled: true,
						register: 'leads',
						schema: 'lead',
						title: 'Override',
						subtitle: 'Sub',
						hiddenTabs: ['notes'],
						tabs: [{ id: 'a', label: 'A', component: 'X' }],
					},
				},
			}))
			expect(result.valid).toBe(true)
		})

		it('rejects a non-Boolean / non-Object value', () => {
			const result = validateManifest(baseManifest({
				id: 'd',
				route: '/d/:id',
				type: 'detail',
				title: 't',
				config: { sidebar: 'opaque' },
			}))
			expect(result.errors.some((e) => e.includes('/pages/0/config/sidebar') && e.includes('boolean'))).toBe(true)
		})

		it('rejects a non-boolean show', () => {
			const result = validateManifest(baseManifest({
				id: 'd',
				route: '/d/:id',
				type: 'detail',
				title: 't',
				config: { sidebar: { show: 'maybe' } },
			}))
			expect(result.errors.some((e) => e.includes('/config/sidebar/show'))).toBe(true)
		})

		it('rejects non-string register / schema / title / subtitle', () => {
			const result = validateManifest(baseManifest({
				id: 'd',
				route: '/d/:id',
				type: 'detail',
				title: 't',
				config: { sidebar: { register: 1, schema: 2, title: 3, subtitle: 4 } },
			}))
			expect(result.errors.some((e) => e.includes('/config/sidebar/register'))).toBe(true)
			expect(result.errors.some((e) => e.includes('/config/sidebar/schema'))).toBe(true)
			expect(result.errors.some((e) => e.includes('/config/sidebar/title'))).toBe(true)
			expect(result.errors.some((e) => e.includes('/config/sidebar/subtitle'))).toBe(true)
		})

		it('rejects non-array hiddenTabs', () => {
			const result = validateManifest(baseManifest({
				id: 'd',
				route: '/d/:id',
				type: 'detail',
				title: 't',
				config: { sidebar: { hiddenTabs: 'notes' } },
			}))
			expect(result.errors.some((e) => e.includes('/config/sidebar/hiddenTabs'))).toBe(true)
		})

		it('validates tabs declared inside config.sidebar.tabs (new path)', () => {
			const result = validateManifest(baseManifest({
				id: 'd',
				route: '/d/:id',
				type: 'detail',
				title: 't',
				config: { sidebar: { tabs: [{ id: 'a', component: 'X' }] } },
			}))
			// Missing label → error.
			expect(result.errors.some((e) => e.includes('/config/sidebar/tabs/0/label'))).toBe(true)
		})
	})

	describe('schema metadata stability', () => {
		it('schema version is at 1.9.0 (1.5.0 adds menuItem.action; 1.6.0 adds layoutItem.dateChip; 1.7.0 adds credentials[]; 1.8.0 adds HARD/SOFT deps)', () => {
			// `manifest-detail-sidebar-config` kept version at 1.1.0; `manifest-config-refs`
			// bumped to 1.2.0; `manifest-card-index-component` + `manifest-actions-dispatch`
			// bumped to 1.3.0; `manifest-visible-if-context` bumps to 1.4.0;
			// `manifest-user-settings-action` bumps to 1.5.0;
			// `layoutItem.dateChip` (custom-widget date chip) bumps to 1.6.0;
			// top-level `credentials[]` (credential-broker capability) bumps to 1.7.0.
			expect(schema.version).toBe('1.9.0')
		})

		it('mentions config.sidebar.show in the page.config description', () => {
			expect(schema.$defs.page.properties.config.description).toContain('config.sidebar.show')
		})
	})

	describe('manifest-card-index-component additions', () => {
		it('documents cardComponent in the page.config description', () => {
			expect(schema.$defs.page.properties.config.description).toContain('cardComponent')
		})

		it('validates a type:"index" page with cardComponent set', () => {
			const result = validateManifest({
				version: '1.3.0',
				menu: [],
				pages: [{
					id: 'orgs',
					route: '/organisations',
					type: 'index',
					title: 'Organisations',
					config: {
						register: 'softwarecatalog',
						schema: 'organisation',
						cardComponent: 'OrganisatieCard',
					},
				}],
			})
			expect(result.valid).toBe(true)
			expect(result.errors).toEqual([])
		})

		it('still validates a type:"index" page WITHOUT cardComponent (backwards compat)', () => {
			const result = validateManifest({
				version: '1.2.0',
				menu: [],
				pages: [{
					id: 'orgs',
					route: '/organisations',
					type: 'index',
					title: 'Organisations',
					config: {
						register: 'softwarecatalog',
						schema: 'organisation',
					},
				}],
			})
			expect(result.valid).toBe(true)
			expect(result.errors).toEqual([])
		})
	})

	describe('manifest-sidebar-show.json fixture', () => {
		const fixture = require('../fixtures/manifest-sidebar-show.json')

		it('passes validateManifest end-to-end', () => {
			const result = validateManifest(fixture)
			expect(result.valid).toBe(true)
			expect(result.errors).toEqual([])
		})

		it('exercises sidebar.show on all three page types', () => {
			const types = fixture.pages.map((p) => p.type)
			expect(types).toEqual(expect.arrayContaining(['index', 'detail', 'custom']))
			const customPage = fixture.pages.find((p) => p.type === 'custom')
			expect(customPage.sidebar.show).toBe(false)
		})
	})

	describe('manifest-named-view-sidebar additions (REQ-MNVS)', () => {
		it('documents sidebarComponent on the page $def', () => {
			expect(schema.$defs.page.properties.sidebarComponent).toBeDefined()
			expect(schema.$defs.page.properties.sidebarComponent.type).toBe('string')
			expect(schema.$defs.page.properties.sidebarComponent.minLength).toBe(1)
		})

		it('validates a page with sidebarComponent set', () => {
			const result = validateManifest({
				version: '1.3.0',
				menu: [],
				pages: [{
					id: 'search',
					route: '/search',
					type: 'custom',
					title: 'Search',
					component: 'SearchPage',
					sidebarComponent: 'SearchSideBar',
				}],
			})
			expect(result.valid).toBe(true)
			expect(result.errors).toEqual([])
		})

		it('still validates a page WITHOUT sidebarComponent (backwards compat)', () => {
			const result = validateManifest({
				version: '1.0.0',
				menu: [],
				pages: [{
					id: 'home',
					route: '/',
					type: 'index',
					title: 'home',
				}],
			})
			expect(result.valid).toBe(true)
			expect(result.errors).toEqual([])
		})

		it('rejects a non-string sidebarComponent', () => {
			const result = validateManifest({
				version: '1.0.0',
				menu: [],
				pages: [{
					id: 'search',
					route: '/search',
					type: 'custom',
					title: 'Search',
					component: 'SearchPage',
					sidebarComponent: 42,
				}],
			})
			expect(result.valid).toBe(false)
			expect(result.errors.some((e) => e.includes('/pages/0/sidebarComponent') && e.includes('non-empty string'))).toBe(true)
		})

		it('rejects an empty sidebarComponent', () => {
			const result = validateManifest({
				version: '1.0.0',
				menu: [],
				pages: [{
					id: 'search',
					route: '/search',
					type: 'custom',
					title: 'Search',
					component: 'SearchPage',
					sidebarComponent: '',
				}],
			})
			expect(result.valid).toBe(false)
			expect(result.errors.some((e) => e.includes('/pages/0/sidebarComponent'))).toBe(true)
		})
	})

	// `manifest-resolve-sentinel` capability: build-time validator
	// must permissively accept @resolve:<key> in pages[].config.* and
	// reject it everywhere else.
	describe('@resolve: sentinel rules', () => {
		const baseManifest = (overrides) => ({
			version: '1.0.0',
			menu: [{ id: 'home', label: 'app.home' }],
			pages: [
				{ id: 'home', route: '/', type: 'index', title: 't', config: { register: 'plain' } },
			],
			...overrides,
		})

		it('accepts a sentinel under pages[].config.register at build time', () => {
			const result = validateManifest(baseManifest({
				pages: [
					{ id: 'home', route: '/', type: 'index', title: 't', config: { register: '@resolve:my_register' } },
				],
			}))
			expect(result.valid).toBe(true)
			expect(result.errors).toEqual([])
		})

		it('accepts a sentinel under nested pages[].config.sections[].saveEndpoint', () => {
			const result = validateManifest(baseManifest({
				pages: [
					{
						id: 'settings',
						route: '/settings',
						type: 'settings',
						title: 't',
						config: {
							sections: [
								{ title: 'x', component: 'CustomSection', saveEndpoint: '@resolve:settings_endpoint' },
							],
						},
					},
				],
			}))
			expect(result.valid).toBe(true)
		})

		it('rejects a sentinel in pages[].route', () => {
			const result = validateManifest(baseManifest({
				pages: [
					{ id: 'home', route: '@resolve:my_route', type: 'index', title: 't' },
				],
			}))
			expect(result.valid).toBe(false)
			expect(result.errors.some((e) => e.includes('/pages/0/route') && e.includes('@resolve:'))).toBe(true)
		})

		it('rejects a sentinel in pages[].id', () => {
			const result = validateManifest(baseManifest({
				pages: [
					{ id: '@resolve:my_id', route: '/', type: 'index', title: 't' },
				],
			}))
			expect(result.valid).toBe(false)
			expect(result.errors.some((e) => e.includes('/pages/0/id') && e.includes('@resolve:'))).toBe(true)
		})

		it('rejects a sentinel in version', () => {
			const result = validateManifest(baseManifest({ version: '@resolve:app_version' }))
			expect(result.valid).toBe(false)
			expect(result.errors.some((e) => e.includes('/version') && e.includes('@resolve:'))).toBe(true)
		})

		it('rejects a sentinel in dependencies[]', () => {
			const result = validateManifest(baseManifest({ dependencies: ['openregister', '@resolve:dep'] }))
			expect(result.valid).toBe(false)
			expect(result.errors.some((e) => e.includes('/dependencies/1') && e.includes('@resolve:'))).toBe(true)
		})

		it('rejects a sentinel in menu[].route', () => {
			const result = validateManifest(baseManifest({
				menu: [{ id: 'home', label: 'l', route: '@resolve:home_route' }],
			}))
			expect(result.valid).toBe(false)
			expect(result.errors.some((e) => e.includes('/menu/0/route') && e.includes('@resolve:'))).toBe(true)
		})

		it('rejects a sentinel in menu[].id', () => {
			const result = validateManifest(baseManifest({
				menu: [{ id: '@resolve:home_id', label: 'l' }],
			}))
			expect(result.valid).toBe(false)
			expect(result.errors.some((e) => e.includes('/menu/0/id') && e.includes('@resolve:'))).toBe(true)
		})

		it('rejects a sentinel in pages[].component', () => {
			const result = validateManifest(baseManifest({
				pages: [
					{ id: 'home', route: '/', type: 'custom', title: 't', component: '@resolve:my_component' },
				],
			}))
			expect(result.valid).toBe(false)
			expect(result.errors.some((e) => e.includes('/pages/0/component') && e.includes('@resolve:'))).toBe(true)
		})
	})
})

// `manifest-settings-orchestration` — adds tabs[] orchestration shape
// (REQ-MSO-1..5, 7-8) and the `widgets[].type === "component"`
// discriminator with `componentName` (REQ-MSO-6).
describe('validateManifest — settings orchestration (manifest-settings-orchestration)', () => {
	const tabsFixture = require('../fixtures/manifest-settings-tabs.json')

	const settingsPage = (config) => ({
		version: '1.2.0',
		menu: [],
		pages: [{
			id: 'app-settings',
			route: '/settings',
			type: 'settings',
			title: 'myapp.settings.title',
			config,
		}],
	})

	it('REQ-MSO-1: tabs-only manifest is valid', () => {
		const result = validateManifest(settingsPage({
			tabs: [
				{
					id: 'general',
					label: 'General',
					sections: [
						{ title: 'g', fields: [{ key: 'x', type: 'boolean', label: 'X' }] },
					],
				},
			],
		}))
		expect(result.errors).toEqual([])
		expect(result.valid).toBe(true)
	})

	it('REQ-MSO-1: declaring both sections[] and tabs[] is rejected', () => {
		const result = validateManifest(settingsPage({
			sections: [{ title: 'g', fields: [{ key: 'x', type: 'boolean', label: 'X' }] }],
			tabs: [{
				id: 'general',
				label: 'General',
				sections: [
					{ title: 'g', fields: [{ key: 'x', type: 'boolean', label: 'X' }] },
				],
			}],
		}))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('must declare exactly one of sections | tabs'))).toBe(true)
	})

	it('REQ-MSO-1: empty config keeps the existing `sections required` error (back-compat)', () => {
		const result = validateManifest(settingsPage({}))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('.sections: required'))).toBe(true)
		// MUST NOT additionally emit the new orchestration-mutex error.
		expect(result.errors.some((e) => e.includes('must declare exactly one of sections | tabs'))).toBe(false)
	})

	it('REQ-MSO-2: tab with empty id is rejected', () => {
		const result = validateManifest(settingsPage({
			tabs: [{
				id: '',
				label: 'General',
				sections: [
					{ title: 'g', fields: [{ key: 'x', type: 'boolean', label: 'X' }] },
				],
			}],
		}))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('/tabs/0/id'))).toBe(true)
	})

	it('REQ-MSO-2: tab with empty label is rejected', () => {
		const result = validateManifest(settingsPage({
			tabs: [{
				id: 'general',
				label: '',
				sections: [
					{ title: 'g', fields: [{ key: 'x', type: 'boolean', label: 'X' }] },
				],
			}],
		}))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('/tabs/0/label'))).toBe(true)
	})

	it('REQ-MSO-2: tab with empty sections[] is rejected', () => {
		const result = validateManifest(settingsPage({
			tabs: [{ id: 'general', label: 'General', sections: [] }],
		}))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('/tabs/0/sections'))).toBe(true)
	})

	it('REQ-MSO-2: tab missing sections array is rejected', () => {
		const result = validateManifest(settingsPage({
			tabs: [{ id: 'general', label: 'General' }],
		}))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('/tabs/0/sections'))).toBe(true)
	})

	it('REQ-MSO-3: duplicate tab IDs are rejected (later index gets the error)', () => {
		const result = validateManifest(settingsPage({
			tabs: [
				{
					id: 'a',
					label: 'A',
					sections: [
						{ title: 'g', fields: [{ key: 'x', type: 'boolean', label: 'X' }] },
					],
				},
				{
					id: 'b',
					label: 'B',
					sections: [
						{ title: 'g', fields: [{ key: 'y', type: 'boolean', label: 'Y' }] },
					],
				},
				{
					id: 'a',
					label: 'A2',
					sections: [
						{ title: 'g', fields: [{ key: 'z', type: 'boolean', label: 'Z' }] },
					],
				},
			],
		}))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('/tabs/2/id') && e.includes('duplicate id "a"'))).toBe(true)
	})

	it('REQ-MSO-4: tab with mixed-body section is rejected (shared section validator)', () => {
		const result = validateManifest(settingsPage({
			tabs: [{
				id: 'general',
				label: 'General',
				sections: [{
					title: 'g',
					fields: [{ key: 'x', type: 'boolean', label: 'X' }],
					widgets: [{ type: 'version-info', props: { appName: 'X', appVersion: '1' } }],
				}],
			}],
		}))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('must declare exactly one of fields | component | widgets'))).toBe(true)
		expect(result.errors.some((e) => e.includes('/tabs/0/sections/0'))).toBe(true)
	})

	it('REQ-MSO-6: widget {type:"component"} without componentName is rejected', () => {
		const result = validateManifest(settingsPage({
			sections: [{ title: 'g', widgets: [{ type: 'component' }] }],
		}))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('/widgets/0/componentName'))).toBe(true)
	})

	it('REQ-MSO-6: widget {type:"component", componentName:"X"} is valid', () => {
		const result = validateManifest(settingsPage({
			sections: [{ title: 'g', widgets: [{ type: 'component', componentName: 'WorkflowEditor' }] }],
		}))
		expect(result.errors).toEqual([])
		expect(result.valid).toBe(true)
	})

	it('REQ-MSO-6: widget with type:"component" and empty componentName is rejected', () => {
		const result = validateManifest(settingsPage({
			sections: [{ title: 'g', widgets: [{ type: 'component', componentName: '' }] }],
		}))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('/widgets/0/componentName'))).toBe(true)
	})

	it('REQ-MSO-7: existing flat-fields manifest still validates (back-compat)', () => {
		const result = validateManifest(settingsPage({
			sections: [{ title: 'g', fields: [{ key: 'x', type: 'boolean', label: 'X' }] }],
		}))
		expect(result.valid).toBe(true)
	})

	it('REQ-MSO-7: existing rich-sections manifest still validates (back-compat)', () => {
		const result = validateManifest(settingsPage({
			sections: [{
				title: 'g',
				widgets: [{ type: 'version-info', props: { appName: 'X', appVersion: '1' } }],
			}],
		}))
		expect(result.valid).toBe(true)
	})

	it('REQ-MSO-7: tabs fixture validates with errors=[] (covers every flavor)', () => {
		const result = validateManifest(tabsFixture)
		expect(result.errors).toEqual([])
		expect(result.valid).toBe(true)
	})

	it('REQ-MSO-8: schema description names the new tabs[] and componentName keys', () => {
		const description = schema.$defs.page.properties.config.description
		expect(description).toContain('tabs')
		expect(description).toContain('componentName')
	})

	it('REQ-MSO-8: schema declares the tabs[] property under config', () => {
		const config = schema.$defs.page.properties.config
		expect(config.properties.tabs).toBeDefined()
		expect(config.properties.tabs.type).toBe('array')
		expect(config.properties.tabs.items.required).toEqual(expect.arrayContaining(['id', 'label', 'sections']))
	})

	it('REQ-MSO-8: schema top-level version field is at the current schema version (1.9.0)', () => {
		expect(schema.version).toBe('1.9.0')
	})
})

// `manifest-form-page-type` — adds the `type:'form'` page type with
// handler-mode + endpoint-mode submit dispatch.
describe('validateManifest — manifest-form-page-type', () => {
	const baseField = { key: 'name', label: 'i18n.name', type: 'string' }

	const wrap = (page) => ({
		version: '1.0.0',
		menu: [],
		pages: [page],
	})

	it('accepts a type=form page with handler-mode dispatch', () => {
		const result = validateManifest(wrap({
			id: 'survey',
			route: '/s',
			type: 'form',
			title: 'Survey',
			config: { fields: [baseField], submitHandler: 'submitSurvey' },
		}))
		expect(result.valid).toBe(true)
		expect(result.errors).toEqual([])
	})

	it('accepts a type=form page with endpoint-mode dispatch', () => {
		const result = validateManifest(wrap({
			id: 'survey',
			route: '/s',
			type: 'form',
			title: 'Survey',
			config: { fields: [baseField], submitEndpoint: '/api/forms', submitMethod: 'POST', mode: 'public' },
		}))
		expect(result.valid).toBe(true)
		expect(result.errors).toEqual([])
	})

	it('accepts a type=file field on a type=form page', () => {
		const result = validateManifest(wrap({
			id: 'advice',
			route: '/advice',
			type: 'form',
			title: 'Advice',
			config: {
				fields: [baseField, { key: 'report', label: 'i18n.report', type: 'file', accept: '.pdf', maxSize: 10485760 }],
				submitHandler: 'saveAdvice',
			},
		}))
		expect(result.errors).toEqual([])
		expect(result.valid).toBe(true)
	})

	it('rejects a type=file field on a type=settings page, which saves to app config', () => {
		const result = validateManifest(wrap({
			id: 'app-settings',
			route: '/settings',
			type: 'settings',
			title: 'Settings',
			config: { sections: [{ title: 'g', fields: [{ key: 'logo', label: 'Logo', type: 'file' }] }] },
		}))
		expect(result.valid).toBe(false)
		expect(result.errors).toContain('/pages/0/config/sections/0/fields/0/type: must be one of boolean, number, string, enum, password, json')
	})

	it('rejects a type=form page missing fields', () => {
		const result = validateManifest(wrap({
			id: 'survey',
			route: '/s',
			type: 'form',
			title: 'Survey',
			config: { submitHandler: 'submitSurvey' },
		}))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('non-empty fields[] array'))).toBe(true)
	})

	it('rejects a type=form page with empty fields[]', () => {
		const result = validateManifest(wrap({
			id: 'survey',
			route: '/s',
			type: 'form',
			title: 'Survey',
			config: { fields: [], submitHandler: 'submitSurvey' },
		}))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('non-empty fields[] array'))).toBe(true)
	})

	it('rejects a type=form page with both submitHandler and submitEndpoint', () => {
		const result = validateManifest(wrap({
			id: 'survey',
			route: '/s',
			type: 'form',
			title: 'Survey',
			config: { fields: [baseField], submitHandler: 'h', submitEndpoint: '/api' },
		}))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('exactly one of submitHandler | submitEndpoint'))).toBe(true)
	})

	it('rejects a type=form page with neither submitHandler nor submitEndpoint', () => {
		const result = validateManifest(wrap({
			id: 'survey',
			route: '/s',
			type: 'form',
			title: 'Survey',
			config: { fields: [baseField] },
		}))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('exactly one of submitHandler | submitEndpoint'))).toBe(true)
	})

	it('rejects a type=form page with disallowed submitMethod', () => {
		const result = validateManifest(wrap({
			id: 'survey',
			route: '/s',
			type: 'form',
			title: 'Survey',
			config: { fields: [baseField], submitEndpoint: '/api', submitMethod: 'GET' },
		}))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('POST | PUT | PATCH'))).toBe(true)
	})

	it('rejects a type=form page with disallowed mode', () => {
		const result = validateManifest(wrap({
			id: 'survey',
			route: '/s',
			type: 'form',
			title: 'Survey',
			config: { fields: [baseField], submitHandler: 'h', mode: 'review' },
		}))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('edit | create | public'))).toBe(true)
	})

	it('validates each form field against the formField $def shape', () => {
		const result = validateManifest(wrap({
			id: 'survey',
			route: '/s',
			type: 'form',
			title: 'Survey',
			config: { fields: [{ key: 'x' /* missing label + type */ }], submitHandler: 'h' },
		}))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('/fields/0/label') || e.includes('/fields/0/type'))).toBe(true)
	})
})

describe('validateManifest — visibleIf.appInstalled nav filter', () => {
	const baseWithMenu = (menuItems) => ({
		version: '1.0.0',
		menu: menuItems,
		pages: [],
	})

	it('accepts a menu item without visibleIf (backwards-compatible)', () => {
		const result = validateManifest(baseWithMenu([
			{ id: 'home', label: 'app.home', route: 'home' },
		]))
		expect(result.valid).toBe(true)
	})

	it('accepts a menu item with a valid visibleIf.appInstalled string', () => {
		const result = validateManifest(baseWithMenu([
			{
				id: 'view-in-launchpad',
				label: 'scholiq.nav.viewInLaunchpad',
				href: '/index.php/apps/launchpad#scholiq',
				visibleIf: { appInstalled: 'launchpad' },
			},
		]))
		expect(result.valid).toBe(true)
		expect(result.errors).toEqual([])
	})

	it('accepts a child item with a valid visibleIf.appInstalled string', () => {
		const result = validateManifest(baseWithMenu([
			{
				id: 'parent',
				label: 'app.parent',
				children: [
					{
						id: 'child-launchpad',
						label: 'app.child-launchpad',
						href: '/index.php/apps/launchpad',
						visibleIf: { appInstalled: 'launchpad' },
					},
				],
			},
		]))
		expect(result.valid).toBe(true)
		expect(result.errors).toEqual([])
	})

	it('rejects visibleIf that is not an object', () => {
		const result = validateManifest(baseWithMenu([
			{ id: 'x', label: 'x', visibleIf: 'launchpad' },
		]))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('/menu/0/visibleIf') && e.includes('must be an object'))).toBe(true)
	})

	it('rejects visibleIf.appInstalled that is an empty string', () => {
		const result = validateManifest(baseWithMenu([
			{ id: 'x', label: 'x', visibleIf: { appInstalled: '' } },
		]))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('/menu/0/visibleIf/appInstalled') && e.includes('non-empty string'))).toBe(true)
	})

	it('rejects visibleIf.appInstalled that is a non-string (number)', () => {
		const result = validateManifest(baseWithMenu([
			{ id: 'x', label: 'x', visibleIf: { appInstalled: 42 } },
		]))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('/menu/0/visibleIf/appInstalled'))).toBe(true)
	})

	it('treats an unknown-looking key like "appIsInstalled" as a valid context path (single-segment path)', () => {
		// Since schema v1.4.0, any non-reserved key is a context-path predicate.
		// "appIsInstalled" (likely a typo for "appInstalled") is silently treated
		// as a runtime path. Typo detection is now a consumer responsibility.
		const result = validateManifest(baseWithMenu([
			{ id: 'x', label: 'x', visibleIf: { appIsInstalled: 'launchpad' } },
		]))
		// Single non-empty segment is a valid path → no error.
		expect(result.valid).toBe(true)
	})

	it('accepts context-path keys on a child item', () => {
		const result = validateManifest(baseWithMenu([
			{
				id: 'parent',
				label: 'parent',
				children: [
					{
						id: 'child',
						label: 'child',
						visibleIf: { 'user.primaryRole': { in: ['hr-coordinator'] } },
					},
				],
			},
		]))
		expect(result.valid).toBe(true)
		expect(result.errors).toEqual([])
	})

	it('accepts a manifest with context-path visibleIf and runtime block', () => {
		const result = validateManifest({
			version: '1.0.0',
			runtime: { user: { primaryRole: 'compliance-officer' } },
			menu: [
				{
					id: 'compliance-dashboard',
					label: 'scholiq.nav.complianceDashboard',
					route: 'compliance-dashboard',
					visibleIf: { 'user.primaryRole': { in: ['compliance-officer', 'hr-coordinator'] } },
				},
			],
			pages: [],
		})
		expect(result.valid).toBe(true)
		expect(result.errors).toEqual([])
	})

	it('rejects runtime that is not an object', () => {
		const result = validateManifest({
			version: '1.0.0',
			menu: [],
			pages: [],
			runtime: 'invalid',
		})
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('/runtime') && e.includes('must be an object'))).toBe(true)
	})

	it('rejects visibleIf with an in operator value that is not an array', () => {
		const result = validateManifest(baseWithMenu([
			{ id: 'x', label: 'x', visibleIf: { 'user.primaryRole': { in: 'not-an-array' } } },
		]))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('"in" operator value must be an array'))).toBe(true)
	})

	it('rejects visibleIf with a notIn operator value that is not an array', () => {
		const result = validateManifest(baseWithMenu([
			{ id: 'x', label: 'x', visibleIf: { 'user.role': { notIn: 'not-an-array' } } },
		]))
		expect(result.valid).toBe(false)
		expect(result.errors.some((e) => e.includes('"notIn" operator value must be an array'))).toBe(true)
	})

	it('schema declares visibleIf in menuItem $def via $ref to visibleIfCondition', () => {
		const visibleIf = schema.$defs.menuItem.properties.visibleIf
		expect(visibleIf).toBeDefined()
		// As of schema 1.4.0, visibleIf uses a $ref instead of an inline type.
		expect(visibleIf.$ref).toBe('#/$defs/visibleIfCondition')
	})

	it('schema declares visibleIf in menuItemLeaf $def via $ref to visibleIfCondition', () => {
		const visibleIf = schema.$defs.menuItemLeaf.properties.visibleIf
		expect(visibleIf).toBeDefined()
		expect(visibleIf.$ref).toBe('#/$defs/visibleIfCondition')
	})

	it('schema defines the visibleIfCondition $def with appInstalled and additionalProperties:true', () => {
		const def = schema.$defs.visibleIfCondition
		expect(def).toBeDefined()
		expect(def.properties.appInstalled).toBeDefined()
		// additionalProperties:true allows context-path keys.
		expect(def.additionalProperties).toBe(true)
	})

	it('schema defines the runtime top-level property', () => {
		expect(schema.properties.runtime).toBeDefined()
		expect(schema.properties.runtime.type).toBe('object')
		expect(schema.properties.runtime.properties.user).toBeDefined()
	})
})

describe('validateManifest — role-aware demo fixture (visible-if-context)', () => {
	/**
	 * Integration tests for the role-aware manifest demo.
	 * These tests act as the "Storybook" scenario for visibleIf context predicates:
	 * two pages gated by runtime.user.primaryRole and a boolean training flag.
	 */

	const roleAwareManifest = {
		version: '1.0.0',
		runtime: {
			user: {
				primaryRole: 'compliance-officer',
				isOverdueOnMandatoryTraining: true,
			},
		},
		menu: [
			{
				id: 'overview',
				label: 'demo.menu.overview',
				route: 'overview',
				order: 10,
			},
			{
				id: 'compliance-dashboard',
				label: 'demo.menu.complianceDashboard',
				route: 'compliance-dashboard',
				order: 20,
				visibleIf: {
					'user.primaryRole': { in: ['compliance-officer', 'hr-coordinator'] },
				},
			},
			{
				id: 'overdue-courses',
				label: 'demo.menu.overdueCourses',
				route: 'overdue-courses',
				order: 25,
				visibleIf: {
					'user.isOverdueOnMandatoryTraining': true,
				},
			},
			{
				id: 'settings',
				label: 'demo.menu.settings',
				route: 'settings',
				order: 99,
			},
		],
		pages: [
			{ id: 'overview', route: '/', type: 'dashboard', title: 'demo.overview.title', config: { widgets: [{ id: 'kpis', title: 'kpis', type: 'custom' }], layout: [{ id: 'layout-kpis', widgetId: 'kpis', gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 3 }] } },
			{ id: 'compliance-dashboard', route: '/compliance', type: 'dashboard', title: 'demo.compliance.title', config: { widgets: [{ id: 'comp-w', title: 'comp-w', type: 'custom' }], layout: [{ id: 'layout-comp-w', widgetId: 'comp-w', gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 3 }] } },
			{ id: 'overdue-courses', route: '/overdue', type: 'index', title: 'demo.overdueCourses.title', config: { register: 'scholiq', schema: 'course-enrollment', columns: ['course', 'dueDate', 'status'] } },
			{ id: 'settings', route: '/settings', type: 'custom', title: 'demo.settings.title', component: 'SettingsPage' },
		],
	}

	it('the role-aware demo manifest validates clean', () => {
		const result = validateManifest(roleAwareManifest)
		expect(result.valid).toBe(true)
		expect(result.errors).toEqual([])
	})

	it('the compliance-dashboard page has a role-gated visibleIf using the in operator', () => {
		const complianceItem = roleAwareManifest.menu.find((i) => i.id === 'compliance-dashboard')
		expect(complianceItem.visibleIf).toBeDefined()
		expect(complianceItem.visibleIf['user.primaryRole']).toEqual({ in: ['compliance-officer', 'hr-coordinator'] })
	})

	it('the overdue-courses page has a boolean flag visibleIf predicate', () => {
		const overdueItem = roleAwareManifest.menu.find((i) => i.id === 'overdue-courses')
		expect(overdueItem.visibleIf).toBeDefined()
		expect(overdueItem.visibleIf['user.isOverdueOnMandatoryTraining']).toBe(true)
	})

	it('the runtime block carries the expected user fields', () => {
		expect(roleAwareManifest.runtime.user.primaryRole).toBe('compliance-officer')
		expect(roleAwareManifest.runtime.user.isOverdueOnMandatoryTraining).toBe(true)
	})
})

describe('column compute declaration (computed-fields-and-buckets)', () => {
	it('lists exactly the kinds utils/computeField.js can derive', () => {
		const kinds = schema.$defs.column.properties.compute.properties.kind.enum
		expect([...kinds].sort()).toEqual([...COMPUTE_KINDS].sort())
	})

	it('requires a kind on the declaration', () => {
		expect(schema.$defs.column.properties.compute.required).toEqual(['kind'])
	})

	it('keeps the validator happy with a computed column on an index page', () => {
		const result = validateManifest({
			version: '1.0.0',
			menu: [],
			pages: [{
				id: 'tickets',
				route: '/tickets',
				type: 'index',
				title: 'Tickets',
				config: {
					register: 'r',
					schema: 's',
					columns: [{ key: 'age', label: 'Age', compute: { kind: 'duration', from: 'created', unit: 'days' } }],
				},
			}],
		})
		expect(result.valid).toBe(true)
	})
})

describe('index page dateBuckets (computed-fields-and-buckets)', () => {
	const withBuckets = (dateBuckets) => validateManifest({
		version: '1.0.0',
		menu: [],
		pages: [{ id: 'work', route: '/work', type: 'index', title: 'Work', config: { register: 'r', schema: 's', dateBuckets } }],
	})

	it('accepts Overdue, This week and Later on a date field', () => {
		const result = withBuckets({ field: 'due', buckets: [{ key: 'overdue', label: 'Overdue', before: 0 }, { key: 'week', label: 'This week', before: 7 }, { key: 'later', label: 'Later' }], noDateLabel: 'No date' })
		expect(result.errors).toEqual([])
		expect(result.valid).toBe(true)
	})

	it('refuses buckets without a field, an empty list or a bucket without a label', () => {
		expect(withBuckets({ buckets: [{ key: 'later', label: 'Later' }] }).valid).toBe(false)
		expect(withBuckets({ field: 'due', buckets: [] }).valid).toBe(false)
		expect(withBuckets({ field: 'due', buckets: [{ key: 'later' }] }).valid).toBe(false)
		expect(withBuckets({ field: 'due', buckets: [{ key: 'week', label: 'This week', before: 'soon' }] }).valid).toBe(false)
	})
})

describe('chat page over app endpoints (chat-page-endpoint)', () => {
	const chatManifest = (config) => ({
		version: '1.0.0',
		menu: [],
		pages: [{ id: 'chat', route: '/chat', type: 'chat', title: 'Chat', config }],
	})

	it('accepts a chat page that declares only a messages endpoint', () => {
		const result = validateManifest(chatManifest({ threadsEndpoint: '/apps/hermiq/api/threads', messagesEndpoint: '/apps/hermiq/api/threads/{thread}/messages', readOnly: false }))
		expect(result.errors.filter((e) => e.includes('pages[0]'))).toEqual([])
	})

	it('refuses endpoint keys of the wrong type', () => {
		const result = validateManifest(chatManifest({ messagesEndpoint: 5, readOnly: 'yes' }))
		expect(result.errors.some((e) => e.includes('messagesEndpoint: must be a string'))).toBe(true)
		expect(result.errors.some((e) => e.includes('readOnly: must be a boolean'))).toBe(true)
	})

	it('checks the stream, feedback, search and record chooser keys', () => {
		const valid = validateManifest(chatManifest({
			messagesEndpoint: '/m/{thread}',
			threadsEndpoint: '/t',
			stream: true,
			threadSearch: true,
			feedbackEndpoint: '/f/{thread}',
			recordsEndpoint: '/r',
		}))
		expect(valid.errors.filter((e) => e.includes('pages[0]'))).toEqual([])

		const invalid = validateManifest(chatManifest({ messagesEndpoint: '/m', stream: 'yes', threadSearch: 1, feedbackEndpoint: true, recordsEndpoint: [] }))
		for (const message of ['stream: must be a boolean', 'threadSearch: must be a boolean', 'feedbackEndpoint: must be a string', 'recordsEndpoint: must be a string']) {
			expect(invalid.errors.some((e) => e.includes(message))).toBe(true)
		}
	})
})
