<!--
  CnWidgetGrid — per-slot CSS grid renderer for v2 manifest pages.

  Receives a flat array of widget entries for a single slot and renders
  them in a CSS grid. The number of columns is determined by `slotName`
  per the ADR-036 Decision 2 convention:

    body, footer, header-actions, modal, tab:*, section:* → 12 columns
    sidebar                                               → 1 column

  Widget key resolution: built-in registry first, then cnRegistry inject.
  Unknown widget keys are skipped with a console.warn.
  gridWidth values exceeding gridColumns are clamped with a console.warn.

  Spec: REQ-MVR-004 (manifest-v2-renderer) — per-slot grid renderer

  @prop {Array} widgets   Array of widget entry objects from the v2 manifest page.
  @prop {string} slotName The slot key (e.g. "body", "sidebar", "tab:general").
  @prop {object} registry The consumer registry from CnAppRoot (passed as prop
                          for standalone use; normally injected via cnRegistry).
-->
<template>
	<!-- Editable body slot: a GridStack drag/resize grid (ADR-041 edit mode). -->
	<div
		v-if="editableBody"
		ref="gridContainer"
		class="cn-widget-grid cn-widget-grid--editing"
		:data-slot="slotName">
		<div class="grid-stack">
			<div
				v-for="(widget, index) in resolvedWidgets"
				:key="gsId(widget, index)"
				class="grid-stack-item"
				:gs-id="gsId(widget, index)"
				:gs-x="widget.gridX"
				:gs-y="widget.gridY"
				:gs-w="widget.gridWidth"
				:gs-h="widget.gridHeight">
				<div class="grid-stack-item-content">
					<component
						:is="widget.component"
						v-bind="widget.props"
						@selectObject="onSelectObject" />
				</div>
			</div>
		</div>
	</div>
	<!-- Default read-only CSS grid. -->
	<div
		v-else
		class="cn-widget-grid cn-grid"
		:class="{ 'cn-grid--responsive': isResponsive }"
		:style="gridVars"
		:data-slot="slotName">
		<template v-for="(widget, index) in resolvedWidgets" :key="`${widget.widgetKey}-${index}`">
			<div
				class="cn-grid__item"
				:class="{ 'cn-grid__item--row': hasGridRow(widget) }"
				:style="cnGridCellStyle(widget, gridColumns)">
				<CnWidgetWrapper
					v-if="widget.card"
					:title="widget.props.title || ''"
					:showTitle="widget.props.showTitle === true && !!widget.props.title"
					:showActions="false"
					flush>
					<component
						:is="widget.component"
						v-bind="widget.props"
						@selectObject="onSelectObject" />
				</CnWidgetWrapper>
				<component
					:is="widget.component"
					v-else
					v-bind="widget.props"
					@selectObject="onSelectObject" />
			</div>
		</template>
	</div>
</template>

<script>
import CnWidgetWrapper from '../CnWidgetWrapper/CnWidgetWrapper.vue'
import CnUnknownWidget from './CnUnknownWidget.vue'
import { pickDeclaredProps } from '../../utils/declaredProps.js'
import { reportDiagnosticOnce } from '../../utils/diagnostics.js'
import { fillConfigTokens } from '../../utils/fillConfigTokens.js'
import { cnGridCellStyle, hasGridRow } from '../../utils/grid.js'
import { initGridStack, readGridGeometry } from '../../utils/gridStack.js'
import { resolveSlotColumns } from '../../utils/resolveSlotColumns.js'
import { evaluateVisibleWhenLocal, isLocallyDecidableVisibleWhen } from '../../utils/visibleWhen.js'
import { canonicalWidgetType } from '../../utils/widgetTypeAliases.js'
import { BUILT_IN_WIDGETS } from './builtInWidgets.js'
import { dashboardWidgetRegistry, getWidgetTypeEntry } from './dashboardWidgetRegistry.js'

/**
 * Whether a tabs widget hosts this entry (`hostedBy` names it).
 *
 * @param {object} widget A widget entry
 * @return {boolean} True for a hosted entry
 */
