/**
 * CnWidgetGrid honours a body entry's own `visibleWhen` (local mode), as the
 * legacy CnDetailWidgetHost does, so dialect-B detail pages can converge.
 */

import { shallowMount } from '@vue/test-utils'
import CnWidgetGrid from '../../src/components/CnWidgetGrid/CnWidgetGrid.vue'

jest.mock('../../src/components/CnWidgetGrid/builtInWidgets.js', () => ({
	BUILT_IN_WIDGETS: {
		'card-grid': { template: '<div class="w" />', name: 'CnWidgetCardGrid' },
	},
}))

const devices = { id: 'devices', widgetKey: 'card-grid', gridWidth: 12, visibleWhen: { field: 'configuration.workspaceAdapter', op: 'in', value: ['intune', 'jamf-pro'] } }
const always = { id: 'always', widgetKey: 'card-grid', gridWidth: 12 }
const remote = { id: 'remote', widgetKey: 'card-grid', gridWidth: 12, visibleWhen: { endpoint: '/x', field: 'ok', value: true } }

function mountWith(objectData, extra = {}) {
	return shallowMount(CnWidgetGrid, {
		propsData: { slotName: 'body', widgets: [always, devices, remote], ...extra },
		global: { provide: { cnDetailObjectContext: { value: objectData === undefined ? null : { objectData } } } },
		provide: { cnDetailObjectContext: { value: objectData === undefined ? null : { objectData } } },
	})
}

const ids = (wrapper) => wrapper.vm.resolvedWidgets.map((w) => w.id)

describe('CnWidgetGrid — entry visibleWhen', () => {
	it('shows a conditional entry when the record matches', () => {
		expect(ids(mountWith({ configuration: { workspaceAdapter: 'intune' } }))).toEqual(['always', 'devices', 'remote'])
	})

	it('hides a conditional entry when the record does not match', () => {
		expect(ids(mountWith({ configuration: { workspaceAdapter: 'citrix-daas' } }))).toEqual(['always', 'remote'])
	})

	it('hides a conditional entry until the detail record has loaded', () => {
		expect(ids(mountWith(undefined))).toEqual(['always', 'remote'])
	})

	it('leaves endpoint conditions to the widget (no gate)', () => {
		expect(ids(mountWith({}))).toContain('remote')
	})

	it('keeps every entry in the editable body so geometry stays index-aligned', () => {
		const wrapper = mountWith({ configuration: { workspaceAdapter: 'none' } }, { editable: true })
		expect(ids(wrapper)).toEqual(['always', 'devices', 'remote'])
	})
})
