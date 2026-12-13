/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnPageEditor: the one page editor (hydra change shared-page-editor-kit,
 * board LpEdit): a draft until Save, undo and redo, add, configure,
 * duplicate, remove and the leave question.
 */

import { mount } from '@vue/test-utils'
import { h } from 'vue'
import CnPageEditor from '../../src/components/CnPageEditor/CnPageEditor.vue'

const GridStub = {
	name: 'CnDashboardGrid',
	props: ['layout', 'editable', 'columns', 'cellHeight', 'margin', 'float', 'minHeight', 'keepStoredHeight'],
	emits: ['layout-change'],
	render() {
		return h('div', { class: 'grid-stub' }, this.layout.map((item) => h('div', { key: item.id }, this.$slots.widget ? this.$slots.widget({ item }) : [])))
	},
}

function page() {
	return {
		version: 1,
		columns: 12,
		widgets: [
			{ id: 'a', type: 'text', gridX: 0, gridY: 0, gridWidth: 6, gridHeight: 3, content: { text: 'Hallo' }, title: 'Welcome' },
			{ id: 'b', type: 'clock', gridX: 6, gridY: 0, gridWidth: 6, gridHeight: 3, content: {} },
		],
	}
}

/**
 * @param {object} props Props.
 * @return {object} The wrapper.
 */
function mountEditor(props = {}, slots = {}) {
	return mount(CnPageEditor, {
		props: { page: page(), editing: true, pageName: 'My workspace', ...props },
		slots,
		global: {
			stubs: {
				CnDashboardGrid: GridStub,
				CnWidgetPicker: true,
				CnWidgetDropOutline: true,
				CnWidgetSettingsModal: true,
				CnRemoveWidgetDialog: true,
				CnPageLeaveDialog: true,
			},
		},
	})
}

const ids = (wrapper) => wrapper.vm.draft.map((widget) => widget.id)

