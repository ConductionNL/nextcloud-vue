/**
 * Tests for CnAppRoot registry validation and customComponents deprecation.
 *
 * Covers REQ-MVR-002 and REQ-MVR-003 (manifest-v2-renderer):
 * - Unknown kind throws RegistryKindError
 * - Missing metadata emits console.warn
 * - Valid registry passes silently
 * - RegistryKindError is instanceof Error
 * - customComponents deprecation warning on v2 manifest
 * - No warning on v1 manifest + customComponents
 * - No repeat warning on re-render
 */

import { flushPromises, mount } from '@vue/test-utils'
import { toRaw } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

jest.mock('@nextcloud/capabilities', () => ({
	getCapabilities: jest.fn(() => ({})),
}))

const CnAppRoot = require('../../../src/components/CnAppRoot/CnAppRoot.vue').default
const { __resetAppStatusCacheForTests } = require('../../../src/composables/useAppStatus.js')
const { RegistryKindError } = require('../../../src/errors/RegistryKindError.js')

const baseManifest = {
	version: '1.0.0',
	menu: [{ id: 'home', label: 'Home', route: 'home' }],
	pages: [{ id: 'home', route: '/', type: 'index', title: 'Home' }],
	dependencies: [],
}

const v2Manifest = {
	$schema: 'https://conduction.nl/schemas/app-manifest-v2.schema.json',
	version: '1.0.0',
	menu: [{ id: 'home', label: 'Home', route: 'home' }],
	pages: [{
		id: 'home',
		route: '/',
		type: 'index',
		title: 'Home',
		widgets: [],
	}],
}

const MockModal = { template: '<div class="mock-modal" />', name: 'MockModal' }
const MockPage = { template: '<div class="mock-page" />', name: 'MockPage' }

function mountRoot(propsData = {}) {
	return mount(CnAppRoot, {
		propsData: {
			manifest: baseManifest,
			appId: 'testapp',
			requiresApps: [],
			...propsData,
		},
		mocks: { $route: { name: 'home' } },
		stubs: { 'router-view': { template: '<div />' } },
	})
}

