<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-page-editor"
		:class="{ 'cn-page-editor--editing': editing }"
		data-testid="cn-page-editor"
		@keydown="onKeydown">
		<!-- Board LpEdit: the kit's one edit bar. Embedded, the host saves:
		     no draft pill, Cancel or Save. -->
		<CnPageEditBar
			v-if="editing && bar"
			:pageName="pageName"
			:columns="draftColumns"
			:columnChoices="columnChoices"
			:showSettings="showSettings"
			:settingsLabel="settingsLabel"
			:changeCount="changes"
			:saving="saving"
			:showDraft="!embedded"
			:undoable="true"
			:canUndo="past.length > 0"
			:canRedo="future.length > 0"
			data-testid="cn-page-editor-bar"
			@setColumns="setColumns"
			@addWidget="pickerOpen = true"
			@openSettings="openSettings"
			@undo="undo"
			@redo="redo"
			@cancel="requestLeave"
			@save="save"
			@leave="onBarEscape" />

		<CnDashboardGrid
			ref="grid"
			v-bind="gridBind"
			:layout="shownWidgets"
			:editable="editing"
			:columns="editing ? draftColumns : pageColumns"
			:cellHeight="cellHeight"
			@layoutChange="onLayoutChange">
			<template #widget="{ item }">
				<div class="cn-page-editor__cell" :data-testid="`cn-page-editor-widget-${item.id}`">
					<NcActions
						v-if="editing && widgetMenu"
						class="cn-page-editor__menu"
						:ariaLabel="t('nextcloud-vue', 'Actions for {widget}', { widget: widgetName(item) })"
						:data-testid="`cn-page-editor-menu-${item.id}`">
						<NcActionButton :closeAfterClick="true" :data-testid="`cn-page-editor-configure-${item.id}`" @click="configure(item)">
							{{ t('nextcloud-vue', 'Configure') }}
						</NcActionButton>
						<NcActionButton :closeAfterClick="true" :data-testid="`cn-page-editor-duplicate-${item.id}`" @click="duplicate(item)">
							{{ t('nextcloud-vue', 'Duplicate') }}
						</NcActionButton>
						<NcActionButton v-if="removable(item)"
							:closeAfterClick="true"
							:data-testid="`cn-page-editor-remove-${item.id}`"
							@click="askRemove(item)">
							{{ t('nextcloud-vue', 'Remove') }}
						</NcActionButton>
					</NcActions>
					<!-- @slot widget The widget's content. -->
					<!-- @binding {object} item The cnPage widget `{ id, type, gridX, gridY, gridWidth, gridHeight, content, ... }`. -->
					<!-- @binding {boolean} editing Whether the page is in edit mode. -->
					<!-- @binding {Function} addInto Opens Add widget for this holder (a container or tabs): call it on the holder's `add-child`. -->
					<slot name="widget"
						:item="item"
						:editing="editing"
						:addInto="() => openAddInto(item)" />
				</div>
			</template>
		</CnDashboardGrid>

		<CnWidgetPicker
			ref="picker"
			:open="pickerOpen"
			:kicker="pickerKicker"
			:catalogue="addTarget ? holderCards : pickerCards"
			:kinds="kinds"
			:sections="sections"
			:placements="addTarget ? holderPlacements : draft"
			:columns="addTarget ? holderColumns : draftColumns"
			@add="addWidget"
			@dragStart="onPickerDrag"
			@dragEnd="dragging = null"
			@close="closePicker" />

		<CnWidgetDropOutline
			:active="dragging !== null"
			:title="dragging ? dragging.card.title : ''"
			:size="dragging ? dragging.size : undefined"
			:columns="draftColumns"
			:placements="draft"
			:gridElement="gridElement"
			:rowHeight="cellHeight"
			:keyboard="dragging ? dragging.keyboard : false"
			:start="dragging ? dragging.start : null"
			@drop="onOutlineDrop"
			@cancel="endDrag" />

		<CnWidgetSettingsModal
			v-if="configuring"
			:open="true"
			:widget="configuring"
			:pageName="pageName"
			:dataContext="dataContext"
			:deletable="removable(configuringOriginal)"
			@save="onConfigured"
			@delete="askRemove(configuringOriginal); configuring = null"
			@close="configuring = null" />

		<CnRemoveWidgetDialog
			:open="removing !== null"
			:widgetName="removing ? widgetName(removing) : ''"
			:pageName="pageName"
			@confirm="remove"
			@close="removing = null" />

		<CnPageLeaveDialog
			:open="leaving"
			:pageName="pageName"
			:changes="changes"
			@choose="onLeaveChoice" />
	</div>
