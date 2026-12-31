/**
 * Tests for CnActionsMenu — the shared "…" overflow Actions menu that
 * renders Refresh plus the MANDATORY trio (Request a feature / Report a bug /
 * Documentation). Report a bug and Request a feature open
 * CnIssueReportDialog before the forge. Used by
 * CnWidgetWrapper and the page-level headers of CnDetailPage /
 * CnDashboardPage.
 *
 * Covers: item visibility + the testidBase prefix, the unconditional trio and
 * its per-widget docs deep-link, the forge-derived bug-report link, default
 * Refresh handler (event-bus emit on the configured channel) with
 * preventDefault suppression, default Request-a-feature handler (issue
 * report dialog / repo-missing warn), and the refresh spinner
 * (disabled + loading icon while `waitUntil` work or `:refreshing` is
 * pending, closing the menu once it settles).
 */

import { emit as emitOnBus } from '@nextcloud/event-bus'
import { flushPromises, mount } from '@vue/test-utils'
import CnActionsMenu from '../../src/components/CnActionsMenu/CnActionsMenu.vue'

jest.mock('@nextcloud/event-bus', () => ({
	emit: jest.fn(),
	subscribe: jest.fn(),
	unsubscribe: jest.fn(),
}))

const NcActionButtonStub = {
	name: 'NcActionButton',
	inheritAttrs: false,
	template: '<button :data-testid="$attrs[\'data-testid\']" @click="$emit(\'click\', $event)"><slot /></button>',
}
const NcActionLinkStub = {
	name: 'NcActionLink',
	inheritAttrs: false,
	props: ['href', 'target', 'rel'],
	template: '<a :data-testid="$attrs[\'data-testid\']" :href="href" :target="target" :rel="rel" @click="$emit(\'click\', $event)"><slot /></a>',
}
const NcActionsStub = {
	name: 'NcActions',
	// Forward an `data-testid` from attrs so we can assert the container
	// testid honours the configurable testidBase prop.
	inheritAttrs: false,
	template: '<div class="nc-actions-stub" :data-testid="$attrs[\'data-testid\']"><slot /></div>',
}

const baseStubs = {
	NcActions: NcActionsStub,
	NcActionButton: NcActionButtonStub,
	NcActionLink: NcActionLinkStub,
	DotsHorizontal: true,
	Refresh: true,
	LightbulbOutline: true,
	BookOpenVariant: true,
	BugOutline: true,
}

/**
 * Click a menu item and answer the issue report dialog it opened.
 *
 * @param {object} wrapper The menu wrapper.
 * @param {string} item `report-bug` or `request-feature`.
 * @return {Promise<object>} The dialog wrapper.
 */
async function openIssueDialog(wrapper, item) {
	await wrapper.find(`[data-testid="cn-actions-menu-action-${item}"]`).trigger('click')
	await flushPromises()
	return wrapper.findComponent({ name: 'CnIssueReportDialog' })
}

function mountMenu(propsData = {}, opts = {}) {
	return mount(CnActionsMenu, {
		propsData: { widgetId: 'w1', title: 'My widget', surface: 'widget:w1', ...propsData },
		stubs: baseStubs,
		mocks: { $route: { name: 'Dashboard' } },
		provide: { cnAppId: 'pipelinq', cnFeatureRequestRepo: 'ConductionNL/pipelinq', ...(opts.provide || {}) },
		...opts,
	})
}

