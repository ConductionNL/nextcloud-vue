/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A `tabs` widget on a page that declares `tabRoutes` names its open tab by
 * the tab's `path` (`/projects/12/board`), and a `?_tab=<id>` link still
 * opens its tab.
 *
 * @spec openspec/changes/page-shell-custom-widget/specs/page-shell/spec.md#requirement-tabs-can-be-addressed-by-path
 */
import { mount } from '@vue/test-utils'
import { nextTick, reactive } from 'vue'
import CnTabsWidget from '../../src/components/CnTabsWidget/CnTabsWidget.vue'

const WIDGETS = [
	{ id: 'w-overview', type: 'custom', title: 'Overview' },
	{ id: 'w-board', type: 'custom', title: 'Board' },
	{ id: 'w-log', type: 'custom', title: 'Log' },
]

const CONTENT = {
	tabs: [
		{ id: 'overview', widgetId: 'w-overview', label: 'Overview', path: 'overview' },
		{ id: 'tab-board', widgetId: 'w-board', label: 'Board', path: 'board' },
		{ id: 'log', widgetId: 'w-log', label: 'Log' },
	],
}

/**
 * A stand-in for CnDetailPage's address channel with `tabRoutes` on.
 *
 * @param {string|null} [tab] What the address names: a path segment or a `_tab` id.
 * @return {object} The channel, its address and the reports it received.
 */
function pathChannel(tab = null) {
	const address = reactive({ tab })
	const reports = []
	return {
		address,
		reports,
		channel: {
			get enabled() {
				return true
			},

			get byPath() {
				return true
			},

			requested: () => address.tab,
			report: (value, canonicalising) => {
				reports.push([value, canonicalising])
				address.tab = value
			},

			claim: () => {},
		},
	}
}

/**
 * Mount the strip with an address channel.
 *
 * @param {object} channel The injected `cnDetailTabAddress`.
 * @return {object} The wrapper.
 */
function mountStrip(channel) {
	return mount(CnTabsWidget, {
		props: { content: CONTENT, availableWidgets: WIDGETS, objectData: { id: 'project-12' } },
		global: {
			stubs: { CnWidgetRenderer: true, CnDetailWidgetHost: true },
			provide: { cnDetailTabAddress: channel },
		},
	})
}

describe('a tab strip on a page with tabRoutes', () => {
	beforeEach(() => {
		window.history.replaceState(null, '', window.location.pathname)
	})

	it('opens the tab whose path the address names', () => {
		const { channel, reports } = pathChannel('board')
		const w = mountStrip(channel)
		expect(w.vm.activeTab.id).toBe('tab-board')
		expect(reports).toEqual([])
		w.unmount()
	})

	it('writes the path of the tab the reader opens, as a step', async () => {
		const { channel, reports } = pathChannel()
		const w = mountStrip(channel)
		w.vm.onTabChange(1)
		await nextTick()
		expect(w.vm.activeTab.id).toBe('tab-board')
		expect(reports).toEqual([['board', false]])
		w.unmount()
	})

	it('writes the id of a tab that has no path', async () => {
		const { channel, reports } = pathChannel()
		const w = mountStrip(channel)
		w.vm.onTabChange(2)
		await nextTick()
		expect(reports).toEqual([['log', false]])
		w.unmount()
	})

	it('still opens the tab a _tab id names', () => {
		const { channel } = pathChannel('tab-board')
		const w = mountStrip(channel)
		expect(w.vm.activeTab.id).toBe('tab-board')
		w.unmount()
	})

	it('follows the address when Back changes the path', async () => {
		const { channel, address } = pathChannel('board')
		const w = mountStrip(channel)
		address.tab = 'overview'
		await nextTick()
		expect(w.vm.activeTab.id).toBe('overview')
		w.unmount()
	})
})