describe('CnAppRoot registry validation', () => {
	beforeEach(() => {
		__resetAppStatusCacheForTests()
	})

	it('throws RegistryKindError for an unknown kind', () => {
		expect(() => {
			mountRoot({
				registry: {
					myWidget: { kind: 'unknown-kind', component: MockPage },
				},
			})
		}).toThrow(RegistryKindError)
	})

	it('RegistryKindError message identifies the registry key and unknown kind', () => {
		let caught = null
		try {
			mountRoot({
				registry: {
					myThing: { kind: 'robot', component: MockPage },
				},
			})
		} catch (err) {
			caught = err
		}
		expect(caught).toBeInstanceOf(RegistryKindError)
		expect(caught.message).toContain('myThing')
		expect(caught.message).toContain('robot')
	})

	it('RegistryKindError is instanceof Error', () => {
		const err = new RegistryKindError('key', 'bad-kind')
		expect(err).toBeInstanceOf(Error)
		expect(err).toBeInstanceOf(RegistryKindError)
	})

	it('emits console.warn for a widget entry missing allowedSlots', () => {
		const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
		mountRoot({
			registry: {
				myWidget: {
					kind: 'widget',
					component: MockPage,
					defaultSize: { w: 4, h: 2 },
					minSize: { w: 2, h: 1 },
					maxSize: { w: 12, h: 4 },
					// allowedSlots is missing
					propsSchema: null,
				},
			},
		})
		expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('allowedSlots'))
		warnSpy.mockRestore()
	})

	it('does NOT throw for a widget entry missing allowedSlots (non-fatal)', () => {
		const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
		expect(() => {
			mountRoot({
				registry: {
					myWidget: {
						kind: 'widget',
						component: MockPage,
						defaultSize: { w: 4, h: 2 },
						minSize: { w: 2, h: 1 },
						maxSize: { w: 12, h: 4 },
						propsSchema: null,
					},
				},
			})
		}).not.toThrow()
		warnSpy.mockRestore()
	})

	it('passes silently for a fully valid registry', () => {
		const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
		expect(() => {
			mountRoot({
				registry: {
					myModal: {
						kind: 'modal',
						component: MockModal,
						propsSchema: null,
					},
					myPage: {
						kind: 'page',
						component: MockPage,
					},
				},
			})
		}).not.toThrow()
		// No registry-related warnings (there may be unrelated ones from the app guard)
		const registryWarnings = warnSpy.mock.calls.filter((args) => args[0] && args[0].includes('[CnAppRoot] Registry'))
		expect(registryWarnings.length).toBe(0)
		warnSpy.mockRestore()
	})

	it('does NOT throw for a create-override handler entry', () => {
		// `create-override` is a no-component handler kind CnPageRenderer resolves
		// by name for CnIndexPage's createOverride prop; the mount-time validator
		// must accept it (regression: it previously threw RegistryKindError).
		expect(() => {
			mountRoot({
				registry: {
					createClientContactAware: {
						kind: 'create-override',
						handler: async () => ({}),
					},
				},
			})
		}).not.toThrow()
	})

	it('provides cnRegistry to descendants', () => {
		const registry = {
			myModal: { kind: 'modal', component: MockModal, propsSchema: null },
		}
		const wrapper = mountRoot({ registry })
		// `toRaw` on the received side: the registry is provided out of
		// reactive state, so descendants inject a Proxy around it. The
		// assertion is still identity — the caller's registry object is what
		// gets provided, not a rebuilt one.
		expect(toRaw(wrapper.vm.$.provides.cnRegistry)).toBe(registry)
	})

	it('closes an open registry modal when the route changes', async () => {
		// cnOpenModal sets activeModalKey and only the modal's own `close`
		// cleared it, so navigating away left the dialog mounted over the new
		// page. Found in pipelinq, the first app to register modals: opening
		// "New lead" on a dashboard and clicking through to another page
		// carried the dialog along, still covering the content.
		const registry = {
			myModal: { kind: 'modal', component: MockModal, propsSchema: null },
		}
		// A REAL router, because the watcher must fire on an actual navigation.
		// A `mocks: { $route }` object cannot model one: the watcher tracks the
		// route object's identity, vue-router replaces that object on navigate
		// and a mock never does, so a mocked version passes whether or not the
		// watcher is wired at all.
		const router = createRouter({
			history: createMemoryHistory(),
			routes: [
				{ path: '/', name: 'home', component: { template: '<div />' } },
				{ path: '/other', name: 'other', component: { template: '<div />' } },
			],
		})
		await router.push('/')
		await router.isReady()

		const wrapper = mount(CnAppRoot, {
			propsData: { manifest: baseManifest, appId: 'testapp', requiresApps: [], registry },
			global: { plugins: [router] },
		})
		wrapper.vm.$.provides.cnOpenModal('myModal', {})
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.activeModalKey).toBe('myModal')

		await router.push('/other')
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.activeModalKey).toBeNull()
	})

	it('keeps an open registry modal when only the query changes', async () => {
		// CnIndexPage opens its create modal on `?action=create` and then
		// replaces the route without that parameter. Closing on every route
		// change shut the modal it had just opened (pipelinq "New customer
		// ticket" from the header New menu landed on the list, no dialog).
		const registry = {
			myModal: { kind: 'modal', component: MockModal, propsSchema: null },
		}
		const router = createRouter({
			history: createMemoryHistory(),
			routes: [{ path: '/tickets', name: 'tickets', component: { template: '<div />' } }],
		})
		await router.push('/tickets?action=create')
		await router.isReady()

		const wrapper = mount(CnAppRoot, {
			propsData: { manifest: baseManifest, appId: 'testapp', requiresApps: [], registry },
			global: { plugins: [router] },
		})
		wrapper.vm.$.provides.cnOpenModal('myModal', {})
		await wrapper.vm.$nextTick()

		await router.replace({ query: {} })
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.activeModalKey).toBe('myModal')
	})

	describe('navigateOn on a modal registry entry', () => {
		const navigateOn = { event: 'saved', route: 'detail', params: { id: '@payload.id' } }

		async function openModalWith(entry) {
			const router = createRouter({
				history: createMemoryHistory(),
				routes: [
					{ path: '/', name: 'home', component: { template: '<div />' } },
					{ path: '/items/:id', name: 'detail', component: { template: '<div />' } },
				],
			})
			await router.push('/')
			await router.isReady()
			const registry = { myModal: { kind: 'modal', component: MockModal, propsSchema: null, ...entry } }
			const wrapper = mount(CnAppRoot, {
				propsData: { manifest: baseManifest, appId: 'testapp', requiresApps: [], registry },
				global: { plugins: [router] },
			})
			wrapper.vm.$.provides.cnOpenModal('myModal', {})
			await wrapper.vm.$nextTick()
			return { wrapper, router }
		}

		it('closes the modal and opens the page named by the entry when the event arrives', async () => {
			const { wrapper, router } = await openModalWith({ navigateOn })
			wrapper.vm.activeModalListeners.saved({ id: 'a-1' })
			await flushPromises()
			expect(wrapper.vm.activeModalKey).toBeNull()
			expect(router.currentRoute.value.fullPath).toBe('/items/a-1')
		})

		it('closes the modal and stays on the page when the payload has no id', async () => {
			const { wrapper, router } = await openModalWith({ navigateOn })
			wrapper.vm.activeModalListeners.saved({})
			await wrapper.vm.$nextTick()
			expect(wrapper.vm.activeModalKey).toBeNull()
			expect(router.currentRoute.value.fullPath).toBe('/')
		})

		it('navigates when the rendered modal itself emits the event', async () => {
			const { wrapper, router } = await openModalWith({ navigateOn })
			const modal = wrapper.findComponent({ name: 'MockModal' })
			expect(modal.exists()).toBe(true)
			modal.vm.$emit('saved', { id: 'a-9' })
			await flushPromises()
			expect(wrapper.vm.activeModalKey).toBeNull()
			expect(router.currentRoute.value.fullPath).toBe('/items/a-9')
		})

		it('refreshes the page and closes the modal on its refreshOn event', async () => {
			const bus = require('@nextcloud/event-bus')
			const spy = jest.spyOn(bus, 'emit')
			const { wrapper } = await openModalWith({ refreshOn: 'saved' })
			wrapper.findComponent({ name: 'MockModal' }).vm.$emit('saved', { id: 'a-2' })
			await flushPromises()
			expect(spy).toHaveBeenCalledWith('cn:page:refresh', { reason: 'modal-saved', modal: 'myModal' })
			expect(wrapper.vm.activeModalKey).toBeNull()
			spy.mockRestore()
		})

		it('refreshes and still navigates when refreshOn and navigateOn name the same event', async () => {
			const bus = require('@nextcloud/event-bus')
			const spy = jest.spyOn(bus, 'emit')
			const { wrapper, router } = await openModalWith({ navigateOn, refreshOn: 'saved' })
			wrapper.vm.activeModalListeners.saved({ id: 'a-3' })
			await flushPromises()
			expect(spy).toHaveBeenCalledWith('cn:page:refresh', expect.objectContaining({ reason: 'modal-saved' }))
			expect(router.currentRoute.value.fullPath).toBe('/items/a-3')
			spy.mockRestore()
		})

		it('listens only to close and update:open without navigateOn', async () => {
			const { wrapper } = await openModalWith({})
			expect(Object.keys(wrapper.vm.activeModalListeners).sort()).toEqual(['close', 'update:open'])
		})
	})

	it('provides empty object when no registry prop is passed', () => {
		const wrapper = mountRoot({})
		expect(wrapper.vm.$.provides.cnRegistry).toEqual({})
	})
})