describe('CnPageEditor', () => {
	it('keeps stored heights on its grid and forwards its own minHeight', () => {
		const grid = mountEditor().findComponent({ name: 'CnDashboardGrid' })
		expect(grid.props('keepStoredHeight')).toBe(true)
		expect(grid.props('minHeight')).toBeUndefined()
		expect(mountEditor({ minHeight: 1 }).findComponent({ name: 'CnDashboardGrid' }).props('minHeight')).toBe(1)
		expect(mountEditor({ gridProps: { keepStoredHeight: false } }).findComponent({ name: 'CnDashboardGrid' }).props('keepStoredHeight')).toBe(false)
	})

	it('shows the edit bar only in edit mode', () => {
		expect(mountEditor().find('[data-testid="cn-page-editor-bar"]').exists()).toBe(true)
		expect(mountEditor({ editing: false }).find('[data-testid="cn-page-editor-bar"]').exists()).toBe(false)
	})

	it('records a move in the draft, counts it and never touches the page', async () => {
		const wrapper = mountEditor()
		const moved = page().widgets.map((widget) => (widget.id === 'b' ? { ...widget, gridY: 3, gridX: 0 } : widget))
		wrapper.findComponent(GridStub).vm.$emit('layout-change', moved)
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.draft[1]).toMatchObject({ gridX: 0, gridY: 3 })
		expect(wrapper.props('page').widgets[1].gridY).toBe(0)
		expect(wrapper.find('[data-testid="cn-page-edit-bar-draft"]').text()).toBe('Draft · 1 change')
	})

	it('passes gridProps on to the grid, its own bindings winning', () => {
		const grid = mountEditor({ gridProps: { margin: 8, float: true, columns: 3 } }).findComponent(GridStub)
		expect(grid.props()).toMatchObject({ margin: 8, float: true, columns: 12 })
	})

	it('offers no Remove for a widget canRemove refuses, and never asks for it', async () => {
		const wrapper = mountEditor({ canRemove: (widget) => widget.id !== 'a' })
		expect(wrapper.find('[data-testid="cn-page-editor-remove-a"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-page-editor-remove-b"]').exists()).toBe(true)
		wrapper.vm.askRemove(wrapper.vm.draft[0])
		expect(wrapper.vm.removing).toBe(null)
		wrapper.vm.askRemove(wrapper.vm.draft[1])
		expect(wrapper.vm.removing).toMatchObject({ id: 'b' })
	})

	it('ignores a layout event that moves nothing', async () => {
		const wrapper = mountEditor()
		wrapper.findComponent(GridStub).vm.$emit('layout-change', page().widgets)
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.changes).toBe(0)
	})

	it('adds a picked widget at the spot the picker names, with its content', () => {
		const wrapper = mountEditor({ contentFor: (card) => ({ from: card.type }) })
		wrapper.vm.addWidget({ card: { type: 'map' }, spot: { x: 0, y: 3, w: 8, h: 4, makeRoom: false } })
		expect(wrapper.vm.draft[2]).toMatchObject({ id: 'widget-3', type: 'map', gridX: 0, gridY: 3, gridWidth: 8, gridHeight: 4, content: { from: 'map' } })
	})

	it('a drop on taken cells moves the widgets below down', () => {
		const wrapper = mountEditor()
		wrapper.vm.dragging = { card: { type: 'map', title: 'Map' }, size: { w: 12, h: 2 }, keyboard: false }
		wrapper.vm.onOutlineDrop({ x: 0, y: 0, w: 12, h: 2, makeRoom: true })
		expect(wrapper.vm.dragging).toBeNull()
		const added = wrapper.vm.draft[2]
		expect(added).toMatchObject({ type: 'map', gridX: 0, gridY: 0 })
		expect(wrapper.vm.draft.slice(0, 2).map((w) => w.gridY)).toEqual([2, 2])
	})

	it('undoes and redoes', () => {
		const wrapper = mountEditor()
		wrapper.vm.duplicate(wrapper.vm.draft[0])
		expect(ids(wrapper)).toEqual(['a', 'b', 'widget-3'])
		wrapper.vm.undo()
		expect(ids(wrapper)).toEqual(['a', 'b'])
		wrapper.vm.redo()
		expect(ids(wrapper)).toEqual(['a', 'b', 'widget-3'])
		expect(wrapper.vm.draft[2]).toMatchObject({ type: 'text', content: { text: 'Hallo' }, gridY: 3 })
	})

	it('removes a widget after the question', () => {
		const wrapper = mountEditor()
		wrapper.vm.askRemove(wrapper.vm.draft[0])
		expect(wrapper.vm.removing.id).toBe('a')
		wrapper.vm.remove()
		expect(ids(wrapper)).toEqual(['b'])
	})

	it('replaces a configured widget with what the settings window saved', () => {
		const wrapper = mountEditor()
		wrapper.vm.configure(wrapper.vm.draft[0])
		wrapper.vm.onConfigured({ ...wrapper.vm.configuring, customTitle: 'Hi' })
		expect(wrapper.vm.draft[0].customTitle).toBe('Hi')
		expect(wrapper.vm.configuring).toBeNull()
	})

	it('narrows every widget when the columns shrink', () => {
		const wrapper = mountEditor()
		wrapper.vm.setColumns(8)
		expect(wrapper.vm.draft.map((widget) => [widget.gridX, widget.gridWidth])).toEqual([[0, 6], [2, 6]])
	})

	it('saves the draft as a cnPage', async () => {
		const wrapper = mountEditor()
		wrapper.vm.setColumns(6)
		await wrapper.vm.$nextTick()
		await wrapper.find('[data-testid="cn-page-edit-bar-save"]').trigger('click')
		const [saved] = wrapper.emitted('save')[0]
		expect(saved).toMatchObject({ version: 1, columns: 6 })
		expect(saved.widgets).toHaveLength(2)
	})

	it('leaves at once without changes', async () => {
		const wrapper = mountEditor()
		await wrapper.find('[data-testid="cn-page-edit-bar-cancel"]').trigger('click')
		expect(wrapper.emitted('update:editing')[0]).toEqual([false])
	})

	it('asks before leaving with changes, and Do not save drops the draft', async () => {
		const wrapper = mountEditor()
		wrapper.vm.duplicate(wrapper.vm.draft[0])
		await wrapper.find('[data-testid="cn-page-edit-bar-cancel"]').trigger('click')
		expect(wrapper.vm.leaving).toBe(true)
		expect(wrapper.emitted('update:editing')).toBeUndefined()
		wrapper.vm.onLeaveChoice('keep')
		expect(wrapper.vm.leaving).toBe(false)
		expect(ids(wrapper)).toHaveLength(3)
		wrapper.vm.onLeaveChoice('discard')
		expect(ids(wrapper)).toEqual(['a', 'b'])
		expect(wrapper.emitted('update:editing')[0]).toEqual([false])
	})

	it('saves from the leave question', () => {
		const wrapper = mountEditor()
		wrapper.vm.duplicate(wrapper.vm.draft[0])
		wrapper.vm.onLeaveChoice('save')
		expect(wrapper.emitted('save')).toHaveLength(1)
	})
	it('draws the kit edit bar with undo and redo wired to the draft', async () => {
		const wrapper = mountEditor()
		const bar = wrapper.findComponent({ name: 'CnPageEditBar' })
		expect(bar.props('pageName')).toBe('My workspace')
		expect(bar.props('canUndo')).toBe(false)
		wrapper.vm.duplicate(wrapper.vm.draft[0])
		await wrapper.vm.$nextTick()
		expect(bar.props('changeCount')).toBe(1)
		await wrapper.find('[data-testid="cn-page-edit-bar-undo"]').trigger('click')
		expect(ids(wrapper)).toEqual(['a', 'b'])
		await wrapper.vm.$nextTick()
		await wrapper.find('[data-testid="cn-page-edit-bar-redo"]').trigger('click')
		expect(ids(wrapper)).toHaveLength(3)
	})

	it('Escape in the bar asks before leaving, and does nothing embedded', async () => {
		const wrapper = mountEditor()
		wrapper.findComponent({ name: 'CnPageEditBar' }).vm.$emit('leave')
		expect(wrapper.emitted('update:editing')[0]).toEqual([false])
		const embedded = mountEditor({ embedded: true })
		embedded.findComponent({ name: 'CnPageEditBar' }).vm.$emit('leave')
		expect(embedded.emitted('update:editing')).toBeUndefined()
	})

	describe('embedded in a host that saves itself', () => {
		it('has no pill, Cancel or Save', () => {
			const wrapper = mountEditor({ embedded: true })
			wrapper.vm.duplicate(wrapper.vm.draft[0])
			return wrapper.vm.$nextTick().then(() => {
				expect(wrapper.find('[data-testid="cn-page-edit-bar-add-widget"]').exists()).toBe(true)
				expect(wrapper.find('[data-testid="cn-page-edit-bar-draft"]').exists()).toBe(false)
				expect(wrapper.find('[data-testid="cn-page-edit-bar-cancel"]').exists()).toBe(false)
				expect(wrapper.find('[data-testid="cn-page-edit-bar-save"]').exists()).toBe(false)
			})
		})

		it('emits every change, undo and redo included', () => {
			const wrapper = mountEditor({ embedded: true })
			wrapper.vm.duplicate(wrapper.vm.draft[0])
			wrapper.vm.undo()
			wrapper.vm.redo()
			const changes = wrapper.emitted('change')
			expect(changes).toHaveLength(3)
			expect(changes[1][0].widgets.map((widget) => widget.id)).toEqual(['a', 'b'])
			expect(changes[2][0].widgets).toHaveLength(3)
		})

		it('takes a new page from the host as the draft', async () => {
			const wrapper = mountEditor({ embedded: true })
			const next = page()
			next.widgets.pop()
			next.columns = 8
			await wrapper.setProps({ page: next })
			expect(ids(wrapper)).toEqual(['a'])
			expect(wrapper.vm.draftColumns).toBe(8)
		})

		it('keeps the draft when not embedded', async () => {
			const wrapper = mountEditor()
			const next = page()
			next.widgets.pop()
			await wrapper.setProps({ page: next })
			expect(ids(wrapper)).toEqual(['a', 'b'])
		})
	})

	describe('a host that draws its own bar (launchpad)', () => {
		it('draws no bar and no widget menu when told', () => {
			const wrapper = mountEditor({ embedded: true, bar: false, widgetMenu: false })
			expect(wrapper.find('[data-testid="cn-page-editor-bar"]').exists()).toBe(false)
			expect(wrapper.find('[data-testid="cn-page-editor-menu-a"]').exists()).toBe(false)
			expect(wrapper.find('[data-testid="cn-page-editor-widget-a"]').exists()).toBe(true)
		})

		it('reports what undo and redo can do', async () => {
			const wrapper = mountEditor({ embedded: true, bar: false })
			expect(wrapper.emitted('history')[0][0]).toEqual({ canUndo: false, canRedo: false, changes: 0 })
			wrapper.vm.duplicate(wrapper.vm.draft[0])
			await wrapper.vm.$nextTick()
			expect(wrapper.emitted('history').at(-1)[0]).toEqual({ canUndo: true, canRedo: false, changes: 1 })
			wrapper.vm.undo()
			await wrapper.vm.$nextTick()
			expect(wrapper.emitted('history').at(-1)[0]).toEqual({ canUndo: false, canRedo: true, changes: 0 })
		})

		it('makes a host change an undoable step with hostHistory', async () => {
			const wrapper = mountEditor({ embedded: true, hostHistory: true })
			const next = page()
			next.widgets.pop()
			await wrapper.setProps({ page: next })
			expect(ids(wrapper)).toEqual(['a'])
			wrapper.vm.undo()
			expect(ids(wrapper)).toEqual(['a', 'b'])
			expect(wrapper.emitted('change').at(-1)[0].widgets).toHaveLength(2)
		})

		it('records no step when the host hands back the page it was sent', async () => {
			const wrapper = mountEditor({ embedded: true, hostHistory: true })
			wrapper.vm.duplicate(wrapper.vm.draft[0])
			await wrapper.setProps({ page: wrapper.emitted('change')[0][0] })
			expect(wrapper.vm.past).toHaveLength(1)
		})

		it('keeps a host change out of the history without hostHistory', async () => {
			const wrapper = mountEditor({ embedded: true })
			const next = page()
			next.widgets.pop()
			await wrapper.setProps({ page: next })
			expect(wrapper.vm.past).toHaveLength(0)
		})

		it('opens Add widget from the host', async () => {
			const wrapper = mountEditor({ bar: false })
			wrapper.vm.openPicker()
			expect(wrapper.vm.pickerOpen).toBe(true)
		})

		it('undoes on Ctrl+Z and redoes on Ctrl+Shift+Z and Ctrl+Y, but not while typing', async () => {
			const wrapper = mountEditor({ embedded: true, bar: false })
			wrapper.vm.duplicate(wrapper.vm.draft[0])
			const root = wrapper.find('[data-testid="cn-page-editor"]')
			await root.trigger('keydown', { key: 'z', ctrlKey: true })
			expect(ids(wrapper)).toEqual(['a', 'b'])
			await root.trigger('keydown', { key: 'Z', ctrlKey: true, shiftKey: true })
			expect(ids(wrapper)).toHaveLength(3)
			await root.trigger('keydown', { key: 'z', metaKey: true })
			await root.trigger('keydown', { key: 'y', ctrlKey: true })
			expect(ids(wrapper)).toHaveLength(3)
			wrapper.vm.onKeydown({ key: 'z', ctrlKey: true, target: { tagName: 'INPUT' }, preventDefault() {} })
			expect(ids(wrapper)).toHaveLength(3)
		})

		it('undoes on Ctrl+Z with focus on the page body, as after a mouse drag', () => {
			const wrapper = mountEditor({ embedded: true, bar: false })
			wrapper.vm.duplicate(wrapper.vm.draft[0])
			document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true }))
			expect(ids(wrapper)).toEqual(['a', 'b'])
			wrapper.unmount()
		})

		it('leaves a body Ctrl+Z alone outside edit mode, when already handled, and after unmount', async () => {
			const wrapper = mountEditor({ embedded: true, bar: false })
			wrapper.vm.duplicate(wrapper.vm.draft[0])
			const handled = new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true })
			handled.preventDefault()
			document.body.dispatchEvent(handled)
			expect(ids(wrapper)).toHaveLength(3)
			const other = document.createElement('button')
			document.body.appendChild(other)
			other.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true }))
			expect(ids(wrapper)).toHaveLength(3)
			other.remove()
			await wrapper.setProps({ editing: false })
			const pastBefore = wrapper.vm.past.length
			document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }))
			expect(wrapper.vm.past).toHaveLength(pastBefore)
			wrapper.unmount()
			const gone = mountEditor({ embedded: true, bar: false })
			gone.vm.duplicate(gone.vm.draft[0])
			const undo = jest.spyOn(gone.vm, 'undo')
			gone.unmount()
			document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }))
			expect(undo).not.toHaveBeenCalled()
		})

		it('ignores the keys outside edit mode', async () => {
			const wrapper = mountEditor({ editing: false })
			wrapper.vm.past.push({ widgets: [], columns: 12 })
			await wrapper.find('[data-testid="cn-page-editor"]').trigger('keydown', { key: 'z', ctrlKey: true })
			expect(wrapper.vm.past).toHaveLength(1)
		})
	})

	it('hands a picked card to the host with hostAdds and adds nothing itself', () => {
		const wrapper = mountEditor({ hostAdds: true })
		const pick = { card: { type: 'note' }, spot: { x: 0, y: 3, w: 4, h: 2 } }
		wrapper.vm.addWidget(pick)
		expect(wrapper.emitted('add')[0]).toEqual([pick])
		expect(ids(wrapper)).toEqual(['a', 'b'])
		expect(wrapper.emitted('change')).toBeUndefined()
	})
	it('hands Configure to the host with hostConfigures and opens no window', () => {
		const wrapper = mountEditor({ hostConfigures: true })
		wrapper.vm.configure(wrapper.vm.draft[0])
		expect(wrapper.emitted('configure')[0][0]).toMatchObject({ id: 'a' })
		expect(wrapper.emitted('configure')[0][0]).not.toBe(wrapper.vm.draft[0])
		expect(wrapper.vm.configuring).toBeNull()
		expect(wrapper.emitted('change')).toBeUndefined()
	})

	describe('adding into a holder (add-widgets-into-a-container)', () => {
		const holderPage = () => ({
			version: 1,
			columns: 12,
			widgets: [
				{ id: 'box', type: 'container', gridX: 0, gridY: 0, gridWidth: 6, gridHeight: 4, title: 'Werk', content: { placements: [{ id: 'box-child-1', type: 'text', gridX: 0, gridY: 0, gridWidth: 2, gridHeight: 2, content: {} }] } },
			],
		})
		const cards = [{ type: 'text', title: 'Text' }, { type: 'container', title: 'Container' }, { type: 'tabs', title: 'Tabs' }]
		const withButton = {
			widget: ({ item, addInto }) => h('button', { 'data-testid': `add-into-${item.id}`, onClick: addInto }),
		}
		const picker = (wrapper) => wrapper.findComponent({ name: 'CnWidgetPicker' })

		it('opens the picker scoped to the holder: Add to: <title>, its inner grid', async () => {
			const wrapper = mountEditor({ page: holderPage(), includeRegistry: false, catalogue: cards }, withButton)
			await wrapper.find('[data-testid="add-into-box"]').trigger('click')
			expect(picker(wrapper).props('open')).toBe(true)
			expect(picker(wrapper).props('kicker')).toBe('Add to: Werk')
			expect(picker(wrapper).props('columns')).toBe(4)
			expect(picker(wrapper).props('placements').map((child) => child.id)).toEqual(['box-child-1'])
			expect(picker(wrapper).props('catalogue').map((card) => card.type)).toEqual(['text', 'container', 'tabs'])
		})

		it('writes the chosen card into the holder content at the spot, as one undo step', async () => {
			const wrapper = mountEditor({ page: holderPage(), includeRegistry: false, catalogue: cards, contentFor: () => ({ text: 'Nieuw' }) }, withButton)
			await wrapper.find('[data-testid="add-into-box"]').trigger('click')
			picker(wrapper).vm.$emit('add', { card: cards[0], spot: { x: 2, y: 0, w: 2, h: 2 } })
			await wrapper.vm.$nextTick()
			const children = wrapper.vm.draft[0].content.placements
			expect(children.map((child) => child.id)).toEqual(['box-child-1', 'box-child-2'])
			expect(children[1]).toMatchObject({ type: 'text', gridX: 2, gridY: 0, gridWidth: 2, gridHeight: 2, content: { text: 'Nieuw' } })
			expect(ids(wrapper)).toEqual(['box'])
			expect(wrapper.props('page').widgets[0].content.placements).toHaveLength(1)
			expect(picker(wrapper).props('open')).toBe(false)
			expect(picker(wrapper).props('kicker')).toBe('My workspace')
			wrapper.vm.undo()
			expect(wrapper.vm.draft[0].content.placements).toHaveLength(1)
		})

		it('leaves Container and Tabs out at the nesting limit', async () => {
			const wrapper = mountEditor({ page: holderPage(), includeRegistry: false, catalogue: cards, maxDepth: 2 }, withButton)
			await wrapper.find('[data-testid="add-into-box"]').trigger('click')
			expect(picker(wrapper).props('catalogue').map((card) => card.type)).toEqual(['text'])
		})

		it('adds nothing on Cancel, and the next Add widget is for the page again', async () => {
			const wrapper = mountEditor({ page: holderPage(), includeRegistry: false, catalogue: cards }, withButton)
			await wrapper.find('[data-testid="add-into-box"]').trigger('click')
			picker(wrapper).vm.$emit('close')
			await wrapper.vm.$nextTick()
			expect(wrapper.vm.changes).toBe(0)
			expect(picker(wrapper).props('kicker')).toBe('My workspace')
			expect(picker(wrapper).props('columns')).toBe(12)
		})

		it('hands the card with the holder id to a host that adds itself', async () => {
			const wrapper = mountEditor({ page: holderPage(), includeRegistry: false, catalogue: cards, hostAdds: true }, withButton)
			await wrapper.find('[data-testid="add-into-box"]').trigger('click')
			picker(wrapper).vm.$emit('add', { card: cards[0], spot: { x: 2, y: 0, w: 2, h: 2 } })
			expect(wrapper.emitted('add')[0][0]).toMatchObject({ card: cards[0], holderId: 'box' })
			expect(wrapper.vm.draft[0].content.placements).toHaveLength(1)
		})
	})
})
