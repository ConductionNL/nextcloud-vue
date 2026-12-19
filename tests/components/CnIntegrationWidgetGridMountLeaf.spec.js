/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A mount-mode leaf (ADR-066) resolves no widget component. The grid must
 * still place it, through CnLeafMountHost, or a cross-app leaf such as
 * planninq-projects never shows on the Nextcloud dashboard.
 */
import { mount } from '@vue/test-utils'
import CnIntegrationWidgetGrid from '../../src/components/CnIntegrationWidgetGrid/CnIntegrationWidgetGrid.vue'

const mockLeafMount = jest.fn((el, props) => {
	el.innerHTML = `<p class="leaf">${props.surface}</p>`
})
const mockLeafUnmount = jest.fn()

jest.mock('../../src/composables/useIntegrationRegistry.js', () => ({
	useIntegrationRegistry: () => ({
		integrations: [
			{ id: 'files', label: 'Files' },
			{ id: 'planninq-projects', label: 'Projects', renderMode: 'mount', mount: (...a) => mockLeafMount(...a), unmount: (...a) => mockLeafUnmount(...a) },
			{ id: 'broken', label: 'Broken', renderMode: 'mount' },
		],
		resolveWidget: (id) => (id === 'files' ? { template: '<div class="sfc-widget" />' } : null),
	}),
}))

describe('CnIntegrationWidgetGrid with a mount-mode leaf', () => {
	it('places the leaf in its own cell and mounts it with the surface', async () => {
		const w = mount(CnIntegrationWidgetGrid, { props: { surface: 'user-dashboard' } })
		await w.vm.$nextTick()
		await w.vm.$nextTick()

		expect(w.findAll('.cn-integration-widget-grid__cell')).toHaveLength(2)
		expect(w.find('.sfc-widget').exists()).toBe(true)
		expect(mockLeafMount).toHaveBeenCalled()
		expect(mockLeafMount.mock.calls[0][1]).toMatchObject({ surface: 'user-dashboard' })
		expect(w.find('.leaf').text()).toBe('user-dashboard')

		w.unmount()
		expect(mockLeafUnmount).toHaveBeenCalled()
	})

	it('leaves out a mount leaf without its mount pair', () => {
		const w = mount(CnIntegrationWidgetGrid, { props: { surface: 'user-dashboard' } })
		expect(w.vm.visibleIntegrations.map((i) => i.id)).toEqual(['files', 'planninq-projects'])
	})
})