</template>

<script>
import { n, translate as t } from '@nextcloud/l10n'
import { NcActionButton, NcActions } from '@nextcloud/vue'
import CnPageLeaveDialog from '../../dialogs/CnPageLeaveDialog.vue'
import CnRemoveWidgetDialog from '../../dialogs/CnRemoveWidgetDialog.vue'
import CnWidgetPicker from '../../dialogs/CnWidgetPicker.vue'
import CnWidgetSettingsModal from '../../dialogs/CnWidgetSettingsModal.vue'
import CnDashboardGrid from '../CnDashboardGrid/CnDashboardGrid.vue'
import CnPageEditBar from '../CnPageEditBar/CnPageEditBar.vue'
import CnWidgetDropOutline from '../CnWidgetDropOutline/CnWidgetDropOutline.vue'
import { CN_PAGE_COLUMNS, CN_PAGE_VERSION } from '../../utils/cnPage.js'
import { pushedBy, shiftedDownBy } from '../../utils/widgetPlacement.js'
import { getDefaultContent } from '../CnWidgetGrid/dashboardWidgetRegistry.js'
import { widgetCatalogue } from '../CnWidgetGrid/widgetCatalogue.js'

// The widget types that hold other widgets.
const HOLDER_TYPES = ['container', 'tabs']

/**
 * @param {object|Array} value Plain JSON data.
 * @return {object|Array} A deep copy.
 */
function copy(value) {
	return JSON.parse(JSON.stringify(value))
}

/**
 * CnPageEditor — the one page editor of every Conduction widget builder
 * (launchpad dashboards, buildiq app pages, portaliq site pages; hydra
 * change shared-page-editor-kit, board LpEdit). It shows a `cnPage` v1 on
 * `CnDashboardGrid` and, in edit mode, the edit bar: the draft pill with the
 * number of unsaved changes, the columns, Add widget (`CnWidgetPicker`, with `CnWidgetDropOutline` for a drag),
 * page settings, undo and redo, Cancel and Save. Each widget gets a menu with
 * Configure (`CnWidgetSettingsModal`), Duplicate and Remove
 * (`CnRemoveWidgetDialog`). Leaving with changes asks Save changes?
 * (`CnPageLeaveDialog`).
 *
 * Changes stay a draft until Save. The editor stores nothing: it emits `save`
 * with the new page and the host persists it (convert with `fromCnPage` when
 * the app stores another format). The host renders each widget's content in
 * the `#widget` slot and supplies the catalog; nothing else is app code.
 *
 * ```vue
 * <CnPageEditor
 *   v-model:editing="editing"
 *   :page="page"
 *   :page-name="dashboard.name"
 *   :catalogue="ncDashboardCards"
 *   @save="persist">
 *   <template #widget="{ item }">
 *     <CnWidgetRenderer :widget="item" />
 *   </template>
 * </CnPageEditor>
 * ```
 *
 * @spec openspec/changes/shared-page-editor-kit (hydra): one page editor
 */
