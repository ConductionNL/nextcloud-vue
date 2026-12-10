/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnIntegrationWidget mounts a mount-mode leaf in its single mode and in its
 * tabbed mode (one leaf at a time), forwards the record's label, and says
 * "{App} not available" for a leaf nothing registered; a detail page's
 * integration widget says the same.
 *
 * @spec openspec/specs/integration-widget-mounts-leaves/spec.md#requirement-a-single-integration-widget-mounts-a-mount-mode-leaf
 * @spec openspec/specs/integration-widget-mounts-leaves/spec.md#requirement-an-absent-leaf-says-it-is-not-available
 */
import { flushPromises, mount } from '@vue/test-utils'
import { h } from 'vue'
import CnDetailWidgetHost from '../../src/components/CnDetailWidgetHost/CnDetailWidgetHost.vue'
import CnIntegrationWidget from '../../src/components/CnIntegrationWidget/CnIntegrationWidget.vue'
import { createIntegrationRegistry } from '../../src/integrations/registry.js'

let mockCurrentUser = { uid: 'jan', isAdmin: false }
jest.mock('@nextcloud/auth', () => ({ __esModule: true, getCurrentUser: () => mockCurrentUser }))

const EmptyStub = {
	name: 'NcEmptyContent',
	props: ['name', 'description'],
	render() {
		return h('div', { class: 'nc-empty', 'data-name': this.name, 'data-description': this.description })
	},
}

/**
 * @return {{entry: object, mounted: Array<object>}} A mount-mode leaf that records what it was mounted with.
 */
function mountLeaf() {
	const mounted = []
	return {
		mounted,
		entry: {
			id: 'decidiq-approval-chain',
			label: 'Approval chain',
			requiredApp: null,
			renderMode: 'mount',
			mount: (el, props) => mounted.push(props),
			unmount: () => {},
		},
	}
}

describe('CnIntegrationWidget single mode', () => {
	it('mounts a mount-mode leaf with the record, its context and its label', async () => {
		const registry = createIntegrationRegistry()
		const { entry, mounted } = mountLeaf()
		registry.register(entry)
		mount(CnIntegrationWidget, {
			props: { registry, only: 'decidiq-approval-chain', register: 'dossiq', schema: 'informatieobject', objectId: 'doc-1', objectLabel: 'Besluit.pdf', leafSurface: 'sidebar-tab' },
			attachTo: document.body,
		})
		await flushPromises()
		expect(mounted).toHaveLength(1)
		expect(mounted[0]).toMatchObject({
			integrationId: 'decidiq-approval-chain',
			register: 'dossiq',
			schema: 'informatieobject',
			objectId: 'doc-1',
			objectLabel: 'Besluit.pdf',
			surface: 'sidebar-tab',
			integrationContext: { register: 'dossiq', schema: 'informatieobject', objectId: 'doc-1' },
		})
	})

	it('forwards the placement\'s placementProps to the leaf, never over the record', async () => {
		const registry = createIntegrationRegistry()
		const { entry, mounted } = mountLeaf()
		registry.register(entry)
		mount(CnIntegrationWidget, {
			props: {
				registry,
				only: 'decidiq-approval-chain',
				register: 'dossiq',
				schema: 'case',
				objectId: 'case-1',
				placementProps: { kinds: ['invoice', 'payment-request'], actions: ['request-payment'], objectId: 'someone-else' },
			},
			attachTo: document.body,
		})
		await flushPromises()
		expect(mounted[0]).toMatchObject({ kinds: ['invoice', 'payment-request'], actions: ['request-payment'], objectId: 'case-1' })
	})

	it('names the app when the leaf is not registered', () => {
		const w = mount(CnIntegrationWidget, {
			props: { registry: createIntegrationRegistry(), only: 'decidesk-decisions', appName: 'Decidiq' },
			global: { stubs: { NcEmptyContent: EmptyStub, NcButton: true } },
		})
		// dossiq#5367: one muted line, not the empty-state block.
		expect(w.find('.cn-integration-widget-empty--quiet span').text()).toBe('Decidiq is not available. Everything else on this page stays as it is.')
		expect(w.find('.nc-empty').exists()).toBe(false)
	})

	it('keeps the plain line without an app name', () => {
		const w = mount(CnIntegrationWidget, {
			props: { registry: createIntegrationRegistry(), only: 'decidesk-decisions' },
			global: { stubs: { NcEmptyContent: EmptyStub } },
		})
		expect(w.find('.nc-empty').attributes('data-name')).toBe('This integration is not available.')
	})
})

