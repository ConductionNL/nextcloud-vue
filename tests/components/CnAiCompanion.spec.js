/**
 * Tests for CnAiCompanion.vue
 *
 * Covers:
 * - Health probe HTTP 200 → FAB renders
 * - Health probe HTTP 404 → nothing renders, no console.warn/error
 * - Health probe network error → nothing renders, no console warnings
 * - FAB click toggles panel open/closed
 * - FAB hidden when cnAiContext.pageKind === 'chat'
 */

import { flushPromises, mount } from '@vue/test-utils'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: {
		get: jest.fn(),
		post: jest.fn(),
	},
}))

jest.mock('@microsoft/fetch-event-source', () => ({
	__esModule: true,
	fetchEventSource: jest.fn(),
}))

const axios = require('@nextcloud/axios').default
const CnAiCompanion = require('../../src/components/CnAiCompanion/CnAiCompanion.vue').default
const { __resetAppInstalledCacheForTests } = require('../../src/utils/appInstalled.js')

function mountCompanion(options = {}) {
	const { aiContext = null, axiosGetMock = null, attachTo = null } = options

	if (axiosGetMock) {
		axios.get.mockImplementation(axiosGetMock)
	}

	// `attachTo` puts the component in the real document, which the
	// stand-down guard needs: it looks for a SIBLING companion element, and a
	// detached wrapper is not in the document to have siblings in.
	return mount(CnAiCompanion, {
		provide: aiContext ? { cnAiContext: aiContext } : {},
		...(attachTo ? { attachTo } : {}),
	})
}

// The chat URLs are asserted in their `/index.php` form, so describe an
// instance without pretty URLs.
//
// Both chat backends are installed unless a test says otherwise: the companion
// only probes a backend Nextcloud lists in `OC.appswebroots`.
let savedAppsWebRoots
beforeEach(() => {
	window.OC.config.modRewriteWorking = false
	savedAppsWebRoots = window.OC.appswebroots
	window.OC.appswebroots = { hermiq: '/apps/hermiq', openregister: '/apps/openregister' }
	__resetAppInstalledCacheForTests()
})
afterEach(() => {
	window.OC.config.modRewriteWorking = true
	window.OC.appswebroots = savedAppsWebRoots
	__resetAppInstalledCacheForTests()
})

