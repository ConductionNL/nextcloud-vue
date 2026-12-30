<!--
  CnDashboardGrid — GridStack-powered drag-and-drop dashboard grid.

  Renders widgets in a configurable grid layout. Supports drag, resize,
  and dynamic item addition/removal. Emits layout changes for persistence.

  Accessibility: every grid item is an ARIA `group` with an accessible name
  and — in edit mode — a tab stop, so the pointer-only GridStack drag/resize
  gestures have a full keyboard equivalent (WCAG 2.1 SC 2.1.1). Keyboard
  moves are routed through `GridStack.update()`, i.e. the exact same engine
  call drag/resize ends in, so collision handling, persistence and the
  `layout-change` emission are byte-identical between the two input modes.
-->
<template>
	<div ref="gridContainer"
		class="cn-dashboard-grid"
		:class="{ 'cn-dashboard-grid--side-column': sideColumnStyle !== null, 'cn-dashboard-grid--weighted': columnBounds !== null, 'cn-dashboard-grid--fill': filling }"
		:style="sideColumnStyle"
		:data-cell-height="cellHeight"
		:data-margin="margin">
		<!--
			Keyboard instructions, referenced by every grid item through
			`aria-describedby`. Rendered once (not per item) so a screen
			reader user hears the key map on the first item they land on
			without it being duplicated N times in the accessibility tree.
		-->
		<p
			v-if="keyboardActive"
			:id="keyboardHelpDomId"
			class="cn-dashboard-grid__sr-only">
			{{ keyboardHelpText }}
		</p>

		<div class="grid-stack" :style="fillGridStyle">
			<div
				v-for="item in itemsInRowOrder"
				:key="resolveItemKey(item)"
				class="grid-stack-item"
				:class="{ 'cn-dashboard-grid__item--fit': sizeToContentAttr(item) !== undefined, 'cn-dashboard-grid__item--same-height': sharesRowHeight(item) }"
				role="group"
				:aria-label="resolveItemLabel(item, layout.indexOf(item))"
				:aria-describedby="itemDescribedBy"
				:tabindex="itemTabindex"
				:gs-id="item.id"
				:gs-x="item.gridX"
				:gs-y="scaledRow(item.gridY)"
				:gs-w="item.gridWidth"
				:gs-h="startRows(item, startHeldRows)"
				:gs-min-w="itemMinWidth(item)"
				:gs-min-h="heldMinRows(item, startHeldRows)"
				:gs-size-to-content="sizeToContentAttr(item)"
				:data-cn-track="item.track === 'main' || item.track === 'side' ? item.track : undefined"
				:data-cn-weighted="weightStyle(item) ? '' : undefined"
				:data-cn-widget-id="item.widgetId || undefined"
				:gs-locked="item.clear === true && !editable ? 'true' : undefined"
				:style="itemStyle(item)"
				@keydown="onItemKeydown($event, item)">
				<div class="grid-stack-item-content">
					<slot name="widget" :item="item">
						<!-- Default: render nothing; CnDashboardPage provides content -->
					</slot>
				</div>
			</div>
		</div>

		<!--
			Polite live region for keyboard move/resize feedback. A sighted
			user sees the widget slide; a screen-reader user needs the new
			coordinates spoken, otherwise the arrow keys are silent.
		-->
		<p
			class="cn-dashboard-grid__sr-only"
			role="status"
			aria-live="polite"
			aria-atomic="true">
			{{ announcement }}
		</p>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { GridStack } from 'gridstack'
import { toRaw } from 'vue'
import { planClearRows, planGrowth, planRowOrder, planSameHeights } from '../../utils/gridStack.js'
// `gridstack` is a peerDependency (see package.json), not bundled — this
// component's JS and the consumer's GridStack stylesheet MUST come from the
// exact same installed copy, because GridStack's JS writes layout state
// (e.g. the `--gs-column-width` CSS custom property) that only its OWN
// matching CSS reads. Baking a copy of `gridstack/dist/gridstack.min.css`
// into this library's build (as a previous version did) freezes it at
// nc-vue's build-time version, which can silently drift from whatever the
// consumer's peer-installed copy actually is — the exact mismatch that once
// made every grid item render at 0px width. So nc-vue ships NO GridStack
// CSS of its own: the consumer MUST install `gridstack` themselves and
// import `gridstack/dist/gridstack.min.css` (or their preferred GridStack
// stylesheet) from that same copy.

/**
 * Monotonic counter backing the per-instance DOM ids (the shared
 * `aria-describedby` help text). Module-level so two grids on one page
 * never collide — the same pattern CnCommandPalette uses.
 */
let domIdCounter = 0

/**
 * Pixel offset applied to the grid item's top-left corner when synthesising
 * the `contextmenu` coordinates for a keyboard activation. Nudging the anchor
 * inside the item keeps consumer menus (which position at `clientX/clientY`)
 * visually attached to the widget instead of straddling its border.
 */
const MENU_ANCHOR_OFFSET = 8

/**
 * How many GridStack rows a layout row is drawn as on a grid with
 * size-to-content cells (`wantsRowSplit`): 80px rows become 1px rows, so a
 * cell sized to its content ends less than 1px under it. On 4px rows each
 * stacked card could end up to 4px low, and the rounding added up down a
 * column (r33 DqHandhaving "De overtreding" y +6).
 *
 * @spec openspec/specs/fit-cells-on-4px-rows/spec.md#requirement-a-size-to-content-cell-ends-within-4px-of-its-content
 */
const ROW_SPLIT = 80

/**
 * Whether a layout holds a size-to-content cell (`sizeToContent` true or a
 * positive row maximum).
 *
 * @param {Array<object>} layout The layout items.
 * @return {boolean} True when one does.
 */
function hasFitCell(layout) {
	return Array.isArray(layout) && layout.some((item) => item
		&& (item.sizeToContent === true || (Number.isFinite(item.sizeToContent) && item.sizeToContent > 0)))
}

/** How long no size-to-content cell may change before held heights are released, in ms. */
const HELD_QUIET_MS = 500

/** Held heights are released this long after the grid was built at the latest, in ms. */
const HELD_MAX_MS = 4000

/** Wait this long after the last change before remembering the heights, in ms. */
const HEIGHT_SAVE_DELAY_MS = 1000

/**
 * The app navigation whose open/close width transition the grid waits out.
 * NcAppNavigation animates `margin` and `transform` on `.app-navigation`;
 * an app may host its own under `#app-navigation-vue`.
 */
const NAV_TRANSITION_SELECTOR = '.app-navigation, #app-navigation-vue'

/** The longest the grid holds its re-measure for a navigation transition that never ends. */
const NAV_TRANSITION_MAX_MS = 600

/**
 * Whether a transition event is the app navigation changing the room it
 * takes: margin, transform, width, flex-basis or inset on the navigation
 * element itself (a hover transition of an item inside it bubbles up too,
 * and is not one).
 *
 * @param {TransitionEvent} event The transitionrun/-end/-cancel event.
 * @return {boolean}
 */
function isNavWidthTransition(event) {
	const target = event && event.target
	if (!target || typeof target.matches !== 'function' || !target.matches(NAV_TRANSITION_SELECTOR)) {
		return false
	}
	return /^(margin|transform|width|max-width|min-width|flex|left|right|inset)/.test(String(event.propertyName || ''))
}

/** Where remembered heights are kept in localStorage, before the grid's key. */
const HEIGHT_STORAGE_PREFIX = 'cn-grid-heights:'

/** A loading indicator inside a size-to-content cell: its widget has not loaded yet. */
const HELD_BUSY_SELECTOR = ['[aria-busy="true"]', '.loading-icon', '.icon-loading', '.icon-loading-small']
	.map((busy) => `.grid-stack-item[gs-size-to-content] ${busy}`)
	.join(', ')

/**
 * The viewport width bucket remembered heights hold for: a cell's content
 * height depends on its width, which follows the viewport.
 *
 * @return {number} The width in 100px steps, or 0 without a window.
 */
function viewportBucket() {
	return typeof window !== 'undefined' && Number.isFinite(window.innerWidth) ? Math.round(window.innerWidth / 100) : 0
}

/**
 * The remembered heights (grid rows by item id) of a grid's size-to-content
 * cells, when they were saved for the same row split and viewport width.
 *
 * @spec openspec/specs/dashboard-grid/spec.md#requirement-a-size-to-content-cell-starts-at-its-remembered-height
 * @param {string} key The grid's `heightMemoryKey`.
 * @param {boolean} editable Whether the grid starts in edit mode.
 * @param {number} rowSplit The row split the grid starts with.
 * @param {Array<object>} layout The layout items.
 * @return {object|null} The rows by item id, or null.
 */
export function readHeldRows(key, editable, rowSplit, layout) {
	if (!key || editable || !hasFitCell(layout)) {
		return null
	}
	let saved
	try {
		saved = JSON.parse(window.localStorage.getItem(HEIGHT_STORAGE_PREFIX + key) || 'null')
	} catch {
		return null
	}
	if (!saved || saved.rowSplit !== rowSplit || saved.width !== viewportBucket() || !saved.heights || typeof saved.heights !== 'object') {
		return null
	}
	const rows = {}
	for (const item of layout) {
		const h = item ? saved.heights[String(item.id)] : undefined
		if (Number.isInteger(h) && h > 0) {
			rows[String(item.id)] = h
		}
	}
	return Object.keys(rows).length > 0 ? rows : null
}

/**
 * Remember a grid's size-to-content cell heights (`readHeldRows` reads them).
 * A reflowed grid (fewer columns than its own) is not remembered.
 *
 * @param {string} key The grid's `heightMemoryKey`.
 * @param {{rowSplit: number, columns: number, heights: object}} state The heights and what they hold for.
 * @param {number} ownColumns The grid's own column count.
 * @return {void}
 */
export function writeHeights(key, state, ownColumns) {
	if (!key || state.columns !== ownColumns || Object.keys(state.heights).length === 0) {
		return
	}
	try {
		window.localStorage.setItem(HEIGHT_STORAGE_PREFIX + key, JSON.stringify({ rowSplit: state.rowSplit, width: viewportBucket(), heights: state.heights }))
	} catch {
		// Storage full or blocked: the next visit starts unsized, as before.
	}
}

/**
 * The row tracks of a grid that fills its height (`fillHeight`): `auto` for
 * a row whose items all set `fitRows`, or that no item covers, and an equal
 * share of the free height (`minmax(0, 1fr)`) for every other row. A row
 * that a `fitRows` item covers is also `auto` when each other item on it
 * reaches into a row that no `fitRows` item covers: that item takes its
 * share of the height there (LpVandaag: three rows of app tiles at their own
 * size beside the agenda, which runs on to the bottom of the screen).
 *
 * @spec openspec/specs/lpvandaag-start-page/spec.md#requirement-a-dashboard-can-fill-the-height-below-the-top-bar
 * @param {Array<object>} layout The layout items.
 * @return {string[]} One track per layout row.
 */
export function fillRowTracks(layout) {
	const items = Array.isArray(layout) ? layout.filter(Boolean) : []
	const top = (item) => (Number.isFinite(item.gridY) ? item.gridY : 0)
	const height = (item) => (Number.isFinite(item.gridHeight) ? item.gridHeight : 1)
	const rows = items.reduce((max, item) => Math.max(max, top(item) + height(item)), 0)
	const covers = (item, row) => row >= top(item) && row < top(item) + height(item)
	const fitRow = []
	for (let row = 0; row < rows; row++) {
		fitRow.push(items.some((item) => item.fitRows === true && covers(item, row)))
	}
	const stretchesElsewhere = (item) => {
		for (let row = top(item); row < top(item) + height(item); row++) {
			if (!fitRow[row]) {
				return true
			}
		}
		return false
	}
	const tracks = []
	for (let row = 0; row < rows; row++) {
		const covering = items.filter((item) => covers(item, row))
		const others = covering.filter((item) => item.fitRows !== true)
		const fits = others.length === 0 || (fitRow[row] && others.every(stretchesElsewhere))
		tracks.push(fits ? 'auto' : 'minmax(0, 1fr)')
	}
	return tracks
}

/**
 * CnDashboardGrid — Low-level grid layout engine powered by GridStack.
 *
 * Manages the drag-and-drop grid, syncs positions, and emits layout
 * changes. Does NOT handle widget rendering — that's done by the parent
 * via the `#widget` scoped slot.
 *
 * ```vue
 * <CnDashboardGrid
 *   :layout="placements"
 *   :editable="isEditing"
 *   @layout-change="onLayoutChange">
 *   <template #widget="{ item }">
 *     <MyWidget :config="item" />
 *   </template>
 * </CnDashboardGrid>
 * ```
 *
 * ### Keyboard operation
 *
 * With `keyboardRepositioning` on (the default) and `editable` true, each
 * grid item is a tab stop. With an item focused:
 *
 * | Key | Action |
 * | --- | ------ |
 * | `ArrowLeft` / `ArrowRight` | move one column left / right |
 * | `ArrowUp` / `ArrowDown` | move one row up / down |
 * | `Shift` + `ArrowLeft` / `ArrowRight` | shrink / grow width by one column |
 * | `Shift` + `ArrowUp` / `ArrowDown` | shrink / grow height by one row |
 * | `Home` / `End` | jump to the first / last column of the current row |
 * | `Enter` / `Space` | activate the item — see `item-activate` |
 *
 * Keys are only honoured when the grid item itself holds focus, so
 * interactive content rendered inside the `#widget` slot keeps its own
 * key handling untouched.
 */
/** Elements a keyboard user can already reach inside a cell. */
const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]'

/**
 * Make a grid cell a tab stop while its content scrolls and holds nothing
 * focusable, so a keyboard user can scroll it (WCAG 2.1.1, axe
 * `scrollable-region-focusable`). The stop is removed again once the content
 * fits, and a tabindex the cell did not get from here is left alone.
 *
 * @spec openspec/specs/detail-cells-code-and-pills-pass-axe/spec.md#requirement-code-scrolling-cells-and-lifecycle-pills-pass-axe
 * @param {HTMLElement} content A `.grid-stack-item-content` element.
 * @return {boolean} Whether the cell is now a scroll stop.
 */