function isHosted(widget) {
	return Boolean(widget && typeof widget.hostedBy === 'string' && widget.hostedBy !== '')
}

// Per-slot column counts and slot→columns resolution now live in
// src/utils/resolveSlotColumns.js (shared with validateManifest so the grid
// bound the validator enforces matches what this component renders).

/**
 * The keys of a widget entry's `props.content` that its renderer declares as
 * props, so a converted typed widget gets them bound as the typed host does.
 *
 * @param {object|((...args: unknown[]) => unknown)} component The widget's renderer.
 * @param {object|undefined} props The entry's `props`.
 * @param {string} key The widget key, for the warning.
 * @return {object} The declared content bindings, `{}` without a content object.
 */
function contentProps(component, props, key) {
	const content = props && props.content
	if (!content || typeof content !== 'object' || Array.isArray(content)) {
		return {}
	}
	return pickDeclaredProps(component, content, key)
}

export default {
	name: 'CnWidgetGrid',

	components: { CnWidgetWrapper },

	inject: {
		cnRegistry: { default: () => ({}) },
		/**
		 * Per-page slot→columns override map, published by `CnPageRenderer`
		 * from `page.config.slotColumns`. Merged UNDER the `columns` prop in
		 * column resolution. `null` when the page declares no override.
		 */
		cnSlotColumns: { default: null },
		/**
		 * The app config (`@config.<key>` source), published by the page or
		 * app root; a ref or a plain object. `null` outside an app shell.
		 */
		cnAppConfig: { default: null },
		/**
		 * Object context for a `type:"detail"` page, published by
		 * `CnPageRenderer` (reactive holder `{ value: { objectData, schema,
		 * objectType, objectId, register, store } | null }`). Merged UNDER
		 * each widget's own `props` so detail widgets (`data`, `metadata`,
		 * `file-manager`, …) receive the loaded object without the manifest
		 * having to author per-widget props. `null` outside a detail page.
		 */
		cnDetailObjectContext: { default: null },
		/**
		 * The host the page renders under: `nextcloud` (default, authenticated)
		 * or `public` (an anonymous visitor at a public origin). Published by
		 * the host app; the `host` prop wins.
		 */
		cnHost: { default: 'nextcloud' },
		/**
		 * Page-context rows a detail page publishes (`{ value: object|null }`),
		 * read by a widget's `visibleWhen` as `@context.<name>`.
		 */
		cnDetailVisibilityRows: { default: null },
	},

	props: {
		/**
		 * Widget entries for this slot from the v2 manifest page.
		 * Each entry: `{ widgetKey, slot, gridX, gridY, gridWidth, gridHeight, props? }`.
		 *
		 * @type {Array<object>}
		 */
		widgets: {
			type: Array,
			default: () => [],
		},

		/**
		 * The slot name this grid is rendering for (e.g. "body", "sidebar", "tab:general").
		 *
		 * @type {string}
		 */
		slotName: {
			type: String,
			required: true,
		},

		/**
		 * Consumer registry override. When provided, overrides the injected
		 * cnRegistry. Used for standalone testing.
		 *
		 * @type {object|null}
		 */
		registry: {
			type: Object,
			default: null,
		},

		/**
		 * The host this grid renders under: `nextcloud` or `public`. Empty falls
		 * back to the injected `cnHost`. Under `public` only a catalog entry
		 * registered `public: true` mounts; any other key, known or not, renders
		 * the inert placeholder and its component code never runs.
		 *
		 * @type {''|'nextcloud'|'public'}
		 */
		host: {
			type: String,
			default: '',
			validator: (v) => ['', 'nextcloud', 'public'].includes(v),
		},

		/**
		 * Explicit column-count override for this slot. When `null` (default),
		 * columns resolve from the injected per-page `slotColumns` map and then
		 * the library default for the slot — preserving the fixed ADR-036
		 * Decision 2 behaviour (body=12, sidebar=1). Set a number to force a
		 * specific column count.
		 *
		 * @type {number|null}
		 */
		columns: {
			type: Number,
			default: null,
		},

		/**
		 * When `true`, the `body` slot renders a GridStack drag/resize grid
		 * (ADR-041 in-app edit mode) instead of the read-only CSS grid; geometry
		 * changes are written back to the widget entries and emitted via
		 * `@layout-change`. Other slots are unaffected. Default `false` keeps the
		 * existing read-only rendering for every consumer.
		 *
		 * @type {boolean}
		 */
		editable: {
			type: Boolean,
			default: false,
		},
	},

	emits: ['layout-change', 'select-object'],

	data() {
		return {
			grid: null,
		}
	},

	computed: {
		/** The app config as a plain object (the injected value may be a ref). */
		appConfigValues() {
			const raw = this.cnAppConfig && typeof this.cnAppConfig === 'object' && 'value' in this.cnAppConfig
				? this.cnAppConfig.value
				: this.cnAppConfig
			return raw && typeof raw === 'object' ? raw : {}
		},

		/** Whether this grid should render the editable GridStack body. */
		editableBody() {
			return this.editable && this.slotName === 'body'
		},

		gridColumns() {
			// Three-layer resolution: `columns` prop → injected per-page
			// slotColumns → the library default for the slot (getGridColumns
			// is preserved as the default tier inside resolveSlotColumns).
			return resolveSlotColumns(this.slotName, this.cnSlotColumns, this.columns)
		},

		effectiveRegistry() {
			return this.registry ?? this.cnRegistry ?? {}
		},

		/**
		 * Resolved detail-page object context (or `{}`). Read from the
		 * reactive holder published by `CnPageRenderer`; the `.value`
		 * indirection lets the grid re-render once the async object load
		 * resolves. Only the well-known object keys are forwarded to
		 * widgets — see `resolvedWidgets`.
		 *
		 * @return {object}
		 */
		detailContextProps() {
			const ctx = this.cnDetailObjectContext?.value
			if (!ctx || typeof ctx !== 'object') {
				return {}
			}
			const out = {}
			for (const key of ['objectData', 'schema', 'objectType', 'objectId', 'register', 'store']) {
				if (ctx[key] !== undefined) {
					out[key] = ctx[key]
				}
			}
			return out
		},

		/**
		 * CSS custom properties driving the shared `.cn-grid` engine — the
		 * desktop column count for this slot. Responsive collapse (12 → 6 →
		 * 1) lives in `grid.css`.
		 *
		 * @return {object}
		 */
		gridVars() {
			return { '--cn-grid-cols': this.gridColumns }
		},

		/**
		 * Whether this slot's grid collapses responsively. Multi-column
		 * slots (body/footer/tab/section) do; the single-column sidebar
		 * slot stays put.
		 *
		 * @return {boolean}
		 */
		isResponsive() {
			return this.gridColumns > 1
		},

		/**
		 * Whether this grid renders for a public host (anonymous visitors).
		 *
		 * @return {boolean}
		 */
		isPublicHost() {
			return (this.host || this.cnHost) === 'public'
		},

		/**
		 * This slot's entries as the widget defs a `tabs` widget looks its tabs
		 * up in: `{ id, type, ...props }`, the shape the entries were converted
		 * from, with the entry-level fields (`visibleWhen`, `roles`, ...) kept.
		 *
		 * @return {object[]} The defs, one per entry that has an id.
		 */
		hostableDefs() {
			return (this.widgets || [])
				.filter((widget) => widget && typeof widget === 'object' && widget.id !== undefined && widget.id !== null)
				.map((widget) => {
					const { widgetKey, slot, gridX, gridY, gridWidth, gridHeight, props, hostedBy, ...entryLevel } = widget
					return { ...entryLevel, ...(props || {}), id: widget.id, type: widgetKey }
				})
		},

		resolvedWidgets() {
			const columns = this.gridColumns
			const result = []

			for (const widget of this.widgets) {
				// A widget a `tabs` widget hosts (`hostedBy`) is drawn inside its
				// tab, not as a cell of its own.
				if (isHosted(widget)) {
					continue
				}
				// The read-only grid hides an entry whose own `visibleWhen` does not
				// hold. The editable body keeps every entry: its geometry write-back
				// pairs resolved widgets with `widgets` by index.
				if (!this.editableBody && !this.entryVisible(widget)) {
					continue
				}
				const key = widget.widgetKey

				// Resolve component: consumer registry first (overrides built-ins),
				// then fall back to built-in registry.
				// Per spec REQ-MVR-005: "Custom widget overrides built-in"
				let component = null
				const canonical = canonicalWidgetType(key)

				if (this.isPublicHost) {
					// ONE decision, which is also the lookup: under the public host a
					// component can only come from a catalog entry that says
					// `public: true`. The consumer registry and the built-ins are not
					// consulted at all, so there is no second condition to disagree
					// with this one and nothing to flip without the page changing.
					const entry = getWidgetTypeEntry(key) || getWidgetTypeEntry(canonical)
					component = entry && entry.public === true ? (entry.renderer ?? null) : null
				} else {
					if (this.effectiveRegistry[key]) {
						const entry = this.effectiveRegistry[key]
						component = entry.component ?? entry
					}

					// `table` and `object-table` (and `map` / `map-viewer`) are the
					// same component registered under two names in two registries.
					// Canonicalising here means either spelling resolves, whichever
					// registry happens to hold it — see utils/widgetTypeAliases.js.

					if (!component) {
						component = BUILT_IN_WIDGETS[key] ?? BUILT_IN_WIDGETS[canonical] ?? null
					}

					if (!component) {
						// Dashboard widget catalog (cn-widget-library): the 21 migrated
						// widgets self-register here. Resolved after cnRegistry + built-ins
						// so a consumer override still wins.
						const entry = getWidgetTypeEntry(key) || getWidgetTypeEntry(canonical)
						component = (entry && entry.renderer) ?? null
					}
				}

				if (!component) {
					// An EMPTY catalog is a different failure from an unknown key, and
					// the fix is different, so say which one this is. It means nothing
					// ever imported the module that populates the catalog — most often
					// because a consumer deep-imported a widget's own module
					// (`.../components/CnMapWidget/index.js`) expecting it to register
					// its type. Those modules export the component only; the type
					// registrations all live in `CnWidgetGrid/registerDashboardWidgets.js`,
					// which the package root and the `components` barrel both import.
					// Before this was consolidated, two of them self-registered as well,
					// so a deep import happened to work by accident.
					const catalogEmpty = Object.keys(dashboardWidgetRegistry).length === 0
					// eslint-disable-next-line no-console
					console.warn(this.isPublicHost
						? `[CnWidgetGrid] widgetKey "${key}" in slot "${this.slotName}" is not a public widget `
						+ '(unknown, or registered without `public: true`); rendering an inert placeholder.'
						: catalogEmpty
							? `[CnWidgetGrid] The dashboard widget catalog is EMPTY, so widgetKey "${key}" `
							+ `in slot "${this.slotName}" cannot resolve — this is not a bad key. `
							+ 'Import the package root (`@conduction/nextcloud-vue`) or, if you '
							+ 'cherry-pick modules, `components/CnWidgetGrid/registerDashboardWidgets.js`. '
							+ 'Importing a widget\'s own module gives you the component but registers no type.'
							: `[CnWidgetGrid] Unknown widgetKey "${key}" in slot "${this.slotName}". `
								+ 'Register it in the built-in registry or pass it via the CnAppRoot registry prop.')
					reportDiagnosticOnce(`unknown-component|widget|${key}`, { kind: 'unknown-component', name: String(key), where: 'widget' })
					// Render a visible, designed placeholder instead of silently
					// skipping — a page whose widgets ALL fail to resolve must not
					// leave a blank pane (2026-07-06 audit: petstore dashboard).
					result.push({
						id: widget.id ?? `unknown-${key}-${result.length}`,
						entry: widget,
						widgetKey: key,
						component: CnUnknownWidget,
						props: { widgetKey: key },
						gridX: widget.gridX,
						gridY: widget.gridY,
						gridWidth: typeof widget.gridWidth === 'number' ? widget.gridWidth : columns,
						gridHeight: widget.gridHeight,
					})
					continue
				}

				// Clamp gridWidth
				let gridWidth = typeof widget.gridWidth === 'number' ? widget.gridWidth : 1
				if (gridWidth > columns) {
					// eslint-disable-next-line no-console
					console.warn(`[CnWidgetGrid] Widget "${key}" in slot "${this.slotName}" has gridWidth ${gridWidth} `
						+ `which exceeds the slot's gridColumns (${columns}). Clamping to ${columns}.`)
					gridWidth = columns
				}

				// Forward the widget's top-level `dataSource` (v2 unified
				// widget shape — sibling of `props`/`slot`/`gridX`) as a
				// `dataSource` prop so data-bound widgets (CnStatsBlockWidget,
				// CnChartWidget, …) receive it without the manifest having to
				// nest it inside `props`. A `props.dataSource` (the app-side
				// workaround) still wins on collision, because per-widget
				// `props` are spread LAST.
				const dataSourceProp = (widget.dataSource !== undefined && widget.dataSource !== null)
					? { dataSource: fillConfigTokens(widget.dataSource, this.appConfigValues) }
					: {}

				const filledProps = fillConfigTokens(widget.props ?? {}, this.appConfigValues)
				// A `tabs` widget resolves the widgets its tabs name from the
				// entries of this slot.
				const hostProps = canonical === 'tabs' ? { availableWidgets: this.hostableDefs } : {}

				result.push({
					id: widget.id,
					entry: widget,
					widgetKey: key,
					component,
					// A catalog card widget (stat, gauge, delta, stats-block) draws its
					// frame through CnWidgetWrapper, as the typed dashboard form does.
					card: this.isCardEntry(key, canonical, component),
					// Detail-page object context first, then the top-level
					// `dataSource` (v2 unified widget shape), then the
					// entry-level `title` / `documentationUrl` so the widget
					// chrome (CnWidgetWrapper) can render them, then the
					// manifest's per-widget `props` last so explicit props win.
					props: {
						...this.detailContextProps,
						...hostProps,
						...dataSourceProp,
						...(widget.title ? { title: widget.title } : {}),
						...(widget.documentationUrl ? { documentationUrl: widget.documentationUrl } : {}),
						// Maker code: the entry's top-level `code` block and its id.
						...(key === 'code-frame' && widget.code ? { code: widget.code, widgetId: String(widget.id || '') } : {}),
						// A typed widget's `content` reaches its renderer as `content` and,
						// for the keys the renderer declares, as props of their own, the
						// way CnDashboardPage binds it; a converted entry keeps it in
						// `props.content`, so it gets the same binding here.
						...contentProps(component, filledProps, key),
						...filledProps,
					},
					gridX: typeof widget.gridX === 'number' ? widget.gridX : 0,
					gridY: typeof widget.gridY === 'number' ? widget.gridY : 0,
					gridWidth,
					gridHeight: typeof widget.gridHeight === 'number' ? widget.gridHeight : 1,
				})
			}

			return result
		},
	},

	watch: {
		editableBody(active) {
			if (active) {
				this.$nextTick(() => this.initGrid())
			} else {
				this.destroyGrid()
			}
		},
	},

	mounted() {
		if (this.editableBody) {
			this.initGrid()
		}
	},

	beforeUnmount() {
		this.destroyGrid()
	},

	methods: {
		/**
		 * Whether a resolved entry is a catalog card widget rendered by its own
		 * catalog renderer (a consumer override draws its own chrome).
		 *
		 * @param {string} key The widgetKey as written.
		 * @param {string} canonical The canonical widget type.
		 * @param {object|null} component The resolved component.
		 * @return {boolean} True when the grid wraps it in a card frame.
		 */
		isCardEntry(key, canonical, component) {
			const entry = getWidgetTypeEntry(key) || getWidgetTypeEntry(canonical)
			return Boolean(entry && entry.card === true && component && component === entry.renderer)
		},

		/**
		 * Pass a related widget's object click up; the page opens the object.
		 *
		 * @param {object} raw The clicked object.
		 * @return {void}
		 */
		onSelectObject(raw) {
			/**
			 * @event select-object An object row in a related widget of this grid was clicked. Payload is the raw object.
			 * @type {object}
			 */
			this.$emit('select-object', raw)
		},

		/**
		 * Whether a widget entry's top-level `visibleWhen` holds against the
		 * detail record (plus `@context` rows). Only locally decidable
		 * conditions gate here; an `endpoint` / `source` condition is left to
		 * the widget itself, as before. On a detail page an entry with a
		 * condition stays hidden until the record has loaded.
		 *
		 * @param {object} widget The manifest widget entry.
		 * @return {boolean}
		 */
		entryVisible(widget) {
			const cond = widget ? widget.visibleWhen : null
			if (cond === null || cond === undefined || !isLocallyDecidableVisibleWhen(cond)) {
				return true
			}
			const holder = this.cnDetailObjectContext
			const record = holder ? holder.value?.objectData : undefined
			if (holder && (record === null || record === undefined)) {
				return false
			}
			const rows = this.cnDetailVisibilityRows ? this.cnDetailVisibilityRows.value : null
			return evaluateVisibleWhenLocal(cond, { ...(record || {}), '@context': rows || {} })
		},

		// Expose the shared grid helpers to the template.
		cnGridCellStyle,
		hasGridRow,
		/**
		 * Stable GridStack id for a widget entry (its id, else its index).
		 *
		 * @param {object} widget The resolved widget entry.
		 * @param {number} index The entry's position in the slot.
		 */
		gsId(widget, index) {
			return widget.id !== null && widget.id !== undefined ? widget.id : `idx-${index}`
		},

		/** Initialise the GridStack engine on the editable body container. */
		initGrid() {
			const container = this.$refs.gridContainer
			if (!container) {
				return
			}
			const el = container.querySelector('.grid-stack')
			if (!el) {
				return
			}
			this.grid = initGridStack(el, { columns: this.gridColumns, editable: true })
			this.grid.on('change', (_event, items) => this.handleGridChange(items))
		},

		/** Tear down the GridStack engine. */
		destroyGrid() {
			if (this.grid) {
				this.grid.destroy(false)
				this.grid = null
			}
		},

		/**
		 * Write GridStack geometry back into the widget entries (matched by id,
		 * index fallback), clamped within the resolved column bound, and emit the
		 * updated list. Mutating the entries keeps the working manifest in sync.
		 *
		 * @param {Array} items The changed items from GridStack.
		 */
		handleGridChange(items) {
			const geom = readGridGeometry(items)
			const cols = this.gridColumns
			this.resolvedWidgets.forEach((resolved, index) => {
				const key = String(this.gsId(resolved, index))
				const g = geom.get(key)
				const target = resolved.entry || this.widgets[index]
				if (!g || !target) {
					return
				}
				const width = Math.min(g.gridWidth, cols)
				const x = Math.min(g.gridX, Math.max(0, cols - width))
				target.gridX = x
				target.gridY = g.gridY
				target.gridWidth = width
				target.gridHeight = g.gridHeight
			})
			/**
			 * @event layout-change Emitted after a drag/resize with the updated widget entries.
			 * @type {Array}
			 */
			this.$emit('layout-change', this.widgets)
		},
	},
}
</script>

<style>
.cn-widget-grid {
	width: 100%;
}

.cn-widget-grid--editing {
	min-height: 120px;
}

.cn-widget-grid--editing .grid-stack {
	background: transparent;
}

.cn-widget-grid--editing .grid-stack-item-content {
	overflow: hidden;
	background: var(--color-main-background);
}

.cn-widget-grid--editing .grid-stack-placeholder > .placeholder-content {
	background: var(--color-primary-element-light);
	border: 2px dashed var(--color-primary-element);
	border-radius: var(--border-radius-large);
}
</style>