describe('CnActionsMenu — visibility & testidBase', () => {
	beforeEach(() => {
		jest.clearAllMocks()
		jest.spyOn(console, 'warn').mockImplementation(() => {})
	})
	afterEach(() => jest.restoreAllMocks())

	// The whole point of the change: a host that configures NOTHING still
	// gets all three. Before, Documentation rendered only when the host
	// passed a URL, which is how OpenRegister's widgets shipped without it.
	it('renders Refresh plus the mandatory trio with no configuration at all', () => {
		const wrapper = mountMenu()
		expect(wrapper.find('[data-testid="cn-actions-menu-action-refresh"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-actions-menu-action-request-feature"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-actions-menu-action-report-bug"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-actions-menu-action-documentation"]').exists()).toBe(true)
	})

	it('honours testidBase on the container and items', () => {
		const wrapper = mountMenu({ testidBase: 'cn-detail-page' })
		expect(wrapper.find('[data-testid="cn-detail-page-actions"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-detail-page-action-refresh"]').exists()).toBe(true)
	})

	it('hides the whole menu when everything is opted out and no action-items slot', () => {
		const wrapper = mountMenu({ showRefresh: false, showRequestFeature: false, showReportBug: false, showDocumentation: false })
		expect(wrapper.find('[data-testid="cn-actions-menu-actions"]').exists()).toBe(false)
	})

	it('renders the menu when only an action-items slot is provided', () => {
		const wrapper = mountMenu(
			{ showRefresh: false, showRequestFeature: false, showReportBug: false, showDocumentation: false },
			{ slots: { 'action-items': '<button data-testid="custom-item">X</button>' } },
		)
		expect(wrapper.find('[data-testid="cn-actions-menu-actions"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="custom-item"]').exists()).toBe(true)
	})
})

describe('CnActionsMenu — Documentation link', () => {
	beforeEach(() => {
		jest.clearAllMocks()
		jest.spyOn(console, 'warn').mockImplementation(() => {})
	})
	afterEach(() => jest.restoreAllMocks())

	it('renders a new-tab link when documentationUrl is set', () => {
		const wrapper = mountMenu({ documentationUrl: 'https://docs.example.test' })
		const link = wrapper.find('[data-testid="cn-actions-menu-action-documentation"]')
		expect(link.exists()).toBe(true)
		expect(link.attributes('href')).toBe('https://docs.example.test')
		expect(link.attributes('target')).toBe('_blank')
	})

	it('uses the documentationLabel prop for the link text', () => {
		const wrapper = mountMenu({ documentationUrl: 'https://docs.example.test', documentationLabel: 'Guide' })
		expect(wrapper.find('[data-testid="cn-actions-menu-action-documentation"]').text()).toContain('Guide')
	})

	// The reported defect was a docs link that landed on the homepage rather
	// than on the widget being asked about; docsAnchor is what fixes that.
	it('deep-links the app-wide docs base to THIS widget via docsAnchor', () => {
		const wrapper = mountMenu(
			{ docsAnchor: 'open-cases' },
			{ provide: { cnAppId: 'dossiq', cnFeatureRequestRepo: 'ConductionNL/dossiq', cnDocumentationBaseUrl: 'https://dossiq.conduction.nl/docs/widgets' } },
		)
		expect(wrapper.find('[data-testid="cn-actions-menu-action-documentation"]').attributes('href'))
			.toBe('https://dossiq.conduction.nl/docs/widgets#open-cases')
	})

	it('treats a path-shaped docsAnchor as a path and an absolute one as the whole URL', () => {
		const asPath = mountMenu(
			{ docsAnchor: '/widgets/open-cases' },
			{ provide: { cnAppId: 'dossiq', cnFeatureRequestRepo: 'ConductionNL/dossiq', cnDocumentationBaseUrl: 'https://dossiq.conduction.nl/docs/' } },
		)
		expect(asPath.find('[data-testid="cn-actions-menu-action-documentation"]').attributes('href'))
			.toBe('https://dossiq.conduction.nl/widgets/open-cases')

		const absolute = mountMenu({ docsAnchor: 'https://elsewhere.test/x' })
		expect(absolute.find('[data-testid="cn-actions-menu-action-documentation"]').attributes('href'))
			.toBe('https://elsewhere.test/x')
	})

	it('falls back to the app id\'s docs site so the item is never absent', () => {
		const wrapper = mountMenu({ docsAnchor: 'traffic' })
		expect(wrapper.find('[data-testid="cn-actions-menu-action-documentation"]').attributes('href'))
			.toBe('https://pipelinq.conduction.nl/docs#traffic')
	})
})

