/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnTreeView loads vuedraggable only for a `reorderable` tree, so a read-only
 * tree keeps it (and sortablejs) out of the consumer's eager chunk.
 */
import { flushPromises, mount } from '@vue/test-utils'

let draggableLoads = 0

jest.mock('vuedraggable', () => {
	draggableLoads += 1
	return {
		__esModule: true,
		default: {
			name: 'DraggableMock',
			props: ['modelValue', 'itemKey', 'tag'],
			template: '<ul data-testid="draggable-mock"><template v-for="(element, index) in modelValue" :key="index"><slot name="item" :element="element" :index="index" /></template></ul>',
		},
	}
})

function nodes() {
	return [
		{ id: 'c1', label: 'Chapter 1', children: [{ id: 'l1', label: 'Lesson 1' }] },
		{ id: 'c2', label: 'Chapter 2' },
	]
}

describe('CnTreeView lazy vuedraggable', () => {
	beforeEach(() => {
		jest.resetModules()
		draggableLoads = 0
	})

	it('does not load vuedraggable for a read-only tree', async () => {
		const { default: CnTreeView } = await import('../../src/components/CnTreeView/CnTreeView.vue')
		const w = mount(CnTreeView, { props: { nodes: nodes(), expandedIds: ['c1'] } })
		await flushPromises()
		expect(draggableLoads).toBe(0)
		expect(w.text()).toContain('Lesson 1')
	})

	it('loads vuedraggable once a reorderable tree renders', async () => {
		const { default: CnTreeView } = await import('../../src/components/CnTreeView/CnTreeView.vue')
		const w = mount(CnTreeView, {
			props: { nodes: nodes(), expandedIds: ['c1'], reorderable: true },
			global: { stubs: { DragVertical: true } },
		})
		await flushPromises()
		expect(draggableLoads).toBe(1)
		expect(w.find('[data-testid="draggable-mock"]').exists()).toBe(true)
		expect(w.text()).toContain('Lesson 1')
	})
})
