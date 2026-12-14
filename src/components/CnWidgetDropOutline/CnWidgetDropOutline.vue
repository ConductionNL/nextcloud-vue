<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<!-- Board LpDragWidget: while a card from the picker is dragged, or
	     placed by keyboard, a dashed outline marks the cells it would take.
	     The layer covers the page so a drop anywhere is seen; a drop outside
	     the grid adds nothing. -->
	<div
		v-if="active"
		class="cn-widget-drop-outline-layer"
		:class="{ 'cn-widget-drop-outline-layer--keyboard': keyboard }"
		data-testid="cn-widget-drop-outline-layer"
		@dragenter.prevent
		@dragover.prevent="onDragOver"
		@dragleave="onDragLeave"
		@drop.prevent="onDrop">
		<div
			v-if="spot && box"
			class="cn-widget-drop-outline"
			:style="outlineStyle"
			data-testid="cn-widget-drop-outline">
			<div class="cn-widget-drop-outline__label">
				<strong class="cn-widget-drop-outline__title">{{ t('nextcloud-vue', '{widget} goes here', { widget: title }) }}</strong>
				<span class="cn-widget-drop-outline__line" data-testid="cn-widget-drop-outline-line">{{ line }}</span>
			</div>
		</div>
		<p v-if="keyboard" class="cn-widget-drop-outline__hint" role="status">
			{{ t('nextcloud-vue', 'Arrow keys choose, Enter places, Esc goes back to the card.') }}
		</p>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { cellAt, DEFAULT_ROW_HEIGHT, isTaken, outlineLine } from '../../utils/widgetPlacement.js'

/**
 * CnWidgetDropOutline — the drop target a host mounts beside its
 * `CnDashboardGrid` while a `CnWidgetPicker` card is dragged (its
 * `drag-start` event), or placed by keyboard through Add at… > Choose column
 * and row (shared-widget-gallery REQ-SWG-007, board LpDragWidget).
 *
 * While `active` it draws a dashed outline over the cells the card would
 * take, with "<widget> goes here" and where, how large and whether the
 * widgets below move down. It reads the grid's box, column width and row
 * height from `gridElement` at every move (a `CnDashboardGrid` names its
 * `cellHeight` and `margin` on its root), so a scrolled page or another row
 * height still lands on the cell under the pointer. It never changes the
 * grid: a drop emits `drop` with the spot, and the host places the widget.
 *
 * ```vue
 * <CnDashboardGrid ref="grid" :layout="layout" ... />
 * <CnWidgetDropOutline
 *   :active="dragging !== null"
 *   :title="dragging && dragging.card.title"
 *   :size="dragging && dragging.size"
 *   :placements="layout"
 *   :grid-element="() => $refs.grid.$el"
 *   :keyboard="dragging && dragging.keyboard"
 *   @drop="spot => place(dragging.card, spot)"
 *   @cancel="dragging = null" />
 * ```
 *
 * @spec openspec/changes/shared-widget-gallery/specs/widget-picker/spec.md#requirement-a-drop-outline-marks-where-the-card-lands-req-swg-007
 */
