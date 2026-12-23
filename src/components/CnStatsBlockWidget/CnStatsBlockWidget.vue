<!--
  CnStatsBlockWidget — Manifest-driven stats block.

  Thin wrapper around CnStatsBlock that pulls its count from a
  `dataSource` block on a dashboard widget definition. The
  dispatcher in CnDashboardPage mounts this when
  `widgetDef.type === 'stats-block'`.

  ADR-049 enrichment: an optional `entries[]` renders N related KPIs in one
  card, each entry self-fetching its own token-resolved count over the same
  REST /value aggregation. Exactly one of `dataSource` / `entries` must be
  provided; the single-`dataSource` path is unchanged.

  Static usage (no data fetching) is intentionally NOT supported —
  use CnStatsBlock directly when you already have a count number.
-->
<template>
	<div
		class="cn-stats-block-widget"
		:class="[iconClass, { 'cn-stats-block-widget--multi': hasEntries && !isRows && !isGrid, 'cn-stats-block-widget--rows': isRows, 'cn-stats-block-widget--grid': isGrid, 'cn-stats-block-widget--tiles-box': isGrid && tiles === 'box' }]">
		<!-- Grid layout: the `stats` (each a stat tile's content, so every
		     source kind a stat takes: ratio, elapsed, computed...) in `columns`
		     columns, inside this one card (the board's "Je week tot nu toe"
		     card). The card's title is the widget wrapper's, as on every other
		     card (`showTitle: true` on the widget): a heading drawn here took
		     the page's h2 size under a theme. -->
		<!-- Gallery miniature: the sample title and number, no request. -->
		<CnStatsBlock
			v-if="preview"
			:title="previewContent.title || ''"
			:count="previewCount"
			:countLabel="previewProps.countLabel || ''"
			:variant="previewProps.variant || 'default'"
			:showZeroCount="true"
			:horizontal="horizontal"
			:vertical="vertical"
			:layout="layout"
			:filled="filled"
			data-testid="cn-stats-block-preview" />
		<template v-else-if="isGrid">
			<div
				class="cn-stats-block-widget__grid"
				:style="{ '--cn-stats-block-columns': gridColumns }"
				data-testid="cn-stats-block-grid">
				<CnStatWidget
					v-for="(stat, index) in stats"
					:key="stat.id || index"
					class="cn-stats-block-widget__grid-stat"
					:content="stat"
					data-testid="cn-stats-block-grid-stat" />
			</div>
		</template>
		<!-- Rows layout: a title and one label-left, number-right row per entry
		     (the board's "Mijn Zuiddrecht nu" card). -->
		<template v-else-if="isRows">
			<h2 v-if="title" class="cn-stats-block-widget__rows-title" data-testid="cn-stats-block-rows-title">
				{{ tl(title) }}
			</h2>
			<dl class="cn-stats-block-widget__rows" data-testid="cn-stats-block-rows">
				<div
					v-for="view in rowViews"
					:key="view.key"
					class="cn-stats-block-widget__row"
					data-testid="cn-stats-block-row">
					<dt class="cn-stats-block-widget__row-label">
						<a
							v-if="view.href"
							:href="view.href"
							data-testid="cn-stats-block-row-link"
							@click="onRowClick($event, view.route)">{{ view.label }}</a>
						<template v-else>
							{{ view.label }}
						</template>
					</dt>
					<dd
						class="cn-stats-block-widget__row-value"
						:class="'cn-stats-block-widget__row-value--' + view.variant"
						data-testid="cn-stats-block-row-value">
						{{ view.display }}
					</dd>
				</div>
			</dl>
		</template>

		<!-- Multi-entry mode: one KPI per entry, all inside this widget card.
		     An entry with hideWhenZero whose resolved count is 0 is omitted. -->
		<template v-else-if="hasEntries">
			<CnStatsBlock
				v-for="view in entryViews"
				:key="view.key"
				:title="view.entry.title || ''"
				:count="view.count"
				:countLabel="view.entry.countLabel || ''"
				:loading="view.loading"
				:variant="view.entry.variant || 'default'"
				:showZeroCount="showZeroCount"
				:horizontal="horizontal"
				:vertical="vertical"
				:layout="layout"
				:filled="filled"
				:clickable="!!view.route"
				:route="view.route || null">
				<!-- An entry with a `format` (or `currency` / `currencyField`)
				     shows its value formatted, money in its own currency. -->
				<template v-if="view.formatted !== null" #value>
					{{ view.formatted }}
				</template>
			</CnStatsBlock>
		</template>

		<!-- Single-source mode (pre-existing interface, unchanged). -->
		<CnStatsBlock
			v-else
			:title="title"
			:count="resolvedCount"
			:countLabel="countLabel"
			:loading="loading"
			:variant="variant"
			:showZeroCount="showZeroCount"
			:horizontal="horizontal"
			:vertical="vertical"
			:layout="layout"
			:filled="filled"
			:clickable="!!route"
			:route="route">
			<template v-if="formattedSingle !== null" #value>
				{{ formattedSingle }}
			</template>
		</CnStatsBlock>
	</div>
</template>

<script>
import { subscribe, unsubscribe } from '@nextcloud/event-bus'
import { followObjectChanges } from '../../utils/objectSignals.js'
import CnStatsBlock from '../CnStatsBlock/CnStatsBlock.vue'
import CnStatWidget from '../CnStatWidget/CnStatWidget.vue'
import { useDataSource } from '../../composables/useDataSource.js'
import { fetchSharedResponse, getByPath, resolveEndpointRequest } from '../../composables/useEndpointSource.js'
import widgetData from '../../mixins/widgetData.js'
import { widgetLoaded } from '../../mixins/widgetLoaded.js'
import { getAggregation } from '../../utils/batchedAggregation.js'
import { batchedListCount } from '../../utils/batchedListCount.js'
import { aggFilterParam, countBatchFilter } from '../../utils/fetchAggregate.js'
import { formatMetricValue, normalizeMetricFormat, unwrapAppConfig } from '../../utils/formatMetric.js'
import { followLinkClick, resolveHref } from '../../utils/linkNavigation.js'
import { dropOptionalUnresolved, hasUnresolvedTokens, resolveFilterTokens } from '../../utils/resolveFilterTokens.js'
import { sampleNumber } from '../../utils/sampleNumber.js'

// The canonical KPI scale (`--cn-kpi-*`) lives in one stylesheet. Imported
// here as well as from css/index.css so the tokens resolve even when the
// consuming app pulls in components individually.
import '../../css/kpi-card.css'

/**
 * Event-bus channel the PAGE-level Refresh action broadcasts on
 * (CnDashboardPage / CnDetailPage pass it to their CnActionsMenu).
 */
const PAGE_REFRESH_BUS_CHANNEL = 'cn:page:refresh'

/**
 * CnStatsBlockWidget — Stats-block dashboard widget.
 *
 * Reads a `dataSource` block (manifest shorthand or raw GraphQL)
 * and forwards the resolved count to CnStatsBlock. Loading state
 * propagates through; resolution errors fall back to count = 0
 * with an empty-state label so the dashboard doesn't blank.
 *
 * Multi-entry mode (ADR-049 / list-widget-enrichment): an `entries[]`
 * array renders N KPIs in one card. Each entry carries the same source
 * contract as a `type:"stat"` widget (`register`, `schema`, `metric`,
 * `field`, token-resolved `filter`) plus per-entry presentation
 * (`title`, `variant`, `countLabel`), an optional `route` deep link, and
 * `hideWhenZero` (the entry is omitted when its resolved count is 0).
 *
 * An entry formats its value with `format` (a style name such as
 * `"currency"`, or `{ style, currency, currencyField, decimals, prefix,
 * suffix }`), as a `type:"stat"` widget's `content.format` does. A money
 * value takes the currency from `currencyField` (a field of the detail
 * page's object, e.g. a contract's own `currency`), then `currency` (a code
 * or `@config.currency`), then the app's reporting currency, then EUR, and
 * is formatted in the user's locale. `currency` / `currencyField` may sit on
 * the entry itself and imply `format: "currency"`.
 * Exactly one of `dataSource` / `entries` must be provided — when
 * `entries` is absent, the single-`dataSource` path renders exactly as
 * before.
 *
 * Manifest example (decidesk dashboard):
 * ```json
 * {
 *   "id": "minutes-in-review",
 *   "type": "stats-block",
 *   "title": "Notulen ter goedkeuring",
 *   "iconClass": "icon-file",
 *   "props": { "countLabel": "notulen", "variant": "warning" },
 *   "dataSource": {
 *     "register": "decidesk",
 *     "schema": "minutes",
 *     "filter": { "lifecycle": "review" },
 *     "aggregate": "count"
 *   }
 * }
 * ```
 *
 * Multi-entry example (a grouped retention card):
 * ```json
 * {
 *   "widgetKey": "stats-block",
 *   "props": {
 *     "entries": [
 *       { "title": "Expiring soon", "register": "docudesk", "schema": "document",
 *         "filter": { "retention": { "lt": "@today+30d" } }, "variant": "warning",
 *         "route": { "name": "documents" }, "hideWhenZero": true },
 *       { "title": "Archived", "register": "docudesk", "schema": "document",
 *         "filter": { "status": "archived" } }
 *     ]
 *   }
 * }
 * ```
 */
export default {
	name: 'CnStatsBlockWidget',

	components: { CnStatsBlock, CnStatWidget },

	mixins: [widgetLoaded, widgetData],

	inject: {
		/**
		 * Detail-page object context provided by CnDetailPage — enables
		 * `@objectId` / `@object.<field>` tokens in an entry's `filter`.
		 * Null on dashboards.
		 */
		cnObjectContext: { default: null },
		/**
		 * Page-level workspace context (reactive `ref({})`) provided by
		 * CnDashboardPage — enables `@workspace.<key>` tokens in an entry's
		 * `filter`. Null on pages that don't provide it.
		 */
		cnWorkspaceContext: { default: null },
		/**
		 * Page-level app config provided by the page — the reporting
		 * currency (`currency`) and `@config.<key>` tokens in `format`.
		 */
		cnAppConfig: { default: () => ({}) },
		/** The host's label lookup (CnAppRoot provides it); identity without one. */
		cnTranslate: { default: () => (key) => key },
	},

	props: {
		/**
		 * The widget's stored content. Only read in `preview`: `title`,
		 * `props.countLabel`, `props.variant` and `sampleValue`.
		 *
		 * @type {{title?: string, props?: object, sampleValue?: number}|null}
		 */
		content: {
			type: Object,
			default: null,
		},

		/**
		 * The widget is a miniature in a widget picker: it draws
		 * `content.sampleValue` under `content.title` and sends no request.
		 */
		preview: {
			type: Boolean,
			default: false,
		},

		/**
		 * Manifest dataSource block. See `useDataSource`. Exactly one of
		 * `dataSource` / `entries` must be provided — a stats-block widget
		 * without any source has no count to render (flagged with a console
		 * error at mount).
		 *
		 * @type {{
		 *   register?: string,
		 *   schema?: string,
		 *   filter?: object,
		 *   aggregate?: 'count',
		 *   graphql?: { query: string, variables?: object, selectors: object }
		 * }}
		 */
		dataSource: {
			type: Object,
			default: null,
		},

		/**
		 * Multi-entry declarative sources (ADR-049). Each entry renders one
		 * KPI within this widget's card and self-fetches its own count over
		 * the REST /value aggregation: `{ title, register, schema, metric,
		 * field, filter, route, variant, countLabel, hideWhenZero }`. Filter
		 * values use the shared @-token grammar (`@today`, `@me`,
		 * `@workspace.*`, `?`-optional clauses). An entry with `hideWhenZero`
		 * is omitted when its resolved count is 0. Mutually exclusive with
		 * `dataSource`; defaults to empty (single-source mode).
		 *
		 * @type {Array<object>}
		 */
		entries: {
			type: Array,
			default: () => [],
		},

		/**
		 * The tiles of the grid layout (`layout: "grid"`): each is a stat
		 * tile's `content` (`label`, `caption`, `format`, `source` with any
		 * kind a `type: "stat"` widget takes: aggregate, `ratio`, `elapsed`,
		 * `computed`, `weighted`, `endpoint`). They share this one card; its
		 * title is the widget wrapper's (`showTitle: true` on the widget).
		 * Used instead of `dataSource` / `entries`.
		 *
		 * @type {Array<object>}
		 * @spec openspec/specs/stats-block-grid/spec.md#requirement-a-stats-block-can-hold-stat-tiles-in-a-grid
		 */
		stats: {
			type: Array,
			default: () => [],
		},

		/**
		 * Columns of the grid layout (1 to 4, default 2).
		 *
		 * @spec openspec/specs/stats-block-grid/spec.md#requirement-a-stats-block-can-hold-stat-tiles-in-a-grid
		 */
		columns: {
			type: Number,
			default: 2,
		},

		/**
		 * How the grid layout draws its tiles: `'box'` gives each tile a
		 * surface of its own (a grey ground, 10px radius, 14px 16px padding),
		 * as board DcRapportages draws its efficiency figures. Empty (the
		 * default) keeps the tiles as parts of the one card, without a box
		 * (board PqMijnWerk "Je week tot nu toe").
		 *
		 * @type {'box'|null}
		 * @spec openspec/specs/stats-block-grid/spec.md#requirement-a-stats-block-grid-can-box-its-tiles
		 */
		tiles: {
			type: String,
			default: null,
		},

		/**
		 * How the single-source value is shown: a style name (`'currency'`,
		 * `'number'`, `'percent'`, `'decimal'`, `'duration-hours'`) or
		 * `{ style, currency, currencyField, decimals, prefix, suffix }`.
		 * Empty (the default) shows the plain localized count. Entries carry
		 * their own `format`.
		 *
		 * @type {string|object|null}
		 */
		format: {
			type: [String, Object],
			default: null,
		},

		/** Block title (manifest `widgetDef.title`). */
		title: {
			type: String,
			default: '',
		},

		/** Label displayed next to the count. */
		countLabel: {
			type: String,
			default: '',
		},

		/** Color variant: default | primary | success | warning | error. */
		variant: {
			type: String,
			default: 'default',
		},

		/** Whether to show 0 as a real count instead of the empty label. */
		showZeroCount: {
			type: Boolean,
			default: true,
		},

		/**
		 * Lay the icon left of the content. The canonical KPI card already
		 * does this, so the prop is redundant and kept only for existing
		 * callers.
		 *
		 * @deprecated since 2.25.0, the horizontal layout is the default.
		 */
		horizontal: {
			type: Boolean,
			default: false,
		},

		/** Stack the icon above a centred number instead of beside it. */
		vertical: {
			type: Boolean,
			default: false,
		},

		/**
		 * `stacked` gives every block the board look (see CnStatsBlock
		 * `layout`). `rows` draws the title and then one row per entry (or the
		 * single source): the label on the left, the number on the right, the
		 * label a link when the entry has a `route`. Empty (the default) keeps
		 * the KPI card.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps-3/spec.md#requirement-a-stats-block-can-take-the-stacked-board-look
		 */
		layout: {
			type: String,
			default: '',
		},

		/**
		 * Draw each tile's own grey box. Off by default — the widget is
		 * rendered inside a CnWidgetWrapper that already draws a card.
		 */
		filled: {
			type: Boolean,
			default: false,
		},

		/**
		 * Vue-router location to navigate to on click. When set, the
		 * inner CnStatsBlock renders as a `<router-link>`.
		 *
		 * @type {object|null}
		 */
		route: {
			type: Object,
			default: null,
		},

		/**
		 * Optional CSS class applied to the widget's outermost wrapping
		 * `<div>`. Designed for Nextcloud core icon classes (`icon-link`,
		 * `icon-mail`, `icon-history`, …) that ship with NC and render a
		 * 16×16 glyph via background-image. When empty (the default), the
		 * wrapper carries only the base `cn-stats-block-widget` class and
		 * is visually invisible.
		 *
		 * The wrapping element is a `<div>` with no layout styles of its
		 * own, so the rendered KPI tile keeps the same dimensions and
		 * spacing it had before this prop was added.
		 *
		 * MDI icon names (e.g. `'Database'`) are NOT supported here — that
		 * would require an async dynamic-import. Use `CnStatsBlock`
		 * directly when you need an MDI Vue component icon.
		 */
		iconClass: {
			type: String,
			default: '',
		},
	},

	setup(props) {
		// GraphQL count path is hidden from useDataSource when a plain
		// register+schema source is given — that case is served over REST
		// (fetchRest) against OpenRegister's /value aggregation, which is more
		// robust than the GraphQL count shorthand. Raw `graphql` still flows here.
		const dsForGraphql = () => {
			const ds = props.preview ? null : props.dataSource
			if (ds && ds.register && ds.schema && !ds.graphql) {
				return null
			}
			return ds
		}
		const { data, loading, error, refetch } = useDataSource(dsForGraphql)
		return { dsData: data, loading, error, dsRefetch: refetch }
	},

	data() {
		return {
			restCount: null,
			/** @type {Array<number|null>} Per-entry resolved counts (multi-entry mode; null = pending/failed). */
			entryCounts: [],
			/** @type {Array<boolean>} Per-entry fetch-in-flight flags (multi-entry mode). */
			entryFetching: [],
			/** Monotonic id used to discard a stale entries batch when `entries` changes mid-flight. */
			entriesRequestId: 0,
		}
	},

	computed: {
		/** The content a preview reads; empty outside one. */
		previewContent() {
			return (this.preview && this.content) || {}
		},

		/** The card's look keys in a preview's content. */
		previewProps() {
			return this.previewContent.props || {}
		},

		/** The sample number a preview draws. */
		previewCount() {
			return sampleNumber(this.previewContent.sampleValue) ?? 0
		},

		/**
		 * Whether the widget runs in multi-entry mode (`entries[]` supplied).
		 *
		 * @return {boolean}
		 */
		hasEntries() {
			return Array.isArray(this.entries) && this.entries.length > 0
		},

		/**
		 * Whether the widget draws label/number rows (`layout: "rows"`).
		 *
		 * @return {boolean}
		 */
		isRows() {
			return this.layout === 'rows'
		},

		/**
		 * Whether the widget draws its `stats` as tiles in a grid
		 * (`layout: "grid"` with at least one stat).
		 *
		 * @return {boolean}
		 * @spec openspec/specs/stats-block-grid/spec.md#requirement-a-stats-block-can-hold-stat-tiles-in-a-grid
		 */
		isGrid() {
			return this.layout === 'grid' && Array.isArray(this.stats) && this.stats.length > 0
		},

		/**
		 * The grid's column count, clamped to 1-4.
		 *
		 * @return {number}
		 * @spec openspec/specs/stats-block-grid/spec.md#requirement-a-stats-block-can-hold-stat-tiles-in-a-grid
		 */
		gridColumns() {
			const n = Math.floor(Number(this.columns))
			return Number.isFinite(n) ? Math.min(4, Math.max(1, n)) : 2
		},

		/**
		 * The rows of the rows layout: one per entry, or a single row from the
		 * `dataSource` (labelled by `countLabel`). A row is `{ key, label,
		 * display, variant, route, href }`; `display` is the formatted value,
		 * a dash while it loads or when the count could not be read.
		 *
		 * @return {Array<object>}
		 */
		rowViews() {
			if (!this.hasEntries) {
				const formatted = this.formattedSingle
				return [{
					key: 'single',
					label: this.tl(this.countLabel),
					display: this.loading ? '\u2014' : (formatted !== null ? formatted : this.formatCount(this.resolvedCount)),
					variant: this.variant || 'default',
					route: this.route,
					href: this.route ? resolveHref(this.route, this.$router) : '',
				}]
			}
			return this.entryViews.map((view) => {
				const resolved = view.resolved === true
				let display = '\u2014'
				if (resolved) {
					display = view.formatted !== null ? view.formatted : this.formatCount(view.count)
				}
				return {
					key: view.key,
					label: this.tl(view.entry.title || ''),
					display,
					variant: view.entry.variant || 'default',
					route: view.route,
					href: view.route ? resolveHref(view.route, this.$router) : '',
				}
			})
		},

		/**
		 * The unwrapped detail-page object context for token resolution, or
		 * null on surfaces (dashboards) that don't provide one.
		 *
		 * @return {object|null}
		 */
		objectCtx() {
			const c = this.cnObjectContext
			if (!c) {
				return null
			}
			return (typeof c === 'object' && 'value' in c) ? c.value : c
		},

		/**
		 * The unwrapped workspace context bag (or null). Vue 2.7 inject may
		 * hand back a raw ref; unwrap `.value` for token resolution.
		 *
		 * @return {object|null}
		 */
		workspaceCtx() {
			const c = this.cnWorkspaceContext
			if (!c) {
				return null
			}
			return (typeof c === 'object' && 'value' in c) ? c.value : c
		},

		/**
		 * The page-level app config map (reporting currency, `@config` keys).
		 *
		 * @return {object}
		 */
		configCtx() {
			return unwrapAppConfig(this.cnAppConfig)
		},

		/**
		 * The detail page's object, or null on a dashboard. Its fields feed
		 * an entry's `currencyField`.
		 *
		 * @return {object|null}
		 */
		pageObject() {
			const object = this.objectCtx && this.objectCtx.object
			return object && typeof object === 'object' ? object : null
		},

		/**
		 * The single-source value formatted per `format`, or null to keep
		 * the plain count.
		 *
		 * @return {string|null}
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-stats-block-entry-formats-its-value
		 */
		formattedSingle() {
			const fmt = normalizeMetricFormat({ format: this.format })
			if (!fmt || this.loading) {
				return null
			}
			return formatMetricValue(this.resolvedCount, fmt, this.configCtx, this.pageObject, this.tl)
		},

		/**
		 * Token-resolution context for entry filters, merged from the
		 * detail-page object context and the page-level workspace bag.
		 *
		 * @return {object}
		 */
		tokenCtx() {
			const base = this.objectCtx ? { ...this.objectCtx } : {}
			base.workspace = this.workspaceCtx || {}
			return base
		},

		/**
		 * Renderable view models for multi-entry mode: each entry paired with
		 * its fetched count and loading flag, with `hideWhenZero` entries
		 * whose resolved count is 0 omitted.
		 *
		 * @return {Array<{entry: object, key: string, count: number, loading: boolean, formatted: (string|null)}>}
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-stats-block-entry-formats-its-value
		 */
		entryViews() {
			return (this.entries || [])
				.map((entry, i) => {
					const raw = this.entryCounts[i]
					const resolved = typeof raw === 'number'
					const fmt = normalizeMetricFormat(entry)
					return {
						// The value as the entry's `format` says, money in the
						// currency the entry names; null keeps the plain count.
						formatted: fmt && resolved ? formatMetricValue(raw, fmt, this.configCtx, this.pageObject, this.tl) : null,
						entry: entry || {},
						key: `${(entry && entry.register) || ''}/${(entry && entry.schema) || ''}/${i}`,
						count: resolved ? raw : 0,
						loading: !!this.entryFetching[i],
						resolved,
						// Token-resolve the deep link the same way entry.filter
						// is resolved — `route.query: { case: "@objectId" }` must
						// land on the target pre-scoped, never as a literal token
						// (ADR-062; parity with object-list's viewAllQuery).
						route: this.resolveEntryRoute(entry && entry.route),
					}
				})
				.filter((view) => !(view.entry.hideWhenZero && view.resolved && view.count === 0))
		},

		/**
		 * Stable signature of a REST-fetchable source (else null).
		 *
		 * @spec openspec/specs/dashboard-page/spec.md
		 */
		restKey() {
			const ds = this.dataSource || {}
			if (!ds.register || !ds.schema || ds.graphql) {
				return null
			}
			return JSON.stringify({
				register: ds.register,
				schema: ds.schema,
				metric: ds.metric || (ds.aggregate === 'count' ? 'count' : 'count'),
				field: ds.field || '',
				filter: ds.filter || {},
			})
		},

		/**
		 * Stable signature of the multi-entry sources INCLUDING their
		 * token-resolved filters, so the watcher refetches when page-level
		 * state a `@workspace.*` token reads changes.
		 *
		 * @return {string|null}
		 */
		entriesKey() {
			if (!this.hasEntries) {
				return null
			}
			return JSON.stringify(this.entries.map((entry) => ({
				register: (entry && entry.register) || '',
				schema: (entry && entry.schema) || '',
				metric: (entry && entry.metric) || 'count',
				field: (entry && entry.field) || '',
				filter: this.resolvedEntryFilter(entry),
				// An endpoint entry refetches when its resolved request changes.
				endpoint: entry && entry.endpointSource && entry.endpointSource.url
					? { ...resolveEndpointRequest(entry.endpointSource, this.tokenCtx), valueField: entry.valueField || '' }
					: null,
			})))
		},

		/**
		 * What the widget shows, for the `data` event: the count of a single
		 * source, or every entry's count; null until a count is known.
		 *
		 * @return {{count: number}|{counts: Array<number|null>}|null}
		 * @spec openspec/specs/widget-data-event/spec.md#requirement-a-self-fetching-widget-tells-its-host-what-it-shows
		 */
		widgetData() {
			if (this.hasEntries) {
				return this.entryFetching.some(Boolean) || this.entryCounts.length === 0 ? null : { counts: [...this.entryCounts] }
			}
			if (typeof this.restCount === 'number' || this.dsData?.count !== undefined) {
				return { count: this.resolvedCount }
			}
			return null
		},

		resolvedCount() {
			if (typeof this.restCount === 'number') {
				return this.restCount
			}
			const value = this.dsData?.count
			if (typeof value === 'number') {
				return value
			}
			if (typeof value === 'string') {
				const parsed = Number(value)
				return Number.isFinite(parsed) ? parsed : 0
			}
			return 0
		},
	},

	watch: {
		restKey() {
			if (!this.preview) {
				this.fetchRest()
			}
		},

		entriesKey() {
			if (!this.preview) {
				this.fetchEntries()
			}
		},
	},

	created() {
		// "Exactly one of dataSource / entries" — a misconfigured widget
		// fails loudly (console error + no counts) instead of rendering an
		// ambiguous card. Vue 2 prop validators cannot see sibling props, so
		// the cross-prop rule lives here (and, for manifests, in
		// validateManifestV2's post-schema check).
		if (this.preview) {
			return
		}
		const hasDataSource = !!this.dataSource
		// A grid of stat tiles carries its sources in `stats`.
		if (!this.isGrid && hasDataSource === this.hasEntries) {
			// eslint-disable-next-line no-console
			console.error('[CnStatsBlockWidget] Exactly one of `dataSource` / `entries` must be provided.')
		}
	},

	mounted() {
		if (this.preview) {
			return
		}
		this.fetchRest()
		this.fetchEntries()
		// Page-level Refresh. This tile is now rendered inside CnWidgetWrapper
		// like every other widget (it went flat in 2026-08-30's KPI-card
		// change, so the wrapper is what draws its card), but it is registered
		// as a CARD widget and cards carry no per-widget Actions menu — so the
		// page action is still its only refresh affordance. It reached nothing
		// before this subscription: the counts come from `fetchRest` /
		// `fetchEntries` and the useDataSource GraphQL path, none of which
		// subscribe on their own. No widgetId to match: a page refresh
		// refreshes everything on the page.
		this._onPageRefresh = (payload) => {
			const done = this.refresh()
			payload?.waitUntil?.(done)
		}
		subscribe(PAGE_REFRESH_BUS_CHANNEL, this._onPageRefresh)
		// Recount when another widget changed objects this tile counts (a task
		// ticked in a list): the dataSource's or an entry's register and schema.
		this._stopFollowing = followObjectChanges(
			() => [this.dataSource, ...(Array.isArray(this.entries) ? this.entries : [])],
			() => this.refresh(),
		)
	},

	beforeUnmount() {
		if (this._onPageRefresh) {
			unsubscribe(PAGE_REFRESH_BUS_CHANNEL, this._onPageRefresh)
			this._onPageRefresh = null
		}
		if (this._stopFollowing) {
			this._stopFollowing()
			this._stopFollowing = null
		}
	},

	methods: {
		/**
		 * A manifest string through the host's label lookup.
		 *
		 * @param {string} text The text as written in the manifest.
		 * @return {string} The translated text.
		 */
		tl(text) {
			return typeof this.cnTranslate === 'function' ? this.cnTranslate(text) : text
		},

		/**
		 * A count in the user's locale.
		 *
		 * @param {number} count The count.
		 * @return {string} The localized count.
		 */
		formatCount(count) {
			return new Intl.NumberFormat().format(count)
		},

		/**
		 * Follow a row label's link in the router, leaving a modified click to the browser.
		 *
		 * @param {MouseEvent} event The click.
		 * @param {object} route The route location.
		 * @return {void}
		 */
		onRowClick(event, route) {
			followLinkClick(event, route, this.$router)
		},

		/**
		 * Re-query the tile's counts — the REST `/value` aggregation, the
		 * per-entry counts of multi-entry mode, and the `dataSource` GraphQL
		 * path. Exposed as a ref-callable method for parity with the other data
		 * widgets, and invoked by the page-level Refresh subscription.
		 *
		 * @return {Promise<unknown[]>} Settles when every re-query has.
		 */
		refresh() {
			return Promise.all([
				typeof this.dsRefetch === 'function' ? this.dsRefetch() : null,
				this.fetchRest(),
				this.fetchEntries(),
			])
		},

		/**
		 * An entry's `route` deep link with `@`-tokens in `query` / `params`
		 * resolved against `tokenCtx` (same treatment as `entry.filter`), so
		 * a KPI card can deep-link to an index pre-scoped to the current
		 * object. Unresolved optional query clauses are dropped; a route
		 * whose query still carries a REQUIRED unresolved token is returned
		 * without that query entry resolution left as-is (router will show
		 * the unfiltered index rather than a broken literal-token filter).
		 *
		 * @param {object|string|null} route The entry's route location.
		 * @return {object|string|null} The token-resolved route.
		 */
		resolveEntryRoute(route) {
			if (!route || typeof route !== 'object') {
				return route || null
			}
			const out = { ...route }
			if (out.query && typeof out.query === 'object') {
				out.query = dropOptionalUnresolved(resolveFilterTokens(out.query, this.tokenCtx))
			}
			if (out.params && typeof out.params === 'object') {
				out.params = resolveFilterTokens(out.params, this.tokenCtx)
			}
			return out
		},

		/**
		 * An entry's filter with every @-token resolved against `tokenCtx`
		 * and UNRESOLVED OPTIONAL clauses (`@workspace.<key>?`) dropped.
		 *
		 * @param {object} entry The entry definition.
		 * @return {object} The resolved filter map.
		 */
		resolvedEntryFilter(entry) {
			return dropOptionalUnresolved(resolveFilterTokens((entry && entry.filter) || {}, this.tokenCtx))
		},

		/**
		 * Fetch one count/value over REST from OpenRegister's /value
		 * aggregation. Shared by the single-`dataSource` path and the
		 * per-entry multi-entry path. Lazily imports axios/router (the
		 * library never hard-depends on them at module load).
		 *
		 * @param {{register: string, schema: string, metric?: string, aggregate?: string, field?: string}} src The source block.
		 * @param {object} filter The ALREADY-RESOLVED filter map.
		 * @return {Promise<number|null>} The value, or null on failure.
		 */
		/**
		 * Read one entry's value from an app endpoint (`entry.endpointSource`)
		 * instead of OpenRegister's aggregation: the response, at the
		 * source's `responsePath`, then the entry's `valueField` (a dot-path).
		 * Entries naming the same endpoint share one request through the
		 * endpoint cache, so a summary endpoint feeds several KPIs. A blocked
		 * request (an unresolved required token), a failure or a value that
		 * is not a number gives null.
		 *
		 * @param {{endpointSource: object, valueField?: string}} entry The entry.
		 * @return {Promise<number|null>} The value, or null.
		 * @spec openspec/specs/stats-block/spec.md#requirement-a-stats-block-entry-can-read-its-value-from-an-endpoint
		 */
		async fetchEntryEndpoint(entry) {
			const request = resolveEndpointRequest(entry.endpointSource, this.tokenCtx)
			if (request.blocked) {
				return null
			}
			try {
				// Entries naming the same endpoint share one request; each reads its own field.
				const data = await fetchSharedResponse(request)
				const body = request.responsePath ? getByPath(data, request.responsePath) : data
				const raw = getByPath(body, entry.valueField)
				const value = Number(raw)
				return raw === null || raw === undefined || raw === '' || !Number.isFinite(value) ? null : value
			} catch {
				return null
			}
		},

		async fetchValue(src, filter) {
			try {
				// Counts of entries and widgets that mount together share one
				// POST objects/counts; a count alone or one the batch cannot
				// answer reads the aggregation endpoint below.
				const countFilter = countBatchFilter(src, filter)
				if (countFilter) {
					const batched = await batchedListCount(src.register, src.schema, countFilter)
					if (typeof batched === 'number') {
						return batched
					}
				}
				const [{ default: axios }, { generateUrl }] = await Promise.all([
					import('@nextcloud/axios'),
					import('@nextcloud/router'),
				])
				const url = generateUrl(
					'/apps/openregister/api/objects/aggregations/{register}/{schema}/value',
					{ register: src.register, schema: src.schema },
				)
				const params = { metric: src.metric || (src.aggregate === 'count' ? 'count' : 'count') }
				if (src.field) {
					params.field = src.field
				}
				for (const [k, v] of Object.entries(filter || {})) {
					if (v && typeof v === 'object') {
						for (const [op, ov] of Object.entries(v)) {
							params[`filter[${k}][${op}]`] = ov
						}
					} else if (v !== '' && v !== null && v !== undefined) {
						// `field[gte]` goes out as `filter[field][gte]`, not `filter[field[gte]]`.
						params[aggFilterParam(k)] = v
					}
				}
				const res = await getAggregation(axios, url, { kind: 'value', register: src.register, schema: src.schema }, params)
				return Number(res?.data?.value ?? 0) || 0
			} catch {
				return null
			}
		},

		/**
		 * Fetch the count/value over REST when the single `dataSource` is a
		 * plain register+schema block (operator + dynamic tokens supported).
		 * No-op for raw GraphQL or multi-entry mode. Delegates the request to
		 * `fetchValue` (the per-entry refactor) — behaviour is unchanged.
		 *
		 * @return {Promise<void>}
		 */
		async fetchRest() {
			const ds = this.dataSource || {}
			if (!ds.register || !ds.schema || ds.graphql) {
				this.restCount = null
				return
			}
			this.restCount = await this.fetchValue(ds, resolveFilterTokens(ds.filter || {}))
		},

		/**
		 * Fetch every entry's count in parallel (multi-entry mode). An entry
		 * whose filter still carries an unresolved REQUIRED token (e.g.
		 * `@workspace.selectedClient` with no selection) is skipped rather
		 * than counted across the whole register. A monotonic request id
		 * discards a stale batch when `entries` changes mid-flight.
		 *
		 * @return {Promise<void>}
		 */
		async fetchEntries() {
			if (!this.hasEntries) {
				this.entryCounts = []
				this.entryFetching = []
				return
			}
			const id = ++this.entriesRequestId
			const entries = this.entries
			this.entryFetching = entries.map(() => true)
			const counts = await Promise.all(entries.map(async (entry) => {
				if (entry && entry.endpointSource && entry.endpointSource.url) {
					return this.fetchEntryEndpoint(entry)
				}
				if (!entry || !entry.register || !entry.schema) {
					return null
				}
				const filter = this.resolvedEntryFilter(entry)
				if (hasUnresolvedTokens(filter)) {
					return null
				}
				return this.fetchValue(entry, filter)
			}))
			if (id !== this.entriesRequestId) {
				return
			}
			this.entryCounts = counts
			this.entryFetching = entries.map(() => false)
		},
	},
}
</script>

<style scoped>
/*
 * This widget draws no KPI of its own — every tile it shows is a CnStatsBlock,
 * so the canonical card in src/css/kpi-card.css is already what a reader sees.
 * All that is left here is how N of those tiles stack inside one widget, and
 * that spacing comes from the shared `--cn-kpi-stack-gap` so a multi-entry
 * widget and a CnStatsPanel stack of the same tiles are spaced identically.
 */
/*
 * Fill the host cell rather than sizing to content.
 *
 * 🔴 WITHOUT THIS THE WIDGET COLLAPSES TO THE WIDTH OF ITS ICON, and the
 * number it exists to show is clipped to a sliver. Measured on a live
 * instance: a 282px `.cn-widget-wrapper__content` held a 20px widget, a 20px
 * `.cn-kpi-card` and a 0px `.cn-kpi-card__body`. 20px is the icon.
 *
 * The mechanism is a sizing cycle, which is why the KPI card's own CSS looks
 * correct in isolation and is. `.cn-widget-wrapper__content` is `display:
 * flex`, so this root is a flex ITEM and defaults to `flex: 0 1 auto` —
 * content-sized. Its content is `.cn-kpi-card { width: 100% }`, which resolves
 * against THIS element, which is resolving against its content. The card's
 * body carries `min-width: 0` (deliberately, so a long number can shrink
 * instead of overflowing), so the cycle settles with the body at zero and only
 * the icon's intrinsic width surviving.
 *
 * `flex: 1 1 auto` + `width: 100%` gives the card a definite width to resolve
 * against and breaks the cycle; `min-width: 0` keeps the shrink behaviour the
 * body's rule was written for.
 *
 * On the BASE class, not `--multi`: both the single-source and multi-entry
 * modes render this root, so both collapse. The bug was found on a
 * single-entry stats-block.
 */
.cn-stats-block-widget {
	flex: 1 1 auto;
	min-width: 0;
	width: 100%;
}

.cn-stats-block-widget--multi {
	display: flex;
	flex-direction: column;
	gap: var(--cn-kpi-stack-gap, 12px);
}

/* Rows layout: the board's "label left, number right" card body. */
.cn-stats-block-widget--rows {
	display: flex;
	flex-direction: column;
	gap: 12px;
	box-sizing: border-box;
	padding: 20px 22px;
}

.cn-stats-block-widget__rows-title {
	margin: 0;
	font-size: 15px;
	font-weight: 600;
	color: var(--color-text-maxcontrast);
}

/* `width: 100%` plus this padding overflowed the card by 48px: the last
   column ran past the card's right edge (visible once the tiles have a box). */
.cn-stats-block-widget--grid {
	box-sizing: border-box;
	padding: 4px 24px 20px;
}

.cn-stats-block-widget__grid {
	display: grid;
	grid-template-columns: repeat(var(--cn-stats-block-columns, 2), minmax(0, 1fr));
	gap: 16px 20px;
}

/* A tile in the grid is a part of the card, not a card: no box, no inset. */
.cn-stats-block-widget__grid-stat {
	padding: 0;
	min-width: 0;
}

/* `tiles: "box"`: each tile on a grey ground of its own (board DcRapportages,
   "Vergaderingen en efficiëntie"), 12px apart. */
.cn-stats-block-widget--tiles-box .cn-stats-block-widget__grid {
	gap: 12px;
}

.cn-stats-block-widget--tiles-box .cn-stats-block-widget__grid-stat {
	box-sizing: border-box;
	padding: 14px 16px;
	border-radius: 10px;
	background: var(--color-background-hover);
}

.cn-stats-block-widget__rows {
	display: flex;
	flex-direction: column;
	gap: 8px;
	margin: 0;
	font-size: 14px;
}

.cn-stats-block-widget__row {
	display: flex;
	align-items: baseline;
	justify-content: space-between;
	gap: 16px;
}

.cn-stats-block-widget__row-label {
	min-width: 0;
	margin: 0;
	overflow: hidden;
	text-overflow: ellipsis;
}

.cn-stats-block-widget__row-value {
	flex: none;
	margin: 0;
	font-size: 17px;
	font-weight: 700;
	text-align: right;
}

.cn-stats-block-widget__row-value--success {
	color: var(--color-text-success, var(--color-success-text));
}

.cn-stats-block-widget__row-value--warning {
	color: var(--color-text-warning, var(--color-warning-text));
}

.cn-stats-block-widget__row-value--error {
	color: var(--color-text-error, var(--color-error-text));
}

.cn-stats-block-widget__row-value--primary {
	color: var(--color-primary-element);
}
</style>