describe('CnActionsMenu — Report a bug', () => {
	beforeEach(() => {
		jest.clearAllMocks()
		jest.spyOn(console, 'warn').mockImplementation(() => {})
	})
	afterEach(() => jest.restoreAllMocks())

	// The item opens CnIssueReportDialog; the dialog's prefilled link is what
	// reaches the forge. No CnAppRoot ancestor, so no forge is injected: the
	// host comes from resolveForge's default, GitHub.
	it('opens the issue report dialog for Report a bug', async () => {
		const openSpy = jest.spyOn(window, 'open').mockImplementation(() => null)
		const wrapper = mountMenu({ title: 'Traffic' })
		const item = wrapper.find('[data-testid="cn-actions-menu-action-report-bug"]')
		expect(item.element.tagName).toBe('BUTTON')
		expect(item.attributes('href')).toBeUndefined()
		const dialog = await openIssueDialog(wrapper, 'report-bug')
		expect(dialog.props('kind')).toBe('bug')
		expect(dialog.props('repo')).toBe('ConductionNL/pipelinq')
		expect(openSpy).not.toHaveBeenCalled()
		const u = new URL(dialog.vm.report.url)
		expect(u.origin + u.pathname).toBe('https://github.com/ConductionNL/pipelinq/issues/new')
		expect(u.searchParams.get('template')).toBe('bug-report.yml')
		expect(u.searchParams.get('title')).toBe('[BUG] widget:w1')
	})

	// A translated title in the headline made a report from a Russian or Greek
	// UI unreadable to a maintainer, while the stable slug sat one prop away.
	// With no dashboard ancestor to supply the authored string, the slug is
	// the headline — never the translated prop.
	it('keeps the translated surface title out of the headline', async () => {
		const dialog = await openIssueDialog(mountMenu({ title: 'Секреты' }), 'report-bug')
		expect(dialog.props('headline')).toBe('widget:w1')
		expect(dialog.vm.report.url).not.toContain('%D0%A1') // no Cyrillic anywhere in the URL
	})

	it('hands the dialog the app, the route pattern and the widget', async () => {
		const wrapper = mountMenu({ title: 'Traffic' }, {
			provide: {
				cnAppId: 'pipelinq',
				cnFeatureRequestRepo: 'ConductionNL/pipelinq',
				cnWidgetTitleSource: () => 'Traffic',
				cnWidgetTypeSource: () => 'chart',
				cnManifest: { version: '1.2.0' },
			},
			mocks: { $route: { name: 'Dashboard', matched: [{ path: '/dashboard/:id' }] } },
		})
		const dialog = await openIssueDialog(wrapper, 'report-bug')
		expect(dialog.props('page')).toEqual({
			appId: 'pipelinq',
			appVersion: '1.2.0',
			route: 'Dashboard (/dashboard/:id)',
			widgetType: 'chart',
			widgetTitle: 'Traffic',
			surface: 'widget:w1',
		})
		expect(dialog.props('headline')).toBe('Traffic')
	})

	it('honours the forge provided by CnAppRoot', async () => {
		const wrapper = mountMenu({ title: 'Traffic' }, {
			provide: {
				cnAppId: 'pipelinq',
				cnFeatureRequestRepo: 'ConductionNL/pipelinq',
				cnFeatureRequestForge: { type: 'codeberg' },
			},
		})
		const dialog = await openIssueDialog(wrapper, 'report-bug')
		const href = dialog.vm.report.url
		expect(href.startsWith('https://codeberg.org/ConductionNL/pipelinq/issues/new?')).toBe(true)
		expect(new URL(href).searchParams.get('template')).toBeNull()
		expect(new URL(href).searchParams.get('title')).toBe('[BUG] widget:w1')
	})

	it('closes the dialog and gives focus back to the menu trigger', async () => {
		const wrapper = mountMenu({}, { attachTo: document.body })
		const dialog = await openIssueDialog(wrapper, 'report-bug')
		const trigger = document.createElement('button')
		wrapper.find('.nc-actions-stub').element.prepend(trigger)
		dialog.vm.$emit('close')
		await wrapper.vm.$nextTick()
		await wrapper.vm.$nextTick()
		expect(wrapper.findComponent({ name: 'CnIssueReportDialog' }).exists()).toBe(false)
		expect(document.activeElement).toBe(trigger)
		wrapper.unmount()
	})

	it('an explicit reportBugUrl stays a plain link', () => {
		const wrapper = mountMenu({ reportBugUrl: 'https://tracker.example.test/new' })
		expect(wrapper.find('[data-testid="cn-actions-menu-action-report-bug"]').attributes('href'))
			.toBe('https://tracker.example.test/new')
	})
})