export function markScrollableCell(content) {
	return applyScrollStop(content, needsScrollStop(content))
}

/**
 * Mark several cells: every cell is measured before any tab stop is written,
 * so a batch forces one layout instead of one per cell.
 *
 * @spec openspec/specs/detail-cells-code-and-pills-pass-axe/spec.md#requirement-code-scrolling-cells-and-lifecycle-pills-pass-axe
 * @param {HTMLElement[]} contents `.grid-stack-item-content` elements.
 * @return {boolean[]} Per cell, whether it is now a scroll stop.
 */
export function markScrollableCells(contents) {
	const wanted = contents.map((content) => needsScrollStop(content))
	return contents.map((content, i) => applyScrollStop(content, wanted[i]))
}

/**
 * Whether a cell's content scrolls while holding nothing focusable.
 *
 * @param {HTMLElement} content A `.grid-stack-item-content` element.
 * @return {boolean} True when the cell needs a tab stop.
 */
function needsScrollStop(content) {
	const scrolls = content.scrollHeight > content.clientHeight + 1 || content.scrollWidth > content.clientWidth + 1
	return scrolls && !content.querySelector(FOCUSABLE)
}

/**
 * Add or remove the tab stop a cell needs; a tabindex the cell did not get
 * from here is left alone.
 *
 * @param {HTMLElement} content A `.grid-stack-item-content` element.
 * @param {boolean} needsStop Whether the cell needs a tab stop.
 * @return {boolean} Whether the cell is now a scroll stop.
 */
function applyScrollStop(content, needsStop) {
	if (needsStop && !content.hasAttribute('tabindex')) {
		content.setAttribute('tabindex', '0')
		content.setAttribute('data-cn-scroll-stop', '')
	} else if (!needsStop && content.hasAttribute('data-cn-scroll-stop')) {
		content.removeAttribute('tabindex')
		content.removeAttribute('data-cn-scroll-stop')
	}
	return content.hasAttribute('data-cn-scroll-stop')
}