export default {
	name: 'CnWidgetDropOutline',

	props: {
		/** Whether a card is being dragged or placed by keyboard. */
		active: { type: Boolean, default: false },
		/** The widget's name, read in "<widget> goes here". */
		title: { type: String, default: '' },
		/**
		 * The card's size in cells.
		 *
		 * @type {{w: number, h: number}}
		 */
		size: { type: Object, default: () => ({ w: 4, h: 3 }) },
		/** The grid's column count. */
		columns: { type: Number, default: 12 },
		/** The host's placements (`gridX`, `gridY`, `gridWidth`, `gridHeight`), to tell free cells from taken ones. */
		placements: { type: Array, default: () => [] },
		/** Returns the grid element; its box and its `data-cell-height` / `data-margin` are read at every move. */
		gridElement: { type: Function, default: () => null },
		/** The row height in pixels when the grid element does not name one. */
		rowHeight: { type: Number, default: DEFAULT_ROW_HEIGHT },
		/** The inset of a widget inside its cells when the grid element does not name one. */
		inset: { type: Number, default: 12 },
		/** Keyboard mode: the arrow keys move the outline, Enter places, Escape goes back. */
		keyboard: { type: Boolean, default: false },
		/**
		 * Where the keyboard outline starts, 0-based.
		 *
		 * @type {{x: number, y: number}}
		 */
		start: { type: Object, default: null },
	},

	emits: ['drop', 'cancel'],

	data() {
		return { spot: null, box: null, cellHeight: this.rowHeight, margin: this.inset }
	},

	computed: {
		taken() {
			return this.spot !== null && isTaken(this.spot, this.placements)
		},

		line() {
			return this.spot === null ? '' : outlineLine(this.spot, this.taken)
		},

		outlineStyle() {
			const columnWidth = this.box.width / Math.max(1, this.columns)
			const inset = this.margin / 2
			return {
				left: `${this.box.left + this.spot.x * columnWidth + inset}px`,
				top: `${this.box.top + this.spot.y * this.cellHeight + inset}px`,
				width: `${this.spot.w * columnWidth - this.margin}px`,
				height: `${this.spot.h * this.cellHeight - this.margin}px`,
			}
		},
	},

	watch: {
		active(on) {
			this.sync(on)
		},
	},

	mounted() {
		this.sync(this.active)
	},

	beforeUnmount() {
		window.removeEventListener('keydown', this.onKey, true)
	},

	methods: {
		t,

		sync(on) {
			window.removeEventListener('keydown', this.onKey, true)
			this.spot = null
			this.box = null
			if (!on) {
				return
			}
			window.addEventListener('keydown', this.onKey, true)
			if (this.keyboard && this.start) {
				this.readBox()
				this.spot = { x: this.start.x, y: this.start.y, w: Math.min(this.size.w, this.columns), h: this.size.h }
			}
		},

		// The grid's box, row height and margin, read now.
		readBox() {
			const grid = this.gridElement()
			if (!grid) {
				this.box = null
				return null
			}
			const data = grid.dataset || {}
			this.cellHeight = Number(data.cellHeight) > 0 ? Number(data.cellHeight) : this.rowHeight
			this.margin = Number(data.margin) >= 0 && data.margin !== undefined ? Number(data.margin) : this.inset
			this.box = grid.getBoundingClientRect()
			return this.box
		},

		// Just under the last row counts too: that is where the bottom goes.
		overGrid(event) {
			const box = this.box
			return box !== null && event.clientX >= box.left && event.clientX <= box.right
				&& event.clientY >= box.top && event.clientY <= box.bottom + this.cellHeight * this.size.h
		},

		onDragOver(event) {
			if (event.dataTransfer) {
				event.dataTransfer.dropEffect = 'copy'
			}
			if (this.readBox() === null || !this.overGrid(event)) {
				this.spot = null
				return
			}
			const cell = cellAt(event, this.box, this.columns, this.size, this.cellHeight)
			this.spot = { ...cell, w: Math.min(this.size.w, this.columns), h: this.size.h }
		},

		onDragLeave(event) {
			if (event.relatedTarget === null) {
				this.spot = null
			}
		},

		onDrop(event) {
			this.onDragOver(event)
			this.finish()
		},

		finish() {
			if (this.spot === null) {
				/**
				 * @event cancel Escape, or a drop outside the grid: nothing is placed.
				 */
				this.$emit('cancel')
				return
			}
			/**
			 * @event drop The card was dropped on the outlined cells; the host places it there.
			 * @type {{x: number, y: number, w: number, h: number, makeRoom: boolean}}
			 */
			this.$emit('drop', { x: this.spot.x, y: this.spot.y, w: this.spot.w, h: this.spot.h, makeRoom: this.taken })
		},

		onKey(event) {
			if (event.key === 'Escape') {
				event.preventDefault()
				event.stopPropagation()
				this.$emit('cancel')
				return
			}
			if (!this.keyboard || this.spot === null) {
				return
			}
			const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]
			if (step) {
				event.preventDefault()
				event.stopPropagation()
				const maxX = Math.max(0, this.columns - this.spot.w)
				this.spot = { ...this.spot, x: Math.min(Math.max(0, this.spot.x + step[0]), maxX), y: Math.max(0, this.spot.y + step[1]) }
				this.readBox()
				return
			}
			if (event.key === 'Enter') {
				event.preventDefault()
				event.stopPropagation()
				this.finish()
			}
		},
	},
}
</script>

<style scoped>
.cn-widget-drop-outline-layer {
	position: fixed;
	inset: 0;
	z-index: 10001;
}

/* By keyboard nothing is dragged; the page stays usable under the outline. */
.cn-widget-drop-outline-layer--keyboard {
	pointer-events: none;
}

.cn-widget-drop-outline {
	position: fixed;
	box-sizing: border-box;
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	justify-content: flex-end;
	padding: 12px 14px;
	border: 2px dashed var(--color-primary-element);
	border-radius: 0;
	background: color-mix(in srgb, var(--color-primary-element-light) 70%, transparent);
	pointer-events: none;
}

.cn-widget-drop-outline__label {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 4px;
	text-align: start;
}

.cn-widget-drop-outline__title {
	color: var(--color-primary-element-light-text);
	font-size: 14px;
}

.cn-widget-drop-outline__line {
	color: var(--color-main-text);
	font-size: 12px;
}

.cn-widget-drop-outline__hint {
	position: fixed;
	inset-block-start: calc(var(--header-height, 50px) + 12px);
	inset-inline-start: 50%;
	margin: 0;
	padding: 8px 16px;
	border-radius: var(--border-radius-pill);
	background: var(--color-main-text);
	color: var(--color-main-background);
	transform: translateX(-50%);
}
</style>