export default {
	name: 'CnPageEditor',

	components: {
		CnDashboardGrid,
		CnPageEditBar,
		CnPageLeaveDialog,
		CnRemoveWidgetDialog,
		CnWidgetDropOutline,
		CnWidgetPicker,
		CnWidgetSettingsModal,
		NcActionButton,
		NcActions,
	},

	props: {
		/**
		 * The page as `cnPage` v1: `{ version, columns, widgets }`. Read with `toCnPage` from an app's own format.
		 *
		 * @type {{version: number, columns: number, widgets: Array<object>}}
		 */
		page: { type: Object, required: true },
		/** Whether the page is in edit mode (`v-model:editing`). */
		editing: { type: Boolean, default: false },
		/** The page's name, shown above the windows' titles. */
		pageName: { type: String, default: '' },
		/** The column counts the edit bar offers; one entry or none hides the choice. */
		columnChoices: { type: Array, default: () => [6, 8, 12] },
		/** The grid's row height in pixels. */
		cellHeight: { type: Number, default: 80 },
		/**
		 * The fewest rows a widget may be resized to; empty keeps the grid's own (2). A widget stored shorter than
		 * this is always drawn at its stored height (a one-row heading stays one row).
		 */
		minHeight: { type: Number, default: null },
		/**
		 * More options for the grid, passed on to `CnDashboardGrid` as they are (`margin`, `float`, `fillHeight`,
		 * `columnOpts`, `cellHeightCssVar`, `itemKey`, `itemLabel`), so a host keeps the look of its own grid.
		 *
		 * @type {object}
		 */
		gridProps: { type: Object, default: () => ({}) },
		/**
		 * Whether a widget may be removed (a compulsory widget may not): without it every widget may. A widget
		 * that may not has no Remove in its menu and no Delete in its settings window.
		 *
		 * @type {((widget: object) => boolean)|null}
		 */
		canRemove: { type: Function, default: null },
		/**
		 * The app's own `CnWidgetPicker` cards, after the registry's (see `widgetCatalogue`).
		 *
		 * @type {Array<object>}
		 */
		catalogue: { type: Array, default: () => [] },
		/** Include the registry's widget types in the picker. */
		includeRegistry: { type: Boolean, default: true },
		/** The page's surface, as the registry's `surfaces` names it. */
		surface: { type: String, default: 'app-dashboard' },
		/** `public` for an anonymous host: the picker greys the widgets it may not mount. */
		host: { type: String, default: '' },
		/**
		 * The kinds of the add-widget window (see `CnWidgetPicker`).
		 *
		 * @type {Array<object>}
		 */
		kinds: { type: Array, default: null },
		/**
		 * The headings of the add-widget window (see `CnWidgetPicker`).
		 *
		 * @type {Array<object>}
		 */
		sections: { type: Array, default: null },
		/** Show the page settings button; it emits `settings`. */
		showSettings: { type: Boolean, default: false },
		/** The page settings button's label; defaults to "Page settings". */
		settingsLabel: { type: String, default: '' },
		/** Whether the host is saving; Save is disabled meanwhile. */
		saving: { type: Boolean, default: false },
		/**
		 * Turns a chosen picker card into a new widget's `content`. Default: the registry type's `defaultContent`.
		 *
		 * @type {(card: object) => object}
		 */
		contentFor: { type: Function, default: null },

		/**
		 * Embedded in a host that saves the page itself (buildiq's page designer): the edit bar has no
		 * draft pill, Cancel or Save, every change (undo and redo included) is emitted as `change`, and a
		 * new `page` from the host replaces the draft when it differs from it. Use with `editing`.
		 */
		embedded: { type: Boolean, default: false },

		/**
		 * The host places a picked card itself (a form first, or a block of several widgets): the
		 * picker's choice is emitted as `add` `{ card, spot }` and the editor adds nothing.
		 */
		hostAdds: { type: Boolean, default: false },

		/**
		 * The host edits a widget's settings itself (its own form, for content the kit's settings window
		 * does not know): Configure emits `configure` with the widget and opens no window.
		 */
		hostConfigures: { type: Boolean, default: false },

		/**
		 * The data the widget being configured reads, handed to `CnWidgetSettingsModal` (see its `dataContext`).
		 *
		 * @type {object}
		 */
		dataContext: { type: Object, default: null },

		/**
		 * How many levels deep widgets may nest. A widget added into a holder sits one level below it; at
		 * the limit the picker leaves Container and Tabs out. Default 3: a page widget, a child, a grandchild.
		 */
		maxDepth: { type: Number, default: 3 },

		/** The columns of a holder's inner grid (as `CnContainerWidget` draws it). */
		holderColumns: { type: Number, default: 4 },

		/**
		 * Draw the edit bar. Off, the host draws its own bar and drives the editor through its methods
		 * (`undo`, `redo`, `openPicker`) and the `history` event.
		 */
		bar: { type: Boolean, default: true },

		/**
		 * Draw each widget's menu (Configure, Duplicate, Remove) in edit mode. Off, the host's own widget
		 * content carries the menu.
		 */
		widgetMenu: { type: Boolean, default: true },

		/**
		 * Embedded, a page the host changed (a widget it added, duplicated or removed itself) is an
		 * undoable step, not a new starting point. Off, the host's change replaces the draft and undo
		 * reaches only the editor's own changes.
		 */
		hostHistory: { type: Boolean, default: false },
	},

	emits: ['save', 'update:editing', 'settings', 'change', 'add', 'configure', 'history'],

	data() {
		return {
			draft: [],
			draftColumns: CN_PAGE_COLUMNS,
			past: [],
			future: [],
			pickerOpen: false,
			dragging: null,
			configuring: null,
			configuringOriginal: null,
			removing: null,
			leaving: false,
			addTarget: null,
		}
	},

	computed: {
		pickerCards() {
			const registry = this.includeRegistry ? widgetCatalogue({ surface: this.surface, host: this.host }) : []
			const own = Array.isArray(this.catalogue) ? this.catalogue : []
			const ownTypes = new Set(own.map((card) => card && card.type))
			return [...registry.filter((card) => !ownTypes.has(card.type)), ...own]
		},

		pickerKicker() {
			if (!this.addTarget) {
				return this.pageName
			}
			return t('nextcloud-vue', 'Add to: {title}', { title: this.addTarget.title })
		},

		holder() {
			return this.addTarget ? this.draft.find((widget) => String(widget.id) === String(this.addTarget.id)) || null : null
		},

		holderPlacements() {
			const placements = this.holder?.content?.placements
			return Array.isArray(placements) ? placements : []
		},

		// A widget added into a page-level holder sits at depth 2; at the limit no more holders.
		holderCards() {
			const childDepth = 2
			if (childDepth < this.maxDepth) {
				return this.pickerCards
			}
			return this.pickerCards.filter((card) => !HOLDER_TYPES.includes(card && card.type))
		},

		pageColumns() {
			return Number(this.page?.columns) > 0 ? Number(this.page.columns) : CN_PAGE_COLUMNS
		},

		gridBind() {
			const bind = { keepStoredHeight: true, ...this.gridProps }
			if (Number.isFinite(this.minHeight) && this.minHeight >= 1) {
				bind.minHeight = this.minHeight
			}
			return bind
		},

		shownWidgets() {
			return this.editing ? this.draft : (Array.isArray(this.page?.widgets) ? this.page.widgets : [])
		},

		changes() {
			return this.past.length
		},

		history() {
			return { canUndo: this.past.length > 0, canRedo: this.future.length > 0, changes: this.past.length }
		},
	},

	watch: {
		// Embedded, the host owns the page: an outside change (a field row, a block) becomes the draft.
		page: {
			deep: true,
			handler(now) {
				if (!this.embedded || !this.editing) {
					return
				}
				const widgets = Array.isArray(now?.widgets) ? now.widgets : []
				const widgetsDiffer = JSON.stringify(widgets) !== JSON.stringify(this.draft)
				const columnsDiffer = this.pageColumns !== this.draftColumns
				if (this.hostHistory && (widgetsDiffer || columnsDiffer)) {
					this.past.push(this.snapshot())
					this.future = []
				}
				if (widgetsDiffer) {
					this.draft = copy(widgets)
				}
				if (columnsDiffer) {
					this.draftColumns = this.pageColumns
				}
			},
		},

		history: {
			immediate: true,
			handler(now, before) {
				if (before && now.canUndo === before.canUndo && now.canRedo === before.canRedo && now.changes === before.changes) {
					return
				}
				/**
				 * @event history What undo and redo can do now, for a host that draws its own bar (`bar` off).
				 * @type {{ canUndo: boolean, canRedo: boolean, changes: number }}
				 */
				this.$emit('history', now)
			},
		},

		editing: {
			immediate: true,
			handler(now) {
				if (now) {
					this.startDraft()
				}
			},
		},
	},

	mounted() {
		document.addEventListener('keydown', this.onDocumentKeydown)
	},

	beforeUnmount() {
		document.removeEventListener('keydown', this.onDocumentKeydown)
	},

	methods: {
		t,
		n,
		startDraft() {
			this.draft = copy(Array.isArray(this.page?.widgets) ? this.page.widgets : [])
			this.draftColumns = this.pageColumns
			this.past = []
			this.future = []
		},

		snapshot() {
			return { widgets: copy(this.draft), columns: this.draftColumns }
		},

		/**
		 * Apply a change to the draft and remember the state before it.
		 *
		 * @param {() => void} change Mutates `this.draft` / `this.draftColumns`.
		 */
		record(change) {
			this.past.push(this.snapshot())
			this.future = []
			change()
			this.emitChange()
		},

		emitChange() {
			/**
			 * @event change The draft changed (an edit, an undo or a redo): the page as it would be saved.
			 * @type {object}
			 */
			this.$emit('change', this.currentPage())
		},

		restore(state) {
			this.draft = state.widgets
			this.draftColumns = state.columns
		},

		undo() {
			if (this.past.length === 0) {
				return
			}
			this.future.push(this.snapshot())
			this.restore(this.past.pop())
			this.emitChange()
		},

		redo() {
			if (this.future.length === 0) {
				return
			}
			this.past.push(this.snapshot())
			this.restore(this.future.pop())
			this.emitChange()
		},

		currentPage() {
			return { ...copy(this.page || {}), version: CN_PAGE_VERSION, columns: this.draftColumns, widgets: copy(this.draft) }
		},

		widgetName(item) {
			return String(item?.customTitle || item?.title || item?.content?.title || item?.type || '')
		},

		setColumns(columns) {
			if (columns === this.draftColumns) {
				return
			}
			this.record(() => {
				this.draftColumns = columns
				for (const widget of this.draft) {
					widget.gridWidth = Math.min(Number(widget.gridWidth) || 1, columns)
					widget.gridX = Math.min(Number(widget.gridX) || 0, columns - widget.gridWidth)
				}
			})
		},

		onLayoutChange(layout) {
			if (!this.editing || !Array.isArray(layout)) {
				return
			}
			const byId = new Map(layout.map((item) => [String(item.id), item]))
			const moved = this.draft.some((widget) => {
				const item = byId.get(String(widget.id))
				return item && ['gridX', 'gridY', 'gridWidth', 'gridHeight'].some((key) => Number(item[key]) !== Number(widget[key]))
			})
			if (!moved) {
				return
			}
			this.record(() => {
				for (const widget of this.draft) {
					const item = byId.get(String(widget.id))
					if (item) {
						for (const key of ['gridX', 'gridY', 'gridWidth', 'gridHeight']) {
							widget[key] = Number(item[key])
						}
					}
				}
			})
		},

		newId() {
			const taken = new Set(this.draft.map((widget) => String(widget.id)))
			let index = this.draft.length + 1
			while (taken.has(`widget-${index}`)) {
				index++
			}
			return `widget-${index}`
		},

		lowestEdge() {
			return this.draft.reduce((max, widget) => Math.max(max, (Number(widget.gridY) || 0) + (Number(widget.gridHeight) || 0)), 0)
		},

		// The picker or the outline names the spot; the draft makes room where asked.
		addWidget({ card, spot }) {
			if (this.addTarget) {
				this.addIntoHolder({ card, spot })
				return
			}
			if (this.hostAdds) {
				/**
				 * @event add With `hostAdds`: a card was picked or dropped; the host places it (`spot` is `{ x, y, w, h, makeRoom }`; `holderId` when it goes into a holder).
				 * @type {{card: object, spot: object, holderId?: string}}
				 */
				this.$emit('add', { card, spot })
				return
			}
			const width = Math.min(spot.w || 4, this.draftColumns)
			const content = this.contentFor ? this.contentFor(card) : getDefaultContent(card.type)
			const widget = {
				id: this.newId(),
				type: card.type,
				gridX: Math.min(Math.max(0, spot.x || 0), this.draftColumns - width),
				gridY: Math.max(0, spot.y || 0),
				gridWidth: width,
				gridHeight: spot.h || 3,
				content: content && typeof content === 'object' ? content : {},
			}
			const moves = spot.makeRoom === 'all' ? shiftedDownBy({ h: widget.gridHeight }, this.draft) : (spot.makeRoom ? pushedBy({ x: widget.gridX, y: widget.gridY, w: width, h: widget.gridHeight }, this.draft) : [])
			this.record(() => {
				for (const move of moves) {
					const other = this.draft.find((item) => String(item.id) === String(move.id))
					if (other) {
						other.gridY = move.gridY
					}
				}
				this.draft.push(widget)
			})
		},

		openAddInto(item) {
			if (!this.editing || !item) {
				return
			}
			this.addTarget = { id: item.id, title: this.widgetName(item) }
			this.pickerOpen = true
		},

		closePicker() {
			this.pickerOpen = false
			this.addTarget = null
		},

		// A drag places on the page, so it is not offered while adding into a holder.
		onPickerDrag(event) {
			if (this.addTarget) {
				this.endDrag()
				return
			}
			this.dragging = event
		},

		// Into the holder's content.placements, at the spot the picker found on its inner grid.
		addIntoHolder({ card, spot }) {
			const holderId = this.addTarget.id
			this.closePicker()
			if (this.hostAdds) {
				this.$emit('add', { card, spot, holderId })
				return
			}
			const holder = this.draft.find((widget) => String(widget.id) === String(holderId))
			if (!holder) {
				return
			}
			const columns = this.holderColumns
			const width = Math.min(spot.w || 2, columns)
			const content = this.contentFor ? this.contentFor(card) : getDefaultContent(card.type)
			this.record(() => {
				const live = this.draft.find((widget) => String(widget.id) === String(holderId))
				live.content = live.content && typeof live.content === 'object' ? live.content : {}
				const placements = Array.isArray(live.content.placements) ? live.content.placements : []
				const taken = new Set(placements.map((child) => String(child.id)))
				let index = placements.length + 1
				while (taken.has(`${holderId}-child-${index}`)) {
					index++
				}
				placements.push({
					id: `${holderId}-child-${index}`,
					type: card.type,
					gridX: Math.min(Math.max(0, spot.x || 0), columns - width),
					gridY: Math.max(0, spot.y || 0),
					gridWidth: width,
					gridHeight: spot.h || 3,
					content: content && typeof content === 'object' ? content : {},
				})
				live.content.placements = placements
			})
		},

		gridElement() {
			const grid = this.$refs.grid
			return grid ? (grid.$el || grid) : null
		},

		onOutlineDrop(spot) {
			const card = this.dragging && this.dragging.card
			this.endDrag()
			if (card) {
				this.addWidget({ card, spot })
			}
		},

		endDrag() {
			this.dragging = null
			if (this.$refs.picker && typeof this.$refs.picker.endDrag === 'function') {
				this.$refs.picker.endDrag()
			}
		},

		configure(item) {
			if (this.hostConfigures) {
				/**
				 * @event configure With `hostConfigures`: Configure was chosen on a widget; the host opens its own form.
				 * @type {object} a copy of the cnPage widget.
				 */
				this.$emit('configure', copy(item))
				return
			}
			this.configuringOriginal = item
			this.configuring = copy(item)
		},

		onConfigured(updated) {
			const id = String(this.configuringOriginal?.id)
			this.configuring = null
			this.record(() => {
				const index = this.draft.findIndex((widget) => String(widget.id) === id)
				if (index >= 0) {
					this.draft.splice(index, 1, copy(updated))
				}
			})
		},

		duplicate(item) {
			const twin = { ...copy(item), id: this.newId(), gridY: this.lowestEdge() }
			this.record(() => {
				this.draft.push(twin)
			})
		},

		removable(item) {
			return !item || typeof this.canRemove !== 'function' || this.canRemove(item) !== false
		},

		askRemove(item) {
			if (!this.removable(item)) {
				return
			}
			this.removing = item
		},

		remove() {
			const id = String(this.removing?.id)
			this.removing = null
			this.record(() => {
				this.draft = this.draft.filter((widget) => String(widget.id) !== id)
			})
		},

		save() {
			/**
			 * @event save Save: the page as `cnPage` v1. The host stores it and ends edit mode.
			 * @type {{version: number, columns: number, widgets: Array<object>}}
			 */
			this.$emit('save', this.currentPage())
		},

		requestLeave() {
			if (this.changes > 0) {
				this.leaving = true
				return
			}
			this.stopEditing()
		},

		onLeaveChoice(choice) {
			this.leaving = false
			if (choice === 'save') {
				this.save()
			} else if (choice === 'discard') {
				this.startDraft()
				this.stopEditing()
			}
		},

		stopEditing() {
			/**
			 * @event update:editing Edit mode ends (Cancel without changes, or Do not save).
			 * @type {boolean}
			 */
			this.$emit('update:editing', false)
		},

		// Escape in the bar leaves edit mode the way Cancel does; embedded, there is no edit mode to leave.
		onBarEscape() {
			if (!this.embedded) {
				this.requestLeave()
			}
		},

		openSettings() {
			/**
			 * @event settings The toolbar's Settings button (with `showSettings`): the host opens its page settings.
			 */
			this.$emit('settings')
		},

		/**
		 * Open Add widget, as the bar's button does (for a host that draws its own bar).
		 *
		 * @public
		 */
		openPicker() {
			if (this.editing) {
				this.pickerOpen = true
			}
		},

		// After a mouse drag GridStack leaves focus on <body>, outside the editor's root: the
		// shortcuts then still apply. Keys aimed at another control, or already handled, are left alone.
		onDocumentKeydown(event) {
			if (event.defaultPrevented) {
				return
			}
			const target = event.target
			if (target !== document.body && target !== document.documentElement && target !== document) {
				return
			}
			this.onKeydown(event)
		},

		// Ctrl+Z undoes, Ctrl+Shift+Z and Ctrl+Y redo, except while typing in a field.
		onKeydown(event) {
			if (!this.editing || !(event.ctrlKey || event.metaKey) || event.altKey) {
				return
			}
			const target = event.target
			if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) {
				return
			}
			const key = String(event.key || '').toLowerCase()
			if (key === 'z' && !event.shiftKey) {
				event.preventDefault()
				this.undo()
			} else if ((key === 'z' && event.shiftKey) || key === 'y') {
				event.preventDefault()
				this.redo()
			}
		},
	},
}
</script>

<style scoped>
/* The bar stays in view while the page scrolls. */
.cn-page-editor > .cn-page-edit-bar {
	position: sticky;
	top: 0;
	z-index: 2;
}

.cn-page-editor__cell {
	position: relative;
	height: 100%;
}

/* Two classes: NcActions' own `.action-item { position: relative }` has the same
   weight and loads later, which put the menu in flow above the widget. */
.cn-page-editor__cell > .cn-page-editor__menu {
	position: absolute;
	top: 4px;
	inset-inline-end: 4px;
	z-index: 1;
}
</style>