export default {
	name: 'CnDashboardGrid',

	props: {
		/** Array of layout items: { id, gridX, gridY, gridWidth, gridHeight, minHeight?, ...extra }. An item's `minHeight` (layout rows) replaces the grid's own for that item. */
		layout: {
			type: Array,
			required: true,
		},

		/** Whether drag and resize are enabled */
		editable: {
			type: Boolean,
			default: false,
		},

		/** Number of grid columns */
		columns: {
			type: Number,
			default: 12,
		},

		/** Cell height in pixels */
		cellHeight: {
			type: Number,
			default: 80,
		},

		/** Grid margin in pixels */
		margin: {
			type: Number,
			default: 12,
		},

		/**
		 * Margin under each item in pixels, in place of `margin` on that side
		 * only; null keeps `margin` on every side.
		 */
		marginBottom: {
			type: Number,
			default: null,
		},

		/** Minimum widget width in grid units */
		minWidth: {
			type: Number,
			default: 2,
		},

		/** Minimum widget height in grid units */
		minHeight: {
			type: Number,
			default: 2,
		},

		/**
		 * Keep a stored placement that is shorter than `minHeight` at its own height: its `gridHeight` becomes its
		 * minimum, so a one-row heading stays one row instead of being drawn two rows tall.
		 */
		keepStoredHeight: {
			type: Boolean,
			default: false,
		},

		/**
		 * GridStack v12 responsive `columnOpts` bag (breakpoints + reflow
		 * layout). When set, the grid reflows column count across screen sizes.
		 * Build it with `getDashboardColumnOpts()`. Default `null` = fixed
		 * `columns`, no responsive reflow (backwards-compatible).
		 *
		 * @type {object|null}
		 */
		columnOpts: {
			type: Object,
			default: null,
		},

		/**
		 * When set, `cellHeight` is mirrored into this CSS custom property on
		 * the document root at init (e.g. `'--app-cell-height'`), so app CSS can
		 * align to the grid geometry. Default `null` = no CSS var written.
		 *
		 * @type {string|null}
		 */
		cellHeightCssVar: {
			type: String,
			default: null,
		},

		/**
		 * Optional `(item) => string|number` to derive each item's render key.
		 * Use it to force a re-render when an item changes in a way its `id`
		 * doesn't capture (e.g. style edits — return `${item.id}:${item.updatedAt}`).
		 * Default `null` = key on `item.id`.
		 *
		 * @type {((item: object) => (string|number))|null}
		 */
		itemKey: {
			type: Function,
			default: null,
		},

		/**
		 * Whether grid items are keyboard-operable: focusable in edit mode and
		 * repositionable/resizable with the arrow keys (WCAG 2.1 SC 2.1.1 —
		 * the keyboard equivalent of the pointer-only GridStack drag). Turning
		 * it off leaves the items non-focusable and drag-only. Default `true`.
		 */
		keyboardRepositioning: {
			type: Boolean,
			default: true,
		},

		/**
		 * Optional `(item, index) => string` returning the accessible name for
		 * a grid item. Use it when the layout items don't carry a human-readable
		 * field (the built-in fallback walks `title` → `name` → `label` →
		 * `widgetTitle` → `widgetId`, then a positional "Widget N"). The returned
		 * string is used verbatim — no coordinates are appended.
		 *
		 * @type {((item: object, index: number) => string)|null}
		 */
		itemLabel: {
			type: Function,
			default: null,
		},

		/**
		 * Whether a keyboard activation (`Enter` / `Space` on a focused grid
		 * item) also dispatches a bubbling `contextmenu` event from inside the
		 * item, so consumers that open a per-widget menu on right-click get the
		 * keyboard path for free — mirroring what browsers do for the `Menu`
		 * key. Set `false` to rely purely on the `item-activate` event.
		 * Default `true`.
		 */
		activateOpensContextMenu: {
			type: Boolean,
			default: true,
		},

		/**
		 * GridStack's `float`. True (the default) keeps every item on the row
		 * it was placed on, with empty rows above it if need be. False packs
		 * items upward, so a size-to-content cell that shrinks, or a widget
		 * that is not shown, closes its gap instead of leaving a band.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps-3/spec.md#requirement-a-dashboard-closes-the-gap-a-shrinking-or-hidden-widget-leaves
		 */
		float: {
			type: Boolean,
			default: true,
		},

		/**
		 * A side column of a fixed width: `{ width, from? }`. The layout items
		 * that say which track they are on (`track: "main"` or `"side"`) are
		 * drawn on two scales: from column `from` (8 by default) on at `width`
		 * px (the card, not counting the item margins), the columns before it
		 * sharing the rest, so the side cards keep their width on any screen
		 * (DqMijnWerk). Items without a track keep the twelve shares, so a row
		 * of four tiles stays four equal tiles. Only on the full twelve-column
		 * grid and not while editing; GridStack keeps the twelve columns
		 * underneath.
		 *
		 * @spec openspec/specs/dashboard-side-column-width/spec.md#requirement-a-dashboard-can-draw-its-side-column-at-a-fixed-width
		 */
		sideColumn: {
			type: Object,
			default: null,
		},

		/**
		 * Weights for groups of the twelve columns: `[{ span, weight }]`, the
		 * spans adding up to 12. Each group takes its weight's share of the
		 * width, split evenly over its columns, so three groups of four can be
		 * drawn 332 / 415 / 332 (PqWerkplekKlant in a call). Items on a
		 * `sideColumn` track keep that column. Only on the full twelve-column
		 * grid and not while editing; GridStack keeps the twelve columns
		 * underneath.
		 *
		 * @spec openspec/specs/dashboard-column-weights/spec.md#requirement-a-dashboard-can-weigh-its-column-groups
		 */
		columnWeights: {
			type: Array,
			default: null,
		},

		/**
		 * Fill the height the host gives the grid instead of growing with
		 * the content: in view mode the layout rows divide the grid's own
		 * height, so the page around it does not scroll. A row whose items
		 * all set `fitRows: true` takes the height of its content; every
		 * other row takes an equal share of what is left. A widget that is
		 * taller than its share scrolls inside its own cell. The host gives
		 * the grid a definite height (a flex child with `min-height: 0`, say).
		 * Edit mode, and a grid narrower than `fillMinWidth`, keep the
		 * GridStack grid of `cellHeight` rows.
		 *
		 * @spec openspec/specs/lpvandaag-start-page/spec.md#requirement-a-dashboard-can-fill-the-height-below-the-top-bar
		 */
		fillHeight: {
			type: Boolean,
			default: false,
		},

		/**
		 * The narrowest grid, in pixels, that `fillHeight` still fills.
		 * Narrower, the cards take their `cellHeight` rows (and GridStack's
		 * `columnOpts` reflow) and the page scrolls.
		 *
		 * @spec openspec/specs/lpvandaag-start-page/spec.md#requirement-a-dashboard-can-fill-the-height-below-the-top-bar
		 */
		fillMinWidth: {
			type: Number,
			default: 960,
		},

		/**
		 * Remember the settled height of each size-to-content cell in the
		 * browser (localStorage) under this key, and start the cells at that
		 * height on the next visit, held there while their widgets load. The
		 * cards under a growing cell then no longer move down in steps as the
		 * data arrives (layout shift). Use one key per user, page and grid.
		 * Empty (the default) remembers nothing. Not used in edit mode.
		 */
		heightMemoryKey: {
			type: String,
			default: '',
		},
	},

	emits: [
		/**
		 * Fired whenever the grid geometry changed — by drag, by resize, or by
		 * a keyboard nudge. Payload is the full `layout` array with the moved
		 * items' `gridX`/`gridY`/`gridWidth`/`gridHeight` updated.
		 */
		'layout-change',
		/**
		 * Fired when the user activates a focused grid item with `Enter` or
		 * `Space`. Payload `{ item, element, clientX, clientY }` — the layout
		 * item, its DOM element, and viewport coordinates anchored to the
		 * item's top-left corner so a consumer menu can position itself the
		 * same way it does for a right-click.
		 */
		'item-activate',
	],

	data() {
		return {
			grid: null,
			contentObserver: null,
			contentSwapObserver: null,
			scrollObserver: null,
			/** True while the grid moves an item to where the layout put it. */
			applyingLayout: false,
			domId: `cn-dashboard-grid-${++domIdCounter}`,
			/** Text currently held in the polite live region. */
			announcement: '',
			/**
			 * Whether a `columnOpts` breakpoint is currently in force. Mirrored
			 * from the engine by `syncInteractivity` because `isReflowed()` reads
			 * `grid.getColumn()` imperatively, and a computed cannot re-evaluate
			 * on that.
			 */
			reflowed: false,
			/**
			 * How many GridStack rows one layout row is drawn as: 1, or
			 * ROW_SPLIT while `wantsRowSplit` holds. Set before the first render,
			 * since GridStack reads the items' places from their attributes,
			 * and again when the grid is rebuilt.
			 */
			rowSplit: (!this.editable && !this.float && hasFitCell(this.layout)) ? ROW_SPLIT : 1,
			/** The grid's width in pixels, measured for `fillHeight`. */
			containerWidth: 0,
			sizeObserver: null,
			/**
			 * The remembered height of each size-to-content cell (by item id, in
			 * grid rows) that the cells start at and are held at while their
			 * widgets load (`heightMemoryKey`); null once released.
			 */
			heldRows: null,
			/**
			 * `heldRows` as the grid was rendered with them. The template keeps
			 * reading these after the release: the attributes GridStack sized
			 * must not be patched back to the layout height on a later render.
			 */
			startHeldRows: null,
		}
	},

	computed: {
		/**
		 * The CSS variables that draw the side column at its width, or null
		 * when the grid keeps its twelve shares.
		 *
		 * @return {object|null}
		 */
		/**
		 * The left edge of each of the twelve columns and the right edge of
		 * the last, as fractions of the grid's width, from `columnWeights`;
		 * null when the grid keeps its twelve shares.
		 *
		 * @spec openspec/specs/dashboard-column-weights/spec.md#requirement-a-dashboard-can-weigh-its-column-groups
		 * @return {number[]|null}
		 */
		columnBounds() {
			const groups = this.columnWeights
			if (this.editable || !Array.isArray(groups) || groups.length === 0) {
				return null
			}
			const perColumn = []
			for (const group of groups) {
				const span = Number(group?.span)
				const weight = Number(group?.weight)
				if (!Number.isInteger(span) || span < 1 || !Number.isFinite(weight) || weight <= 0) {
					return null
				}
				for (let i = 0; i < span; i++) {
					perColumn.push(weight / span)
				}
			}
			if (perColumn.length !== 12) {
				return null
			}
			const total = perColumn.reduce((sum, w) => sum + w, 0)
			const bounds = [0]
			for (const w of perColumn) {
				bounds.push(bounds[bounds.length - 1] + w / total)
			}
			return bounds
		},

		sideColumnStyle() {
			const width = Number(this.sideColumn?.width)
			if (this.editable || !Number.isFinite(width) || width <= 0) {
				return null
			}
			const from = Math.floor(Number(this.sideColumn?.from ?? 8))
			const split = Number.isFinite(from) && from > 0 && from < 12 ? from : 8
			return {
				'--cn-side-width': `${width}px`,
				'--cn-side-from': String(split),
				'--cn-side-span': String(12 - split),
			}
		},

		/**
		 * Whether the grid fills its height now (`fillHeight`): in view mode,
		 * on a grid at least `fillMinWidth` wide.
		 *
		 * @spec openspec/specs/lpvandaag-start-page/spec.md#requirement-a-dashboard-can-fill-the-height-below-the-top-bar
		 * @return {boolean}
		 */
		filling() {
			return this.fillHeight && !this.editable && this.containerWidth >= this.fillMinWidth
		},

		/**
		 * The inline style of the grid element while it fills its height.
		 *
		 * @spec openspec/specs/lpvandaag-start-page/spec.md#requirement-a-dashboard-can-fill-the-height-below-the-top-bar
		 * @return {object|null}
		 */
		fillGridStyle() {
			if (!this.filling) {
				return null
			}
			return {
				gridTemplateColumns: `repeat(${this.columns}, minmax(0, 1fr))`,
				gridTemplateRows: fillRowTracks(this.layout).join(' '),
				'--cn-fill-margin': `${this.margin}px`,
			}
		},

		/**
		 * The layout's items top to bottom, then left to right: the order the
		 * items are in the page, so GridStack places them in that order.
		 *
		 * GridStack sizes a size-to-content cell while it adds the items, one
		 * at a time, and an item it adds onto a cell that has already grown
		 * moves itself below whatever it then collides with. In the layout's
		 * own order a card declared after the lists (pipelinq's full-width
		 * "client in focus" card) was added last, so when the banner above
		 * it grew it skipped past the stat tiles AND the lists and landed at
		 * the bottom. Added top to bottom, every card lands under the one
		 * above it. It is also the order a screen reader and the Tab key
		 * follow. An item without a row or column sorts after the items
		 * that have one, in the layout's order.
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md#requirement-a-growing-cell-keeps-the-order-of-the-cards-under-it
		 * @return {Array<object>} The items in row order.
		 */
		itemsInRowOrder() {
			const items = Array.isArray(this.layout) ? [...this.layout] : []
			const at = (value) => (Number.isFinite(value) ? value : Number.MAX_SAFE_INTEGER)
			return items.sort((a, b) => (at(a.gridY) - at(b.gridY)) || (at(a.gridX) - at(b.gridX)))
		},

		/**
		 * Whether the grid draws each layout row as ROW_SPLIT finer rows. A
		 * size-to-content cell can only be a whole number of rows tall, so on
		 * 80px rows it kept up to a row of empty space under its content and
		 * a packing grid (`float: false`) could not close it (pipelinq and
		 * dossiq Mijn werk, decidiq Mijn acties). Split into 4px rows the
		 * cell ends within 4px of its content and the widgets below move up.
		 *
		 * Only in view mode, only on a packing grid with a size-to-content
		 * cell: every other grid is built exactly as before. Item positions
		 * and sizes scale with the rows, so every widget keeps its pixel
		 * place and size until a cell shrinks; the layout itself, what edit
		 * mode shows and what `layout-change` reports, stays in layout rows.
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md#requirement-a-size-to-content-cell-ends-at-its-content
		 * @return {boolean} True to split the rows.
		 */
		wantsRowSplit() {
			return !this.editable && !this.float && hasFitCell(this.layout)
		},

		/**
		 * @return {boolean} Whether the keyboard lane is live — items are
		 *   focusable and the arrow keys reposition. Requires the opt-in prop,
		 *   edit mode (a read-only dashboard has nothing to move, so adding N tab
		 *   stops there would be pure noise), and a grid that is not reflowed,
		 *   which is where a move cannot be kept and so must not be offered.
		 */
		keyboardActive() {
			return this.keyboardRepositioning && this.editable && !this.reflowed
		},

		/**
		 * @return {number|null} `0` when grid items should be tab stops,
		 *   otherwise `null` so the attribute is omitted entirely.
		 */
		itemTabindex() {
			return this.keyboardActive ? 0 : null
		},

		/**
		 * @return {string} DOM id of the shared keyboard-instructions element.
		 */
		keyboardHelpDomId() {
			return `${this.domId}-keyboard-help`
		},

		/**
		 * @return {string|null} `aria-describedby` target for each grid item —
		 *   the instructions element while the keyboard lane is live, `null`
		 *   otherwise (a dangling id reference is an axe violation).
		 */
		itemDescribedBy() {
			return this.keyboardActive ? this.keyboardHelpDomId : null
		},

		/**
		 * @return {string} The spoken key map for the keyboard lane.
		 */
		keyboardHelpText() {
			return t(
				'nextcloud-vue',
				'Use the arrow keys to move this widget one cell. Hold Shift and use the arrow keys to resize it. Press Home or End to jump to the first or last column. Press Enter to open the widget menu.',
			)
		},

		/**
		 * @return {number} The column count currently in force. With responsive
		 *   `columnOpts` GridStack reflows to fewer columns on small screens, so
		 *   clamping must read the live value rather than the `columns` prop.
		 */
		effectiveColumns() {
			if (this.grid && typeof this.grid.getColumn === 'function') {
				const live = this.grid.getColumn()
				if (Number.isFinite(live) && live > 0) {
					return live
				}
			}
			return this.columns
		},
	},

	watch: {
		editable(editing) {
			if (editing && this.heldRows) {
				clearTimeout(this.heldReleaseTimer)
				this.heldRows = null
				this.heldSince = 0
			}
			this.syncInteractivity()
		},

		filling(fills) {
			if (fills) {
				this.disconnectContentObserver()
				if (this.grid) {
					this.grid.destroy(false)
					this.grid = null
				}
				return
			}
			this.$nextTick(() => {
				if (this.grid || !this.$refs.gridContainer) {
					return
				}
				this.applyItemAttributes()
				this.initGrid()
				this.observeContentSizes()
			})
		},

		wantsRowSplit(wants) {
			if (this.grid && (wants ? ROW_SPLIT : 1) !== this.rowSplit) {
				this.rebuildGrid()
			}
		},

		layout: {
			deep: true,
			handler(newLayout) {
				if (this.grid) {
					this.syncMinRow()
					this.syncGridItems(newLayout)
				}
			},
		},
	},

	created() {
		this.heldRows = readHeldRows(this.heightMemoryKey, this.editable, this.rowSplit, this.layout)
		this.startHeldRows = this.heldRows
	},

	mounted() {
		this.observeContainerWidth()
		this.watchNavTransition()
		this.$nextTick(() => this.observeScrollableCells())
		if (this.filling) {
			return
		}
		this.initGrid()
		this.$nextTick(() => this.observeContentSizes())
	},

	beforeUnmount() {
		clearTimeout(this.heldReleaseTimer)
		clearTimeout(this.heightSaveTimer)
		this.unwatchNavTransition()
		if (this.sizeObserver) {
			this.sizeObserver.disconnect()
			this.sizeObserver = null
		}
		this.disconnectContentObserver()
		if (this.scrollObserver) {
			this.scrollObserver.disconnect()
			this.scrollObserver = null
		}
		if (this.grid) {
			this.grid.destroy(false)
		}
	},

	methods: {
		/**
		 * Derive the v-for render key for a layout item, honouring the optional
		 * `itemKey` prop and falling back to `item.id`.
		 *
		 * @param {object} item the layout item.
		 * @return {string|number} the render key.
		 */
		resolveItemKey(item) {
			return this.itemKey ? this.itemKey(item) : item.id
		},

		/**
		 * The `gs-size-to-content` attribute for a layout item, or `undefined` to
		 * leave the item on its authored `gridHeight`.
		 *
		 * A widget that decides AT RUNTIME it has nothing to show — a banner whose
		 * condition is false, a list that came back empty — still costs its whole
		 * authored row, because the row is reserved from the layout before the
		 * component renders and the engine positions items absolutely, so no CSS
		 * can reclaim it. `sizeToContent` hands the row's height to the content, so
		 * an empty widget collapses and the grid closes up behind it.
		 *
		 * Opt-in per item: it makes `gridHeight` advisory for that widget, which is
		 * wrong for anything with a deliberate size (a map, a chart) and right for
		 * anything whose height is whatever it turned out to have.
		 *
		 * @param {object} item the layout item.
		 * @return {string|undefined} `'true'`, a row maximum as a string, or undefined.
		 */
		sizeToContentAttr(item) {
			const v = item && item.sizeToContent
			if (v === true) {
				return 'true'
			}
			// A number is GridStack's "size to content, but never taller than N rows" (a maximum).
			if (Number.isFinite(v) && v > 0) {
				return String(v * this.rowSplit)
			}
			return undefined
		},

		/**
		 * A layout row coordinate or height in GridStack rows (`rowSplit`).
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md#requirement-a-size-to-content-cell-ends-at-its-content
		 * @param {number|undefined} value The value in layout rows.
		 * @return {number|undefined} The value in grid rows, or undefined when none is set.
		 */
		scaledRow(value) {
			return Number.isFinite(value) ? value * this.rowSplit : undefined
		},

		/**
		 * The smallest height an item may take, in layout rows: the item's own
		 * `minHeight` (a divider may be one row), else the grid's; with `keepStoredHeight`, never more than its
		 * stored `gridHeight`.
		 *
		 * @param {object} item The layout item.
		 * @return {number} The minimum height in layout rows.
		 */
		itemMinHeight(item) {
			const own = item && item.minHeight
			const min = Number.isFinite(own) && own >= 1 ? Math.floor(own) : this.minHeight
			const stored = item && item.gridHeight
			return this.keepStoredHeight && Number.isFinite(stored) && stored >= 1 ? Math.min(min, Math.floor(stored)) : min
		},

		/**
		 * The fewest columns an item may take: its own `minWidth` when it
		 * sets one (an app tile of one cell), else the grid's.
		 *
		 * @param {object} item The layout item.
		 * @return {number} The minimum width in columns.
		 */
		itemMinWidth(item) {
			const own = item && item.minWidth
			return Number.isFinite(own) && own >= 1 ? Math.floor(own) : this.minWidth
		},

		/**
		 * Turn GridStack's move animation on two frames after the grid was
		 * built, when the cards have been drawn at their places, so only later
		 * moves (a drag, a card that grows) animate.
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md#requirement-the-cards-are-drawn-at-their-places-on-load
		 * @return {void}
		 */
		animateOnceDrawn() {
			const grid = this.grid ? toRaw(this.grid) : null
			if (!grid || typeof grid.setAnimation !== 'function') {
				return
			}
			const frame = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (run) => setTimeout(run, 16)
			frame(() => frame(() => {
				if (this.grid && toRaw(this.grid) === grid && grid.opts) {
					grid.setAnimation(true)
				}
			}))
		},

		/**
		 * The height an item starts at, in grid rows: its remembered height
		 * while that is held (`heightMemoryKey`), else its layout height.
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md#requirement-a-size-to-content-cell-starts-at-its-remembered-height
		 * @param {object} item The layout item.
		 * @param {object|null} [held] The held rows to read, `heldRows` by default.
		 * @return {number} The rows.
		 */
		startRows(item, held = this.heldRows) {
			return this.heldRowsOf(item, held) || this.scaledRow(item.gridHeight)
		},

		/**
		 * `minRows`, raised to the remembered height while that is held, so
		 * neither GridStack nor `contentFit` shrinks the cell to a loading state.
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md#requirement-a-size-to-content-cell-starts-at-its-remembered-height
		 * @param {object} item The layout item.
		 * @param {object|null} [held] The held rows to read, `heldRows` by default.
		 * @return {number} The rows.
		 */
		heldMinRows(item, held = this.heldRows) {
			return Math.max(this.minRows(item), this.heldRowsOf(item, held))
		},

		/**
		 * The held height of a size-to-content item, in grid rows, or 0.
		 *
		 * @param {object} item The layout item.
		 * @param {object|null} [held] The held rows to read, `heldRows` by default.
		 * @return {number} The rows.
		 */
		heldRowsOf(item, held = this.heldRows) {
			if (!held || !item || this.sizeToContentAttr(item) === undefined) {
				return 0
			}
			const rows = held[String(item.id)]
			return Number.isInteger(rows) && rows > 0 ? rows : 0
		},

		/**
		 * Release the held heights once the grid is quiet: no size-to-content
		 * cell changed its content for HELD_QUIET_MS and none shows a loading
		 * indicator, or HELD_MAX_MS after the grid was built at the latest.
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md#requirement-a-held-height-is-released-once-the-widgets-have-loaded
		 * @return {void}
		 */
		scheduleHeldRelease() {
			if (!this.heldRows) {
				this.scheduleHeightSave()
				return
			}
			if (!this.heldSince) {
				this.heldSince = Date.now()
			}
			clearTimeout(this.heldReleaseTimer)
			this.heldReleaseTimer = setTimeout(() => {
				const busy = this.$refs.gridContainer && this.$refs.gridContainer.querySelector(HELD_BUSY_SELECTOR)
				if (busy && Date.now() - this.heldSince < HELD_MAX_MS) {
					this.scheduleHeldRelease()
					return
				}
				this.releaseHeldRows()
			}, HELD_QUIET_MS)
		},

		/**
		 * Note that a size-to-content cell's content changed: keep holding
		 * (`scheduleHeldRelease`), or, once released, remember the heights.
		 *
		 * @return {void}
		 */
		noteFitContentChange() {
			if (this.heldRows) {
				if (Date.now() - (this.heldSince || 0) < HELD_MAX_MS) {
					this.scheduleHeldRelease()
				}
				return
			}
			this.scheduleHeightSave()
		},

		/**
		 * Give the held cells their own minimum back and size them to their
		 * content, every measure before any write. A cell whose content is
		 * shorter than it was last time shrinks here, once.
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md#requirement-a-held-height-is-released-once-the-widgets-have-loaded
		 * @return {void}
		 */
		releaseHeldRows() {
			clearTimeout(this.heldReleaseTimer)
			const held = this.heldRows
			this.heldRows = null
			this.heldSince = 0
			const grid = this.grid ? toRaw(this.grid) : null
			if (!held || !grid || !this.$refs.gridContainer) {
				return
			}
			const cells = []
			for (const item of this.layout) {
				if (!held[String(item.id)]) {
					continue
				}
				const el = this.$refs.gridContainer.querySelector(`.grid-stack-item[gs-id="${item.id}"]`)
				if (el && el.gridstackNode) {
					el.gridstackNode.minH = this.minRows(item)
					el.setAttribute('gs-min-h', String(this.minRows(item)))
					cells.push(el)
				}
			}
			if (cells.length > 0 && typeof grid.resizeToContent === 'function') {
				this.resizeCellsMeasuredFirst(cells)
			}
			this.scheduleHeightSave()
		},

		/**
		 * Remember the size-to-content cells' heights a moment after they last
		 * changed (`heightMemoryKey`).
		 *
		 * @return {void}
		 */
		scheduleHeightSave() {
			if (!this.heightMemoryKey || this.editable) {
				return
			}
			clearTimeout(this.heightSaveTimer)
			this.heightSaveTimer = setTimeout(() => this.saveHeights(), HEIGHT_SAVE_DELAY_MS)
		},

		/**
		 * Write the size-to-content cells' current heights under
		 * `heightMemoryKey`, with the row split and column count they hold for.
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md#requirement-a-size-to-content-cell-starts-at-its-remembered-height
		 * @return {void}
		 */
		saveHeights() {
			if (!this.heightMemoryKey || this.editable || this.heldRows || !this.grid) {
				return
			}
			const heights = {}
			for (const item of this.layout) {
				if (this.sizeToContentAttr(item) === undefined) {
					continue
				}
				const node = this.gridNode(item.id)
				if (node && Number.isInteger(node.h) && node.h > 0) {
					heights[String(item.id)] = node.h
				}
			}
			writeHeights(this.heightMemoryKey, { rowSplit: this.rowSplit, columns: this.effectiveColumns, heights }, this.columns)
		},

		/**
		 * The smallest height an item may take, in grid rows: its minimum
		 * height in layout rows, except for a size-to-content cell on split rows, which
		 * may shrink to its content down to one grid row. The minimum is for
		 * resizing by hand, and that only happens on whole rows in edit mode.
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md#requirement-a-size-to-content-cell-ends-at-its-content
		 * @param {object} item The layout item.
		 * @return {number} The minimum height in grid rows.
		 */
		minRows(item) {
			if (this.rowSplit !== 1 && this.sizeToContentAttr(item) !== undefined) {
				return 1
			}
			return this.itemMinHeight(item) * this.rowSplit
		},

		/**
		 * Build the grid again with the row split `wantsRowSplit` asks for, as
		 * edit mode turns on or off: the items go back to their layout places in
		 * the new rows, and the size-to-content cells are measured again.
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md#requirement-a-size-to-content-cell-ends-at-its-content
		 * @return {void}
		 */
		rebuildGrid() {
			this.disconnectContentObserver()
			this.grid.destroy(false)
			this.grid = null
			this.rowSplit = this.wantsRowSplit ? ROW_SPLIT : 1
			this.$nextTick(() => {
				if (!this.$refs.gridContainer) {
					return
				}
				// GridStack wrote its own places onto the items; put the layout's back.
				this.applyItemAttributes()
				this.initGrid()
				this.observeContentSizes()
			})
		},

		/**
		 * Build the accessible name for a grid item. A custom `itemLabel` wins
		 * outright; otherwise the first human-readable field on the item is used
		 * and, while the keyboard lane is live, the current grid coordinates are
		 * appended — without them a screen-reader user tabbing through an edit-mode
		 * dashboard has no way to tell where anything sits.
		 *
		 * @param {object} item the layout item.
		 * @param {number} index the item's index in `layout`, used for the
		 *   last-resort positional name.
		 * @return {string} the accessible name.
		 */
		/**
		 * Write every item's place and size onto its element as the `gs-*`
		 * attributes GridStack reads when it starts, in the current row split.
		 *
		 * @return {void}
		 */
		applyItemAttributes() {
			for (const item of this.layout) {
				const el = this.$refs.gridContainer.querySelector(`[gs-id="${item.id}"]`)
				if (!el) {
					continue
				}
				for (const [name, value] of [['gs-x', item.gridX], ['gs-w', item.gridWidth], ['gs-y', this.scaledRow(item.gridY)], ['gs-h', this.startRows(item)], ['gs-min-w', this.itemMinWidth(item)], ['gs-min-h', this.heldMinRows(item)], ['gs-size-to-content', this.sizeToContentAttr(item)]]) {
					if (value === undefined || value === null) {
						el.removeAttribute(name)
					} else {
						el.setAttribute(name, String(value))
					}
				}
			}
		},

		/**
		 * Follow the grid's width, which decides whether `fillHeight` fills.
		 *
		 * @spec openspec/specs/lpvandaag-start-page/spec.md#requirement-a-dashboard-can-fill-the-height-below-the-top-bar
		 * @return {void}
		 */
		observeContainerWidth() {
			const container = this.$refs.gridContainer
			if (!this.fillHeight || !container) {
				return
			}
			this.containerWidth = container.clientWidth
			if (typeof ResizeObserver === 'undefined') {
				return
			}
			this.sizeObserver = new ResizeObserver(() => {
				this.containerWidth = container.clientWidth
			})
			this.sizeObserver.observe(container)
		},

		/**
		 * The inline style that places an item on the filled grid.
		 *
		 * @spec openspec/specs/lpvandaag-start-page/spec.md#requirement-a-dashboard-can-fill-the-height-below-the-top-bar
		 * @param {object} item The layout item.
		 * @return {object}
		 */
		fillItemStyle(item) {
			const x = Number.isFinite(item.gridX) ? item.gridX : 0
			const y = Number.isFinite(item.gridY) ? item.gridY : 0
			const w = Number.isFinite(item.gridWidth) ? item.gridWidth : this.minWidth
			const h = Number.isFinite(item.gridHeight) ? item.gridHeight : this.minHeight
			return {
				gridColumn: `${x + 1} / span ${w}`,
				gridRow: `${y + 1} / span ${h}`,
			}
		},

		/**
		 * The left and width fractions of an item on weighted columns, or
		 * null when the grid keeps its twelve shares or the item is on a
		 * side-column track.
		 *
		 * @spec openspec/specs/dashboard-column-weights/spec.md#requirement-a-dashboard-can-weigh-its-column-groups
		 * @param {object} item The layout item.
		 * @return {object|null}
		 */
		weightStyle(item) {
			const bounds = this.columnBounds
			if (bounds === null || (this.sideColumnStyle !== null && (item.track === 'main' || item.track === 'side'))) {
				return null
			}
			const x = Math.min(Math.max(Number.isFinite(item.gridX) ? item.gridX : 0, 0), 12)
			const w = Number.isFinite(item.gridWidth) ? item.gridWidth : this.minWidth
			const end = Math.min(Math.max(x + w, x), 12)
			return {
				'--cn-weight-left': String(bounds[x]),
				'--cn-weight-width': String(bounds[end] - bounds[x]),
			}
		},

		/**
		 * The inline style of an item: its place on a filled grid, or its
		 * place on weighted columns.
		 *
		 * @param {object} item The layout item.
		 * @return {object|undefined}
		 */
		itemStyle(item) {
			if (this.filling) {
				return this.fillItemStyle(item)
			}
			return this.weightStyle(item) || undefined
		},

		resolveItemLabel(item, index) {
			if (this.itemLabel) {
				return String(this.itemLabel(item, index) ?? '')
			}

			const base = item.title
				|| item.name
				|| item.label
				|| item.widgetTitle
				|| item.widgetId
				|| t('nextcloud-vue', 'Widget {number}', { number: index + 1 })

			if (!this.keyboardActive) {
				return String(base)
			}

			// Report the rectangle exactly as the reactive `layout` prop states
			// it — unclamped, so the spoken coordinates always match the
			// rendered `gs-*` attributes — and read from the prop (not the
			// GridStack node) so the name re-renders when a move round-trips
			// back through `layout-change`; engine-node mutations are invisible
			// to Vue's reactivity.
			const rect = {
				x: Number.isFinite(item.gridX) ? item.gridX : 0,
				y: Number.isFinite(item.gridY) ? item.gridY : 0,
				w: Number.isFinite(item.gridWidth) ? item.gridWidth : this.minWidth,
				h: Number.isFinite(item.gridHeight) ? item.gridHeight : this.minHeight,
			}
			return t(
				'nextcloud-vue',
				'{label}, column {column} of {columns}, row {row}, {width} columns wide, {height} rows tall',
				{
					label: String(base),
					column: rect.x + 1,
					columns: this.effectiveColumns,
					row: rect.y + 1,
					width: rect.w,
					height: rect.h,
				},
			)
		},

		/**
		 * Build the GridStack grid on the rendered items, install the growth
		 * wrapper (`keepOrderOnGrowth`) and listen for its changes.
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md#requirement-a-growing-cell-keeps-the-order-of-the-cards-under-it
		 * @return {void}
		 */
		initGrid() {
			if (this.cellHeightCssVar && typeof document !== 'undefined' && document.documentElement) {
				document.documentElement.style.setProperty(this.cellHeightCssVar, `${this.cellHeight}px`)
			}
			const el = this.$refs.gridContainer.querySelector('.grid-stack')
			// GridStack sizes each size-to-content cell while it adds it: one forced
			// style recalculation per cell. Added unsized, they are measured together below.
			const fitCells = Array.from(el.querySelectorAll(':scope > .grid-stack-item[gs-size-to-content]'))
				.map((item) => [item, item.getAttribute('gs-size-to-content')])
			fitCells.forEach(([item]) => item.removeAttribute('gs-size-to-content'))
			this.grid = GridStack.init({
				column: this.columns,
				cellHeight: this.cellHeight / this.rowSplit,
				margin: this.margin,
				...(this.marginBottom !== null ? { marginBottom: this.marginBottom } : {}),
				// GridStack 14 replaced `float` with `mode`; 12 and 13 read `float`.
				float: this.float,
				mode: this.float ? 'float' : 'top',
				// With a minRow GridStack does not read the grid's CSS min-height
				// while it adds the items; syncMinRow below reads it once, after
				// GridStack has written every item, so one style pass covers both.
				...(this.layout.length > 0 ? { minRow: 1 } : {}),
				// Off while GridStack writes the first places: with its transition
				// already on, every card slid in from the grid's top-left corner
				// (dossiq Dashboard, layout shift ~0.8). Turned on once drawn.
				animate: false,
				disableDrag: !this.editable,
				disableResize: !this.editable,
				removable: false,
			}, el)
			// The breakpoints go in once the items are on the grid: GridStack
			// applies a breakpoint's layout only to items it already holds, so a
			// grid that mounts narrow would otherwise clamp each item into the
			// narrow columns, overlapping, instead of reflowing them.
			if (this.columnOpts) {
				this.grid.updateOptions({ columnOpts: this.columnOpts })
			}
			// A rebuilt grid can have another cell height: read the CSS minimum again.
			this.cssMinRows = undefined
			this.syncMinRow()
			this.keepOrderOnGrowth()
			this.keepOrderOnResize()
			this.sizeAddedFitCells(fitCells)
			this.matchRowHeights()
			this.scheduleHeldRelease()
			this.animateOnceDrawn()
			this.placeClearRows()

			this.grid.on('change', (_event, items) => {
				this.handleGridChange(items)
			})

			// A grid that mounts already narrow is reflowed before anyone touches
			// it, so the handles have to be judged here and not only on a later
			// change.
			this.syncInteractivity()
		},

		/**
		 * Give the size-to-content cells that were added to GridStack unsized their
		 * mark back and size them to their content, every measure before any write
		 * (`resizeCellsMeasuredFirst`), top to bottom so a growing cell moves the
		 * cards under it down in their order.
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md#requirement-a-growing-cell-keeps-the-order-of-the-cards-under-it
		 * @param {Array<[HTMLElement, string]>} fitCells Each cell with its `gs-size-to-content` value.
		 * @return {void}
		 */
		sizeAddedFitCells(fitCells) {
			for (const [item, value] of fitCells) {
				item.setAttribute('gs-size-to-content', value)
				if (item.gridstackNode) {
					item.gridstackNode.sizeToContent = value === 'true' ? true : parseInt(value, 10)
				}
			}
			if (fitCells.length > 0 && typeof toRaw(this.grid).resizeToContent === 'function') {
				this.resizeCellsMeasuredFirst(fitCells.map(([item]) => item))
			}
		},

		/**
		 * Let a size-to-content cell that grows push the cards under it down in
		 * their order. GridStack resolves that collision itself, but not in
		 * order: when pipelinq's banner grew from two rows to three, the
		 * full-width card under the stat tiles landed below the lists, also
		 * with `float: false`. Every grow after the grid is built, whether
		 * GridStack measures it on resize or this grid's content observer asks
		 * for it, now first moves the cards the growth reaches down by the
		 * growth (`planGrowth`), bottom-most first, and only then grows the
		 * cell, so GridStack has no collision left to resolve. The wrapper is
		 * installed after `GridStack.init` has already measured the cells on
		 * load; the order on load comes from adding the items in row order
		 * (`itemsInRowOrder`). A cell that shrinks is left to GridStack as
		 * before.
		 *
		 * The grid is read raw: through Vue's proxy `engine.nodes` holds proxies
		 * while `el.gridstackNode` is the plain node, so the growing cell would
		 * not be recognised among the nodes and would be moved down by its own
		 * growth. Moving a cell makes GridStack measure it again, so a cell the
		 * wrapper is already growing goes straight to GridStack.
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md#requirement-a-growing-cell-keeps-the-order-of-the-cards-under-it
		 * @return {void}
		 */
		keepOrderOnGrowth() {
			const grid = toRaw(this.grid)
			if (!grid || typeof grid.resizeToContent !== 'function' || typeof grid.update !== 'function') {
				return
			}
			const resize = grid.resizeToContent.bind(grid)
			const growing = new Set()
			grid.resizeToContent = (el) => {
				// GridStack measures every card `update()` moves; a card this grid
				// only moves down keeps its content height, so it is not measured.
				if (this.movingCardsOnly) {
					return
				}
				if (this.pendingSizes) {
					if (!this.pendingSizes.includes(el)) {
						this.pendingSizes.push(el)
					}
					return
				}
				this.matchRowHeightsOncePerRun()
				this.resizeKeepingOrder(grid, resize, growing, el)
				if (growing.size === 0) {
					this.placeClearRows()
					this.placeInRowOrder()
				}
			}
		},

		/**
		 * Put the cards back in their row order after GridStack's own resize
		 * pass. `onResize` (the container got wider or narrower, e.g. when the
		 * page's scrollbar appears) measures the size-to-content cells inside
		 * its own batch, where `placeInRowOrder` cannot write, and the batch's
		 * commit then packs a `float: false` grid: cards rose into the room of
		 * hidden cards above them and only went back on the next growth, a
		 * visible jump that also showed below-the-fold widgets as in view.
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md#requirement-the-cards-keep-their-row-order-after-a-change
		 * @return {void}
		 */
		keepOrderOnResize() {
			const grid = toRaw(this.grid)
			if (!grid || typeof grid.onResize !== 'function') {
				return
			}
			const onResize = grid.onResize.bind(grid)
			grid.onResize = (...args) => {
				// Every frame of the navigation's open/close transition changes the
				// width: resize once, when it has ended (releaseNavTransition).
				if (this.navTransitionRunning()) {
					this.navResizePending = true
					return grid
				}
				const result = onResize(...args)
				this.placeClearRows()
				this.placeInRowOrder()
				return result
			}
		},

		/**
		 * `matchRowHeights` once for a run of `resizeToContent` calls made in
		 * one go (GridStack's own resize pass, the content observer's frame),
		 * not once per cell: each match clears and re-sets every card's
		 * min-height and so forces a full style recalculation, ~40 per
		 * dossiq Dashboard load. A card whose height changes during the run
		 * is caught by the content observer, which matches again a frame later.
		 *
		 * @return {void}
		 */
		matchRowHeightsOncePerRun() {
			if (this.rowHeightsMatchedThisRun) {
				return
			}
			this.matchRowHeights()
			this.markRowHeightsMatched()
		},

		/**
		 * Note that the row heights were matched in this run (matchRowHeightsOncePerRun).
		 *
		 * @return {void}
		 */
		markRowHeightsMatched() {
			this.rowHeightsMatchedThisRun = true
			Promise.resolve().then(() => {
				this.rowHeightsMatchedThisRun = false
			})
		},

		/**
		 * Run position-only moves without GridStack measuring each moved card
		 * to its content again: `update()` does that for every card it moves,
		 * and each measure forced a style recalculation (a growing cell moved
		 * the cards under it, which were measured, which moved the cards under
		 * them). A moved card's height does not change with its row; a change
		 * of its content still reaches the content observer.
		 *
		 * @param {function(): void} moves The moves.
		 * @return {void}
		 */
		moveCardsOnly(moves) {
			const before = this.movingCardsOnly
			this.movingCardsOnly = true
			try {
				moves()
			} finally {
				this.movingCardsOnly = before
			}
		},

		/**
		 * Give GridStack a `minRow` while the grid holds cards, so it stops
		 * reading the grid's CSS min-height (`getComputedStyle`) after every
		 * move: each read forced a full style recalculation, ~20 per dossiq
		 * Dashboard load. The value is what that read would give (the CSS
		 * min-height in rows, read once here) and at least 1, which a grid
		 * with cards always has, so the grid's height is unchanged. An empty
		 * grid keeps GridStack's own check.
		 *
		 * @return {void}
		 */
		syncMinRow() {
			const grid = this.grid ? toRaw(this.grid) : null
			if (!grid || !grid.opts || !grid.el) {
				return
			}
			if (this.cssMinRows === undefined) {
				const minHeight = typeof getComputedStyle === 'function' ? getComputedStyle(grid.el).minHeight : ''
				const px = parseFloat(minHeight)
				const unit = grid.opts.cellHeightUnit || 'px'
				const cell = Number(grid.opts.cellHeight)
				this.cssMinRows = px > 0 && cell > 0 && String(minHeight).endsWith(unit) ? Math.floor(px / cell) : 0
			}
			grid.opts.minRow = this.layout.length > 0 ? Math.max(1, this.cssMinRows) : 0
		},

		/**
		 * Size the cells of one content-observer frame to their content with
		 * every measure before any write. GridStack's `resizeToContent` reads a
		 * cell right after the previous cell was resized, so each cell cost a
		 * forced style recalculation; here the reads share one. The rows and
		 * the `size-to-content-max` mark are GridStack's own arithmetic
		 * (`contentFit`), applied with its `moveNode`, and a growing cell still
		 * moves the cards under it down first (`planGrowth`). A single cell,
		 * a sub-grid, or a cell outside the grid goes to `resizeToContent`.
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md#requirement-a-growing-cell-keeps-the-order-of-the-cards-under-it
		 * @param {Iterable<HTMLElement>} cells The cells.
		 * @return {void}
		 */
		resizeCellsMeasuredFirst(cells) {
			const grid = toRaw(this.grid)
			const list = Array.from(cells)
			const nodes = grid.engine && Array.isArray(grid.engine.nodes) ? grid.engine.nodes : null
			if (list.length < 2 || !nodes || this.pendingSizes || typeof grid.moveNode !== 'function' || typeof grid.update !== 'function') {
				for (const cell of list) {
					grid.resizeToContent(cell)
				}
				return
			}
			const measured = []
			const rest = []
			for (const el of list) {
				const node = el.gridstackNode
				if (!node || node.subGrid || node.subGridOpts?.children?.length || el.parentElement !== grid.el) {
					rest.push(el)
					continue
				}
				el.classList.remove('size-to-content-max')
				measured.push({ el, node })
			}
			// The cells are measured in the same layout matchRowHeights reads, so a
			// frame forces one style recalculation, not two; a stretched card's
			// height is what its stretch makes it (fitWithStretch).
			let reads = null
			const readCells = () => {
				reads = measured.map((entry) => this.contentFitReads(entry.el, entry.node))
			}
			let stretched = null
			if (!this.rowHeightsMatchedThisRun) {
				stretched = this.matchRowHeights(readCells)
				this.markRowHeightsMatched()
			}
			if (!reads) {
				readCells()
			}
			measured.forEach((entry, index) => {
				entry.fit = this.contentFit(entry.el, entry.node, reads[index], stretched)
			})
			for (const { el, node, fit } of measured) {
				if (!fit) {
					continue
				}
				if (fit.capped) {
					el.classList.add('size-to-content-max')
				}
				if (fit.rows === node.h) {
					continue
				}
				const plan = planGrowth(nodes, node, fit.rows)
				const batching = Boolean(grid.engine.batchMode)
				this.moveCardsOnly(() => {
					if (plan.length > 0 && !batching) {
						grid.batchUpdate()
					}
					try {
						for (const step of plan) {
							grid.update(step.node.el, { y: step.y })
						}
						grid._ignoreLayoutsNodeChange = true
						grid.moveNode(node, { h: fit.rows })
					} finally {
						delete grid._ignoreLayoutsNodeChange
						if (plan.length > 0 && !batching) {
							grid.batchUpdate(false)
						}
					}
				})
			}
			this.placeClearRows()
			this.placeInRowOrder()
			for (const el of rest) {
				grid.resizeToContent(el)
			}
		},

		/**
		 * One `resizeToContent` with the cards under a growing cell moved down
		 * first (`keepOrderOnGrowth`).
		 *
		 * @param {object} grid The raw GridStack.
		 * @param {function(HTMLElement): void} resize GridStack's own resizeToContent.
		 * @param {Set<HTMLElement>} growing The cells being grown now.
		 * @param {HTMLElement} el The cell.
		 * @return {void}
		 */
		resizeKeepingOrder(grid, resize, growing, el) {
			if (growing.has(el)) {
				resize(el)
				return
			}
			const node = el && el.gridstackNode
			const nodes = grid.engine && Array.isArray(grid.engine.nodes) ? grid.engine.nodes : null
			const rows = node && nodes ? this.contentRows(el, node) : null
			const plan = rows ? planGrowth(nodes, node, rows) : []
			if (plan.length === 0) {
				resize(el)
				return
			}
			// Inside a batch the moves are not packed until the cell has grown.
			const batching = Boolean(grid.engine.batchMode)
			growing.add(el)
			try {
				if (!batching) {
					grid.batchUpdate()
				}
				this.moveCardsOnly(() => {
					for (const step of plan) {
						grid.update(step.node.el, { y: step.y })
					}
				})
				resize(el)
				if (!batching) {
					grid.batchUpdate(false)
				}
			} finally {
				growing.delete(el)
			}
		},

		/**
		 * Whether a layout item takes part in its row's shared height
		 * (`sameHeight`). A size-to-content card stretches to the tallest; a card
		 * of fixed height is not stretched but counts as the height to reach.
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md
		 * @param {object} item The layout item.
		 * @return {boolean} True when it does.
		 */
		sharesRowHeight(item) {
			return item?.sameHeight === true
		},

		/**
		 * Stretch the shorter `sameHeight` cards of each layout row to the
		 * tallest of them (`planSameHeights`), with a min-height on the widget
		 * the cell measures, so GridStack sizes the cells alike and the next row
		 * starts level, as the boards draw a row of cards (DqProcesanalyse).
		 * Each pass measures the content again without the stretch, so a row
		 * shrinks with its content. Edit mode and a reflowed (stacked) grid keep
		 * every card at its own height.
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md
		 * @param {(() => void)|null} [alsoRead] Runs right after the natural heights are read, before any stretch is written, so its measures share that layout.
		 * @return {Map<HTMLElement, number>|null} The min-height in px given to each stretched card, or null when nothing was matched.
		 */
		matchRowHeights(alsoRead = null) {
			const container = this.$el && typeof this.$el.querySelectorAll === 'function' ? this.$el : null
			if (!container || this.matchingRowHeights) {
				return null
			}
			const byId = new Map(this.layout.map((item) => [String(item.id), item]))
			const cards = []
			for (const cell of container.querySelectorAll('.grid-stack-item.cn-dashboard-grid__item--same-height')) {
				const item = byId.get(String(cell.getAttribute('gs-id')))
				const child = cell.querySelector('.grid-stack-item-content')?.firstElementChild
				if (item && child) {
					cards.push({ child, row: item.gridY ?? 0, fit: this.sizeToContentAttr(item) !== undefined })
				}
			}
			if (cards.length === 0) {
				return null
			}
			this.matchingRowHeights = true
			const stretched = new Map()
			try {
				for (const card of cards) {
					if (card.fit) {
						card.child.style.minHeight = ''
					}
				}
				if (this.editable || this.reflowed) {
					return null
				}
				const natural = cards.map((card) => ({ row: card.row, height: card.child.getBoundingClientRect().height }))
				// The caller's own measures share this layout, before the writes below.
				if (typeof alsoRead === 'function') {
					alsoRead()
				}
				const heights = planSameHeights(natural)
				cards.forEach((card, index) => {
					if (card.fit && heights[index] !== null) {
						card.child.style.minHeight = `${heights[index]}px`
						stretched.set(card.child, heights[index])
					}
				})
			} finally {
				this.matchingRowHeights = false
			}
			return stretched
		},

		/**
		 * Put every card back in its authored row order with the heights the
		 * cards have now (`planRowOrder`), in one batch: after a layout change
		 * and after each round of cells measured to their content. Moves only;
		 * nothing is measured or reported as the user's arrangement. Edit mode,
		 * a reflowed or filling grid and a layout with `clear` rows (which
		 * `placeClearRows` places) are left as they are. A grid that does not
		 * float packs: its cards close the gaps above them (`float: false`).
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md#requirement-the-cards-keep-their-row-order-after-a-change
		 * @return {void}
		 */
		placeInRowOrder() {
			const grid = this.grid ? toRaw(this.grid) : null
			if (this.placingRowOrder || this.editable || this.filling || !grid || !grid.engine || !Array.isArray(grid.engine.nodes) || typeof grid.update !== 'function') {
				return
			}
			if (this.isReflowed() || this.layout.some((item) => item && item.clear === true)) {
				return
			}
			const byId = new Map(this.layout.map((item) => [String(item.id), item]))
			const nodes = []
			for (const n of grid.engine.nodes) {
				const item = byId.get(String(n.id))
				if (!item || !n.el) {
					return
				}
				nodes.push(Object.assign(Object.create(null), { node: n, x: n.x, y: n.y, w: n.w, h: n.h, row: this.scaledRow(item.gridY ?? 0) }))
			}
			const { down, up } = planRowOrder(nodes, typeof grid.getColumn === 'function' ? grid.getColumn() : this.columns, { pack: this.float === false })
			if (down.length === 0 && up.length === 0) {
				return
			}
			// Inside another batch its commit would pack these moves again.
			if (grid.engine.batchMode) {
				return
			}
			const applying = this.applyingLayout
			this.placingRowOrder = true
			this.applyingLayout = true
			try {
				this.applyRowOrder(grid, [...down, ...up])
			} finally {
				this.applyingLayout = applying
				this.placingRowOrder = false
			}
		},

		/**
		 * Give the cards the rows `planRowOrder` worked out. The plan is free
		 * of overlaps as a whole, so the rows are written onto the engine's
		 * nodes in one batch and GridStack only redraws them: moving the cards
		 * one by one let each move push a card the plan had not reached yet,
		 * and the order came out wrong again. Without an engine batch (a stub)
		 * each card goes through `update()`.
		 *
		 * @param {object} grid The raw GridStack.
		 * @param {Array<{node: {node: object}, y: number}>} steps The moves, down bottom-most first, then up top-most first.
		 * @return {void}
		 */
		applyRowOrder(grid, steps) {
			const engine = grid.engine
			if (typeof engine.batchUpdate !== 'function') {
				this.moveCardsOnly(() => {
					for (const step of steps) {
						grid.update(step.node.node.el, { y: step.y })
					}
				})
				return
			}
			engine.batchUpdate(true)
			try {
				for (const step of steps) {
					step.node.node.y = step.y
					step.node.node._dirty = true
				}
			} finally {
				// No pack: GridStack's float pack would pull the cards back
				// towards where they stood before.
				engine.batchUpdate(false, false)
			}
			if (typeof grid._updateContainerHeight === 'function') {
				grid._updateContainerHeight()
			}
		},

		/**
		 * Put every `clear` layout item below the cards of the earlier rows
		 * (`planClearRows`), in one batch. Runs after the grid is built and after
		 * each cell is measured to its content; a move made here that measures a
		 * cell again does not start another round.
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md
		 * @return {void}
		 */
		placeClearRows() {
			const grid = this.grid ? toRaw(this.grid) : null
			if (this.placingClearRows || !grid || !grid.engine || !Array.isArray(grid.engine.nodes) || typeof grid.update !== 'function') {
				return
			}
			const byId = new Map(this.layout.map((item) => [String(item.id), item]))
			const nodes = grid.engine.nodes.map((n) => {
				const item = byId.get(String(n.id))
				return Object.assign(Object.create(null), { node: n, x: n.x, y: n.y, w: n.w, h: n.h, row: item ? this.scaledRow(item.gridY ?? 0) : 0, clear: !this.editable && item?.clear === true })
			})
			const plan = planClearRows(nodes)
			if (plan.length === 0) {
				return
			}
			const batching = Boolean(grid.engine.batchMode)
			this.placingClearRows = true
			try {
				if (!batching && typeof grid.batchUpdate === 'function') {
					grid.batchUpdate()
				}
				this.moveCardsOnly(() => {
					for (const step of plan) {
						grid.update(step.node.node.el, { y: step.y })
					}
				})
				if (!batching && typeof grid.batchUpdate === 'function') {
					grid.batchUpdate(false)
				}
			} finally {
				this.placingClearRows = false
			}
		},

		/**
		 * The rows a size-to-content cell needs for its content, measured the
		 * way GridStack's `resizeToContent` measures it (the content's first
		 * child, plus the cell's own padding), within its size-to-content row
		 * maximum and its minimum and maximum height.
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md#requirement-a-growing-cell-keeps-the-order-of-the-cards-under-it
		 * @param {HTMLElement} el The cell.
		 * @param {object} node Its GridStack node.
		 * @return {number|null} The rows, or null when it cannot be measured.
		 */
		contentRows(el, node) {
			const fit = this.contentFit(el, node)
			return fit ? fit.rows : null
		},

		/**
		 * `contentRows`, and whether the size-to-content row maximum capped it
		 * (GridStack then marks the cell `size-to-content-max` so it scrolls).
		 *
		 * @param {HTMLElement} el The cell.
		 * @param {object} node Its GridStack node.
		 * @param {object|null} [reads] Its contentFitReads, when already read.
		 * @param {Map<HTMLElement, number>|null} [stretched] matchRowHeights' stretch per child.
		 * @return {{rows: number, capped: boolean}|null} The fit, or null when it cannot be measured.
		 */
		contentFit(el, node, reads = undefined, stretched = null) {
			return this.fitWithStretch(reads === undefined ? this.contentFitReads(el, node) : reads, node, stretched)
		},

		/**
		 * Everything contentFit reads from the DOM for a cell, read in one go.
		 *
		 * @param {HTMLElement} el The cell.
		 * @param {object} node Its GridStack node.
		 * @return {object|null} The reads, or null when the cell cannot be measured.
		 */
		contentFitReads(el, node) {
			const cell = typeof this.grid.getCellHeight === 'function' ? this.grid.getCellHeight(true) : 0
			const item = el.querySelector('.grid-stack-item-content')
			const child = item && item.firstElementChild
			if (!el.clientHeight || !cell || !child || !Number.isFinite(node.h)) {
				return null
			}
			let boxExtra = 0
			if (typeof getComputedStyle === 'function') {
				const style = getComputedStyle(child)
				if (style && style.boxSizing !== 'border-box') {
					boxExtra = ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth']
						.reduce((sum, key) => sum + (parseFloat(style[key]) || 0), 0)
				}
			}
			return { cell, child, padding: el.clientHeight - item.clientHeight, height: child.getBoundingClientRect().height, boxExtra }
		},

		/**
		 * contentFit's arithmetic on the reads of contentFitReads. A child that
		 * matchRowHeights stretched to `stretched.get(child)` px of min-height
		 * measures that much (plus its padding and border when it is not
		 * border-box) unless its content is taller.
		 *
		 * @param {object|null} reads From contentFitReads.
		 * @param {object} node The cell's GridStack node.
		 * @param {Map<HTMLElement, number>|null} stretched The stretch per child.
		 * @return {{rows: number, capped: boolean}|null} The fit.
		 */
		fitWithStretch(reads, node, stretched) {
			if (!reads) {
				return null
			}
			const { cell, child, padding, boxExtra } = reads
			let height = reads.height
			if (stretched && stretched.has(child)) {
				height = Math.max(height, stretched.get(child) + boxExtra)
			}
			const itemHeight = node.h * cell - padding
			const wanted = height || itemHeight
			let rows = Math.ceil((node.h * cell + wanted - itemHeight) / cell)
			const capped = Number.isInteger(node.sizeToContent) && node.sizeToContent > 0 && rows > node.sizeToContent
			if (capped) {
				rows = node.sizeToContent
			}
			if (node.minH && rows < node.minH) {
				rows = node.minH
			} else if (node.maxH && rows > node.maxH) {
				rows = node.maxH
			}
			return { rows, capped }
		},

		/**
		 * Keep both editing lanes in step with whether an edit could actually be
		 * kept: the pointer's handles, and — through `reflowed` feeding
		 * `keyboardActive` — the tab stops, the help text and the arrow keys.
		 *
		 * A reflowed grid drops every `change` it receives, for the reason
		 * `handleGridChange` gives. Leaving either lane live there offers an edit
		 * that silently snaps back, which is the same class of surprise as
		 * persisting the reflow — pointed the other way, and harder to explain
		 * because the author did everything right. It is worse on the keyboard,
		 * where the move is also announced as done. The affordance has to say what
		 * the grid will do at this width, not what edit mode does at the authored
		 * one.
		 *
		 * @return {void}
		 */
		syncInteractivity() {
			// Ahead of the engine guard: the keyboard lane reads this whether or
			// not the engine can be enabled.
			this.reflowed = this.isReflowed()
			if (!this.grid || typeof this.grid.enable !== 'function') {
				return
			}
			// On the raw grid: enabled through Vue's proxy, GridStack binds its
			// drag handlers to the proxy and a drop never ends, so the move is
			// shown but no `change` follows.
			const grid = toRaw(this.grid)
			if (this.editable && !this.reflowed) {
				grid.enable()
			} else {
				grid.disable()
			}
		},

		/**
		 * Whether the grid is currently rescaled to a column count other than the
		 * authored one, i.e. a `columnOpts` breakpoint is in force.
		 *
		 * The authored count is `columnOpts.columnMax` when there is one, not the
		 * `columns` prop: GridStack widens to `columnMax` above the top breakpoint,
		 * so a consumer whose two disagree is at its widest, not reflowed.
		 *
		 * @return {boolean} True while a responsive reflow is active.
		 */
		isReflowed() {
			if (!this.grid || typeof this.grid.getColumn !== 'function') {
				return false
			}
			const live = this.grid.getColumn()
			return Number.isFinite(live) && live > 0 && live !== this.authoredColumns()
		},

		/**
		 * The authored column count: `columnOpts.columnMax` when there is one,
		 * else the `columns` prop.
		 *
		 * @return {number} The column count the layout is written in.
		 */
		authoredColumns() {
			return Number.isFinite(this.columnOpts?.columnMax) ? this.columnOpts.columnMax : this.columns
		},

		/**
		 * The layout GridStack uses when it narrows to a column count: that
		 * breakpoint's own `layout`, else `columnOpts.layout`, else move and scale.
		 *
		 * @param {number} column The column count.
		 * @return {string|Function} The GridStack column layout.
		 */
		layoutForColumn(column) {
			const point = (this.columnOpts?.breakpoints || []).find((b) => b.c === column)
			return point?.layout || this.columnOpts?.layout || 'moveScale'
		},

		handleGridChange(items) {
			// The rescale that crossed a breakpoint arrives here as a `change`, so
			// this is also where the handles are re-judged in both directions:
			// switched off as the grid narrows, and back on as it widens.
			this.syncInteractivity()

			if (this.applyingLayout) {
				return
			}

			// Out of edit mode the grid is disabled: no one drags or resizes,
			// so a `change` is GridStack packing or measuring a card to its
			// content. Reported, the page wrote those pushed rows into the
			// authored layout and the row order drifted with every size change
			// (dossiq's supervision plan put its schedule above the forecast).
			if (!this.editable) {
				return
			}

			// GridStack fires `change` for its own responsive rescale too, and at a
			// 12 → 1 breakpoint every item reads `gridX: 0, gridWidth: 1`. Emitting
			// that has the host persist the reflow AS the authored layout, which
			// widening back does not undo. A move made while reflowed is the same
			// rescaled geometry, so it is dropped for the same reason.
			if (this.isReflowed()) {
				return
			}
			// A grid on split rows is a view-mode grid: what changes in it is
			// packing and size-to-content measuring, never a user's
			// arrangement, and it is not reported as one.
			if (this.rowSplit !== 1) {
				return
			}
			if (!items || items.length === 0) {
				return
			}

			const updated = this.layout.map((item) => {
				const gridItem = items.find((gi) => String(gi.id) === String(item.id))
				if (gridItem) {
					return {
						...item,
						gridX: gridItem.x,
						gridY: gridItem.y,
						gridWidth: gridItem.w,
						gridHeight: gridItem.h,
					}
				}
				return item
			})

			this.$emit('layout-change', updated)
		},

		/**
		 * Keydown handler bound to every grid item.
		 *
		 * Only reacts when the grid item element itself is the event target:
		 * a button, input or menu rendered inside the `#widget` slot must keep
		 * its own arrow/Enter semantics, and a grid that swallowed them would
		 * be a worse a11y regression than the one this handler fixes.
		 *
		 * @param {KeyboardEvent} event the keydown event.
		 * @param {object} item the layout item the key was pressed on.
		 * @return {void}
		 */
		onItemKeydown(event, item) {
			if (!this.keyboardRepositioning) {
				return
			}
			if (event.target !== event.currentTarget) {
				return
			}
			if (event.altKey || event.ctrlKey || event.metaKey) {
				return
			}

			if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
				event.preventDefault()
				this.activateItem(item, event.currentTarget)
				return
			}

			// Repositioning only, and only where it can be kept — an item that
			// still holds focus from before a reflow keeps its Enter, but its
			// arrow keys stop moving something that would snap back.
			if (!this.keyboardActive) {
				return
			}

			const handled = this.applyKey(event.key, event.shiftKey, item)
			if (handled) {
				// Arrows would otherwise scroll the dashboard out from under
				// the widget the user is moving.
				event.preventDefault()
				event.stopPropagation()
			}
		},

		/**
		 * Translate one repositioning key into a geometry change.
		 *
		 * @param {string} key the `KeyboardEvent.key` value.
		 * @param {boolean} shift whether Shift was held (resize instead of move).
		 * @param {object} item the layout item being operated on.
		 * @return {boolean} `true` when the key belongs to the grid and the
		 *   default action must be suppressed.
		 */
		applyKey(key, shift, item) {
			const rect = this.currentRect(item)

			switch (key) {
				case 'ArrowLeft':
					return shift
						? this.applyGeometry(item, { w: rect.w - 1 }, 'resize')
						: this.applyGeometry(item, { x: rect.x - 1 }, 'move')
				case 'ArrowRight':
					return shift
						? this.applyGeometry(item, { w: rect.w + 1 }, 'resize')
						: this.applyGeometry(item, { x: rect.x + 1 }, 'move')
				case 'ArrowUp':
					return shift
						? this.applyGeometry(item, { h: rect.h - 1 }, 'resize')
						: this.applyGeometry(item, { y: rect.y - 1 }, 'move')
				case 'ArrowDown':
					return shift
						? this.applyGeometry(item, { h: rect.h + 1 }, 'resize')
						: this.applyGeometry(item, { y: rect.y + 1 }, 'move')
				case 'Home':
					return this.applyGeometry(item, { x: 0 }, 'move')
				case 'End':
					return this.applyGeometry(item, { x: this.effectiveColumns - rect.w }, 'move')
				default:
					return false
			}
		},

		/**
		 * Read an item's live rectangle. The GridStack node is preferred over
		 * the `layout` prop because a drag that has not yet round-tripped
		 * through the consumer's persistence leaves the prop momentarily stale,
		 * and a keyboard nudge must continue from where the widget actually is.
		 *
		 * @param {object} item the layout item.
		 * @return {{x: number, y: number, w: number, h: number}} the rectangle
		 *   in grid units.
		 */
		currentRect(item) {
			const node = this.gridNode(item.id)
			if (node && Number.isFinite(node.x) && Number.isFinite(node.y)) {
				return {
					x: node.x,
					y: node.y,
					w: Number.isFinite(node.w) ? node.w : this.minWidth,
					h: Number.isFinite(node.h) ? node.h : this.minHeight,
				}
			}
			return {
				x: Number.isFinite(item.gridX) ? item.gridX : 0,
				y: Number.isFinite(item.gridY) ? item.gridY : 0,
				w: Number.isFinite(item.gridWidth) ? item.gridWidth : this.minWidth,
				h: Number.isFinite(item.gridHeight) ? item.gridHeight : this.minHeight,
			}
		},

		/**
		 * Clamp a candidate rectangle to the grid's bounds and the configured
		 * minimum widget size, so a held-down arrow key parks the widget at the
		 * edge instead of pushing it into negative coordinates.
		 *
		 * @param {{x: number, y: number, w: number, h: number}} rect the candidate.
		 * @param {object} [item] the layout item, whose own `minHeight` applies.
		 * @return {{x: number, y: number, w: number, h: number}} the clamped rectangle.
		 */
		clampRect(rect, item) {
			const cols = this.effectiveColumns
			const w = Math.min(Math.max(rect.w, item ? this.itemMinWidth(item) : this.minWidth), cols)
			const h = Math.max(rect.h, item ? this.itemMinHeight(item) : this.minHeight)
			return {
				x: Math.min(Math.max(rect.x, 0), Math.max(cols - w, 0)),
				y: Math.max(rect.y, 0),
				w,
				h,
			}
		},

		/**
		 * Apply a partial geometry change to an item.
		 *
		 * The change is pushed through `GridStack.update()` — the very call the
		 * drag/resize handlers end in — so collision resolution, the `change`
		 * event and therefore the `layout-change` emission and the consumer's
		 * persistence are identical for keyboard and pointer. There is
		 * deliberately no second, direct-to-`layout` update path.
		 *
		 * @param {object} item the layout item to move or resize.
		 * @param {{x?: number, y?: number, w?: number, h?: number}} patch the
		 *   requested change, merged over the item's current rectangle.
		 * @param {'move'|'resize'} kind which announcement to speak.
		 * @return {boolean} `true` when the key was consumed — including when
		 *   the widget was already at the edge, because the arrow still belongs
		 *   to the grid and must not scroll the page.
		 */
		applyGeometry(item, patch, kind) {
			const el = this.itemElement(item.id)
			if (!el || !this.grid || typeof this.grid.update !== 'function') {
				return false
			}

			const current = this.currentRect(item)
			const next = this.clampRect({ ...current, ...patch }, item)

			if (next.x === current.x && next.y === current.y
				&& next.w === current.w && next.h === current.h) {
				this.announce(t('nextcloud-vue', '{label} cannot move further in that direction', {
					label: this.announcementLabel(item),
				}))
				return true
			}

			toRaw(this.grid).update(el, next)

			this.announce(kind === 'resize'
				? t('nextcloud-vue', '{label} resized to {width} columns by {height} rows', {
						label: this.announcementLabel(item),
						width: next.w,
						height: next.h,
					})
				: t('nextcloud-vue', '{label} moved to column {column}, row {row}', {
						label: this.announcementLabel(item),
						column: next.x + 1,
						row: next.y + 1,
					}))

			return true
		},

		/**
		 * The short, coordinate-free name used inside live-region sentences —
		 * the full `aria-label` already carries the coordinates and repeating
		 * them would make every announcement unlistenable.
		 *
		 * @param {object} item the layout item.
		 * @return {string} the short name.
		 */
		announcementLabel(item) {
			return String(item.title
				|| item.name
				|| item.label
				|| item.widgetTitle
				|| item.widgetId
				|| t('nextcloud-vue', 'Widget'))
		},

		/**
		 * Push text into the polite live region. The region is cleared first so
		 * two identical consecutive announcements (e.g. two failed nudges at the
		 * grid edge) are both spoken — assistive tech ignores a re-render that
		 * leaves the text unchanged.
		 *
		 * @param {string} text the message to announce.
		 * @return {void}
		 */
		announce(text) {
			this.announcement = ''
			this.$nextTick(() => {
				this.announcement = text
			})
		},

		/**
		 * Handle `Enter` / `Space` on a focused grid item: tell the consumer via
		 * `item-activate`, and — unless opted out — synthesise the `contextmenu`
		 * event a right-click would have produced, anchored to the item, so
		 * pointer-only widget menus become keyboard-reachable without the
		 * consumer wiring anything new. The synthetic event is dispatched from
		 * inside the item's content so it bubbles through the slot's own root
		 * element (where such handlers live) and on up.
		 *
		 * @param {object} item the layout item being activated.
		 * @param {HTMLElement} el the grid item element.
		 * @return {void}
		 */
		activateItem(item, el) {
			const rect = typeof el.getBoundingClientRect === 'function'
				? el.getBoundingClientRect()
				: { left: 0, top: 0 }
			const clientX = Math.round((rect.left || 0) + MENU_ANCHOR_OFFSET)
			const clientY = Math.round((rect.top || 0) + MENU_ANCHOR_OFFSET)

			this.$emit('item-activate', { item, element: el, clientX, clientY })

			if (this.activateOpensContextMenu) {
				this.dispatchContextMenu(el, clientX, clientY)
			}
		},

		/**
		 * Dispatch a bubbling, cancelable `contextmenu` MouseEvent from inside a
		 * grid item.
		 *
		 * @param {HTMLElement} el the grid item element.
		 * @param {number} clientX viewport x for the menu anchor.
		 * @param {number} clientY viewport y for the menu anchor.
		 * @return {void}
		 */
		dispatchContextMenu(el, clientX, clientY) {
			if (typeof MouseEvent !== 'function') {
				return
			}
			const content = el.querySelector('.grid-stack-item-content')
			const target = (content && content.firstElementChild) || content || el
			target.dispatchEvent(new MouseEvent('contextmenu', {
				bubbles: true,
				cancelable: true,
				clientX,
				clientY,
				button: 2,
			}))
		},

		/**
		 * Look up a grid item's DOM element by its layout id.
		 *
		 * @param {string|number} id the layout item id.
		 * @return {HTMLElement|null} the element, or `null` when not rendered.
		 */
		itemElement(id) {
			const container = this.$refs.gridContainer
			if (!container) {
				return null
			}
			return container.querySelector(`[gs-id="${id}"]`)
		},

		/**
		 * Look up the GridStack engine node backing a layout item.
		 *
		 * @param {string|number} id the layout item id.
		 * @return {object|null} the node, or `null` when GridStack isn't tracking it.
		 */
		/**
		 * Re-measure a `sizeToContent` item when its content changes height.
		 * GridStack watches only the grid element, so a widget that loaded its data
		 * in `mounted()` keeps the height its empty state had.
		 *
		 * @return {void}
		 */
		observeContentSizes() {
			this.observeScrollableCells()
			this.disconnectContentObserver()
			if (typeof ResizeObserver === 'undefined' || !this.$refs.gridContainer) {
				return
			}

			this.contentObserver = new ResizeObserver((entries) => {
				const cells = new Set()
				for (const entry of entries) {
					const cell = entry.target.closest('.grid-stack-item')
					if (cell) {
						cells.add(cell)
					}
				}
				if (cells.size === 0) {
					return
				}
				// A frame later, not inline: `resizeToContent` resizes the cell the
				// observed child sits in, and a child that stretches to its parent
				// grows with it. Resizing from inside the callback makes that the
				// classic ResizeObserver loop ("undelivered notifications"); deferred,
				// it is an ordinary second pass that settles.
				requestAnimationFrame(() => {
					if (!this.contentObserver || !this.grid || typeof this.grid.resizeToContent !== 'function') {
						return
					}
					if (this.navTransitionRunning()) {
						for (const cell of cells) {
							this.navPendingCells.add(cell)
						}
						return
					}
					this.resizeCellsMeasuredFirst(cells)
					this.noteFitContentChange()
				})
			})

			const cells = this.$refs.gridContainer.querySelectorAll('.grid-stack-item[gs-size-to-content]')
			const contents = []
			for (const cell of cells) {
				const content = cell.querySelector('.grid-stack-item-content')
				const measured = content?.firstElementChild
				if (measured) {
					this.contentObserver.observe(measured)
				}
				if (content) {
					contents.push(content)
				}
			}

			// A widget that swaps its root element (a loading wrapper replaced by
			// the loaded one, as a banner does once its subject arrives) leaves the
			// observer on the detached element, so the cell keeps the height of the
			// first one. Observe the new child when it comes: the ResizeObserver
			// reports a newly observed box once, which re-fits the cell.
			if (typeof MutationObserver === 'undefined') {
				return
			}
			this.contentSwapObserver = new MutationObserver((records) => {
				if (!this.contentObserver) {
					return
				}
				for (const record of records) {
					for (const gone of record.removedNodes) {
						if (gone.nodeType === 1) {
							this.contentObserver.unobserve(gone)
						}
					}
					const child = record.target.firstElementChild
					if (child) {
						this.contentObserver.observe(child)
					}
				}
			})
			for (const content of contents) {
				this.contentSwapObserver.observe(content, { childList: true })
			}
		},

		/**
		 * Watch each cell's content box and its widget, so a cell whose widget
		 * outgrows it becomes reachable by keyboard (see markScrollableCell).
		 *
		 * @spec openspec/specs/detail-cells-code-and-pills-pass-axe/spec.md#requirement-code-scrolling-cells-and-lifecycle-pills-pass-axe
		 * @return {void}
		 */
		observeScrollableCells() {
			if (this.scrollObserver) {
				this.scrollObserver.disconnect()
				this.scrollObserver = null
			}
			const container = this.$refs.gridContainer
			if (!container) {
				return
			}
			const contents = Array.from(container.querySelectorAll('.grid-stack-item-content'))
			if (typeof ResizeObserver === 'undefined') {
				markScrollableCells(contents)
				return
			}
			// A ResizeObserver reports every observed box once after layout, so
			// the first marking runs there instead of forcing a layout now.
			this.scrollObserver = new ResizeObserver((entries) => {
				const cells = new Set()
				for (const entry of entries) {
					const content = entry.target.closest('.grid-stack-item-content')
					if (content) {
						cells.add(content)
					}
				}
				markScrollableCells([...cells])
			})
			for (const content of contents) {
				this.scrollObserver.observe(content)
				if (content.firstElementChild) {
					this.scrollObserver.observe(content.firstElementChild)
				}
			}
		},

		/**
		 * Hold the grid's re-measure while the app navigation opens or closes.
		 * Its width transition changes the grid's width on every frame, and each
		 * change made GridStack resize and the content observer re-measure every
		 * size-to-content cell and re-match the row heights: one forced layout
		 * per frame (dossiq Dashboard close: a 347 ms frame). Held, both run
		 * once, at the final width, when the transition ends.
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md#requirement-the-grid-re-measures-once-after-the-app-navigation-opens-or-closes
		 * @return {void}
		 */
		watchNavTransition() {
			if (typeof document === 'undefined' || this.onNavTransitionRun) {
				return
			}
			this.navTransitions = new Map()
			this.navPendingCells = new Set()
			this.onNavTransitionRun = (event) => {
				if (!isNavWidthTransition(event)) {
					return
				}
				const running = this.navTransitions.get(event.target) || new Set()
				running.add(event.propertyName)
				this.navTransitions.set(event.target, running)
				clearTimeout(this.navTransitionTimer)
				this.navTransitionTimer = setTimeout(() => this.releaseNavTransition(), NAV_TRANSITION_MAX_MS)
			}
			this.onNavTransitionEnd = (event) => {
				if (!isNavWidthTransition(event)) {
					return
				}
				const running = this.navTransitions.get(event.target)
				if (!running) {
					return
				}
				running.delete(event.propertyName)
				if (running.size === 0) {
					this.navTransitions.delete(event.target)
				}
				if (this.navTransitions.size === 0) {
					this.releaseNavTransition()
				}
			}
			document.addEventListener('transitionrun', this.onNavTransitionRun)
			document.addEventListener('transitionend', this.onNavTransitionEnd)
			document.addEventListener('transitioncancel', this.onNavTransitionEnd)
		},

		/**
		 * Stop following the navigation's transitions, on unmount.
		 *
		 * @return {void}
		 */
		unwatchNavTransition() {
			clearTimeout(this.navTransitionTimer)
			if (typeof document === 'undefined' || !this.onNavTransitionRun) {
				return
			}
			document.removeEventListener('transitionrun', this.onNavTransitionRun)
			document.removeEventListener('transitionend', this.onNavTransitionEnd)
			document.removeEventListener('transitioncancel', this.onNavTransitionEnd)
			this.onNavTransitionRun = null
			this.onNavTransitionEnd = null
			this.navTransitions = null
			this.navPendingCells = null
			this.navResizePending = false
		},

		/**
		 * Whether the app navigation's width transition is running.
		 *
		 * @return {boolean}
		 */
		navTransitionRunning() {
			return !!this.navTransitions && this.navTransitions.size > 0
		},

		/**
		 * The navigation transition ended (or its safety timer ran out): resize
		 * the grid once at the final width, keeping the row order; when the
		 * width did not change after all, size the cells whose content changed
		 * meanwhile instead.
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md#requirement-the-grid-re-measures-once-after-the-app-navigation-opens-or-closes
		 * @return {void}
		 */
		releaseNavTransition() {
			clearTimeout(this.navTransitionTimer)
			if (this.navTransitions) {
				this.navTransitions.clear()
			}
			const resize = this.navResizePending
			this.navResizePending = false
			const cells = this.navPendingCells ? [...this.navPendingCells] : []
			if (this.navPendingCells) {
				this.navPendingCells.clear()
			}
			const grid = this.grid ? toRaw(this.grid) : null
			if (!grid) {
				return
			}
			if (resize && typeof grid.onResize === 'function') {
				const widthBefore = grid.prevWidth
				grid.onResize()
				// GridStack's pass at a new width sized every size-to-content
				// cell already; the reported ones need no second measure.
				if (grid.prevWidth !== widthBefore) {
					return
				}
			}
			const connected = cells.filter((cell) => cell.isConnected)
			if (connected.length > 0 && this.contentObserver && typeof grid.resizeToContent === 'function') {
				this.resizeCellsMeasuredFirst(connected)
				this.noteFitContentChange()
			}
		},

		/**
		 * Drop the content observer, on unmount or before rebuilding it.
		 *
		 * @return {void}
		 */
		disconnectContentObserver() {
			if (this.contentObserver) {
				this.contentObserver.disconnect()
				this.contentObserver = null
			}
			if (this.contentSwapObserver) {
				this.contentSwapObserver.disconnect()
				this.contentSwapObserver = null
			}
		},

		gridNode(id) {
			const nodes = this.grid && this.grid.engine && this.grid.engine.nodes
			if (!Array.isArray(nodes)) {
				return null
			}
			return nodes.find((n) => String(n.id) === String(id)) || null
		},

		/**
		 * Make the cards a layout change brings in GridStack widgets, in the
		 * order given (row order), and size the size-to-content ones only once
		 * all are placed, in the same order. GridStack sizes such a cell the
		 * moment it is added, and a card added after it onto a cell that has
		 * grown pushes that cell below itself: the in-call tile row on
		 * PqWerkplekKlant ended under every column card.
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md#requirement-cards-a-layout-change-adds-keep-their-authored-order
		 * @param {Array<HTMLElement>} els The new cells, top to bottom.
		 * @return {void}
		 */
		addWidgetsInOrder(els) {
			if (els.length === 0) {
				return
			}
			const grid = toRaw(this.grid)
			const queued = []
			this.pendingSizes = queued
			// On a reflowed grid the cards are added at the authored column
			// count and the grid then narrows again, so GridStack runs the
			// breakpoint's layout over them instead of clamping each card into
			// the narrow columns as it arrives.
			const narrow = this.isReflowed() ? grid.getColumn() : null
			if (narrow !== null) {
				grid.column(this.authoredColumns(), 'none')
			}
			try {
				for (const el of els) {
					grid.makeWidget(el)
				}
			} finally {
				this.pendingSizes = null
			}
			if (narrow !== null) {
				grid.column(narrow, this.layoutForColumn(narrow))
			}
			for (const el of queued) {
				grid.resizeToContent(el)
			}
		},

		/**
		 * Put a card the layout brings in (a widget whose condition is met
		 * again) under the cards above it as the grid holds them. The page
		 * places it at its authored row, but a size-to-content cell above may
		 * have grown past that; adding it there made GridStack push the grown
		 * cell below it (the supervision plan's forecast landed above the
		 * quarterly overview). Records the card in the skyline.
		 *
		 * @spec openspec/specs/dashboard-grid/spec.md#requirement-a-card-the-layout-brings-back-stands-under-the-cards-above-it
		 * @param {HTMLElement} el The card's element.
		 * @param {object} item Its layout item.
		 * @param {number[]} skyline The skyline of the cards placed so far.
		 * @param {number[]} addedSkyline The skyline of the cards this pass adds.
		 * @return {void}
		 */
		placeUnderCardsAbove(el, item, skyline, addedSkyline) {
			if (this.isReflowed()) {
				return
			}
			const x = Number.isFinite(item.gridX) ? item.gridX : 0
			const w = Number.isFinite(item.gridWidth) ? item.gridWidth : 1
			let y = Number.isFinite(item.gridY) ? item.gridY * this.rowSplit : 0
			const under = this.skylineOver(skyline, x, w)
			if (y < under) {
				y = under
				el.setAttribute('gs-y', String(y))
			}
			const bottom = y + (this.startRows(item) || this.rowSplit)
			this.raiseSkyline(skyline, x, w, bottom)
			this.raiseSkyline(addedSkyline, x, w, bottom)
		},

		/**
		 * An empty skyline: the first free row of every grid column.
		 *
		 * @param {object} grid The raw GridStack.
		 * @return {number[]} One 0 per column.
		 */
		newSkyline(grid) {
			const columns = typeof grid.getColumn === 'function' ? grid.getColumn() : this.columns
			return new Array(Math.max(1, Number(columns) || this.columns || 12)).fill(0)
		},

		/**
		 * The first row under every card the skyline holds over columns
		 * `x` to `x + w`.
		 *
		 * @param {number[]} skyline The skyline.
		 * @param {number} x First column.
		 * @param {number} w Width in columns.
		 * @return {number} The row.
		 * @spec openspec/specs/dashboard-grid/spec.md#requirement-a-card-moved-up-by-the-layout-stops-under-the-cards-above-it
		 */
		skylineOver(skyline, x, w) {
			let row = 0
			for (let c = Math.max(0, x); c < Math.min(skyline.length, x + w); c++) {
				row = Math.max(row, skyline[c])
			}
			return row
		},

		/**
		 * Record a card ending at row `bottom` over columns `x` to `x + w`.
		 *
		 * @param {number[]} skyline The skyline.
		 * @param {number} x First column.
		 * @param {number} w Width in columns.
		 * @param {number} bottom The first row under the card.
		 * @return {void}
		 */
		raiseSkyline(skyline, x, w, bottom) {
			for (let c = Math.max(0, x); c < Math.min(skyline.length, x + w); c++) {
				skyline[c] = Math.max(skyline[c], bottom)
			}
		},

		syncGridItems(newLayout) {
			// Add new items, and re-adopt items whose backing DOM element was
			// replaced. When a consumer's `itemKey` changes for an unchanged
			// `id` (e.g. a style edit — the documented use of `itemKey`), Vue
			// swaps the element. GridStack keeps tracking the old, now-detached
			// element, leaving the new one unmanaged (no positioning/sizing) —
			// so re-register it against the new element. New items are added
			// together, top to bottom (`addWidgetsInOrder`).
			this.$nextTick(() => {
				if (!this.grid || !this.$refs.gridContainer) {
					return
				}
				const grid = toRaw(this.grid)
				const added = []
				const skyline = this.newSkyline(grid)
				// The rows the cards this pass brings in will take.
				const addedSkyline = this.newSkyline(grid)
				for (const item of this.itemsInRowOrder) {
					const el = this.$refs.gridContainer.querySelector(`[gs-id="${item.id}"]`)
					if (!el) {
						continue
					}
					const node = grid.engine.nodes.find((n) => String(n.id) === String(item.id))
					if (!node) {
						this.placeUnderCardsAbove(el, item, skyline, addedSkyline)
						added.push(el)
					} else if (node.el === el) {
						// On a reflowed grid the cards stand where the narrow
						// layout put them, not at their authored place.
						if (this.isReflowed()) {
							continue
						}
						// The layout MOVED an item the grid already tracks: the
						// page re-compacts its display layout when a widget's
						// condition hides it, and the item below was given a new
						// gridY that never reached GridStack, so a band stayed
						// where the hidden widget had been. A drag reports the
						// grid's own position back, which matches and does
						// nothing here.
						// A width or height the layout changed (a form, an
						// undo) is synced the same way. A size-to-content cell
						// keeps the height its content gave it.
						const x = item.gridX ?? node.x
						const w = Number.isFinite(item.gridWidth) ? item.gridWidth : node.w
						const h = Number.isFinite(item.gridHeight) && this.sizeToContentAttr(item) === undefined
							? item.gridHeight * this.rowSplit
							: node.h
						let y = Number.isFinite(item.gridY) ? item.gridY * this.rowSplit : node.y
						// The page compacts with the AUTHORED heights, but a
						// size-to-content cell above may have grown past them;
						// moving a card up into it made GridStack push that cell
						// below everything (decidiq's greeting landed at the
						// bottom). A card moving up stops under the cards above it.
						if (y < node.y) {
							y = Math.min(node.y, Math.max(y, this.skylineOver(skyline, x, w)))
						} else if (y > node.y) {
							// A card moved down (a hidden card came back above
							// it) stops under them too, never on a grown cell.
							y = Math.max(y, this.skylineOver(skyline, x, w))
						}
						// A card brought back above it is added after these
						// moves; make room for it instead of letting it push.
						y = Math.max(y, this.skylineOver(addedSkyline, x, w))
						if (x !== node.x || y !== node.y || w !== node.w || h !== node.h) {
							// The layout said where it goes; GridStack's `change`
							// for it is not a user's arrangement and is not
							// reported back (it would write the display-only
							// compaction into the authored layout).
							this.applyingLayout = true
							try {
								// GridStack measures every size-to-content cell it updates; at
								// the same width its content keeps its height, so a move is not measured.
								if (w === node.w) {
									this.moveCardsOnly(() => grid.update(el, { x, y, w, h }))
								} else {
									grid.update(el, { x, y, w, h })
								}
							} finally {
								this.applyingLayout = false
							}
						}
						this.raiseSkyline(skyline, x, w, y + h)
					} else {
						// Drop the stale node without touching its detached DOM,
						// then adopt the new element so GridStack sizes/places it.
						grid.removeWidget(node.el, false, false)
						grid.makeWidget(el)
					}
				}
				this.addWidgetsInOrder(added)
				this.placeInRowOrder()
			})

			// Remove items no longer in layout
			const ids = newLayout.map((i) => String(i.id))
			const toRemove = this.grid.engine.nodes.filter((n) => !ids.includes(String(n.id)))
			for (const node of toRemove) {
				const el = this.$refs.gridContainer.querySelector(`[gs-id="${node.id}"]`)
				if (el) {
					toRaw(this.grid).removeWidget(el, false)
				}
			}

			// Elements were added or replaced, so the observer's are stale.
			this.$nextTick(() => this.observeContentSizes())
		},
	},
}
</script>