describe('CnIntegrationWidget tabbed mode', () => {
	/**
	 * @param {string} id The leaf id.
	 * @param {Array<Array<string>>} calls Where mount and unmount calls are recorded.
	 * @return {object} A mount-mode leaf.
	 */
	function recordingLeaf(id, calls) {
		return {
			id,
			label: id,
			requiredApp: null,
			renderMode: 'mount',
			mount: (el, props) => calls.push(['mount', id, props.objectId]),
			unmount: () => calls.push(['unmount', id]),
		}
	}

	it('mounts the active mount-mode leaf and unmounts it when another tab opens', async () => {
		const registry = createIntegrationRegistry()
		const calls = []
		registry.register(recordingLeaf('hermiq-agent', calls))
		registry.register(recordingLeaf('decidiq-approval-chain', calls))
		const w = mount(CnIntegrationWidget, {
			props: { registry, register: 'r', schema: 's', objectId: 'o-1', surface: 'detail-page' },
			global: { stubs: { NcEmptyContent: EmptyStub } },
			attachTo: document.body,
		})
		await flushPromises()
		const first = calls[0][1]
		expect(calls).toEqual([['mount', first, 'o-1']])
		expect(w.find('[data-testid="cn-leaf-mount-host"]').exists()).toBe(true)

		const other = first === 'hermiq-agent' ? 'decidiq-approval-chain' : 'hermiq-agent'
		await w.find(`[data-testid="cn-integration-widget-tab-${other}"]`).trigger('click')
		await flushPromises()
		expect(calls).toEqual([['mount', first, 'o-1'], ['unmount', first], ['mount', other, 'o-1']])
		w.unmount()
	})
})

describe('CnDetailWidgetHost with an absent leaf', () => {
	/**
	 * dossiq#5367: the card stays with its title and subtitle and says in one
	 * muted line that the part is not available; only an administrator gets
	 * the set-up link.
	 *
	 * @return {object} The mounted host.
	 */
	function mountAbsent() {
		return mount(CnDetailWidgetHost, {
			props: { widget: { id: 'case-decisions', type: 'integration', integrationId: 'decidesk-decisions', appName: 'Decidiq', title: 'Decisions', subtitle: 'From decidiq, shown on the case' }, objectId: 'case-1' },
			global: {
				provide: { getRegistryProvider: () => null },
				stubs: { NcEmptyContent: EmptyStub, NcButton: true },
			},
		})
	}

	it('keeps the card with its title and says so in one muted line', () => {
		mockCurrentUser = { uid: 'jan', isAdmin: false }
		const w = mountAbsent()
		expect(w.find('[data-testid="cn-detail-widget-integration-absent-card"]').exists()).toBe(true)
		expect(w.text()).toContain('Decisions')
		expect(w.text()).toContain('From decidiq, shown on the case')
		const line = w.find('.cn-integration-widget-empty--quiet')
		expect(line.text()).toBe('Decidiq is not available. Everything else on this page stays as it is.')
		expect(w.find('.nc-empty').exists()).toBe(false)
		expect(w.find('a.cn-integration-widget-empty__setup').exists()).toBe(false)
	})

	it('offers the set-up link to an administrator only', () => {
		mockCurrentUser = { uid: 'admin', isAdmin: true }
		const w = mountAbsent()
		expect(w.find('a.cn-integration-widget-empty__setup').text()).toBe('Set up Decidiq')
	})
})
