/**
 * A converted typed widget keeps its `content` in `props.content`. CnWidgetGrid
 * binds the content keys the renderer declares as props of their own, the way
 * CnDashboardPage binds a typed widget's content (nextcloud-vue#3746).
 */

import { shallowMount } from '@vue/test-utils'
import CnWidgetGrid from '../../src/components/CnWidgetGrid/CnWidgetGrid.vue'

jest.mock('../../src/components/CnWidgetGrid/builtInWidgets.js', () => ({
	BUILT_IN_WIDGETS: {
		'stats-block': {
			name: 'StatsBlockStub',
			props: { entries: { type: Array, default: () => [] }, content: { type: Object, default: null }, title: { type: String, default: '' } },
			template: '<div class="w" />',
		},
	},
}))

function resolved(widget) {
	const wrapper = shallowMount(CnWidgetGrid, { propsData: { slotName: 'body', widgets: [widget] } })
	return wrapper.vm.resolvedWidgets[0].props
}

describe('CnWidgetGrid — content keys of a converted widget', () => {
	it('binds the declared content keys as props and keeps content whole', () => {
		const entries = [{ title: 'Refund amount', metric: 'sum', field: 'refundAmount' }]
		const props = resolved({ id: 'w1', widgetKey: 'stats-block', slot: 'body', props: { title: 'Refund', content: { entries, unknownKey: 1 } } })
		expect(props.entries).toEqual(entries)
		expect(props.content).toEqual({ entries, unknownKey: 1 })
		expect(props.unknownKey).toBeUndefined()
	})

	it('lets an explicit prop win over the same content key', () => {
		const props = resolved({ id: 'w1', widgetKey: 'stats-block', slot: 'body', props: { entries: [], content: { entries: [{ title: 'x' }] } } })
		expect(props.entries).toEqual([])
	})

	it('adds nothing when the widget has no content object', () => {
		const props = resolved({ id: 'w1', widgetKey: 'stats-block', slot: 'body', props: { title: 'Plain' } })
		expect(Object.keys(props)).toEqual(['title'])
	})
})