<style scoped>
.cn-dashboard-grid {
	width: 100%;
	min-height: 200px;
}

.grid-stack {
	background: transparent;
}

/* `fillHeight`: the layout rows divide the grid's height (CSS grid instead of
   GridStack's absolute rows). GridStack may have left its inline places on the
   items, hence !important. Each cell scrolls what does not fit in it. */
.cn-dashboard-grid--fill {
	height: 100%;
	min-height: 0;
}

.cn-dashboard-grid--fill > .grid-stack {
	display: grid;
	height: 100% !important;
	min-height: 0 !important;
}

.cn-dashboard-grid--fill > .grid-stack > .grid-stack-item {
	position: relative !important;
	inset: auto !important;
	width: auto !important;
	height: auto !important;
	min-width: 0;
	min-height: 0;
	box-sizing: border-box;
	padding: var(--cn-fill-margin, 0);
}

.cn-dashboard-grid--fill > .grid-stack > .grid-stack-item > .grid-stack-item-content {
	position: relative !important;
	inset: auto !important;
	height: 100%;
	overflow: hidden auto;
}

/* `sideColumn`: an item on a track has its left edge and width follow its
   column on two scales, the columns before `--cn-side-from` sharing what the side column
   leaves, the columns after it sharing the side column's fixed width (the
   card plus its two item margins). GridStack writes `--gs-x` and `--gs-w` on
   every item and its own left and width inline, hence !important. */
