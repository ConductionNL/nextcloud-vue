/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnFlowRunsWidgetForm (#3243): pages in the reader's words, and "this record"
 * as a switch instead of a typed uuid or @objectId.
 */

import { mount } from '@vue/test-utils'
import CnFlowRunsWidgetForm from '@/components/CnFlowRunsWidgetForm/CnFlowRunsWidgetForm.vue'

describe('CnFlowRunsWidgetForm', () => {
	it('shows no route names, run ids or uuid wording', () => {
		const wrapper = mount(CnFlowRunsWidgetForm, { propsData: {} })
		for (const word of ['GraphDetail', 'RunDetail', '@objectId']) {
			expect(wrapper.findAll('input').map((input) => input.attributes('placeholder') || '')).not.toContain(word)
		}
		for (const word of ['uuid', 'route', 'run id']) {
			expect(wrapper.text()).not.toContain(word)
		}
	})

	it('binds the record this page shows with a switch, and unbinds it again', async () => {
		const wrapper = mount(CnFlowRunsWidgetForm, { propsData: {} })
		const toggle = wrapper.findComponent({ name: 'NcCheckboxRadioSwitch' })
		toggle.vm.$emit('update:modelValue', true)
		expect(wrapper.vm.subject).toBe('@objectId')
		toggle.vm.$emit('update:modelValue', false)
		expect(wrapper.vm.subject).toBe('')
	})

	it('offers the pages that open one item by their manifest title, not as typed route names', () => {
		const router = {
			getRoutes: () => [
				{ name: 'Flows', path: '/flows' },
				{ name: 'FlowDetail', path: '/flows/:id' },
				{ name: 'dashboard-detail', path: '/dashboards/:id' },
			],
		}
		const wrapper = mount(CnFlowRunsWidgetForm, {
			propsData: {},
			global: {
				mocks: { $router: router },
				provide: { cnManifest: { pages: [{ id: 'FlowDetail', title: 'Flow' }] } },
			},
		})
		expect(wrapper.vm.pageOptions).toEqual([
			{ value: 'FlowDetail', label: 'Flow' },
			{ value: 'dashboard-detail', label: 'dashboard-detail' },
		])
		expect(wrapper.find('[data-testid="cn-flow-runs-form-row-route"]').exists()).toBe(true)
		const textLabels = wrapper.findAllComponents({ name: 'NcTextField' }).map((field) => field.props('label'))
		expect(textLabels).not.toContain('Page a flow opens (optional)')
	})

	it('leaves out pages that need more than one param', () => {
		const router = {
			getRoutes: () => [
				{ name: 'ObjectDetail', path: '/a/:register/:id' },
				{ name: 'Application', path: '/b/:objectId' },
			],
		}
		const wrapper = mount(CnFlowRunsWidgetForm, { propsData: {}, global: { mocks: { $router: router } } })
		expect(wrapper.vm.pageOptions).toEqual([{ value: 'Application', label: 'Application' }])
	})

	it('leaves out an alias and a catch-all, so each page is offered once', () => {
		const workspace = { name: 'Workspace', path: '/' }
		const router = {
			getRoutes: () => [
				workspace,
				{ name: 'dashboard-detail', path: '/dashboards/:id' },
				// vue-router 4 lists an alias as a record of its own, with the original's name.
				{ name: 'Workspace', path: '/:pathMatch(.*)*', aliasOf: workspace },
				{ name: 'NotFound', path: '/:pathMatch(.*)*' },
			],
		}
		const wrapper = mount(CnFlowRunsWidgetForm, {
			propsData: {},
			global: {
				mocks: { $router: router },
				provide: { cnManifest: { pages: [{ id: 'Workspace', title: 'Dashboard' }, { id: 'dashboard-detail', title: 'Dashboard' }] } },
			},
		})
		expect(wrapper.vm.pageOptions).toEqual([{ value: 'dashboard-detail', label: 'Dashboard' }])
	})

	it('leaves both page fields out when the app has no page that opens one item', () => {
		const wrapper = mount(CnFlowRunsWidgetForm, { propsData: {} })
		expect(wrapper.find('[data-testid="cn-flow-runs-form-row-route"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-flow-runs-form-run-route"]').exists()).toBe(false)
	})

	it('keeps a page chosen earlier in the list', () => {
		const wrapper = mount(CnFlowRunsWidgetForm, { propsData: { editingWidget: { content: { runRoute: 'RunDetail' } } } })
		expect(wrapper.vm.pageOptions).toEqual([{ value: 'RunDetail', label: 'RunDetail' }])
	})

	it('keeps a subject a manifest set, shown as on', () => {
		const wrapper = mount(CnFlowRunsWidgetForm, { propsData: { editingWidget: { content: { subject: 'b1c2' } } } })
		expect(wrapper.vm.subject).toBe('b1c2')
		expect(wrapper.find('[data-testid="cn-flow-runs-form-this-record"]').attributes('modelvalue')).toBe('true')
	})
})
