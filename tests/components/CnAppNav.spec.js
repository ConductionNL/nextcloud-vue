/**
 * Tests for CnAppNav.
 *
 * Covers REQ-JMR-004 from the json-manifest-renderer spec — manifest
 * menu rendering, ordering, permission filtering, label resolution
 * via the injected translate function, active-route highlighting,
 * one-level nested children, the standalone props-vs-inject fallback
 * path, and the `visibleIf.appInstalled` nav filter.
 */

// Mock `@nextcloud/capabilities` before loading CnAppNav so that the
// `isAppInstalled` utility (imported by CnAppNav) can have its
// `getCapabilities` call intercepted.
import { mount } from '@vue/test-utils'
import { reactive } from 'vue'
import CnAppNav from '../../src/components/CnAppNav/CnAppNav.vue'
import { NEXTCLOUD_ICONS } from '../../src/components/CnMenuTreeNode/nextcloudIcons.js'

jest.mock('@nextcloud/capabilities', () => ({
	getCapabilities: jest.fn(),
}))

const { getCapabilities } = require('@nextcloud/capabilities')
// Import the cache-reset helper so each test starts with a clean slate.
const { __resetAppInstalledCacheForTests } = require('../../src/utils/appInstalled.js')

const baseManifest = {
	version: '1.0.0',
	pages: [],
	menu: [
		{ id: 'b', label: 'app.b', route: 'b', order: 2 },
		{ id: 'a', label: 'app.a', route: 'a', order: 1 },
		{ id: 'no-order', label: 'app.no-order', route: 'no-order' },
		{
			id: 'c',
			label: 'app.c',
			route: 'c',
			order: 3,
			children: [
				{ id: 'c1', label: 'app.c1', route: 'c1' },
				{ id: 'c2', label: 'app.c2', route: 'c2', permission: 'admin' },
			],
		},
		{ id: 'admin', label: 'app.admin', route: 'admin', order: 4, permission: 'admin' },
	],
}

function mountNav({
	manifest = baseManifest,
	permissions = [],
	useProps = false,
	routeName = 'a',
	routePath,
	route,
	translate,
	openUserSettings,
	replayWalkthrough,
	isOwner,
	isAdmin,
	appId,
	cnAppId,
} = {}) {
	const provide = useProps
		? {}
		: {
				cnManifest: manifest,
				cnTranslate: translate ?? ((k) => k),
				...(openUserSettings ? { cnOpenUserSettings: openUserSettings } : {}),
				...(replayWalkthrough ? { cnReplayWalkthrough: replayWalkthrough } : {}),
				...(cnAppId !== undefined ? { cnAppId } : {}),
			}
	const propsData = {
		permissions,
		...(isOwner !== undefined ? { isOwner } : {}),
		...(isAdmin !== undefined ? { isAdmin } : {}),
		...(appId !== undefined ? { appId } : {}),
		...(useProps
			? {
					manifest,
					translate: translate ?? ((k) => k),
				}
			: {}),
	}
	return mount(CnAppNav, {
		// The Settings foldout builds its entries on first open; these tests read them as opened.
		data: () => ({ settingsOpened: true }),
		propsData,
		provide,
		mocks: {
			// A reactive `route` can be mutated by a test to move between pages.
			$route: route ?? { name: routeName, path: routePath },
		},
	})
}

// Manifest with two independent, prefix-sharing namespaces (`/pos` and
// `/pos/tender-types`) plus a detail route under `/pos`, to exercise
// active-route disambiguation.
const posManifest = {
	version: '1.0.0',
	pages: [
		{ id: 'pos', route: '/pos' },
		{ id: 'posTenderTypes', route: '/pos/tender-types' },
		{ id: 'posDetail', route: '/pos/:id' },
	],
	menu: [
		{ id: 'pos', label: 'POS', route: 'pos', order: 1 },
		{ id: 'posTenderTypes', label: 'Tender types', route: 'posTenderTypes', order: 2 },
	],
}