describe('CnActionsMenu — default Refresh handler', () => {
	beforeEach(() => {
		jest.clearAllMocks()
		jest.spyOn(console, 'warn').mockImplementation(() => {})
	})
	afterEach(() => jest.restoreAllMocks())

	it('emits on the configured refreshChannel when no host suppresses it', async () => {
		const wrapper = mountMenu({ widgetId: 'w1', title: 'My widget', refreshChannel: 'cn:page:refresh' })
		await wrapper.find('[data-testid="cn-actions-menu-action-refresh"]').trigger('click')
		expect(emitOnBus).toHaveBeenCalledWith('cn:page:refresh', {
			widgetId: 'w1',
			title: 'My widget',
			waitUntil: expect.any(Function),
		})
	})

	it('host listener can suppress the default via event.preventDefault()', async () => {
		const onRefresh = jest.fn((_p, ev) => ev.preventDefault())
		const wrapper = mountMenu({}, { listeners: { refresh: onRefresh } })
		await wrapper.find('[data-testid="cn-actions-menu-action-refresh"]').trigger('click')
		expect(onRefresh).toHaveBeenCalled()
		expect(emitOnBus).not.toHaveBeenCalled()
	})
})

describe('CnActionsMenu — default Request-a-feature handler', () => {
	beforeEach(() => {
		jest.clearAllMocks()
		jest.spyOn(console, 'warn').mockImplementation(() => {})
	})
	afterEach(() => jest.restoreAllMocks())

	it('opens the issue report dialog for Request a feature', async () => {
		const openSpy = jest.spyOn(window, 'open').mockImplementation(() => null)
		const wrapper = mountMenu({ surface: 'detail:cases', specRef: 'cases' })
		const item = wrapper.find('[data-testid="cn-actions-menu-action-request-feature"]')
		expect(item.element.tagName).toBe('BUTTON')
		const dialog = await openIssueDialog(wrapper, 'request-feature')
		expect(dialog.props('kind')).toBe('feature')
		expect(openSpy).not.toHaveBeenCalled()
		const u = new URL(dialog.vm.report.url)
		expect(u.origin + u.pathname).toBe('https://github.com/ConductionNL/pipelinq/issues/new')
		expect(u.searchParams.get('template')).toBe('feature-request.yml')
		expect(u.searchParams.get('title')).toBe('[FEATURE] detail:cases')
	})

	it('warns and opens nothing when no repo inject', async () => {
		const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
		const openSpy = jest.spyOn(window, 'open').mockImplementation(() => null)
		const wrapper = mountMenu({}, { provide: { cnAppId: 'pipelinq', cnFeatureRequestRepo: '' } })
		await wrapper.find('[data-testid="cn-actions-menu-action-request-feature"]').trigger('click')
		expect(openSpy).not.toHaveBeenCalled()
		expect(wrapper.findComponent({ name: 'CnIssueReportDialog' }).exists()).toBe(false)
		expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Cannot open the feature-request form'))
	})

	it('does not open the dialog when a host prevents request-feature', async () => {
		const onRequest = jest.fn((_p, ev) => ev.preventDefault())
		const wrapper = mountMenu({}, { attrs: { onRequestFeature: onRequest } })
		await wrapper.find('[data-testid="cn-actions-menu-action-request-feature"]').trigger('click')
		await wrapper.vm.$nextTick()
		expect(onRequest).toHaveBeenCalled()
		expect(wrapper.findComponent({ name: 'CnIssueReportDialog' }).exists()).toBe(false)
	})
})