.cn-dashboard-grid--side-column > .grid-stack.gs-12:not(.grid-stack-rtl) > .grid-stack-item[data-cn-track] {
	--cn-side-cell: calc(var(--cn-side-width) + var(--gs-item-margin-left, 0px) + var(--gs-item-margin-right, 0px));
	--cn-main-col: calc((100% - var(--cn-side-cell)) / var(--cn-side-from));
	--cn-side-col: calc(var(--cn-side-cell) / var(--cn-side-span));
	/* stylelint-disable-next-line csstools/use-logical -- GridStack places a left-to-right item by `left`. */
	left: calc(min(var(--gs-x), var(--cn-side-from)) * var(--cn-main-col) + max(var(--gs-x) - var(--cn-side-from), 0) * var(--cn-side-col)) !important;
	width: calc((min(var(--gs-x) + var(--gs-w), var(--cn-side-from)) - min(var(--gs-x), var(--cn-side-from))) * var(--cn-main-col) + (max(var(--gs-x) + var(--gs-w) - var(--cn-side-from), 0) - max(var(--gs-x) - var(--cn-side-from), 0)) * var(--cn-side-col)) !important;
}

/* `columnWeights`: an item's left edge and width follow the weighted columns
   it spans, as fractions of the grid. GridStack writes its own left and width
   inline, hence !important. */