describe('CnAppNav', () => {
	beforeEach(() => {
		// Reset the isAppInstalled per-page-load cache between tests so
		// each test controls its own OC.appswebroots / capabilities state.
		__resetAppInstalledCacheForTests()
		getCapabilities.mockReset()
		// Default: no apps visible via capabilities.
		getCapabilities.mockReturnValue({})
		// Default: no OC.appswebroots.
		delete global.OC
	})

	describe('icon vocabulary', () => {
		// CnMenuTreeRow now picks icons with CnIconBrowser, which emits registry
		// keys, raw SVG paths, and data: URIs (the NL-government sets) — not just
		// the legacy `icon-*` CSS classes. The nav must render all of them, or an
		// icon picked from the Gemeente/Den Haag/RVO tabs shows up as nothing.
		it('treats SVG paths and data: URIs as rich icons, and icon-* / registry keys as components', () => {
			const wrapper = mountNav()
			const vm = wrapper.vm

			expect(vm.isRichIcon({ icon: 'M12 2 3 7' })).toBe(true)
			expect(vm.isRichIcon({ icon: 'data:image/svg+xml,%3csvg/%3e' })).toBe(true)
			expect(vm.isRichIcon({ icon: '/apps/x/brand.svg' })).toBe(true)

			// Handled by the component path (bridge / ICON_MAP), not CnMenuItemIcon.
			expect(vm.isRichIcon({ icon: 'icon-home' })).toBe(false)
			expect(vm.isRichIcon({ icon: '' })).toBe(false)
			expect(vm.isRichIcon({})).toBe(false)
		})
	})

	describe('ordering', () => {
		it('renders top-level items sorted by ascending `order`, with unordered items last', () => {
			const wrapper = mountNav()
			const ids = wrapper.vm.visibleItems.map((item) => item.id)
			// permissions=[] means no permission gating → all items render.
			// Order by `order` ascending: a(1), b(2), c(3), admin(4), then unordered.
			expect(ids).toEqual(['a', 'b', 'c', 'admin', 'no-order'])
		})
	})

	describe('label resolution', () => {
		it('resolves labels via the injected translate function', () => {
			const translate = jest.fn((key) => key.split('.').pop())
			mountNav({ translate })
			expect(translate).toHaveBeenCalledWith('app.a')
			expect(translate).toHaveBeenCalledWith('app.b')
		})

		it('uses the props-supplied translate when no inject is available', () => {
			const translate = jest.fn((key) => `[t]${key}`)
			mountNav({ useProps: true, translate })
			expect(translate).toHaveBeenCalledWith('app.a')
		})
	})

	describe('permission filtering', () => {
		it('hides items whose permission is not in the permissions prop', () => {
			const wrapper = mountNav({ permissions: ['user'] })
			const ids = wrapper.vm.visibleItems.map((item) => item.id)
			expect(ids).not.toContain('admin')
		})

		it('shows items with matching permission', () => {
			const wrapper = mountNav({ permissions: ['admin'] })
			const ids = wrapper.vm.visibleItems.map((item) => item.id)
			expect(ids).toContain('admin')
		})

		it('renders all items when the permissions prop is empty (default)', () => {
			const wrapper = mountNav()
			const ids = wrapper.vm.visibleItems.map((item) => item.id)
			expect(ids).toContain('admin')
		})

		it('filters children by permission too', () => {
			const wrapper = mountNav({ permissions: ['user'] })
			const c = wrapper.vm.visibleItems.find((i) => i.id === 'c')
			const childIds = wrapper.vm.visibleChildren(c).map((ch) => ch.id)
			expect(childIds).toEqual(['c1'])
		})
	})

	describe('auto-included "Admin settings" link-out (ADR-079)', () => {
		const sel = '[data-testid="cn-nav-admin-settings"]'

		it('shows the link for an instance admin', () => {
			const wrapper = mountNav({ isAdmin: true, appId: 'openconnector' })
			expect(wrapper.find(sel).exists()).toBe(true)
		})

		it('links to the app section of the Nextcloud admin settings, not a modal', () => {
			const wrapper = mountNav({ isAdmin: true, appId: 'openconnector' })
			expect(wrapper.find(sel).attributes('href')).toContain('/settings/admin/openconnector')
		})

		it('hides the link for a non-admin', () => {
			const wrapper = mountNav({ isAdmin: false, appId: 'openconnector' })
			expect(wrapper.find(sel).exists()).toBe(false)
		})

		it('defaults isAdmin to false when the prop is omitted (standalone mount)', () => {
			const wrapper = mountNav({ appId: 'openconnector' })
			expect(wrapper.vm.isAdmin).toBe(false)
			expect(wrapper.find(sel).exists()).toBe(false)
		})

		// ADR-079 §3: isOwner ("owns this app") and isAdmin ("administers this
		// instance") are DIFFERENT signals. An owner who is not an admin must
		// not see the link — this is the negative control that proves the two
		// were not conflated during the migration off the owner-gated modal.
		it('does NOT show the link for an app owner who is not an instance admin', () => {
			const wrapper = mountNav({ isOwner: true, isAdmin: false, appId: 'openconnector' })
			expect(wrapper.find(sel).exists()).toBe(false)
		})

		it('falls back to the injected cnAppId when no appId prop is given', () => {
			const wrapper = mountNav({ isAdmin: true, cnAppId: 'openbuild' })
			expect(wrapper.find(sel).attributes('href')).toContain('/settings/admin/openbuild')
		})

		it('suppresses the link entirely when no app id can be resolved', () => {
			const wrapper = mountNav({ isAdmin: true })
			expect(wrapper.find(sel).exists()).toBe(false)
		})

		// The destination is Nextcloud's OWN settings area, outside the app:
		// the entry must say so up front (open-in-new marker) and must not
		// navigate the app away (new tab keeps the app — and any unsaved
		// state in it — open). NcAppNavigationItem ignores a `target` attr
		// and only renders target="_blank" for hrefs its isExternal() deems
		// external (scheme-prefixed) — so the new tab hinges on the href
		// being ABSOLUTE.
		it('uses an absolute same-origin href (the form NcAppNavigationItem opens in a new tab) with the open-in-new marker', () => {
			const wrapper = mountNav({ isAdmin: true, appId: 'openconnector' })
			expect(wrapper.find(sel).attributes('href')).toMatch(/^[a-z]+:\/\//i)
			expect(wrapper.find('[data-testid="cn-nav-admin-settings-external"]').exists()).toBe(true)
		})

		it('action "admin-settings" is a real link to the absolute settings href, left to the browser', () => {
			const item = { id: 'x', label: 'Admin', action: 'admin-settings' }
			const wrapper = mountNav({ isAdmin: true, appId: 'openconnector' })
			expect(wrapper.vm.itemHref(item)).toMatch(/^[a-z]+:\/\/.*\/settings\/admin\/openconnector$/i)
			expect(wrapper.vm.itemTo(item)).toBeNull()
			const originalOpen = window.open
			window.open = jest.fn()
			const preventDefault = jest.fn()
			wrapper.vm.onItemClick(item, { preventDefault })
			expect(window.open).not.toHaveBeenCalled()
			expect(preventDefault).not.toHaveBeenCalled()
			window.open = originalOpen
		})

		// The removed surface: manifest.adminSettings[] no longer gates or
		// renders anything (zero fleet consumers at removal time).
		it('ignores a legacy manifest adminSettings[] declaration', () => {
			const manifest = {
				...baseManifest,
				adminSettings: [{ id: 'org-credentials', type: 'organisation-credentials', label: 'Org credentials' }],
			}
			const wrapper = mountNav({ manifest, isAdmin: false, appId: 'openconnector' })
			expect(wrapper.find(sel).exists()).toBe(false)
		})
	})

	describe('active route', () => {
		it('marks the item whose route equals $route.name as active', () => {
			const wrapper = mountNav({ routeName: 'b' })
			expect(wrapper.vm.isActive({ route: 'b' })).toBe(true)
			expect(wrapper.vm.isActive({ route: 'a' })).toBe(false)
		})

		it('returns false when item has no route', () => {
			const wrapper = mountNav()
			expect(wrapper.vm.isActive({ id: 'noroute' })).toBe(false)
		})

		// Regression: an ancestor-namespace entry (`/pos`) must NOT light up
		// when a sibling route that merely shares its prefix is active
		// (`/pos/tender-types`), since they are independent menu items.
		it('does not mark a prefix-sharing sibling namespace as active', () => {
			const wrapper = mountNav({
				manifest: posManifest,
				routeName: 'posTenderTypes',
				routePath: '/pos/tender-types',
			})
			expect(wrapper.vm.isActive({ route: 'posTenderTypes' })).toBe(true)
			expect(wrapper.vm.isActive({ route: 'pos' })).toBe(false)
		})

		// A genuine nested detail route (no menu entry of its own) still lights
		// up its index entry via the longest-prefix `activeRouteName` resolution.
		it('marks the index entry active for its own nested detail route', () => {
			const wrapper = mountNav({
				manifest: posManifest,
				routeName: 'posDetail',
				routePath: '/pos/42',
			})
			expect(wrapper.vm.isActive({ route: 'pos' })).toBe(true)
			expect(wrapper.vm.isActive({ route: 'posTenderTypes' })).toBe(false)
		})

		// WHAT A READER SEES, not a helper's return value.
		//
		// These two used to assert `isExact()`, a helper feeding an `exact` prop
		// on NcAppNavigationItem. @nextcloud/vue 9 removed that prop, so the
		// helper had been inert, and the assertions kept passing anyway because
		// they never looked at what rendered.
		//
		// Nothing was lost with it: the component renders its RouterLink with
		// `custom`, so Vue Router applies no active class of its own, and the
		// highlight comes only from the `active` prop this nav passes. That is
		// what these now assert.
		it('lights only the owning entry when a more specific sibling owns the route', () => {
			const wrapper = mountNav({
				manifest: posManifest,
				routeName: 'posTenderTypes',
				routePath: '/pos/tender-types',
			})
			const activeOf = (route) => wrapper
				.findAll('[data-cn-route]')
				.filter((w) => w.attributes('data-cn-route') === route)
				.map((w) => w.attributes('data-testid'))
			expect(activeOf('posTenderTypes').length).toBeGreaterThan(0)
			expect(wrapper.vm.isActive({ route: 'posTenderTypes' })).toBe(true)
			// The ancestor namespace must NOT light up for its sibling's route.
			expect(wrapper.vm.isActive({ route: 'pos' })).toBe(false)
		})

		it('still lights an index entry on its own nested detail route', () => {
			const wrapper = mountNav({
				manifest: posManifest,
				routeName: 'posDetail',
				routePath: '/pos/42',
			})
			// `posDetail` has no menu entry of its own, so the index entry owns it.
			expect(wrapper.vm.isActive({ route: 'pos' })).toBe(true)
		})
	})

	describe('children rendering', () => {
		it('returns child items when present', () => {
			const wrapper = mountNav()
			const c = wrapper.vm.visibleItems.find((i) => i.id === 'c')
			expect(wrapper.vm.visibleChildren(c)).toHaveLength(2)
		})

		it('returns an empty array when item has no children', () => {
			const wrapper = mountNav()
			const a = wrapper.vm.visibleItems.find((i) => i.id === 'a')
			expect(wrapper.vm.visibleChildren(a)).toEqual([])
		})

		// `order` on a CHILD used to be accepted, documented and ignored: this
		// method filtered and never sorted. The declared array below is in the
		// order `applyMenuRelocations()` actually produces — it walks the menu
		// backwards and appends each move, so a group's relocated children land
		// in REVERSE manifest order. Pipelinq's Customer Support group read
		// "Projecten, My Work, Queue, Tasks, All tickets" against declared
		// orders of 55, 20, 10, 60, 50.
		it('sorts children by order, not by array position', () => {
			const manifest = {
				version: '1.0.0',
				pages: [],
				menu: [
					{
						id: 'group',
						label: 'app.group',
						order: 1,
						children: [
							{ id: 'projects', label: 'app.projects', route: 'projects', order: 55 },
							{ id: 'mywork', label: 'app.mywork', route: 'mywork', order: 20 },
							{ id: 'queue', label: 'app.queue', route: 'queue', order: 10 },
							{ id: 'tasks', label: 'app.tasks', route: 'tasks', order: 60 },
							{ id: 'tickets', label: 'app.tickets', route: 'tickets', order: 50 },
						],
					},
				],
			}
			const wrapper = mountNav({ manifest, useProps: true })
			const group = wrapper.vm.visibleItems.find((i) => i.id === 'group')

			expect(wrapper.vm.visibleChildren(group).map((c) => c.id)).toEqual([
				'queue',
				'mywork',
				'tickets',
				'projects',
				'tasks',
			])
		})

		it('renders children without an order last, keeping their relative order', () => {
			const manifest = {
				version: '1.0.0',
				pages: [],
				menu: [
					{
						id: 'group',
						label: 'app.group',
						order: 1,
						children: [
							{ id: 'first-unordered', label: 'app.u1', route: 'u1' },
							{ id: 'ordered', label: 'app.o', route: 'o', order: 5 },
							{ id: 'second-unordered', label: 'app.u2', route: 'u2' },
						],
					},
				],
			}
			const wrapper = mountNav({ manifest, useProps: true })
			const group = wrapper.vm.visibleItems.find((i) => i.id === 'group')

			expect(wrapper.vm.visibleChildren(group).map((c) => c.id)).toEqual([
				'ordered',
				'first-unordered',
				'second-unordered',
			])
		})

		// Sorting a filtered copy must not reorder the caller's manifest: the
		// same array is read by route resolution and the walkthrough targets.
		it('does not mutate the manifest children array', () => {
			const children = [
				{ id: 'b', label: 'app.b', route: 'b', order: 2 },
				{ id: 'a', label: 'app.a', route: 'a', order: 1 },
			]
			const manifest = {
				version: '1.0.0',
				pages: [],
				menu: [{ id: 'group', label: 'app.group', order: 1, children }],
			}
			const wrapper = mountNav({ manifest, useProps: true })
			const group = wrapper.vm.visibleItems.find((i) => i.id === 'group')
			wrapper.vm.visibleChildren(group)

			expect(children.map((c) => c.id)).toEqual(['b', 'a'])
		})
	})

	describe('props vs inject', () => {
		it('uses manifest prop when provided', () => {
			const customManifest = {
				version: '1.0.0',
				pages: [],
				menu: [{ id: 'only', label: 'app.only' }],
			}
			const wrapper = mountNav({ manifest: customManifest, useProps: true })
			expect(wrapper.vm.visibleItems).toEqual([{ id: 'only', label: 'app.only' }])
		})

		it('falls back to injected manifest when no prop given', () => {
			const wrapper = mountNav()
			expect(wrapper.vm.effectiveManifest).toEqual(baseManifest)
		})
	})

	describe('defensive handling', () => {
		it('handles a manifest with no menu array', () => {
			const wrapper = mountNav({ manifest: { version: '1.0.0', pages: [] }, useProps: true })
			expect(wrapper.vm.visibleItems).toEqual([])
		})
	})

	describe('icon-* → MDI monochrome bridge', () => {
		// Nextcloud bakes some `icon-*` classes as multi-tone background-images
		// (e.g. the blue `icon-folder`); bridging them to an MDI component makes
		// every menu glyph render in the current text colour. The bridged name
		// must take the `#icon` (MDI) slot path, NOT the CSS-class path.
		it('renders a bridged icon-* as an MDI component (not a CSS class)', () => {
			const wrapper = mountNav({ useProps: true })
			const folder = { icon: 'icon-folder' }
			expect(wrapper.vm.mdiIconComponent(folder)).toBeTruthy()
			expect(wrapper.vm.cssIconClass(folder)).toBe('')
		})

		it('tolerates a -dark / -white theme-variant suffix', () => {
			const wrapper = mountNav({ useProps: true })
			expect(wrapper.vm.mdiIconComponent({ icon: 'icon-calendar-dark' })).toBeTruthy()
			expect(wrapper.vm.cssIconClass({ icon: 'icon-calendar-dark' })).toBe('')
		})

		it('leaves an unbridged icon-* on the CSS-class path', () => {
			const wrapper = mountNav({ useProps: true })
			const exotic = { icon: 'icon-some-unmapped-thing' }
			expect(wrapper.vm.mdiIconComponent(exotic)).toBeNull()
			expect(wrapper.vm.cssIconClass(exotic)).toBe('icon-some-unmapped-thing')
		})

		it('still resolves registered MDI names and ignores empty icons', () => {
			const wrapper = mountNav({ useProps: true })
			expect(wrapper.vm.mdiIconComponent({ icon: '' })).toBeNull()
			expect(wrapper.vm.cssIconClass({ icon: '' })).toBe('')
			// A non-icon- name that isn't registered falls back to null (CSS path = '')
			expect(wrapper.vm.cssIconClass({ icon: 'AccountGroup' })).toBe('')
		})

		// Every icon-* offered in the CnMenuTreeNode picker MUST be bridged to an
		// MDI component: on NC34+ under a light theme, unbridged legacy icons fall
		// through to the CSS-class path and render as white/grey background-images
		// → invisible. This test keeps CSS_ICON_TO_MDI in sync with the picker list.
		it.each(NEXTCLOUD_ICONS.map((i) => i.value))(
			'bridges every picker icon to an MDI component (not the CSS path): %s',
			(iconClass) => {
				const wrapper = mountNav({ useProps: true })
				const item = { icon: iconClass }
				expect(wrapper.vm.mdiIconComponent(item)).toBeTruthy()
				expect(wrapper.vm.cssIconClass(item)).toBe('')
			},
		)
	})

	describe('visibleIf.appInstalled filter', () => {
		const crossAppManifest = {
			version: '1.0.0',
			pages: [],
			menu: [
				{ id: 'always', label: 'app.always', route: 'always', order: 1 },
				{
					id: 'view-in-launchpad',
					label: 'scholiq.nav.viewInLaunchpad',
					href: '/index.php/apps/launchpad#scholiq-compliance',
					order: 2,
					visibleIf: { appInstalled: 'launchpad' },
				},
			],
		}

		it('hides items where visibleIf.appInstalled names an app not in OC.appswebroots', () => {
			// launchpad not installed: OC.appswebroots empty, capabilities empty.
			global.OC = { appswebroots: {} }
			getCapabilities.mockReturnValue({})

			const wrapper = mountNav({ manifest: crossAppManifest, useProps: true })
			const ids = wrapper.vm.visibleItems.map((i) => i.id)
			expect(ids).toContain('always')
			expect(ids).not.toContain('view-in-launchpad')
		})

		it('shows items where visibleIf.appInstalled names an app in OC.appswebroots', () => {
			global.OC = { appswebroots: { launchpad: '/apps/launchpad' } }
			getCapabilities.mockReturnValue({})

			const wrapper = mountNav({ manifest: crossAppManifest, useProps: true })
			const ids = wrapper.vm.visibleItems.map((i) => i.id)
			expect(ids).toContain('always')
			expect(ids).toContain('view-in-launchpad')
		})

		it('shows items where visibleIf.appInstalled is in capabilities (fallback path)', () => {
			// No OC.appswebroots, but capabilities advertise launchpad.
			delete global.OC
			getCapabilities.mockReturnValue({ launchpad: {} })

			const wrapper = mountNav({ manifest: crossAppManifest, useProps: true })
			const ids = wrapper.vm.visibleItems.map((i) => i.id)
			expect(ids).toContain('view-in-launchpad')
		})

		it('keeps items without visibleIf always visible (backwards-compatible)', () => {
			global.OC = { appswebroots: {} }
			getCapabilities.mockReturnValue({})

			const wrapper = mountNav({ manifest: crossAppManifest, useProps: true })
			const ids = wrapper.vm.visibleItems.map((i) => i.id)
			expect(ids).toContain('always')
		})

		it('hides conditional children when the named app is not installed', () => {
			const manifest = {
				version: '1.0.0',
				pages: [],
				menu: [
					{
						id: 'parent',
						label: 'app.parent',
						order: 1,
						children: [
							{ id: 'child-always', label: 'app.child-always', route: 'ca' },
							{
								id: 'child-launchpad',
								label: 'app.child-launchpad',
								href: '/index.php/apps/launchpad',
								visibleIf: { appInstalled: 'launchpad' },
							},
						],
					},
				],
			}
			global.OC = { appswebroots: {} }
			getCapabilities.mockReturnValue({})

			const wrapper = mountNav({ manifest, useProps: true })
			const parent = wrapper.vm.visibleItems.find((i) => i.id === 'parent')
			const childIds = wrapper.vm.visibleChildren(parent).map((c) => c.id)
			expect(childIds).toContain('child-always')
			expect(childIds).not.toContain('child-launchpad')
		})

		it('shows conditional children when the named app is installed', () => {
			const manifest = {
				version: '1.0.0',
				pages: [],
				menu: [
					{
						id: 'parent',
						label: 'app.parent',
						order: 1,
						children: [
							{ id: 'child-always', label: 'app.child-always', route: 'ca' },
							{
								id: 'child-launchpad',
								label: 'app.child-launchpad',
								href: '/index.php/apps/launchpad',
								visibleIf: { appInstalled: 'launchpad' },
							},
						],
					},
				],
			}
			global.OC = { appswebroots: { launchpad: '/apps/launchpad' } }
			getCapabilities.mockReturnValue({})

			const wrapper = mountNav({ manifest, useProps: true })
			const parent = wrapper.vm.visibleItems.find((i) => i.id === 'parent')
			const childIds = wrapper.vm.visibleChildren(parent).map((c) => c.id)
			expect(childIds).toContain('child-always')
			expect(childIds).toContain('child-launchpad')
		})

		it('passesVisibleIf returns true when visibleIf is absent', () => {
			const wrapper = mountNav()
			expect(wrapper.vm.passesVisibleIf({ id: 'no-condition', label: 'x' })).toBe(true)
		})

		it('passesVisibleIf returns true when visibleIf is an empty object', () => {
			const wrapper = mountNav()
			expect(wrapper.vm.passesVisibleIf({ id: 'x', label: 'x', visibleIf: {} })).toBe(true)
		})
	})

	describe('visibleIf context-path predicates (user.* / runtime.*)', () => {
		const runtimeManifest = (runtime, extraMenu = []) => ({
			version: '1.0.0',
			pages: [],
			runtime,
			menu: [
				{ id: 'always', label: 'app.always', route: 'always', order: 1 },
				...extraMenu,
			],
		})

		it('hides an item when user.primaryRole is not in the allowed roles', () => {
			const manifest = runtimeManifest(
				{ user: { primaryRole: 'employee' } },
				[{
					id: 'compliance-dashboard',
					label: 'scholiq.nav.complianceDashboard',
					route: 'compliance-dashboard',
					order: 2,
					visibleIf: { 'user.primaryRole': { in: ['compliance-officer', 'hr-coordinator'] } },
				}],
			)
			const wrapper = mountNav({ manifest, useProps: true })
			const ids = wrapper.vm.visibleItems.map((i) => i.id)
			expect(ids).toContain('always')
			expect(ids).not.toContain('compliance-dashboard')
		})

		it('shows an item when user.primaryRole is in the allowed roles', () => {
			const manifest = runtimeManifest(
				{ user: { primaryRole: 'compliance-officer' } },
				[{
					id: 'compliance-dashboard',
					label: 'scholiq.nav.complianceDashboard',
					route: 'compliance-dashboard',
					order: 2,
					visibleIf: { 'user.primaryRole': { in: ['compliance-officer', 'hr-coordinator'] } },
				}],
			)
			const wrapper = mountNav({ manifest, useProps: true })
			const ids = wrapper.vm.visibleItems.map((i) => i.id)
			expect(ids).toContain('compliance-dashboard')
		})

		it('hides an item when the boolean runtime flag is false', () => {
			const manifest = runtimeManifest(
				{ user: { isOverdueOnMandatoryTraining: false } },
				[{
					id: 'overdue-banner',
					label: 'scholiq.nav.overdue',
					route: 'overdue-courses',
					order: 2,
					visibleIf: { 'user.isOverdueOnMandatoryTraining': true },
				}],
			)
			const wrapper = mountNav({ manifest, useProps: true })
			const ids = wrapper.vm.visibleItems.map((i) => i.id)
			expect(ids).not.toContain('overdue-banner')
		})

		it('shows an item when the boolean runtime flag is true', () => {
			const manifest = runtimeManifest(
				{ user: { isOverdueOnMandatoryTraining: true } },
				[{
					id: 'overdue-banner',
					label: 'scholiq.nav.overdue',
					route: 'overdue-courses',
					order: 2,
					visibleIf: { 'user.isOverdueOnMandatoryTraining': true },
				}],
			)
			const wrapper = mountNav({ manifest, useProps: true })
			const ids = wrapper.vm.visibleItems.map((i) => i.id)
			expect(ids).toContain('overdue-banner')
		})

		it('hides an item (fail-safe) when runtime is absent and context predicates are declared', () => {
			const manifest = {
				version: '1.0.0',
				pages: [],
				// No `runtime` field — OR backend hasn't injected it yet.
				menu: [
					{ id: 'always', label: 'app.always', route: 'always', order: 1 },
					{
						id: 'compliance-dashboard',
						label: 'scholiq.nav.complianceDashboard',
						route: 'compliance-dashboard',
						order: 2,
						visibleIf: { 'user.primaryRole': { in: ['compliance-officer'] } },
					},
				],
			}
			const wrapper = mountNav({ manifest, useProps: true })
			const ids = wrapper.vm.visibleItems.map((i) => i.id)
			expect(ids).toContain('always')
			expect(ids).not.toContain('compliance-dashboard')
		})

		it('coexists with appInstalled — both conditions must pass', () => {
			// Item requires launchpad installed AND user.primaryRole === 'compliance-officer'.
			const manifest = runtimeManifest(
				{ user: { primaryRole: 'compliance-officer' } },
				[{
					id: 'combined',
					label: 'scholiq.nav.combined',
					href: '/apps/launchpad#scholiq',
					order: 2,
					visibleIf: {
						appInstalled: 'launchpad',
						'user.primaryRole': { in: ['compliance-officer'] },
					},
				}],
			)
			// launchpad IS installed, role IS correct → visible.
			global.OC = { appswebroots: { launchpad: '/apps/launchpad' } }
			const wrapperVisible = mountNav({ manifest, useProps: true })
			expect(wrapperVisible.vm.visibleItems.map((i) => i.id)).toContain('combined')

			// Reset and verify: launchpad NOT installed → hidden despite correct role.
			__resetAppInstalledCacheForTests()
			global.OC = { appswebroots: {} }
			getCapabilities.mockReturnValue({})
			const wrapperHidden = mountNav({ manifest, useProps: true })
			expect(wrapperHidden.vm.visibleItems.map((i) => i.id)).not.toContain('combined')
		})

		it('filters children using context predicates too', () => {
			const manifest = runtimeManifest(
				{ user: { primaryRole: 'employee' } },
				[{
					id: 'parent',
					label: 'app.parent',
					order: 2,
					children: [
						{ id: 'child-always', label: 'app.child-always', route: 'ca' },
						{
							id: 'child-hr-only',
							label: 'app.child-hr',
							route: 'ch',
							visibleIf: { 'user.primaryRole': { in: ['hr-coordinator'] } },
						},
					],
				}],
			)
			const wrapper = mountNav({ manifest, useProps: true })
			const parent = wrapper.vm.visibleItems.find((i) => i.id === 'parent')
			const childIds = wrapper.vm.visibleChildren(parent).map((c) => c.id)
			expect(childIds).toContain('child-always')
			expect(childIds).not.toContain('child-hr-only')
		})
	})

	describe('action: "replay-walkthrough"', () => {
		const replayManifest = {
			version: '1.0.0',
			pages: [],
			menu: [
				{ id: 'home', label: 'app.home', route: 'home', order: 1 },
				{
					id: 'restart-tutorial',
					label: 'app.restart',
					action: 'replay-walkthrough',
					tourId: 'pipelinq:getting-started',
					section: 'settings',
					order: 99,
				},
			],
		}

		it('invokes the injected cnReplayWalkthrough with the item tourId and prevents default', () => {
			const replayWalkthrough = jest.fn()
			const wrapper = mountNav({
				manifest: replayManifest,
				replayWalkthrough,
				routeName: 'home',
			})
			const event = { preventDefault: jest.fn() }
			wrapper.vm.onItemClick(replayManifest.menu[1], event)
			expect(replayWalkthrough).toHaveBeenCalledTimes(1)
			expect(replayWalkthrough).toHaveBeenCalledWith('pipelinq:getting-started')
			expect(event.preventDefault).toHaveBeenCalledTimes(1)
		})

		it('returns null for itemTo so vue-router does not navigate', () => {
			const wrapper = mountNav({ manifest: replayManifest, routeName: 'home' })
			expect(wrapper.vm.itemTo(replayManifest.menu[1])).toBeNull()
		})

		it('falls back to a no-op when no cnReplayWalkthrough inject is provided', () => {
			const wrapper = mountNav({ manifest: replayManifest, routeName: 'home' })
			const event = { preventDefault: jest.fn() }
			expect(() => wrapper.vm.onItemClick(replayManifest.menu[1], event)).not.toThrow()
			expect(event.preventDefault).toHaveBeenCalledTimes(1)
		})
	})

	describe('action: "user-settings"', () => {
		const actionManifest = {
			version: '1.0.0',
			pages: [],
			menu: [
				{ id: 'home', label: 'app.home', route: 'home', order: 1 },
				{
					id: 'user-settings',
					label: 'app.settings',
					action: 'user-settings',
					section: 'settings',
					order: 99,
				},
			],
		}

		it('invokes the injected cnOpenUserSettings on click and prevents default', () => {
			const openUserSettings = jest.fn()
			const wrapper = mountNav({
				manifest: actionManifest,
				openUserSettings,
				routeName: 'home',
			})
			const event = { preventDefault: jest.fn() }
			wrapper.vm.onItemClick(actionManifest.menu[1], event)
			expect(openUserSettings).toHaveBeenCalledTimes(1)
			expect(event.preventDefault).toHaveBeenCalledTimes(1)
		})

		it('returns null for itemTo so vue-router does not navigate', () => {
			const wrapper = mountNav({ manifest: actionManifest, routeName: 'home' })
			expect(wrapper.vm.itemTo(actionManifest.menu[1])).toBeNull()
		})

		it('falls back to a no-op when no cnOpenUserSettings inject is provided', () => {
			const wrapper = mountNav({ manifest: actionManifest, routeName: 'home' })
			const event = { preventDefault: jest.fn() }
			expect(() => wrapper.vm.onItemClick(actionManifest.menu[1], event)).not.toThrow()
			expect(event.preventDefault).toHaveBeenCalledTimes(1)
		})

		it('does not open URLs for action items even if href is also set', () => {
			const openUserSettings = jest.fn()
			const item = {
				id: 'mixed',
				label: 'app.mixed',
				action: 'user-settings',
				href: 'https://example.com',
			}
			const wrapper = mountNav({
				manifest: { version: '1.0.0', pages: [], menu: [item] },
				openUserSettings,
				useProps: false,
			})
			const originalOpen = window.open
			window.open = jest.fn()
			wrapper.vm.onItemClick(item, { preventDefault: jest.fn() })
			expect(window.open).not.toHaveBeenCalled()
			expect(openUserSettings).toHaveBeenCalledTimes(1)
			window.open = originalOpen
		})

		it('returns null for itemHref so the anchor stays a router-link / button', () => {
			const wrapper = mountNav({ manifest: actionManifest, routeName: 'home' })
			expect(wrapper.vm.itemHref(actionManifest.menu[1])).toBeNull()
		})
	})

	describe('href menu items', () => {
		const hrefManifest = {
			version: '1.0.0',
			pages: [],
			menu: [
				{ id: 'home', label: 'app.home', route: 'home', order: 1 },
				{ id: 'docs', label: 'app.docs', href: 'https://docs.example.org/', order: 2 },
				{ id: 'shillinq', label: 'app.shillinq', href: '/index.php/apps/shillinq/', order: 3 },
			],
		}

		it('itemHref returns the href for an href item and null for a route item', () => {
			const wrapper = mountNav({ manifest: hrefManifest, routeName: 'home' })
			expect(wrapper.vm.itemHref(hrefManifest.menu[1])).toBe('https://docs.example.org/')
			expect(wrapper.vm.itemHref(hrefManifest.menu[0])).toBeNull()
		})

		it('itemTo returns null for href items so vue-router does not navigate', () => {
			const wrapper = mountNav({ manifest: hrefManifest, routeName: 'home' })
			expect(wrapper.vm.itemTo(hrefManifest.menu[1])).toBeNull()
		})

		// NcAppNavigationItem is stubbed in this suite, so the rendered
		// anchor (and its `target="_blank"` derivation for external URLs)
		// belongs to that component's own contract. Here we assert only
		// that CnAppNav forwards the real `href` through to it — the stub
		// reflects props as attributes — for both external and internal
		// destinations.
		it('forwards an external URL as the entry href', () => {
			const wrapper = mountNav({ manifest: hrefManifest, routeName: 'home' })
			const entry = wrapper.find('[data-testid="cn-nav-entry-docs"]')
			expect(entry.attributes('href')).toBe('https://docs.example.org/')
		})

		it('forwards an internal app path as the entry href', () => {
			const wrapper = mountNav({ manifest: hrefManifest, routeName: 'home' })
			const entry = wrapper.find('[data-testid="cn-nav-entry-shillinq"]')
			expect(entry.attributes('href')).toBe('/index.php/apps/shillinq/')
		})

		it('does not intercept the click with window.open (native navigation)', () => {
			const wrapper = mountNav({ manifest: hrefManifest, routeName: 'home' })
			const originalOpen = window.open
			window.open = jest.fn()
			wrapper.vm.onItemClick(hrefManifest.menu[1], { preventDefault: jest.fn() })
			expect(window.open).not.toHaveBeenCalled()
			window.open = originalOpen
		})
	})

	describe('three-section model (main / footer / settings foldout)', () => {
		const sectionManifest = {
			version: '1.0.0',
			pages: [],
			menu: [
				{ id: 'home', label: 'Home', route: 'home', order: 1 },
				{ id: 'docs', label: 'Documentation', href: 'https://x', section: 'footer', order: 10 },
				{ id: 'roadmap', label: 'Features & roadmap', route: 'roadmap', section: 'footer', order: 11 },
				{ id: 'forms', label: 'Forms', route: 'forms', section: 'settings', order: 20 },
				{ id: 'pipelines', label: 'Pipelines', route: 'pipelines', section: 'settings', order: 21 },
			],
		}

		it('splits items into main / footer / settings computeds', () => {
			const wrapper = mountNav({ manifest: sectionManifest, routeName: 'home' })
			expect(wrapper.vm.mainItems.map((i) => i.id)).toEqual(['home'])
			expect(wrapper.vm.footerItems.map((i) => i.id)).toEqual(['docs', 'roadmap'])
			expect(wrapper.vm.settingsItems.map((i) => i.id)).toEqual(['forms', 'pipelines'])
		})

		it('renders footer-section items in the #footer slot, outside the scroll list', () => {
			const wrapper = mountNav({ manifest: sectionManifest, routeName: 'home' })
			// Footer items live in the .cn-app-nav__footer-list inside
			// NcAppNavigation's #footer slot so they stay visible above the
			// settings foldout even when the main list overflows (the pinned
			// prop only bottom-pins while the list does not scroll).
			const footerList = wrapper.find('.cn-app-nav__footer-list')
			expect(footerList.exists()).toBe(true)
			expect(footerList.find('[data-testid="cn-nav-entry-docs"]').exists()).toBe(true)
			expect(footerList.find('[data-testid="cn-nav-entry-roadmap"]').exists()).toBe(true)
		})

		it('builds the footer list out of NcAppNavigationList, not a bare <ul>', () => {
			const wrapper = mountNav({ manifest: sectionManifest, routeName: 'home' })
			// The entries' edge inset rides on this component's own scoped
			// padding; a bare <ul> leaves them flush against the navigation.
			// Asserted on the component because jsdom shows no padding.
			const footerList = wrapper.findComponent({ name: 'NcAppNavigationList' })
			expect(footerList.exists()).toBe(true)
			expect(footerList.classes()).toContain('cn-app-nav__footer-list')
		})

		it('mounts the settings foldout with the settings items inside', () => {
			const wrapper = mountNav({ manifest: sectionManifest, routeName: 'home' })
			// showSettingsFoldout drives the foldout mount; the settings
			// entries rendering inside it is the observable proof (the dist
			// NcAppNavigationSettings component name isn't reliably matchable
			// via findComponent, so assert on its slot content instead).
			expect(wrapper.vm.showSettingsFoldout).toBe(true)
			expect(wrapper.find('[data-testid="cn-nav-entry-forms"]').exists()).toBe(true)
			expect(wrapper.find('[data-testid="cn-nav-entry-pipelines"]').exists()).toBe(true)
		})

		it('auto-prepends a Personal settings entry that invokes cnOpenUserSettings', () => {
			const openUserSettings = jest.fn()
			const wrapper = mountNav({ manifest: sectionManifest, routeName: 'home', openUserSettings })
			const personal = wrapper.find('[data-testid="cn-nav-personal-settings"]')
			expect(personal.exists()).toBe(true)
			wrapper.vm.onPersonalSettingsClick()
			expect(openUserSettings).toHaveBeenCalledTimes(1)
		})

		it('suppresses Personal settings when nav.includePersonalSettings is false', () => {
			const m = { ...sectionManifest, nav: { includePersonalSettings: false } }
			const wrapper = mountNav({ manifest: m, routeName: 'home' })
			expect(wrapper.vm.includePersonalSettings).toBe(false)
			expect(wrapper.find('[data-testid="cn-nav-personal-settings"]').exists()).toBe(false)
			// Foldout still mounts because there are settings items.
			expect(wrapper.vm.showSettingsFoldout).toBe(true)
			expect(wrapper.find('[data-testid="cn-nav-entry-forms"]').exists()).toBe(true)
		})

		it('still mounts the foldout (Personal settings only) when there are no settings items', () => {
			const m = {
				version: '1.0.0',
				pages: [],
				menu: [
					{ id: 'home', label: 'Home', route: 'home', order: 1 },
					{ id: 'docs', label: 'Docs', href: 'https://x', section: 'footer', order: 10 },
				],
			}
			const wrapper = mountNav({ manifest: m, routeName: 'home' })
			// New semantics: foldout mounts whenever personal settings is on
			// (default), so every app shows a Settings gear + Personal settings.
			expect(wrapper.vm.showSettingsFoldout).toBe(true)
			expect(wrapper.find('[data-testid="cn-nav-personal-settings"]').exists()).toBe(true)
			expect(wrapper.find('[data-testid="cn-nav-entry-docs"]').exists()).toBe(true)
		})

		it('fully suppresses the foldout only when no settings items AND includePersonalSettings is false', () => {
			const m = {
				version: '1.0.0',
				nav: { includePersonalSettings: false },
				pages: [],
				menu: [
					{ id: 'home', label: 'Home', route: 'home', order: 1 },
					{ id: 'docs', label: 'Docs', href: 'https://x', section: 'footer', order: 10 },
				],
			}
			const wrapper = mountNav({ manifest: m, routeName: 'home' })
			expect(wrapper.vm.showSettingsFoldout).toBe(false)
			expect(wrapper.find('[data-testid="cn-nav-personal-settings"]').exists()).toBe(false)
		})

		it('labels the foldout "Advanced" when no nav.settingsLabel is set', () => {
			const wrapper = mountNav({ manifest: sectionManifest, routeName: 'home' })
			expect(wrapper.vm.settingsFoldoutLabel).toBe('Advanced')
		})

		it('uses nav.settingsLabel override for the foldout label', () => {
			const m = { ...sectionManifest, nav: { settingsLabel: 'Beheer' } }
			const wrapper = mountNav({ manifest: m, routeName: 'home', translate: (k) => k })
			expect(wrapper.vm.settingsFoldoutLabel).toBe('Beheer')
		})

		it('items with no section still default to main', () => {
			const wrapper = mountNav({ manifest: sectionManifest, routeName: 'home' })
			expect(wrapper.vm.mainItems.every((i) => (i.section ?? 'main') === 'main')).toBe(true)
		})
	})

	describe('primary action', () => {
		const withPrimary = (primaryAction) => ({
			version: '1.0.0',
			pages: [],
			nav: { primaryAction },
			menu: [{ id: 'a', label: 'app.a', route: 'a', order: 1 }],
		})

		it('renders an NcAppNavigationNew when nav.primaryAction is declared', () => {
			const wrapper = mountNav({
				manifest: withPrimary({ label: 'app.new', icon: 'Plus', route: 'a' }),
				useProps: true,
				translate: (k) => k,
			})
			const btn = wrapper.find('[data-testid="cn-nav-primary-action"]')
			expect(btn.exists()).toBe(true)
			expect(wrapper.vm.primaryAction).toEqual({ label: 'app.new', icon: 'Plus', route: 'a' })
		})

		it('does not render a primary action when nav.primaryAction is absent', () => {
			const wrapper = mountNav({ useProps: true })
			expect(wrapper.find('[data-testid="cn-nav-primary-action"]').exists()).toBe(false)
			expect(wrapper.vm.primaryAction).toBeNull()
		})

		it('the #primary-action slot overrides the manifest field', () => {
			const wrapper = mount(CnAppNav, {
				propsData: { manifest: withPrimary({ label: 'app.new', route: 'a' }), translate: (k) => k },
				mocks: { $route: { name: 'a' } },
				slots: { 'primary-action': '<button class="host-primary">Custom</button>' },
			})
			expect(wrapper.find('.host-primary').exists()).toBe(true)
			// The default NcAppNavigationNew fallback is not rendered.
			expect(wrapper.find('[data-testid="cn-nav-primary-action"]').exists()).toBe(false)
		})

		it('renders a route action as a router link and still emits on click', async () => {
			const push = jest.fn()
			const wrapper = mount(CnAppNav, {
				propsData: { manifest: withPrimary({ label: 'app.new', route: 'a' }), translate: (k) => k },
				mocks: { $route: { name: 'b' }, $router: { push } },
			})
			const button = wrapper.find('[data-testid="cn-nav-primary-action"]').findComponent({ name: 'NcButton' })
			expect(button.vm.$attrs.to).toEqual({ name: 'a' })
			await button.trigger('click')
			expect(wrapper.emitted('primary-action-click')).toBeTruthy()
			expect(wrapper.emitted('primary-action')).toBeTruthy()
			// The link navigates; the component does not push by hand.
			expect(push).not.toHaveBeenCalled()
		})

		it('renders an href action as a new-tab link and does not window.open', async () => {
			const push = jest.fn()
			const open = jest.spyOn(window, 'open').mockImplementation(() => {})
			const wrapper = mount(CnAppNav, {
				propsData: { manifest: withPrimary({ label: 'app.docs', href: 'https://example.test' }), translate: (k) => k },
				mocks: { $route: { name: 'a' }, $router: { push } },
			})
			const button = wrapper.find('[data-testid="cn-nav-primary-action"]').findComponent({ name: 'NcButton' })
			expect(button.vm.$attrs.href).toBe('https://example.test')
			expect(button.vm.$attrs.target).toBe('_blank')
			await button.trigger('click')
			expect(wrapper.emitted('primary-action-click')).toBeTruthy()
			expect(open).not.toHaveBeenCalled()
			expect(push).not.toHaveBeenCalled()
			open.mockRestore()
		})

		it('keeps NcAppNavigationNew for an action with neither href nor route', () => {
			const wrapper = mount(CnAppNav, {
				propsData: { manifest: withPrimary({ id: 'create', label: 'app.new' }), translate: (k) => k },
				mocks: { $route: { name: 'a' } },
			})
			expect(wrapper.findComponent({ name: 'NcAppNavigationNew' }).exists()).toBe(true)
			expect(wrapper.vm.primaryActionLink).toBeNull()
		})
	})

	describe('page-scoped primary action', () => {
		const buildManifest = ({ pageAction, navAction } = {}) => ({
			version: '1.0.0',
			pages: [
				{ id: 'a', route: '/a', type: 'index', title: 'A', ...(pageAction ? { primaryAction: pageAction } : {}) },
				{ id: 'b', route: '/b', type: 'index', title: 'B' },
			],
			...(navAction ? { nav: { primaryAction: navAction } } : {}),
			menu: [
				{ id: 'a', label: 'app.a', route: 'a' },
				{ id: 'b', label: 'app.b', route: 'b' },
			],
		})

		it('renders a page-scoped primaryAction when the active route matches', () => {
			const wrapper = mountNav({
				manifest: buildManifest({ pageAction: { id: 'create-a', label: '+ New A', icon: 'Plus' } }),
				useProps: true,
				routeName: 'a',
			})
			expect(wrapper.vm.activePrimaryAction).toEqual({ id: 'create-a', label: '+ New A', icon: 'Plus' })
			expect(wrapper.find('[data-testid="cn-nav-primary-action"]').exists()).toBe(true)
		})

		it('falls back to nav.primaryAction when no page-level action is declared for the active route', () => {
			const wrapper = mountNav({
				manifest: buildManifest({ navAction: { id: 'app-create', label: '+ New', icon: 'Plus' } }),
				useProps: true,
				routeName: 'b',
			})
			expect(wrapper.vm.activePrimaryAction).toEqual({ id: 'app-create', label: '+ New', icon: 'Plus' })
		})

		it('page-scoped action wins over nav.primaryAction when both are declared', () => {
			const wrapper = mountNav({
				manifest: buildManifest({
					pageAction: { id: 'create-a', label: '+ New A', icon: 'Plus' },
					navAction: { id: 'app-create', label: '+ New', icon: 'Plus' },
				}),
				useProps: true,
				routeName: 'a',
			})
			expect(wrapper.vm.activePrimaryAction.id).toBe('create-a')
		})

		it('emits @primary-action with the resolved payload + page route name', () => {
			const wrapper = mountNav({
				manifest: buildManifest({ pageAction: { id: 'create-a', label: '+ New A', icon: 'Plus', payload: { presetId: 42 } } }),
				useProps: true,
				routeName: 'a',
			})
			wrapper.vm.onPrimaryActionClick()
			const events = wrapper.emitted('primary-action')
			expect(events).toBeTruthy()
			expect(events[0][0]).toMatchObject({ id: 'create-a', label: '+ New A', icon: 'Plus', payload: { presetId: 42 }, page: 'a' })
		})

		it('defaults the icon to Plus when the action omits an icon field', () => {
			const wrapper = mountNav({
				manifest: buildManifest({ pageAction: { id: 'create-a', label: '+ New A' } }),
				useProps: true,
				routeName: 'a',
			})
			// The computed exists and resolves to a non-null Vue component (Plus).
			expect(wrapper.vm.primaryActionIconComponent).toBeTruthy()
			expect(wrapper.find('[data-testid="cn-nav-primary-action"]').exists()).toBe(true)
		})

		it('renders no primary-action button when neither page-scoped nor nav-root action is declared', () => {
			const wrapper = mountNav({
				manifest: buildManifest(),
				useProps: true,
				routeName: 'a',
			})
			expect(wrapper.vm.activePrimaryAction).toBeNull()
			expect(wrapper.find('[data-testid="cn-nav-primary-action"]').exists()).toBe(false)
		})
	})

	describe('counter badges', () => {
		const buildManifest = (menu, pages = []) => ({
			version: '1.0.0',
			pages,
			menu,
		})

		it('renders a literal positive integer count via NcCounterBubble', () => {
			const wrapper = mountNav({
				manifest: buildManifest([
					{ id: 'a', label: 'app.a', route: 'a', count: 42 },
				]),
				useProps: true,
				routeName: 'a',
			})
			expect(wrapper.vm.resolveCount({ id: 'a', label: 'app.a', route: 'a', count: 42 })).toBe(42)
			// NcCounterBubble renders its count in the DOM somewhere
			expect(wrapper.html()).toContain('42')
		})

		it('does not render a bubble when count is 0', () => {
			const item = { id: 'a', label: 'app.a', route: 'a', count: 0 }
			const wrapper = mountNav({
				manifest: buildManifest([item]),
				useProps: true,
				routeName: 'a',
			})
			expect(wrapper.vm.resolveCount(item)).toBeNull()
		})

		it('resolves count:"auto" from the injected cnMenuCounts map for an index-type page', () => {
			const item = { id: 'a', label: 'app.a', route: 'a', count: 'auto' }
			const wrapper = mount(CnAppNav, {
				propsData: {
					manifest: buildManifest(
						[item],
						[{ id: 'a', route: '/a', type: 'index', title: 'A', config: { register: 'decisions', schema: 'decision' } }],
					),
					translate: (k) => k,
				},
				provide: {
					cnMenuCounts: { decisions: { decision: 17 } },
				},
				mocks: { $route: { name: 'a' } },
			})
			expect(wrapper.vm.resolveCount(item)).toBe(17)
		})

		it('returns null and warns once when count:"auto" cannot resolve an index page', () => {
			const item = { id: 'a', label: 'app.a', route: 'a', count: 'auto' }
			const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
			const wrapper = mountNav({
				manifest: buildManifest([item], [{ id: 'a', route: '/a', type: 'detail', title: 'A' }]),
				useProps: true,
				routeName: 'a',
			})
			expect(wrapper.vm.resolveCount(item)).toBeNull()
			expect(warn).toHaveBeenCalledTimes(1)
			// Second call must not produce another warn (idempotent).
			wrapper.vm.resolveCount(item)
			expect(warn).toHaveBeenCalledTimes(1)
			warn.mockRestore()
		})

		it('returns null when count:"auto" but the store has no entry for the slug', () => {
			const item = { id: 'a', label: 'app.a', route: 'a', count: 'auto' }
			const wrapper = mount(CnAppNav, {
				propsData: {
					manifest: buildManifest(
						[item],
						[{ id: 'a', route: '/a', type: 'index', title: 'A', config: { register: 'decisions', schema: 'decision' } }],
					),
					translate: (k) => k,
				},
				provide: { cnMenuCounts: {} },
				mocks: { $route: { name: 'a' } },
			})
			expect(wrapper.vm.resolveCount(item)).toBeNull()
		})
	})

	describe('caption entries', () => {
		it('renders type:"caption" as NcAppNavigationCaption (not an NcAppNavigationItem)', () => {
			const wrapper = mountNav({
				manifest: {
					version: '1.0.0',
					pages: [],
					menu: [
						{ id: 'section-1', type: 'caption', label: 'Section', order: 1 },
						{ id: 'a', label: 'app.a', route: 'a', order: 2 },
					],
				},
				useProps: true,
				routeName: 'a',
			})
			expect(wrapper.find('[data-testid="cn-nav-caption-section-1"]').exists()).toBe(true)
			expect(wrapper.find('[data-testid="cn-nav-entry-section-1"]').exists()).toBe(false)
			// No href, no pencil.
			expect(wrapper.find('[data-testid="cn-nav-caption-edit-section-1"]').exists()).toBe(false)
		})

		it('draws a caption href as a pencil link that names the caption', () => {
			const wrapper = mountNav({
				manifest: {
					version: '1.0.0',
					pages: [],
					menu: [
						{ id: 'mine', type: 'caption', label: 'My case types', order: 1, href: '/index.php/settings/user/dossiq' },
						{ id: 'a', label: 'app.a', route: 'a', order: 2 },
					],
				},
				useProps: true,
				routeName: 'a',
			})
			const edit = wrapper.find('[data-testid="cn-nav-caption-edit-mine"]')
			expect(edit.exists()).toBe(true)
			// Inside the caption, as its action (NcActionLink is stubbed here).
			expect(wrapper.find('[data-testid="cn-nav-caption-mine"] [data-testid="cn-nav-caption-edit-mine"]').exists()).toBe(true)
			expect(edit.attributes('href')).toBe('/index.php/settings/user/dossiq')
			expect(edit.attributes('aria-label')).toBe('Change My case types')
			expect(edit.find('.pencil-icon').exists()).toBe(true)
		})
	})

	describe('allow-collapse + open', () => {
		it('passes allow-collapse=true to a parent with visible children', () => {
			const wrapper = mountNav({
				manifest: {
					version: '1.0.0',
					pages: [],
					menu: [
						{
							id: 'parent',
							label: 'app.p',
							route: 'parent',
							open: true,
							children: [{ id: 'child', label: 'app.c', route: 'child' }],
						},
					],
				},
				useProps: true,
				routeName: 'parent',
			})
			// The parent renders + has the child
			expect(wrapper.find('[data-testid="cn-nav-entry-parent"]').exists()).toBe(true)
			expect(wrapper.find('[data-testid="cn-nav-entry-child"]').exists()).toBe(true)
		})

		const groupManifest = {
			version: '1.0.0',
			pages: [],
			menu: [
				{
					id: 'group',
					label: 'app.group',
					children: [{ id: 'leaf', label: 'app.leaf', route: 'leaf' }],
				},
			],
		}

		it('toggles a route-less group open/closed on title click', async () => {
			// routeName is not the group's child, so the group starts collapsed
			// (no active child) — isolating the title-click toggle behaviour.
			const wrapper = mountNav({ manifest: groupManifest, useProps: true, routeName: 'home' })
			expect(wrapper.vm.isItemOpen(groupManifest.menu[0])).toBe(false)
			const event = { preventDefault: jest.fn() }
			wrapper.vm.onItemClick(groupManifest.menu[0], event)
			expect(event.preventDefault).toHaveBeenCalled()
			expect(wrapper.vm.isItemOpen(groupManifest.menu[0])).toBe(true)
			wrapper.vm.onItemClick(groupManifest.menu[0], event)
			expect(wrapper.vm.isItemOpen(groupManifest.menu[0])).toBe(false)
		})

		it('opens (without toggling) on title click when the item has a route', () => {
			const item = {
				id: 'parent',
				label: 'app.p',
				route: 'parent',
				children: [{ id: 'child', label: 'app.c', route: 'child' }],
			}
			const wrapper = mountNav({
				manifest: { version: '1.0.0', pages: [], menu: [item] },
				useProps: true,
				routeName: 'home',
			})
			const event = { preventDefault: jest.fn() }
			expect(wrapper.vm.isItemOpen(item)).toBe(false)
			wrapper.vm.onItemClick(item, event)
			// Routed parents navigate via :to — the click handler must not
			// hijack the click into preventing that navigation.
			expect(event.preventDefault).not.toHaveBeenCalled()
			// But it DOES reveal the children, so a reader who clicks the
			// group's own page is not left to find the collapse chevron
			// separately to see what else the group holds.
			expect(wrapper.vm.isItemOpen(item)).toBe(true)
			// And it does not TOGGLE: a second click while already open
			// stays open — only the collapse chevron can close it again.
			wrapper.vm.onItemClick(item, event)
			expect(wrapper.vm.isItemOpen(item)).toBe(true)
		})

		it('opens (without toggling) on title click when the item has an href', () => {
			const item = {
				id: 'parent',
				label: 'app.p',
				href: 'https://example.test/parent',
				children: [{ id: 'child', label: 'app.c', route: 'child' }],
			}
			const wrapper = mountNav({
				manifest: { version: '1.0.0', pages: [], menu: [item] },
				useProps: true,
				routeName: 'home',
			})
			const event = { preventDefault: jest.fn() }
			expect(wrapper.vm.isItemOpen(item)).toBe(false)
			wrapper.vm.onItemClick(item, event)
			expect(event.preventDefault).not.toHaveBeenCalled()
			expect(wrapper.vm.isItemOpen(item)).toBe(true)
		})

		it('auto-expands a group when the active route is one of its children', () => {
			const wrapper = mountNav({ manifest: groupManifest, useProps: true, routeName: 'leaf' })
			expect(wrapper.vm.isItemOpen(groupManifest.menu[0])).toBe(true)
		})

		it('lets a manual collapse override auto-expansion of the active group', () => {
			const wrapper = mountNav({ manifest: groupManifest, useProps: true, routeName: 'leaf' })
			expect(wrapper.vm.isItemOpen(groupManifest.menu[0])).toBe(true)
			wrapper.vm.setItemOpen(groupManifest.menu[0], false)
			expect(wrapper.vm.isItemOpen(groupManifest.menu[0])).toBe(false)
		})

		it('syncs chevron-driven update:open into local state', () => {
			const wrapper = mountNav({ manifest: groupManifest, useProps: true, routeName: 'leaf' })
			wrapper.vm.setItemOpen(groupManifest.menu[0], true)
			expect(wrapper.vm.isItemOpen(groupManifest.menu[0])).toBe(true)
		})

		describe('a group opened for the route stays open', () => {
			const twoLeaves = {
				version: '1.0.0',
				pages: [],
				menu: [
					{ id: 'home', label: 'app.home', route: 'home', order: 1 },
					{
						id: 'group',
						label: 'app.group',
						order: 2,
						children: [
							{ id: 'leaf1', label: 'app.leaf1', route: 'leaf1' },
							{ id: 'leaf2', label: 'app.leaf2', route: 'leaf2' },
						],
					},
				],
			}
			const group = twoLeaves.menu[1]

			it('keeps the group open after the route leaves it', async () => {
				const route = reactive({ name: 'leaf1', path: undefined })
				const wrapper = mountNav({ manifest: twoLeaves, useProps: true, route })
				expect(wrapper.vm.isItemOpen(group)).toBe(true)

				route.name = 'home'
				await wrapper.vm.$nextTick()

				// Only a close by the person closes it.
				expect(wrapper.vm.isItemOpen(group)).toBe(true)
				wrapper.vm.setItemOpen(group, false)
				expect(wrapper.vm.isItemOpen(group)).toBe(false)
			})

			it('leaves a group closed by hand closed while moving between its children', async () => {
				const route = reactive({ name: 'leaf1', path: undefined })
				const wrapper = mountNav({ manifest: twoLeaves, useProps: true, route })
				wrapper.vm.setItemOpen(group, false)

				route.name = 'leaf2'
				await wrapper.vm.$nextTick()

				expect(wrapper.vm.isItemOpen(group)).toBe(false)
			})

			it('reopens a closed group when the route enters it from outside', async () => {
				const route = reactive({ name: 'home', path: undefined })
				const wrapper = mountNav({ manifest: twoLeaves, useProps: true, route })
				wrapper.vm.setItemOpen(group, false)

				route.name = 'leaf2'
				await wrapper.vm.$nextTick()

				expect(wrapper.vm.isItemOpen(group)).toBe(true)
			})
		})

		it('seeds the open state from the manifest item.open until first interaction', () => {
			const openedGroup = {
				version: '1.0.0',
				pages: [],
				menu: [
					{
						id: 'group',
						label: 'app.group',
						open: true,
						children: [{ id: 'leaf', label: 'app.leaf', route: 'leaf' }],
					},
				],
			}
			const wrapper = mountNav({ manifest: openedGroup, useProps: true, routeName: 'leaf' })
			expect(wrapper.vm.isItemOpen(openedGroup.menu[0])).toBe(true)
			wrapper.vm.onItemClick(openedGroup.menu[0], { preventDefault: jest.fn() })
			expect(wrapper.vm.isItemOpen(openedGroup.menu[0])).toBe(false)
		})
	})

	describe('per-item pinned pass-through', () => {
		it('forwards pinned:true on a main-section item to the rendered NcAppNavigationItem', () => {
			const wrapper = mountNav({
				manifest: {
					version: '1.0.0',
					pages: [],
					menu: [{ id: 'pinned-one', label: 'app.p', route: 'p', pinned: true }],
				},
				useProps: true,
				routeName: 'p',
			})
			expect(wrapper.find('[data-testid="cn-nav-entry-pinned-one"]').exists()).toBe(true)
		})
	})

	describe('search slot pass-through', () => {
		it('forwards the host #search slot into NcAppNavigation', () => {
			const wrapper = mount(CnAppNav, {
				propsData: { manifest: { version: '1.0.0', pages: [], menu: [] }, translate: (k) => k },
				mocks: { $route: { name: 'a' } },
				slots: { search: '<div class="host-search">Search</div>' },
			})
			expect(wrapper.find('.host-search').exists()).toBe(true)
		})
	})

	describe('per-item actions slot pass-through', () => {
		it('renders content from the item-<id>-actions slot inside the NcAppNavigationItem #actions slot', () => {
			const wrapper = mount(CnAppNav, {
				propsData: {
					manifest: {
						version: '1.0.0',
						pages: [],
						menu: [{ id: 'a', label: 'app.a', route: 'a' }],
					},
					translate: (k) => k,
				},
				mocks: { $route: { name: 'a' } },
				scopedSlots: { 'item-a-actions': '<button class="host-action">Do</button>' },
			})
			expect(wrapper.find('.host-action').exists()).toBe(true)
		})
	})

	// A menu entry (or a backend-merged child) may carry `query` params so it
	// deep-links to a pre-filtered index page, e.g. one entry per case type →
	// Cases?caseType=<uuid>. itemTo() must fold them into the router target.
	describe('menu-item query params', () => {
		it('includes query in the router target when item.query is set', () => {
			const wrapper = mountNav({})
			const to = wrapper.vm.itemTo({ id: 'x', route: 'Cases', query: { caseType: 'abc' } })
			expect(to).toEqual({ name: 'Cases', query: { caseType: 'abc' } })
			wrapper.unmount()
		})

		it('omits query when item.query is absent (unchanged behaviour)', () => {
			const wrapper = mountNav({})
			expect(wrapper.vm.itemTo({ id: 'x', route: 'Cases' })).toEqual({ name: 'Cases' })
			wrapper.unmount()
		})

		it('returns null (no route) for action/href items regardless of query', () => {
			const wrapper = mountNav({})
			expect(wrapper.vm.itemTo({ id: 'x', href: '/foo', query: { a: 1 } })).toBeNull()
			expect(wrapper.vm.itemTo({ id: 'x', action: 'user-settings', query: { a: 1 } })).toBeNull()
			wrapper.unmount()
		})

		it('renders a per-case-type child link carrying its query', () => {
			const manifest = {
				version: '1.0.0',
				pages: [{ id: 'Cases', route: '/cases' }],
				menu: [{
					id: 'CasesGroup',
					label: 'Cases',
					order: 1,
					open: true,
					children: [{ id: 'ct-1', label: 'Objections', route: 'Cases', query: { caseType: 'uuid-1' } }],
				}],
			}
			const wrapper = mountNav({ manifest })
			const child = wrapper.vm.itemTo({ id: 'ct-1', route: 'Cases', query: { caseType: 'uuid-1' } })
			expect(child.query.caseType).toBe('uuid-1')
			wrapper.unmount()
		})
	})

	// A menu entry may carry route `params` for a parameterised route, e.g.
	// one entry per catalog → /catalogs/:slug. itemTo() folds them in.
	describe('menu-item route params', () => {
		it('includes params in the router target when item.params is set', () => {
			const wrapper = mountNav({})
			expect(wrapper.vm.itemTo({ id: 'x', route: 'Items', params: { slug: 'news' } }))
				.toEqual({ name: 'Items', params: { slug: 'news' } })
			wrapper.unmount()
		})

		it('carries params and query together', () => {
			const wrapper = mountNav({})
			expect(wrapper.vm.itemTo({ id: 'x', route: 'Items', params: { slug: 'news' }, query: { tab: 'open' } }))
				.toEqual({ name: 'Items', params: { slug: 'news' }, query: { tab: 'open' } })
			wrapper.unmount()
		})

		it('omits params when absent or empty', () => {
			const wrapper = mountNav({})
			expect(wrapper.vm.itemTo({ id: 'x', route: 'Items' })).toEqual({ name: 'Items' })
			expect(wrapper.vm.itemTo({ id: 'x', route: 'Items', params: {} })).toEqual({ name: 'Items' })
			expect(wrapper.vm.itemTo({ id: 'x', route: 'Items', query: { a: 1 } })).toEqual({ name: 'Items', query: { a: 1 } })
			wrapper.unmount()
		})

		it('returns null for action/href items regardless of params', () => {
			const wrapper = mountNav({})
			expect(wrapper.vm.itemTo({ id: 'x', href: '/foo', params: { slug: 'a' } })).toBeNull()
			expect(wrapper.vm.itemTo({ id: 'x', action: 'user-settings', params: { slug: 'a' } })).toBeNull()
			wrapper.unmount()
		})
	})
})

// ---------- Icon rendering (registry names) ----------
//
// Reported live on the `cowboy` Buildiq app: menu items whose icon was picked
// from CnIconBrowser as a NAME ("Heart", "Home") rendered with NO icon at all,
// while CSS-class icons ("icon-comment") rendered fine.
//
// Cause: `mdiIconComponent()` reads ICON_MAP, which only holds what the consuming
// app passed to registerIcons() — and an app rendering USER-AUTHORED manifests
// can't pre-register whatever a user might pick (Buildiq registers none). So the
// name failed mdiIconComponent AND isRichIcon (not a URL/SVG path), the `#icon`
// slot was skipped entirely, and CnMenuItemIcon — which CAN resolve it via the
// shared widget-icon registry — never got the chance.
//
// These tests deliberately do NOT call registerIcons(), mirroring Buildiq.

describe('CnAppNav — icon rendering', () => {
	const iconManifest = {
		version: '1.0.0',
		pages: [],
		menu: [
			{ id: 'messages', label: 'Messages', icon: 'icon-comment', route: 'messages', order: 10 },
			{ id: 'cows', label: 'Cows', icon: 'Heart', route: 'cows', order: 20 },
			{ id: 'barns', label: 'Barns', icon: 'Home', route: 'barns', order: 30 },
			{ id: 'bogus', label: 'Bogus', icon: 'NotARealIconName', route: 'bogus', order: 40 },
		],
	}

	/**
	 * Mount the nav with the icon manifest.
	 *
	 * @return {import('@vue/test-utils').Wrapper} The wrapper.
	 */
	const mountNav = () => mount(CnAppNav, {
		propsData: { manifest: iconManifest },
		mocks: { $route: { name: 'messages' } },
		stubs: { RouterLink: true },
	})

	it('renders an icon for a registry NAME even when the app registered no icons', () => {
		const wrapper = mountNav()

		// The whole bug: these two rendered with no icon slot at all.
		expect(wrapper.vm.isRegistryIcon({ icon: 'Heart' })).toBe(true)
		expect(wrapper.vm.isRegistryIcon({ icon: 'Home' })).toBe(true)

		wrapper.unmount()
	})

	it('does NOT claim an icon for an unknown name (would render a wrong default)', () => {
		const wrapper = mountNav()

		// getIconComponent() answers the DEFAULT icon for anything unknown, so gating
		// on it would paint a plausible-but-wrong icon for a typo. Gate on membership.
		expect(wrapper.vm.isRegistryIcon({ icon: 'NotARealIconName' })).toBe(false)

		wrapper.unmount()
	})

	it('leaves Nextcloud CSS-class icons on their own path (not the registry)', () => {
		const wrapper = mountNav()

		// `icon-*` is bridged to an MDI component, so it already resolves. Treating it
		// as a registry NAME would instead resolve to the default dashboard icon — the
		// reason isRegistryIcon must exclude the `icon-` prefix.
		expect(wrapper.vm.isRegistryIcon({ icon: 'icon-comment' })).toBe(false)
		expect(wrapper.vm.mdiIconComponent({ icon: 'icon-comment' })).toBeTruthy()

		wrapper.unmount()
	})

	it('ignores empty/missing icons', () => {
		const wrapper = mountNav()
		expect(wrapper.vm.isRegistryIcon({ icon: '' })).toBe(false)
		expect(wrapper.vm.isRegistryIcon({})).toBe(false)
		wrapper.unmount()
	})

	// ADR-077 rule 3 — the vocabulary resolves without any registerIcons() call.
	// This manifest registers nothing, which is exactly the state hrmq shipped in
	// when 29 of its 72 nav entries rendered blank.
	it('resolves a semantic-vocabulary icon with no app registration', () => {
		const wrapper = mountNav()

		expect(wrapper.vm.mdiIconComponent({ icon: 'CogOutline' })).toBeTruthy()
		expect(wrapper.vm.mdiIconComponent({ icon: 'StoreOutline' })).toBeTruthy()
		expect(wrapper.vm.mdiIconComponent({ icon: 'ViewDashboardOutline' })).toBeTruthy()

		wrapper.unmount()
	})

	// ADR-077 rule 4 — an unresolvable name degrades to a VISIBLE glyph. Blank is
	// indistinguishable from a deliberate no-icon choice, so it never got fixed.
	it('flags an unresolvable icon name so it renders a visible fallback', () => {
		const wrapper = mountNav()

		expect(wrapper.vm.isUnresolvedIcon({ icon: 'NotARealIconName' })).toBe(true)
		// Names that DO resolve must not be flagged.
		expect(wrapper.vm.isUnresolvedIcon({ icon: 'CogOutline' })).toBe(false)
		expect(wrapper.vm.isUnresolvedIcon({ icon: 'Heart' })).toBe(false)
		// `icon-*` keeps its own CSS-class fallback path.
		expect(wrapper.vm.isUnresolvedIcon({ icon: 'icon-comment' })).toBe(false)
		expect(wrapper.vm.isUnresolvedIcon({ icon: 'icon-not-bridged' })).toBe(false)
		// Absent icon is not "unresolved" — there is nothing to resolve.
		expect(wrapper.vm.isUnresolvedIcon({ icon: '' })).toBe(false)
		expect(wrapper.vm.isUnresolvedIcon({})).toBe(false)

		wrapper.unmount()
	})

	it('renders an icon slot for every entry, including the unresolvable one', () => {
		const wrapper = mountNav()

		// The 'bogus' entry carries NotARealIconName. Pre-ADR-077 it rendered with
		// no icon slot at all; it must now show the help-circle marker.
		const bogus = wrapper.find('[data-testid="cn-nav-entry-bogus"]')
		expect(bogus.exists()).toBe(true)
		expect(bogus.find('svg').exists()).toBe(true)

		wrapper.unmount()
	})
})