describe('CnActionsMenu — refresh spinner', () => {
	beforeEach(() => {
		jest.clearAllMocks()
		emitOnBus.mockReset()
		jest.useFakeTimers()
		jest.spyOn(console, 'warn').mockImplementation(() => {})
	})
	afterEach(() => {
		jest.useRealTimers()
		jest.restoreAllMocks()
	})

	// Stubs that render the #icon slot and expose `disabled`, so we can
	// assert the icon swap + disabled state the host can't see otherwise.
	const iconStubs = () => {
		const ActionButtonIconStub = {
			name: 'NcActionButton',
			inheritAttrs: false,
			props: ['disabled'],
			template: '<button :data-testid="$attrs[\'data-testid\']" :disabled="disabled" @click="$emit(\'click\', $event)"><slot name="icon" /><slot /></button>',
		}
		const ActionsOpenStub = {
			name: 'NcActions',
			inheritAttrs: false,
			props: ['open'],
			template: '<div class="nc-actions-stub"><slot /></div>',
		}
		return { ...baseStubs, NcActions: ActionsOpenStub, NcActionButton: ActionButtonIconStub, Refresh: { name: 'Refresh', template: '<span class="refresh-icon-stub" />' }, NcLoadingIcon: { name: 'NcLoadingIcon', template: '<span class="loading-icon-stub" />' } }
	}
	const mountWithIcons = (propsData = {}) => mount(CnActionsMenu, {
		propsData: { widgetId: 'w1', title: 'My widget', surface: 'widget:w1', ...propsData },
		stubs: iconStubs(),
		mocks: { $route: { name: 'Dashboard' } },
		provide: { cnAppId: 'pipelinq', cnFeatureRequestRepo: 'ConductionNL/pipelinq' },
	})

	// A boolean attribute is asserted by PRESENCE, not truthiness. Vue 2 wrote
	// `disabled="disabled"` via setAttribute; Vue 3 recognises `disabled` as a
	// DOM property of <button> and assigns `el.disabled = true`, whose reflected
	// attribute value is the EMPTY STRING. So `attributes('disabled')` flipped
	// from "disabled" (truthy) to "" (falsy) with no behaviour change, silently
	// inverting toBeTruthy/toBeFalsy. toBeDefined/toBeUndefined say what the
	// spec means and are stricter: absent is `undefined`, present is `""`.
	const openMenu = async (wrapper) => {
		wrapper.findComponent({ name: 'NcActions' }).vm.$emit('update:open', true)
		await wrapper.vm.$nextTick()
	}

	// Advance the fake clock, run the microtasks it unblocks, then re-render.
	const settle = async (wrapper, ms = 0) => {
		await jest.advanceTimersByTimeAsync(ms)
		await wrapper.vm.$nextTick()
	}
	const isOpen = (wrapper) => wrapper.findComponent({ name: 'NcActions' }).props('open')
	const isSpinning = (wrapper) => wrapper.findComponent({ name: 'NcLoadingIcon' }).exists()

	it('spins with the menu open until the bus subscribers\' work settles, then closes', async () => {
		let finish
		emitOnBus.mockImplementation((_channel, payload) => {
			payload.waitUntil(new Promise((resolve) => {
				finish = resolve
			}))
		})
		const wrapper = mountWithIcons()
		await openMenu(wrapper)
		const refreshBtn = wrapper.find('[data-testid="cn-actions-menu-action-refresh"]')
		await refreshBtn.trigger('click')

		await settle(wrapper, 1000)
		expect(refreshBtn.attributes('disabled')).toBeDefined()
		expect(isSpinning(wrapper)).toBe(true)
		expect(isOpen(wrapper)).toBe(true)

		finish()
		await settle(wrapper)
		expect(refreshBtn.attributes('disabled')).toBeUndefined()
		expect(wrapper.findComponent({ name: 'Refresh' }).exists()).toBe(true)
		expect(isOpen(wrapper)).toBe(false)
	})

	it('stops waiting on work that never settles after 15 seconds', async () => {
		emitOnBus.mockImplementation((_channel, payload) => {
			payload.waitUntil(new Promise(() => {}))
		})
		const wrapper = mountWithIcons()
		await openMenu(wrapper)
		const refreshBtn = wrapper.find('[data-testid="cn-actions-menu-action-refresh"]')
		await refreshBtn.trigger('click')

		await settle(wrapper, 14000)
		expect(isSpinning(wrapper)).toBe(true)

		await settle(wrapper, 1000)
		expect(isSpinning(wrapper)).toBe(false)
		expect(refreshBtn.attributes('disabled')).toBeUndefined()
		expect(isOpen(wrapper)).toBe(false)
	})

	it('spins for at least the minimum time when nothing reports work', async () => {
		const wrapper = mountWithIcons()
		await openMenu(wrapper)
		await wrapper.find('[data-testid="cn-actions-menu-action-refresh"]').trigger('click')
		await settle(wrapper, 300)
		expect(isSpinning(wrapper)).toBe(true)

		await settle(wrapper, 100)
		expect(isSpinning(wrapper)).toBe(false)
		expect(isOpen(wrapper)).toBe(false)
	})

	it('waits for work a host listener hands to event.waitUntil()', async () => {
		let finish
		const onRefresh = (_p, ev) => ev.waitUntil(new Promise((resolve) => {
			finish = resolve
		}))
		const wrapper = mount(CnActionsMenu, {
			propsData: { widgetId: 'w1', title: 'My widget', onRefresh },
			stubs: iconStubs(),
			mocks: { $route: { name: 'Dashboard' } },
			provide: { cnAppId: 'pipelinq', cnFeatureRequestRepo: 'ConductionNL/pipelinq' },
		})
		await openMenu(wrapper)
		await wrapper.find('[data-testid="cn-actions-menu-action-refresh"]').trigger('click')
		await settle(wrapper, 1000)
		expect(isSpinning(wrapper)).toBe(true)

		finish()
		await settle(wrapper)
		expect(isSpinning(wrapper)).toBe(false)
		expect(isOpen(wrapper)).toBe(false)
	})

	it('stays open until the host\'s :refreshing falls back to false', async () => {
		const wrapper = mountWithIcons()
		await openMenu(wrapper)
		await wrapper.find('[data-testid="cn-actions-menu-action-refresh"]').trigger('click')
		await wrapper.setProps({ refreshing: true })
		await settle(wrapper, 400)
		expect(isOpen(wrapper)).toBe(true)

		await wrapper.setProps({ refreshing: false })
		await settle(wrapper)
		expect(isOpen(wrapper)).toBe(false)
	})

	it('while :refreshing the Refresh item is disabled and shows the loading spinner (not the static icon)', async () => {
		const wrapper = mountWithIcons({ refreshing: true })
		const refreshBtn = wrapper.find('[data-testid="cn-actions-menu-action-refresh"]')
		expect(refreshBtn.attributes('disabled')).toBeDefined()
		expect(wrapper.findComponent({ name: 'NcLoadingIcon' }).exists()).toBe(true)
		expect(wrapper.findComponent({ name: 'Refresh' }).exists()).toBe(false)

		await wrapper.setProps({ refreshing: false })
		expect(refreshBtn.attributes('disabled')).toBeUndefined()
		expect(wrapper.findComponent({ name: 'NcLoadingIcon' }).exists()).toBe(false)
		expect(wrapper.findComponent({ name: 'Refresh' }).exists()).toBe(true)
	})

	// The [object Promise] regression guard that used to live here policed
	// the CnSuggestFeatureModal async registration; the modal is gone
	// (team decision 2026-09-04 — Request a feature deep-links the forge's
	// issue form) and with it the component's last async registration. The
	// same guard survives for the remaining async registrations elsewhere
	// (e.g. CnPropertyValueCell's CnAdvancedFormDialog).
	it('registers no bare-function components (the [object Promise] trap)', () => {
		for (const [name, comp] of Object.entries(CnActionsMenu.components)) {
			expect({ name, isBareFunction: typeof comp === 'function' })
				.toEqual({ name, isBareFunction: false })
		}
	})
})