describe('CnAppRoot customComponents deprecation warning', () => {
	beforeEach(() => {
		__resetAppStatusCacheForTests()
	})

	it('emits console.warn when customComponents is non-empty and manifest is v2', () => {
		const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
		mountRoot({
			manifest: v2Manifest,
			customComponents: { MyComp: MockPage },
		})
		const deprecationWarnings = warnSpy.mock.calls.filter((args) => args[0] && args[0].includes('customComponents') && args[0].includes('deprecated'))
		expect(deprecationWarnings.length).toBe(1)
		warnSpy.mockRestore()
	})

	it('does NOT emit warning when customComponents is non-empty and manifest is v1', () => {
		const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
		mountRoot({
			manifest: baseManifest,
			customComponents: { MyComp: MockPage },
		})
		const deprecationWarnings = warnSpy.mock.calls.filter((args) => args[0] && args[0].includes('customComponents') && args[0].includes('deprecated'))
		expect(deprecationWarnings.length).toBe(0)
		warnSpy.mockRestore()
	})

	it('does NOT emit warning when customComponents is empty and manifest is v2', () => {
		const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
		mountRoot({
			manifest: v2Manifest,
			customComponents: {},
		})
		const deprecationWarnings = warnSpy.mock.calls.filter((args) => args[0] && args[0].includes('customComponents') && args[0].includes('deprecated'))
		expect(deprecationWarnings.length).toBe(0)
		warnSpy.mockRestore()
	})

	it('warning does not repeat on update (instance flag guard)', async () => {
		const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
		const wrapper = mountRoot({
			manifest: v2Manifest,
			customComponents: { MyComp: MockPage },
		})
		// Force an update
		await wrapper.setProps({ manifest: { ...v2Manifest } })
		const deprecationWarnings = warnSpy.mock.calls.filter((args) => args[0] && args[0].includes('customComponents') && args[0].includes('deprecated'))
		// Only 1 warning despite re-render
		expect(deprecationWarnings.length).toBe(1)
		warnSpy.mockRestore()
	})
})