describe('CnAiCompanion', () => {
	beforeEach(() => {
		// The health probe is shared per page (window); each test is a new page.
		delete window.__cnAiCompanionHealthProbes
		jest.clearAllMocks()
		// One companion renders per page, and the claim lives on `window` so two
		// separately-bundled copies can see each other. A test file is one
		// `window` for many "pages", so the slot is released between tests —
		// without this, the first mounted companion holds it and every later
		// test asserts against a component that correctly stood down.
		window.__cnAiCompanionPrimary = null
	})

	it('health probe targets the default backend app id (hermiq)', async () => {
		axios.get.mockResolvedValue({ status: 200, data: { status: 'ok' } })
		mountCompanion()
		await flushPromises()

		expect(axios.get).toHaveBeenCalledWith(
			'/index.php/apps/hermiq/api/chat/health',
			expect.any(Object),
		)
	})

	it('health probe targets an overridden chatAppId (openregister compat window)', async () => {
		axios.get.mockResolvedValue({ status: 200, data: { status: 'ok' } })
		mount(CnAiCompanion, {
			propsData: { chatAppId: 'openregister' },
			provide: {},
		})
		await flushPromises()

		expect(axios.get).toHaveBeenCalledWith(
			'/index.php/apps/openregister/api/chat/health',
			expect.any(Object),
		)
	})

	it('🔴 does not probe a backend that is not installed, and renders nothing', async () => {
		// cloud.conduction.nl, round-5 check: hermiq not installed, three
		// `/apps/hermiq/api/chat/health` 404s on every page. Nextcloud already
		// lists the installed apps, so the probe is skipped, not failed.
		window.OC.appswebroots = { openregister: '/apps/openregister' }
		__resetAppInstalledCacheForTests()
		axios.get.mockResolvedValue({ status: 200, data: { status: 'ok' } })
		const wrapper = mountCompanion()
		await flushPromises()

		expect(axios.get).not.toHaveBeenCalled()
		expect(wrapper.vm.probeSucceeded).toBe(false)
		expect(wrapper.find('.cn-ai-floating-button').exists()).toBe(false)
	})

	it('renders FAB when health probe returns 200', async () => {
		axios.get.mockResolvedValue({ status: 200, data: { status: 'ok' } })
		const wrapper = mountCompanion()
		await flushPromises()

		expect(wrapper.vm.probeSucceeded).toBe(true)
		expect(wrapper.find('.cn-ai-floating-button').exists()).toBe(true)
	})

	it('renders nothing when health probe returns 404', async () => {
		const err = new Error('Not Found')
		err.response = { status: 404 }
		axios.get.mockRejectedValue(err)

		const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
		const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})

		const wrapper = mountCompanion()
		await flushPromises()

		expect(wrapper.vm.probeSucceeded).toBe(false)
		expect(wrapper.find('.cn-ai-floating-button').exists()).toBe(false)
		expect(consoleWarnSpy).not.toHaveBeenCalled()
		expect(consoleErrorSpy).not.toHaveBeenCalled()

		consoleWarnSpy.mockRestore()
		consoleErrorSpy.mockRestore()
	})

	it('renders nothing on network error, no console warnings', async () => {
		axios.get.mockRejectedValue(new Error('Network error'))

		const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
		const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})

		const wrapper = mountCompanion()
		await flushPromises()

		expect(wrapper.vm.probeSucceeded).toBe(false)
		expect(wrapper.find('.cn-ai-companion').exists()).toBe(false)
		expect(consoleWarnSpy).not.toHaveBeenCalled()
		expect(consoleErrorSpy).not.toHaveBeenCalled()

		consoleWarnSpy.mockRestore()
		consoleErrorSpy.mockRestore()
	})

	it('FAB click sets isPanelOpen to true', async () => {
		axios.get.mockResolvedValue({ status: 200, data: {} })
		const wrapper = mountCompanion()
		await flushPromises()

		expect(wrapper.vm.isPanelOpen).toBe(false)
		const fab = wrapper.find('.cn-ai-floating-button')
		if (fab.exists()) {
			await fab.trigger('click')
			expect(wrapper.vm.isPanelOpen).toBe(true)
		}
	})

	it('sends one health probe for two companions on one page', async () => {
		// Probe a chat app no failing test uses: their retries to hermiq fire
		// 750ms and 2250ms later and can land in this test on a slow runner.
		axios.get.mockResolvedValue({ status: 200, data: { status: 'ok' } })
		const options = { propsData: { chatAppId: 'openregister' }, provide: {} }
		mount(CnAiCompanion, options)
		mount(CnAiCompanion, options)
		await flushPromises()

		const probes = axios.get.mock.calls.filter(([url]) => /openregister\/api\/chat\/health/.test(String(url)))
		expect(probes).toHaveLength(1)
	})

	describe('the window loads on the first open', () => {
		it('mounts no window, and sends none of its reads, until the companion is opened', async () => {
			axios.get.mockResolvedValue({ status: 200, data: { status: 'ok' } })
			const wrapper = mountCompanion()
			await flushPromises()

			expect(wrapper.find('.cn-ai-companion').exists()).toBe(true)
			expect(wrapper.findComponent({ name: 'CnAiChatPanel' }).exists()).toBe(false)
			const urls = axios.get.mock.calls.map(([url]) => String(url))
			expect(urls.some((url) => /\/agents|\/conversations|speech/.test(url))).toBe(false)
		})

		it('mounts the window on open and keeps it mounted when closed again', async () => {
			axios.get.mockResolvedValue({ status: 200, data: { status: 'ok' } })
			const wrapper = mountCompanion()
			await flushPromises()

			wrapper.vm.togglePanel()
			await flushPromises()
			expect(wrapper.findComponent({ name: 'CnAiChatPanel' }).exists()).toBe(true)
			expect(axios.get.mock.calls.map(([url]) => String(url)).some((url) => /\/agents/.test(url))).toBe(true)

			wrapper.vm.togglePanel()
			await flushPromises()
			expect(wrapper.vm.isPanelOpen).toBe(false)
			expect(wrapper.findComponent({ name: 'CnAiChatPanel' }).exists()).toBe(true)
		})

		it('mounts the window at once when embedded', async () => {
			axios.get.mockResolvedValue({ status: 200, data: { status: 'ok' } })
			const wrapper = mount(CnAiCompanion, { props: { embedded: true } })
			await flushPromises()

			expect(wrapper.findComponent({ name: 'CnAiChatPanel' }).exists()).toBe(true)
		})
	})

	it('hides FAB when cnAiContext.pageKind === "chat"', async () => {
		const Vue = require('vue').default || require('vue')
		const aiContext = Vue.reactive({ appId: 'test', pageKind: 'chat', route: { path: '/' } })
		axios.get.mockResolvedValue({ status: 200, data: {} })

		const wrapper = mount(CnAiCompanion, {
			provide: { cnAiContext: aiContext },
		})
		await flushPromises()

		expect(wrapper.vm.isChatPage).toBe(true)
		// The entire cn-ai-companion div should not render when isChatPage
		expect(wrapper.find('.cn-ai-companion').exists()).toBe(false)
	})

	describe('one companion per page', () => {
		it('a second companion on the same page renders nothing', async () => {
			// 🔴 The reported bug: TWO hexes, a few pixels apart. `CnAppRoot`
			// renders a companion for any app that sets `aiCompanion`, and a
			// host app can also mount one standalone on every page of the
			// instance — so any page with both had two.
			axios.get.mockResolvedValue({ status: 200, data: { status: 'ok' } })

			const first = mountCompanion()
			const second = mountCompanion()
			await flushPromises()

			expect(first.find('.cn-ai-companion').exists()).toBe(true)
			expect(second.find('.cn-ai-companion').exists()).toBe(false)
		})

		it('the app\'s own companion takes the slot from a standalone one that claimed first', async () => {
			axios.get.mockResolvedValue({ status: 200, data: { status: 'ok' } })

			const standalone = mountCompanion()
			await flushPromises()
			const inApp = mountCompanion({ aiContext: { appId: 'dossiq', pageKind: 'index' } })
			await flushPromises()

			expect(window.__cnAiCompanionPrimary).toBe(inApp.vm)
			expect(inApp.find('.cn-ai-companion').exists()).toBe(true)
			expect(standalone.find('.cn-ai-companion').exists()).toBe(false)
		})

		it('a standalone companion does not take the slot from the app\'s own', async () => {
			axios.get.mockResolvedValue({ status: 200, data: { status: 'ok' } })

			const inApp = mountCompanion({ aiContext: { appId: 'dossiq', pageKind: 'index' } })
			await flushPromises()
			const standalone = mountCompanion()
			await flushPromises()

			expect(window.__cnAiCompanionPrimary).toBe(inApp.vm)
			expect(inApp.find('.cn-ai-companion').exists()).toBe(true)
			expect(standalone.find('.cn-ai-companion').exists()).toBe(false)
		})

		it('a companion whose probe FAILED does not take the slot from one that works', async () => {
			// 🔴 The bug the first version of this guard introduced: the slot was
			// claimed in created(), BEFORE the probe answered. A companion that
			// then failed its probe rendered nothing and still held the slot, so
			// the other one stood down too — one companion became NONE.
			//
			// Reproduced on a slow instance, where the probe's 3x5s budget is
			// genuinely marginal, which is exactly where a page can least afford
			// to lose its assistant.
			axios.get.mockRejectedValue(new Error('probe timed out'))
			const failed = mountCompanion()
			for (let i = 0; i < 8; i++) {
				await failed.vm.$nextTick()
			}

			// The page shares one probe per chat app; a later, healthy probe is
			// what this scenario needs, so forget the failed one.
			delete window.__cnAiCompanionHealthProbes
			axios.get.mockResolvedValue({ status: 200, data: { status: 'ok' } })
			const healthy = mountCompanion()
			for (let i = 0; i < 8; i++) {
				await healthy.vm.$nextTick()
			}

			expect(failed.find('.cn-ai-companion').exists()).toBe(false)
			expect(healthy.find('.cn-ai-companion').exists()).toBe(true)
		})

		it('stands down for a companion that cannot read the flag', async () => {
			// 🔴 Measured on a live instance AFTER shipping the flag: still two
			// hexes. One came from the host app's own bundle, built against an
			// older version of this library, which never reads the flag and so
			// renders regardless. The library fix does not reach a page until
			// every app on it has rebuilt — and a user with a double hex cannot
			// wait for that. So the instance that CAN yield does.
			jest.useFakeTimers()
			axios.get.mockResolvedValue({ status: 200, data: { status: 'ok' } })

			const wrapper = mountCompanion({ attachTo: document.body })
			// Ticks, not flushPromises(): this test runs on FAKE timers, and
			// flushPromises() resolves from a scheduler callback that fake
			// timers never fire, so it would hang rather than settle.
			for (let i = 0; i < 4; i++) {
				await wrapper.vm.$nextTick()
			}
			expect(wrapper.find('.cn-ai-companion').exists()).toBe(true)

			// A companion from an older bundle appears after this one mounted —
			// a bare element, because that is all this instance can observe of it.
			const legacy = document.createElement('div')
			legacy.setAttribute('data-testid', 'cn-ai-companion')
			document.body.appendChild(legacy)

			jest.runAllTimers()
			await wrapper.vm.$nextTick()

			expect(wrapper.find('.cn-ai-companion').exists()).toBe(false)
			expect(window.__cnAiCompanionPrimary).toBeNull()

			legacy.remove()
			jest.useRealTimers()
		})

		it('a lone companion does NOT stand itself down', async () => {
			// The control. Without it the guard above would be indistinguishable
			// from one that hides the companion on every page.
			jest.useFakeTimers()
			axios.get.mockResolvedValue({ status: 200, data: { status: 'ok' } })

			const wrapper = mountCompanion({ attachTo: document.body })
			// Ticks, not flushPromises(): this test runs on FAKE timers, and
			// flushPromises() resolves from a scheduler callback that fake
			// timers never fire, so it would hang rather than settle.
			for (let i = 0; i < 4; i++) {
				await wrapper.vm.$nextTick()
			}

			jest.runAllTimers()
			await wrapper.vm.$nextTick()

			expect(wrapper.find('.cn-ai-companion').exists()).toBe(true)
			jest.useRealTimers()
		})

		it('the slot is released when the holder unmounts, so a later page gets one', async () => {
			axios.get.mockResolvedValue({ status: 200, data: { status: 'ok' } })

			const first = mountCompanion()
			await first.vm.$nextTick()
			first.unmount()

			const next = mountCompanion()
			await flushPromises()

			expect(next.find('.cn-ai-companion').exists()).toBe(true)
		})

		it('a stood-down companion unmounting does not release the holder\'s slot', async () => {
			// Otherwise the pair re-enters the state this guard exists to
			// prevent: the holder keeps rendering, the slot reads as free, and
			// the next mount renders a second one alongside it.
			axios.get.mockResolvedValue({ status: 200, data: { status: 'ok' } })

			const holder = mountCompanion()
			const stoodDown = mountCompanion()
			await flushPromises()

			stoodDown.unmount()

			const third = mountCompanion()
			await flushPromises()

			expect(holder.find('.cn-ai-companion').exists()).toBe(true)
			expect(third.find('.cn-ai-companion').exists()).toBe(false)
		})
	})
	describe('the context handed to the panel', () => {
		/**
		 * CnAppRoot renders `<CnAiCompanion :chatAppId="chatAppId" />` and
		 * passes no `:context`, providing `cnAiContext` for injection instead.
		 * Handing the panel the raw prop left it with `null` inside every app
		 * shell, and the panel treats an empty context as "no page to be
		 * relevant to" — so it offered every agent and selected whichever the
		 * API listed first. On the demo instance that was "Hydra Triage" on a
		 * Buildiq page, answering "tool grants resolve to no tools".
		 */
		it('falls back to the injected context when no prop was passed', async () => {
			axios.get.mockResolvedValue({ status: 200, data: { status: 'ok' } })
			const provided = { appId: 'buildiq', pageKind: 'custom' }

			const wrapper = mountCompanion({ aiContext: provided })
			await flushPromises()
			wrapper.vm.openPanel()
			await flushPromises()

			const panel = wrapper.findComponent({ name: 'CnAiChatPanel' })
			expect(panel.exists()).toBe(true)
			expect(panel.props('context')).toEqual(provided)
		})

		it('still prefers an explicitly passed context prop', async () => {
			axios.get.mockResolvedValue({ status: 200, data: { status: 'ok' } })
			const injected = { appId: 'buildiq', pageKind: 'custom' }
			const explicit = { appId: 'hermiq', pageKind: 'file' }

			const wrapper = mount(CnAiCompanion, {
				props: { context: explicit },
				provide: { cnAiContext: injected },
			})
			await flushPromises()
			wrapper.vm.openPanel()
			await flushPromises()

			const panel = wrapper.findComponent({ name: 'CnAiChatPanel' })
			expect(panel.props('context')).toEqual(explicit)
		})
	})
})
