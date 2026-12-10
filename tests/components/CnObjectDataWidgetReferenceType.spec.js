/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A schema property with `referenceType: '<integration-id>'` (AD-18) renders
 * that integration's single-entity widget on the object page instead of the
 * raw value (calendar, flow, activity values used to show as JSON).
 *
 * @spec openspec/specs/data-display/spec.md
 */

import { mount } from '@vue/test-utils'
import { h } from 'vue'
import CnObjectDataWidget from '@/components/CnObjectDataWidget/CnObjectDataWidget.vue'
const { integrations } = require('../../src/integrations/registry.js')

const CalendarEntityWidget = {
	name: 'CalendarEntityWidget',
	props: ['surface', 'value', 'item', 'register', 'schema', 'objectId'],
	render() {
		return h('div', { class: 'calendar-entity-widget' }, `${this.surface}|${JSON.stringify(this.value)}|${this.objectId || ''}`)
	},
}
const RegistryTab = { name: 'RegistryTab', render: () => h('div') }

const schema = {
	properties: {
		title: { type: 'string', title: 'Title' },
		meeting: { type: 'array', title: 'Meetings', items: { type: 'string' }, referenceType: 'calendar' },
		owner: { type: 'string', title: 'Owner', referenceType: 'not-registered' },
	},
}

const stubs = {
	CnWidgetWrapper: { template: '<div><slot /></div>' },
	CnObjectMetadataModal: true,
	NcButton: true,
	NcSelect: true,
	NcTextField: true,
	NcCheckboxRadioSwitch: true,
	NcLoadingIcon: true,
	NcActions: true,
	NcActionButton: true,
}

/**
 * @param {object} objectData The object.
 * @return {object} The wrapper.
 */
function mountWidget(objectData) {
	return mount(CnObjectDataWidget, {
		propsData: { schema, objectData, editable: false },
		global: { provide: { cnObjectContext: { objectId: 'obj-1', register: 'r', schema: 's' } } },
		stubs,
	})
}

describe('CnObjectDataWidget: referenceType values', () => {
	afterEach(() => integrations.__resetForTests())

	it('renders the integration single-entity widget for the value', () => {
		integrations.register({ id: 'calendar', label: 'Calendar', tab: RegistryTab, widget: CalendarEntityWidget })
		const wrapper = mountWidget({ title: 'Kick-off', meeting: ['ev-1'], owner: 'u-1' })
		const w = wrapper.find('[data-testid="cn-object-data-reference-meeting"]')
		expect(w.exists()).toBe(true)
		expect(w.text()).toBe('single-entity|["ev-1"]|obj-1')
		wrapper.unmount()
	})

	it('leaves a property whose integration is not registered as a plain value', () => {
		integrations.register({ id: 'calendar', label: 'Calendar', tab: RegistryTab, widget: CalendarEntityWidget })
		const wrapper = mountWidget({ title: 'Kick-off', meeting: [], owner: 'u-1' })
		expect(wrapper.find('[data-testid="cn-object-data-reference-owner"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-object-data-reference-meeting"]').exists()).toBe(false)
		expect(wrapper.text()).toContain('u-1')
		wrapper.unmount()
	})
})