.cn-dashboard-grid--weighted > .grid-stack.gs-12:not(.grid-stack-rtl) > .grid-stack-item[data-cn-weighted] {
	/* stylelint-disable-next-line csstools/use-logical -- GridStack places a left-to-right item by `left`. */
	left: calc(var(--cn-weight-left) * 100%) !important;
	width: calc(var(--cn-weight-width) * 100%) !important;
}

/* Screen-reader-only text: the keyboard key map and the live region. Kept in
   the layout (not `display: none`) so assistive tech still reads it. */
.cn-dashboard-grid__sr-only {
	position: absolute;
	width: 1px;
	height: 1px;
	padding: 0;
	margin: -1px;
	overflow: hidden;
	clip-path: inset(50%);
	white-space: nowrap;
	border: 0;
}

/* Grid items become tab stops in edit mode — give them a visible focus ring
   that satisfies WCAG 2.1 SC 2.4.7 without relying on the widget's own
   styling. `outline-offset` keeps the ring outside the rounded card. */
.grid-stack-item:focus-visible {
	outline: 2px solid var(--color-primary-element, #0082c9);
	outline-offset: 2px;
	border-radius: var(--cn-surface-radius, var(--border-radius-container-large, 16px));
}

/* A stretched `sameHeight` card keeps its content at the top, as the boards
   draw a row of cards, not centred in the extra height. `.grid-stack-item`
   outranks the dashboard page's centring of a fitted card, which is as
   strong and loads later (DqProcesanalyse stat tiles).
   @spec openspec/specs/dashboard-grid/spec.md#requirement-a-stretched-fitted-card-keeps-its-content-at-the-top */
.cn-dashboard-grid__item--same-height.grid-stack-item > :deep(.grid-stack-item-content > * > .cn-widget-wrapper__content) {
	justify-content: flex-start;
}

/* A size-to-content cell (`sizeToContent`) is measured by GridStack from the
   content's first child, and a widget wrapper there filled the cell
   (`height: 100%`), so the measure returned the cell's own height and the
   cell never shrank: "Waiting for me" stayed a tall card around one row. In
   such a cell the child takes its own height. A cell without the key keeps
   the filling child. */
.cn-dashboard-grid__item--fit > :deep(.grid-stack-item-content > *) {
	height: auto;
}

:deep(.grid-stack-item-content) {
	background: var(--color-main-background);
	border: none;
	box-shadow: none;
	overflow: hidden;
}

:deep(.grid-stack-item-content:has(.cn-widget-wrapper--borderless)) {
	background: transparent;
}

:deep(.grid-stack-placeholder > .placeholder-content) {
	background: var(--color-primary-element-light);
	border: 2px dashed var(--color-primary-element);
	border-radius: var(--border-radius-large);
}
</style>
