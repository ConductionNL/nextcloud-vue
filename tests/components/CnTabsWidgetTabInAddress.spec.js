/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A `tabs` widget in the body of a detail page that declares `tabInAddress`
 * keeps its open tab in the address (`_tab`), as the object sidebar does:
 * dossiq's case panels moved from the sidebar into a body strip
 * (REQ-CDV-16), and the case page's tab left the address with them.
 *
 * @spec openspec/changes/archive/2026-12-06-body-tabs-in-the-address/specs/body-tabs-in-the-address/spec.md
 */
import { mount } from '@vue/test-utils'
import { nextTick, reactive } from 'vue'
import CnTabsWidget from '../../src/components/CnTabsWidget/CnTabsWidget.vue'

const WIDGETS = [
	{ id: 'w-overview', type: 'custom', title: 'Overview' },
	{ id: 'w-files', type: 'custom', title: 'Files' },
	{ id: 'w-history', type: 'custom', title: 'History' },
]

const CONTENT = {
	tabs: [
		{ id: 'overview', widgetId: 'w-overview', label: 'Overview' },
		{ id: 'files', widgetId: 'w-files', label: 'Files' },
		{ id: 'history', widgetId: 'w-history', label: 'History' },
	],
}

/**
 * A stand-in for CnDetailPage's address channel over a reactive `_tab`.
 *
 * @param {object} options The channel's state.
 * @param {boolean} [options.enabled] Whether the page declares `tabInAddress`.
 * @param {string|null} [options.tab] The `_tab` the address carries.
 * @return {object} The channel, its address and the calls it received.
 */
function addressChannel({ enabled = true, tab = null } = {}) {
	const address = reactive({ tab })
	const calls = { report: [], claim: 0 }
	return {
		address,
		calls,
		channel: {
			get enabled() {
				return enabled
			},

			requested: () => address.tab,
			report: (id, canonicalising) => {
				calls.report.push([id, canonicalising])
				address.tab = id
			},

			claim: () => {
				calls.claim++
			},
		},
	}
}

/**
 * Mount the strip with an address channel.
 *
 * @param {object|null} channel The injected `cnDetailTabAddress`.
 * @return {object} The wrapper.
 */
function mountStrip(channel) {
	return mount(CnTabsWidget, {
		props: { content: CONTENT, availableWidgets: WIDGETS, objectData: { id: 'case-1' } },
		global: {
			stubs: { CnWidgetRenderer: true, CnDetailWidgetHost: true },
			provide: { cnDetailTabAddress: channel },
		},
	})
}

describe('a body tab strip keeps its tab in the address', () => {
	beforeEach(() => {
		window.history.replaceState(null, '', window.location.pathname)
	})

	it('claims the address and opens the tab _tab names', () => {
		const { channel, calls } = addressChannel({ tab: 'files' })
		const w = mountStrip(channel)
		expect(calls.claim).toBe(1)
		expect(w.vm.activeTab.id).toBe('files')
		expect(calls.report).toEqual([])
		w.unmount()
	})

	it('writes the tab the reader opens as a step, not a correction', async () => {
		const { channel, calls } = addressChannel()
		const w = mountStrip(channel)
		expect(w.vm.activeTab.id).toBe('overview')
		w.vm.onTabChange(2)
		await nextTick()
		expect(w.vm.activeTab.id).toBe('history')
		expect(calls.report).toEqual([['history', false]])
		w.unmount()
	})

	it('follows the address when Back changes _tab', async () => {
		const { channel, address } = addressChannel({ tab: 'history' })
		const w = mountStrip(channel)
		expect(w.vm.activeTab.id).toBe('history')
		address.tab = 'files'
		await nextTick()
		expect(w.vm.activeTab.id).toBe('files')
		w.unmount()
	})

	it('ignores a _tab that names none of its tabs', () => {
		const { channel, calls } = addressChannel({ tab: 'sidebar-only' })
		const w = mountStrip(channel)
		expect(w.vm.activeTab.id).toBe('overview')
		expect(calls.report).toEqual([])
		w.unmount()
	})

	it('leaves the address alone on a page without tabInAddress', () => {
		const { channel, calls } = addressChannel({ enabled: false, tab: 'files' })
		const w = mountStrip(channel)
		expect(calls.claim).toBe(0)
		expect(w.vm.activeTab.id).toBe('overview')
		w.vm.onTabChange(1)
		expect(calls.report).toEqual([])
		w.unmount()
	})

	it('works off a detail page, with no channel at all', () => {
		const w = mountStrip(null)
		w.vm.onTabChange(1)
		expect(w.vm.activeTab.id).toBe('files')
		w.unmount()
	})
})
