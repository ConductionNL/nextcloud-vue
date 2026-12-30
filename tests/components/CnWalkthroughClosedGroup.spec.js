/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

/**
 * A nav-item step opens the closed menu group that holds its entry.
 *
 * CnAppNav builds a closed group's children only when the group opens
 * (`renderedChildren`). CnWalkthrough only expanded groups around an entry it
 * had already found, so a step naming an entry inside a closed group found
 * nothing and showed a centred card. Seen on Integriq, 23 Dec 2026: step 2 of
 * the tour says "Open Sources" while Sources sits, unbuilt, inside the closed
 * Connections group.
 *
 * @spec openspec/specs/manifest-walkthrough/spec.md#requirement-req-walk-man-002-step-targeting-is-declarative-and-stable
 */

const { mount } = require('@vue/test-utils')
const CnAppNav = require('../../src/components/CnAppNav/CnAppNav.vue').default
const CnWalkthrough = require('../../src/components/CnWalkthrough/CnWalkthrough.vue').default

const manifest = {
	version: '1.0.0',
	menu: [
		{ id: 'Dashboard', label: 'Dashboard', route: 'Dashboard', order: 10 },
		{
			id: 'ConnectionsGroup',
			label: 'Connections',
			order: 20,
			children: [
				{ id: 'Sources', label: 'Sources', route: 'Sources', order: 10 },
				{ id: 'AppConnectionsMenu', label: 'App connections', route: 'AppConnections', order: 20 },
			],
		},
	],
	pages: [
		{ id: 'Dashboard', route: '/', type: 'dashboard', title: 'Dashboard' },
		{ id: 'Sources', route: '/sources', type: 'index', title: 'Sources' },
		{ id: 'AppConnections', route: '/app-connections', type: 'index', title: 'App connections' },
	],
}

/**
 * Mount the nav with the fixture manifest on the Dashboard route.
 *
 * @return {object} The mounted wrapper.
 */
function mountNav() {
	return mount(CnAppNav, {
		propsData: { manifest, translate: (k) => k },
		stubs: { 'router-link': { template: '<a><slot /></a>' } },
		mocks: { $route: { name: 'Dashboard', path: '/' } },
	})
}

describe('CnAppNav: a group names its children', () => {
	it('stamps the menu ids and routes of its children on a group', () => {
		const group = mountNav().find('[data-testid="cn-nav-entry-ConnectionsGroup"]')
		expect(group.attributes('data-cn-children').split(' ')).toEqual(['Sources', 'AppConnectionsMenu', 'AppConnections'])
	})

	it('does not stamp an entry without children', () => {
		expect(mountNav().find('[data-testid="cn-nav-entry-Dashboard"]').attributes('data-cn-children')).toBeUndefined()
	})

	it('builds no child entry while the group is closed', () => {
		// The premise of the walkthrough change: the target is not in the DOM.
		expect(mountNav().find('[data-testid="cn-nav-entry-Sources"]').exists()).toBe(false)
	})
})

describe('CnWalkthrough.openUnbuiltGroup', () => {
	afterEach(() => {
		document.body.innerHTML = ''
	})

	/**
	 * Render a group in the shape CnAppNav gives it.
	 *
	 * @param {string} classes Extra classes on the group entry.
	 * @return {{ clicks: Function }} A counter of toggle clicks.
	 */
	function renderGroup(classes = '') {
		document.body.innerHTML = `
			<li class="app-navigation-entry-wrapper ${classes}" data-testid="cn-nav-entry-ConnectionsGroup" data-cn-children="Sources AppConnectionsMenu AppConnections">
				<button aria-expanded="false" class="actions">Actions</button>
				<button class="icon-collapse">toggle</button>
			</li>`
		let count = 0
		document.querySelector('.icon-collapse').addEventListener('click', () => {
			count++
		})
		document.querySelector('.actions').addEventListener('click', () => {
			throw new Error('opened the actions menu')
		})
		return { clicks: () => count }
	}

	it('opens the closed group that holds the ref, by menu id or by route', () => {
		for (const ref of ['Sources', 'AppConnections']) {
			const { clicks } = renderGroup()
			const ctx = {}
			expect(CnWalkthrough.methods.openUnbuiltGroup.call(ctx, ref)).toBe(true)
			expect(clicks()).toBe(1)
		}
	})

	it('leaves an open group alone', () => {
		const { clicks } = renderGroup('app-navigation-entry--opened')
		expect(CnWalkthrough.methods.openUnbuiltGroup.call({}, 'Sources')).toBe(false)
		expect(clicks()).toBe(0)
	})

	it('does not match part of a ref', () => {
		const { clicks } = renderGroup()
		expect(CnWalkthrough.methods.openUnbuiltGroup.call({}, 'Source')).toBe(false)
		expect(clicks()).toBe(0)
	})

	it('opens a group at most once per step', () => {
		const { clicks } = renderGroup()
		const ctx = {}
		CnWalkthrough.methods.openUnbuiltGroup.call(ctx, 'Sources')
		expect(CnWalkthrough.methods.openUnbuiltGroup.call(ctx, 'Sources')).toBe(false)
		expect(clicks()).toBe(1)
	})
})
