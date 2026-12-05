<!--
  CnLogsPage — Read-only audit-trail / activity-log surface.

  Wraps CnDataTable with server-side sorting, pagination and filtering.
  Reads its data source from `config`:
    - { register, schema } → fetched via the OpenRegister object store
    - { source: '/api/url' } → fetched via axios.get(source)

  In store mode the list state (params, paging, sort, filters) is owned by
  the shared `useListView` composable, so a `?jobId=<uuid>`-style deep link
  lands the page pre-filtered — the same behaviour CnIndexPage has.

  Mounted by CnPageRenderer when a manifest page declares
  `type: "logs"`. Honours `headerComponent`, `actionsComponent`, and
  the generic `slots` map from `pages[]` (forwarded by the renderer
  through scoped slots; this component just exposes `#header`,
  `#actions`, and `#row-actions` slots which the renderer fills).

  Backwards-compat: when neither `register+schema` nor `source` is
  set, the component renders an empty-state with a console warning
  rather than throwing — this keeps a misconfigured manifest from
  breaking the app shell.
-->
<template>
	<div class="cn-logs-page" data-testid="cn-logs-page">
		<!-- @slot Replaces the default CnPageHeader. CnPageRenderer fills it from `pages[].headerComponent` / `slots.header`. -->
		<!-- @binding {string} title The page title. -->
		<!-- @binding {string} description The page description. -->
		<!-- @binding {string} icon The header's MDI icon name. -->
		<slot
			name="header"
			:title="title"
			:description="description"
			:icon="icon">
			<CnPageHeader
				v-if="title"
				:title="title"
				:description="description"
				:icon="icon"
				:visuallyHidden="!showTitle" />
		</slot>

		<div v-if="$slots.actions" class="cn-logs-page__actions">
			<!-- @slot Right-aligned action area (refresh, export, …). CnPageRenderer fills it from `pages[].actionsComponent`. -->
			<slot name="actions" />
		</div>

		<!-- `exportFormats` + `exportUrl`: one button per format, exporting what the filters select. -->
		<div v-if="canExport" class="cn-logs-page__export" data-testid="cn-logs-page-export">
			<NcButton v-for="format in exportFormats"
				:key="format"
				:disabled="exporting"
				:data-testid="`cn-logs-page-export-${format}`"
				@click="exportAs(format)">
				{{ exportLabel(format) }}
			</NcButton>
		</div>

		<!-- `filterControls`: the page's own filters, kept in the address. -->
		<div v-if="controls.length > 0" class="cn-logs-page__filters" data-testid="cn-logs-page-filters">
			<template v-for="control in controls" :key="control.key">
				<NcSelect v-if="control.type === 'select'"
					class="cn-logs-page__filter"
					:inputLabel="tr(control.label || control.key)"
					:options="selectOptions(control)"
					:modelValue="selectedOption(control)"
					label="label"
					:data-testid="`cn-logs-page-filter-${control.key}`"
					@update:modelValue="(o) => setControl(control, o ? o.index : null)" />
				<NcSelect v-else-if="control.type === 'reference'"
					class="cn-logs-page__filter"
					:inputLabel="tr(control.label || control.key)"
					:options="referenceOptions[control.key] || []"
					:modelValue="selectedReference(control)"
					label="label"
					:data-testid="`cn-logs-page-filter-${control.key}`"
					@update:modelValue="(o) => setControl(control, o ? o.id : null)" />
				<NcTextField v-else-if="control.type === 'text'"
					class="cn-logs-page__filter"
					:label="tr(control.label || control.key)"
					:modelValue="textValue(control)"
					:data-testid="`cn-logs-page-filter-${control.key}`"
					@update:modelValue="(v) => setTextControl(control, v)" />
				<div v-else class="cn-logs-page__filter cn-logs-page__filter--range" :data-testid="`cn-logs-page-filter-${control.key}`">
					<span class="cn-logs-page__filter-label">{{ tr(control.label || control.key) }}</span>
					<CnDateRangePicker
						:modelValue="rangeValue(control)"
						@update:modelValue="(v) => setControl(control, v)" />
				</div>
			</template>
		</div>

		<!-- Body -->
		<div class="cn-logs-page__body">
			<!-- Loading state -->
			<div v-if="loading" class="cn-logs-page__loading">
				<NcLoadingIcon :size="32" />
			</div>

			<!-- The error block below is a SIBLING of this chain, not part of it, so
			     BOTH guards here are load-bearing and neither is sufficient alone.
			     A failed fetch leaves the collection empty, so:
			       - without `&& !error`, this branch renders "no log entries"
			         stacked above "could not load log entries";
			       - without the `rows.length > 0` guard on the table branch, the
			         `v-else` catches that same state instead and mounts CnDataTable
			         with zero rows, which renders its OWN empty row from the same
			         `emptyText` — the identical contradiction, just inside a table.
			     So: error + no rows shows the error alone; no error + no rows shows
			     this block; rows present shows the table, with the error beneath it
			     when a refresh failed over a still-populated collection. -->
			<div v-else-if="rows.length === 0 && !error" class="cn-logs-page__empty">
				<!-- @slot Replaces the empty-state block shown when there are no log entries. -->
				<slot name="empty">
					<NcEmptyContent :name="emptyText">
						<template #icon>
							<HistoryIcon :size="64" />
						</template>
					</NcEmptyContent>
				</slot>
			</div>

			<!-- Table. `v-else-if="rows.length > 0"` rather than a bare `v-else` —
			     see the guard note above. -->
			<template v-else-if="rows.length > 0">
				<CnDataTable
					:schema="tableSchema"
					:columns="resolvedColumns"
					:rows="rows"
					:rowKey="rowKey"
					:fixedLayout="fixedLayout"
					:sortKey="effectiveSortKey"
					:sortOrder="effectiveSortOrder"
					:sortKeys="effectiveSortKeys"
					:emptyText="emptyText"
					@sort="onSort"
					@rowClick="onRowClick"
					@rowAuxClick="onRowAuxClick">
					<template
						v-for="col in slotColumns"
						#[`column-${col}`]="{ row, value }">
						<!-- @slot Per-column cell renderer (`#column-<key>`), one per configured column key. -->
						<!-- @binding {object} row The log entry being rendered. -->
						<!-- @binding {*} value The cell's resolved value. -->
						<slot :name="'column-' + col" :row="row" :value="value" />
					</template>
					<template v-if="$slots['row-actions']" #row-actions="{ row }">
						<!-- @slot Per-row action menu cell. Supplying it adds the trailing actions column. -->
						<!-- @binding {object} row The log entry for this row. -->
						<slot name="row-actions" :row="row" />
					</template>
				</CnDataTable>

				<CnPagination
					v-if="paginationState && paginationState.pages > 1"
					class="cn-logs-page__pagination"
					:currentPage="paginationState.page || 1"
					:totalPages="paginationState.pages || 1"
					:totalItems="paginationState.total || 0"
					:currentPageSize="paginationState.limit || 20"
					@pageChanged="onPageChange"
					@pageSizeChanged="onPageSizeChange" />

				<!-- `cursorPagination`: a URL that pages by cursor has no page count, only a way forward and back. -->
				<div v-if="cursorPagination && usesSource && (cursorStack.length > 0 || nextCursor !== null)"
					class="cn-logs-page__cursor"
					data-testid="cn-logs-page-cursor">
					<NcButton :disabled="cursorStack.length === 0 || loading" data-testid="cn-logs-page-cursor-previous" @click="previousPage">
						{{ previousLabel }}
					</NcButton>
					<NcButton :disabled="nextCursor === null || loading" data-testid="cn-logs-page-cursor-next" @click="nextPage">
						{{ nextLabel }}
					</NcButton>
				</div>
			</template>

			<div v-if="error" class="cn-logs-page__error">
				<!-- @slot Replaces the error block shown when the fetch fails. -->
				<!-- @binding {*} error The recorded fetch error. -->
				<slot name="error" :error="error">
					<NcEmptyContent :name="errorText">
						<template #icon>
							<AlertCircleOutline :size="64" />
						</template>
					</NcEmptyContent>
				</slot>
			</div>
		</div>

		<!-- Row-detail dialog (opt-in via `rowDetail`). A log row's interesting
		     payload is usually a nested object (a stack trace, an argument bag)
		     that a table cell can only summarise. -->
		<NcDialog
			v-if="detailRow"
			:open="true"
			:name="detailTitle"
			size="large"
			@update:open="closeDetail">
			<!-- @slot Replaces the built-in row-detail dialog body. -->
			<!-- @binding {object} row The clicked log row. -->
			<slot name="row-detail" :row="detailRow">
				<div class="cn-logs-page__detail">
					<CnDetailGrid
						v-if="detailScalarItems.length > 0"
						layout="horizontal"
						:items="detailScalarItems" />
					<template v-for="block in detailObjectBlocks" :key="block.key">
						<h4 class="cn-logs-page__detail-heading">
							{{ block.label }}
						</h4>
						<CnDetailGrid
							v-if="block.items"
							layout="horizontal"
							:items="block.items" />
						<pre v-else class="cn-logs-page__detail-json">{{ block.json }}</pre>
					</template>
				</div>
			</slot>
			<template #actions>
				<NcButton @click="closeDetail">
					{{ closeLabel }}
				</NcButton>
			</template>
		</NcDialog>
	</div>
</template>

<script>
import axios from '@nextcloud/axios'
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcDialog, NcEmptyContent, NcLoadingIcon, NcSelect, NcTextField } from '@nextcloud/vue'
import { getCurrentInstance, inject } from 'vue'
import AlertCircleOutline from 'vue-material-design-icons/AlertCircleOutline.vue'
import HistoryIcon from 'vue-material-design-icons/History.vue'
import { useListView } from '../../composables/index.js'
import { useObjectStore } from '../../store/index.js'
import { prefixUrl } from '../../utils/headers.js'
import { openRowTarget } from '../../utils/linkNavigation.js'
import { chosenOption, normaliseFilterControls, queryWithControl, queryWithDefaults, selectFilters, sourceParams } from '../../utils/logFilterControls.js'
import { multiKeySort } from '../../utils/multiKeySort.js'
import { loadOptionsFrom } from '../../utils/optionsFrom.js'
import { parseSortKeysFromQuery, resolveFilterMap, resolveQueryFilters } from '../../utils/routeFilters.js'
import { markNewTabHandled } from '../../utils/rowAuxClick.js'
import { CnDataTable } from '../CnDataTable/index.js'
import { CnDateRangePicker } from '../CnDateRangePicker/index.js'
import { CnDetailGrid } from '../CnDetailGrid/index.js'
import { CnPageHeader } from '../CnPageHeader/index.js'
import { CnPagination } from '../CnPagination/index.js'

/**
 * Legacy default columns. Retained ONLY for `source` mode and for a store
 * mode whose schema could not be loaded — see `resolvedColumns`. They match
 * no OpenRegister log schema, so a store-backed page derives its columns
 * from the schema instead.
 *
 * A function, not a constant: `t()` at module scope would resolve before the
 * consuming app calls `registerTranslations()`, pinning the labels to English.
 *
 * @return {Array<{key: string, label: string, sortable?: boolean}>} The legacy column set.
 */
function legacyDefaultColumns() {
	return [
		{ key: 'timestamp', label: t('nextcloud-vue', 'Timestamp'), sortable: true },
		{ key: 'actor', label: t('nextcloud-vue', 'Actor'), sortable: true },
		{ key: 'action', label: t('nextcloud-vue', 'Action'), sortable: true },
		{ key: 'target', label: t('nextcloud-vue', 'Target') },
		{ key: 'details', label: t('nextcloud-vue', 'Details') },
	]
}

/**
 * CnLogsPage — Read-only audit-trail / activity-log page.
 *
 * Renders a CnDataTable of log entries with server-side sorting,
 * pagination and filtering. Columns come from `columns` (manifest:
 * `pages[].config.columns`); when none are given, a store-backed page
 * derives them from the schema.
 *
 * Two data-fetch modes:
 *  - `register` + `schema`: fetched via `useObjectStore` as a regular
 *    OpenRegister collection. The store registers the type as
 *    `${register}-${schema}` per existing convention. List state is
 *    owned by `useListView`, so `_limit` / `_page` / `_order` and any
 *    `$route.query` / `filter` entries are sent with every request.
 *  - `source`: a custom URL fetched via `axios.get(source)`. The
 *    response shape may be either `{ results: [...] }` or a bare
 *    array; the component handles both. This escape hatch supports
 *    apps whose log surface is not OR-backed (e.g. a flat file).
 *    Sorting is applied client-side. With `sourceFilters` the filter
 *    controls and the `filter` map are sent to the URL as query
 *    parameters; with `cursorPagination` it pages by `cursor` / `nextCursor`.
 *    `exportUrl` + `exportFormats` add an export button per format, sent
 *    the same parameters plus `format`. OpenRegister's instance-wide audit
 *    trail is placed this way with one manifest entry (audit-log-page):
 *    `{ type: "logs", config: { source: "/apps/openregister/api/audit-trails",
 *    sourceFilters: true, cursorPagination: true, exportUrl:
 *    "/apps/openregister/api/audit-trails/export", exportFormats: ["csv", "json"] } }`.
 *
 * Filtering (store mode) merges two sources, `filter` winning a collision:
 *  1. `$route.query` — every non-`_`-prefixed entry becomes a filter, so
 *     `/jobs/logs?jobId=<uuid>` lands the page scoped to one job.
 *  2. `filter` — the manifest's own scoping, with `@route.<param>` /
 *     `:<param>` / `@me` / `@today±Nd` tokens resolved at fetch time.
 *
 * The merged result is watched, so anything that moves it — a same-path query
 * change, a route param, the `filter` prop, or the workspace / app-config bag a
 * token in it reads — refetches from page 1, and nothing else does.
 *
 * Slots:
 *  - `#header` — Replaces the default CnPageHeader.
 *  - `#actions` — Renders a right-aligned action area (refresh,
 *    export, etc.). The CnPageRenderer wires this from
 *    `pages[].actionsComponent` when present.
 *  - `#empty` — Replaces the empty-state block.
 *  - `#error` — Replaces the error block. Scope: `{ error }`.
 *  - `#row-actions` — Per-row action menu in the table. Scope:
 *    `{ row }`.
 *  - `#row-detail` — Replaces the row-detail dialog body. Scope: `{ row }`.
 *  - `#column-<key>` — Per-column custom cell renderer. Scope:
 *    `{ row, value }`.
 *
 * Props are intentionally permissive — every default has a sensible
 * fallback, so a manifest entry as small as
 * `{ type: "logs", config: { source: "/api/logs" } }` renders.
 */
export default {
	name: 'CnLogsPage',

	components: {
		NcButton,
		NcDialog,
		NcEmptyContent,
		NcLoadingIcon,
		NcSelect,
		NcTextField,
		HistoryIcon,
		AlertCircleOutline,
		CnDataTable,
		CnDateRangePicker,
		CnDetailGrid,
		CnPageHeader,
		CnPagination,
	},

	inject: {
		/** The host's translate (CnAppRoot provides `cnTranslate`), for control labels. */
		cnTranslate: { default: () => (key) => key },
	},

	props: {
		/** Page title. Defaults to "Activity log" so a bare manifest entry still renders meaningfully. */
		title: {
			type: String,
			default: () => t('nextcloud-vue', 'Activity log'),
		},

		/** Description shown under the title when `showTitle` is set. */
		description: {
			type: String,
			default: '',
		},

		/**
		 * Whether to render the inline page header VISIBLY. Defaults to true:
		 * unlike CnIndexPage (which surfaces the title in its sidebar header
		 * when this is false), a logs page has no sidebar fallback, so a false
		 * default left the page with no heading at all. Setting it to false is
		 * now safe for accessibility either way — the `<h1>` is still rendered
		 * visually-hidden, so the `<main>` landmark keeps its accessible
		 * heading (WCAG 2.4.6 / 1.3.1).
		 */
		showTitle: {
			type: Boolean,
			default: true,
		},

		/** MDI icon name for the header. */
		icon: {
			type: String,
			default: '',
		},

		/**
		 * OpenRegister register slug. Required (with `schema`) for store-backed
		 * mode. Changing it after mount requires a remount — CnPageRenderer keys
		 * the dispatched page on register+schema, so a manifest page swap already
		 * remounts. A direct consumer that rebinds it instead gets a development
		 * console warning, since the bound data source does not follow.
		 */
		register: {
			type: String,
			default: '',
		},

		/**
		 * OpenRegister schema slug. Required (with `register`) for store-backed
		 * mode. Changing it after mount requires a remount (see `register`).
		 */
		schema: {
			type: String,
			default: '',
		},

		/** Custom log source URL — used when `register`+`schema` is not set. */
		source: {
			type: String,
			default: '',
		},

		/**
		 * Column definitions for the table. When omitted, a store-backed page
		 * derives its columns from the loaded schema; a `source`-backed page
		 * (or one whose schema failed to load) falls back to
		 * `[timestamp, actor, action, target, details]`.
		 * Pass either an array of strings (treated as keys + auto-labels)
		 * OR an array of `{ key, label, sortable, width }` objects.
		 *
		 * @type {Array<string|{key: string, label: string}>}
		 */
		columns: {
			type: Array,
			default: () => [],
		},

		/**
		 * Fixed filter map merged into every fetch, ABOVE the `$route.query`
		 * deep-link filters so the page's own scoping wins on a key collision.
		 * Values support the shared token grammar: `@route.<param>` / `:<param>`
		 * (route params), `@me`, `@today±Nd`, `@workspace.<key>`. Null = no fixed
		 * filter. Store mode only. Reactive: changing the map — or changing what a
		 * token in it resolves to — refetches from page 1.
		 *
		 * @type {object|null}
		 */
		filter: {
			type: Object,
			default: null,
		},

		/**
		 * Filter controls drawn above the table (`config.filterControls`),
		 * each kept in the address so a filtered view is a link: `select`
		 * (`options: [{ label, filter }]`, the chosen option's `filter` merged
		 * into the fetch), `reference` (`optionsFrom: { register, schema,
		 * labelKey, valueKey }`, sent as `<key>=<value>`) and `dateRange`
		 * (`<key>[gte]` / `<key>[lte]`, `range.defaultDays` preselecting the
		 * last N days). The `filter` prop wins a collision. Store mode only.
		 *
		 * @type {Array<object>}
		 * @spec openspec/changes/logs-page-filter-controls/specs/logs-page-filter-controls/spec.md#requirement-a-logs-page-draws-the-filter-controls-it-declares
		 */
		filterControls: {
			type: Array,
			default: () => [],
		},

		/**
		 * Pagination config; only `limit` is read, as the page size sent as
		 * `_limit`. Null = the store default of 20. Store mode only.
		 *
		 * @type {{limit?: number}|null}
		 */
		pagination: {
			type: Object,
			default: null,
		},

		/**
		 * Initial sort column. Null (the default) sends no `_order`, leaving the
		 * server's own ordering in place.
		 */
		sortKey: {
			type: String,
			default: null,
		},

		/** Initial sort direction. Inert while `sortKey` is null. */
		sortOrder: {
			type: String,
			default: 'asc',
			validator: (v) => v === null || ['asc', 'desc'].includes(v),
		},

		/**
		 * Initial MULTI-column sort as an ordered priority list. Takes precedence
		 * over `sortKey`/`sortOrder` when non-empty; empty (the default) is inert.
		 * A `?_order=` param on the URL (the JSON-encoded list CnIndexPage
		 * persists when a header is clicked) outranks both, so a shared or
		 * reloaded logs link opens on the sort it carried.
		 *
		 * @type {Array<{key: string, order: 'asc'|'desc'}>}
		 */
		sortKeys: {
			type: Array,
			default: () => [],
		},

		/**
		 * Make the columns' declared `width` authoritative (`table-layout: fixed`)
		 * instead of a hint the browser may override from cell content. Worth
		 * setting on a log table: message text and long unbreakable values like a
		 * PHP FQCN otherwise dictate the column widths between them. Long values
		 * then wrap inside their cell rather than overflowing it. Default false
		 * keeps the previous auto layout.
		 */
		fixedLayout: {
			type: Boolean,
			default: false,
		},

		/**
		 * Open a read-only detail dialog when a row is clicked, rendering the
		 * entry's fields — including nested bags like a stack trace or an
		 * argument map that a table cell can only summarise. Default false
		 * keeps a row click inert, as before. Ignored when `rowRoute` is set:
		 * a purpose-built page beats a generic dialog.
		 */
		rowDetail: {
			type: Boolean,
			default: false,
		},

		/**
		 * Manifest page id (route name) to open on a row click, pushed as
		 * `{ name: rowRoute, params: { id: row[rowKey] } }` — the same shape
		 * CnIndexPage's `open-page` actions use. For a log whose detail surface
		 * is a real page (a step timeline, a replay action) rather than a
		 * read-only dump. Takes precedence over `rowDetail`.
		 */
		rowRoute: {
			type: String,
			default: '',
		},

		/** Row identifier property. Defaults to `id` (matches OR + most custom log shapes). */
		rowKey: {
			type: String,
			default: 'id',
		},

		/** Text shown when there are no log entries. */
		emptyText: {
			type: String,
			default: () => t('nextcloud-vue', 'No log entries to show'),
		},

		/** Text shown when the fetch fails. */
		errorText: {
			type: String,
			default: () => t('nextcloud-vue', 'Could not load log entries'),
		},

		/** Label for the row-detail dialog's close button. */
		closeLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Close'),
		},

		/**
		 * Override the object store. Useful when the consuming app calls
		 * `createObjectStore` with a custom ID. When null, the default
		 * `useObjectStore()` is used. The component skips store wiring
		 * entirely when in `source` mode.
		 *
		 * @type {object|null}
		 */
		store: {
			type: Object,
			default: null,
		},

		/**
		 * Send the filter controls and the `filter` map to the `source` URL as
		 * query parameters, and refetch when they change. A date range sends
		 * `range.fromParam` / `range.toParam` when declared, else
		 * `<key>[gte]` / `<key>[lte]`. Default false: a `source` page fetches
		 * the bare URL, as before. Source mode only.
		 */
		sourceFilters: {
			type: Boolean,
			default: false,
		},

		/**
		 * Page a `source` URL by cursor: the first request sends `cursor=` (and
		 * `limit` from `pagination.limit`), each next page the response's
		 * `nextCursor`, and the page draws Previous / Next instead of page
		 * numbers. A null `nextCursor` is the end. Source mode only.
		 */
		cursorPagination: {
			type: Boolean,
			default: false,
		},

		/**
		 * URL of an export of the same list. With `exportFormats` the page draws
		 * one export button per format, sending the page's parameters plus
		 * `format`. The answer may be the file itself, `{ data: { content,
		 * filename, contentType } }`, or a queued export (`202` or `queued:
		 * true`, its `message` shown). Empty (the default) draws no buttons.
		 */
		exportUrl: {
			type: String,
			default: '',
		},

		/**
		 * Formats offered for export, e.g. `['csv', 'json']`. Only read with `exportUrl`.
		 *
		 * @type {Array<string>}
		 */
		exportFormats: {
			type: Array,
			default: () => [],
		},
	},

	emits: [
		/**
		 * @event action Declared for hosts that dispatch log-row actions through
		 * the `#row-actions` slot. Never emitted by this component itself; kept
		 * in the surface because consumers may already listen for it.
		 */
		'action',
		/**
		 * @event row-click Emitted when a log row's body is clicked, whether or
		 * not `rowDetail` opened the detail dialog — so a host can navigate
		 * instead of (or as well as) showing the dialog. Payload: `(row, event)`,
		 * the second being the native click event. A middle click emits
		 * `row-aux-click` instead.
		 * @type {object}
		 */
		'row-click',
		/**
		 * @event row-aux-click Emitted when a log row's body is middle-clicked,
		 * for opening it in a new tab. Payload: `(row, event)`, the second being
		 * the native auxclick event.
		 * @type {object}
		 */
		'row-aux-click',
	],

	setup(props) {
		// Always returned, even when the composable is not used: Vue warns when
		// a computed reads a key setup() omitted, and `source` mode reads these.
		// `resolveFixedFilters` is included for the same reason — the
		// `filterSignature` computed calls it by name, and `source` mode (which
		// has no fixed filters at all) takes this early return.
		const NO_LIST = {
			list: null,
			objectType: '',
			listStore: null,
			resolveFixedFilters: () => ({}),
		}
		if (!props.register || !props.schema) {
			return NO_LIST
		}

		const store = props.store || useObjectStore()
		// The `store` prop has always accepted a hand-rolled object, but
		// useListView assumes a full OpenRegister store (pagination/errors/
		// fetchSchema). Duck-type it and fall back to the legacy no-params
		// fetch rather than throwing on a partial store.
		if (typeof store.fetchCollection !== 'function' || !store.pagination) {
			return NO_LIST
		}

		const objectType = `${props.register}-${props.schema}`
		// Must run synchronously: useListView's onMounted calls fetchSchema(),
		// which throws when the type is not registered yet. Positional
		// signature: (slug, schemaId, registerId).
		if (typeof store.registerObjectType === 'function') {
			store.registerObjectType(objectType, props.schema, props.register)
		}

		const instance = getCurrentInstance()

		// Token-resolution context for the `filter` prop's `@workspace.<key>` /
		// `@config.<key>` / `@object.<field>` tokens. Same injects + unwrap shape
		// as useSelfFetchList's `tokenCtx`. Without it `resolveFilterMap` was
		// called with no ctx, and `resolveFilterValue` returns an unresolvable
		// token VERBATIM — so a page declaring `filter: { client:
		// '@workspace.selectedClient' }` sent the literal string
		// "@workspace.selectedClient" to OpenRegister as a property filter and got
		// an empty table with no error, despite the prop doc naming that token.
		// All three default to absent, so an app that never provides them is
		// unaffected.
		const objectCtxRaw = inject('cnObjectContext', null)
		const workspaceCtxRaw = inject('cnWorkspaceContext', null)
		const appConfigRaw = inject('cnAppConfig', null)
		const unwrapCtx = (v) => ((v && typeof v === 'object' && 'value' in v) ? v.value : v)
		const tokenCtx = () => {
			const objCtx = unwrapCtx(objectCtxRaw)
			const base = (objCtx && typeof objCtx === 'object') ? { ...objCtx } : {}
			base.workspace = unwrapCtx(workspaceCtxRaw) || {}
			base.config = unwrapCtx(appConfigRaw) || {}
			return base
		}
		// The complete fetch scope: the deep-link query filters plus the `filter`
		// prop's route/`@`-token resolution. A getter, not a computed — it is
		// re-read on every fetch, so a `?jobId=` change re-scopes the list
		// without re-creating it, and `tokenCtx()` reflects the latest bags.
		const resolveFixedFilters = () => {
			const route = instance && instance.proxy && instance.proxy.$route
			const ctx = tokenCtx()
			return {
				...resolveQueryFilters(route && route.query, ctx),
				...selectFilters(props.filterControls, (route && route.query) || {}),
				...resolveFilterMap(props.filter, (route && route.params) || {}, ctx),
			}
		}

		const list = useListView(objectType, {
			objectStore: store,
			defaultPageSize: (props.pagination && props.pagination.limit) || undefined,
			// A `?_order=` deep link wins over the configured default, so a
			// reloaded or shared logs URL reproduces the sort the link carried —
			// the same precedence CnIndexPage's useSelfFetchList applies.
			defaultSort: props.sortKey ? { key: props.sortKey, order: props.sortOrder || 'asc' } : undefined,
			defaultSortKeys: parseSortKeysFromQuery(instance && instance.proxy && instance.proxy.$route)
				|| (props.sortKeys.length > 0 ? props.sortKeys : undefined),
			fixedFilters: resolveFixedFilters,
		})

		return { list, objectType, listStore: store, resolveFixedFilters }
	},

	data() {
		return {
			localRows: [],
			// Options of each `reference` filter control, by key.
			referenceOptions: {},
			localLoading: false,
			localError: null,
			localSortKeys: [],
			detailRow: null,
			// Cursor paging (`cursorPagination`): the cursor of this page, the
			// cursors of the pages before it, and the next one (null at the end).
			cursor: '',
			cursorStack: [],
			nextCursor: null,
			// Text controls as typed, before the debounce writes them to the address.
			textDrafts: {},
			exporting: false,
		}
	},

	computed: {
		/** @return {Array<object>} The usable filter controls. */
		controls() {
			return normaliseFilterControls(this.filterControls)
		},

		/** Whether the export buttons are drawn. */
		canExport() {
			return this.exportUrl !== '' && Array.isArray(this.exportFormats) && this.exportFormats.length > 0
		},

		/** @return {string} Label of the previous-page button. */
		previousLabel() {
			return t('nextcloud-vue', 'Previous')
		},

		/** @return {string} Label of the next-page button. */
		nextLabel() {
			return t('nextcloud-vue', 'Next')
		},

		/**
		 * The parameters a `sourceFilters` page sends, stringified so the
		 * watcher fires on content. Empty string when the page does not send them.
		 *
		 * @return {string} The serialized parameters.
		 */
		sourceSignature() {
			if (!this.usesSource || !this.sourceFilters) {
				return ''
			}
			return JSON.stringify(this.sourceFilterParams())
		},

		/** Whether the component fetches via the object store + useListView. */
		usesStore() {
			return !!this.list
		},

		/**
		 * Whether the component should fetch via axios. Store mode needs BOTH
		 * `register` and `schema`, so a half-configured pair with a `source` set
		 * still falls back to the URL rather than the empty state.
		 */
		usesSource() {
			return !(this.register && this.schema) && !!this.source
		},

		/** Loading state of the active fetch mode. */
		loading() {
			// `list` is a bag of refs returned from setup(); only TOP-LEVEL setup
			// refs are auto-unwrapped, so every read below goes through `.value`.
			return this.list ? this.list.loading.value : this.localLoading
		},

		/**
		 * Fetch error. `fetchCollection` records failures on the store rather
		 * than throwing, so store mode reads them from there — without this the
		 * `#error` slot never rendered for a store-backed page.
		 */
		error() {
			if (this.localError) {
				return this.localError
			}
			if (this.list && this.listStore) {
				return this.listStore.errors[this.objectType] || null
			}
			return null
		},

		/** Rows to render: the store collection, or locally sorted axios rows. */
		rows() {
			if (this.list) {
				return this.list.objects.value
			}
			// Legacy-store fallback: read the store's collection LIVE rather than
			// the snapshot `fetch()` took. `rows` used to reach the collection
			// through a computed; snapshotting into `localRows` meant a store that
			// REPLACES the array (rather than mutating it in place) no longer
			// reached the table. Only `this.store` is consulted — in this path it is
			// the partial store prop that made setup() bail — so `source` mode,
			// which has no store, still falls through to localRows.
			const live = (this.register && this.schema && this.store)
				? this.store.collections?.[`${this.register}-${this.schema}`]
				: null
			const base = Array.isArray(live) ? live : this.localRows
			if (this.localSortKeys.length === 0) {
				return base
			}
			// CnDataTable is presentational — it never sorts its own rows — so
			// `source` mode has to apply the header sort itself.
			return multiKeySort(base, this.localSortKeys.map((k) => ({ field: k.key, order: k.order })))
		},

		/**
		 * Server pagination STATE (`{ total, page, pages, limit }`); null in
		 * source mode, which has no paging. Distinct from the `pagination`
		 * prop, which is the manifest's page-size config.
		 */
		paginationState() {
			return this.list ? this.list.pagination.value : null
		},

		/**
		 * The LOADED schema object (not the `schema` slug prop), forwarded to
		 * CnDataTable for type-aware cell rendering and schema-derived columns.
		 */
		tableSchema() {
			return (this.list && this.list.schema.value) || null
		},

		/** Active ordered sort keys, from the composable or local source state. */
		effectiveSortKeys() {
			return this.list ? this.list.sortKeys.value : this.localSortKeys
		},

		/** Primary sort key (mirrors `effectiveSortKeys[0]`) for CnDataTable. */
		effectiveSortKey() {
			return this.effectiveSortKeys[0]?.key ?? null
		},

		/** Primary sort direction (mirrors `effectiveSortKeys[0]`). */
		effectiveSortOrder() {
			return this.effectiveSortKeys[0]?.order ?? 'asc'
		},

		/**
		 * Resolved columns. A consumer-provided list wins. Otherwise, when a
		 * schema is loaded, return `[]` so CnDataTable derives the columns from
		 * it — the legacy `timestamp/actor/action/target/details` default matched
		 * no OpenRegister log schema and rendered five blank cells. `source` mode
		 * and a failed schema load still get that legacy default.
		 */
		resolvedColumns() {
			if (this.columns.length > 0) {
				return this.columns.map((c) => (typeof c === 'string' ? { key: c, label: this.humanise(c) } : c))
			}
			if (this.tableSchema) {
				return []
			}
			return legacyDefaultColumns()
		},

		/** Column slot names that the parent has provided (for pass-through). */
		slotColumns() {
			return Object.keys(this.$slots || {})
				.filter((name) => name.startsWith('column-'))
				.map((name) => name.replace('column-', ''))
		},

		/** Dialog heading: the entry's message when it has one, else its id. */
		detailTitle() {
			if (!this.detailRow) {
				return ''
			}
			const message = this.detailRow.message
			if (typeof message === 'string' && message !== '') {
				return message
			}
			const id = this.detailRow[this.rowKey]
			return id ? String(id) : t('nextcloud-vue', 'Log entry')
		},

		/** The clicked row's primitive fields, as CnDetailGrid items. */
		detailScalarItems() {
			return this.detailEntries
				.filter(([, value]) => !this.isBag(value))
				.map(([key, value]) => ({ label: this.propertyLabel(key), value: String(value) }))
		},

		/**
		 * The clicked row's nested fields. A bag of primitives (a stack trace's
		 * frames, an argument map) renders as its own labelled grid; anything
		 * deeper falls back to pretty-printed JSON.
		 */
		detailObjectBlocks() {
			return this.detailEntries
				.filter(([, value]) => this.isBag(value))
				.map(([key, value]) => {
					const entries = Object.entries(value)
					const flat = entries.every(([, v]) => v === null || typeof v !== 'object')
					return {
						key,
						label: this.propertyLabel(key),
						items: flat ? entries.map(([k, v]) => ({ label: this.humanise(k), value: String(v) })) : null,
						json: flat ? null : JSON.stringify(value, null, 2),
					}
				})
		},

		/**
		 * Stable signature of the RESOLVED fetch scope — the query deep-link
		 * filters plus the `filter` prop after route-param and `@`-token
		 * resolution. Reading through the same getter the fetch uses is what
		 * makes it exact: it tracks `$route`, `props.filter` and the injected
		 * workspace / app-config bags, and it changes only when the request the
		 * list would issue actually changes. Stringified so the watcher fires on
		 * content, not identity. Empty string in `source` mode (no list).
		 *
		 * @return {string} The serialized filter map.
		 */
		filterSignature() {
			if (!this.list) {
				return ''
			}
			return JSON.stringify(this.resolveFixedFilters())
		},

		/** The clicked row's renderable entries — `@self` and empties dropped. */
		detailEntries() {
			if (!this.detailRow) {
				return []
			}
			return Object.entries(this.detailRow)
				.filter(([key, value]) => key !== '@self' && value !== null && value !== undefined && value !== '')
		},
	},

	watch: {
		// ONE watcher over the whole fetch scope, rather than one per reactive
		// source that feeds it. `fixedFilters` is a plain getter re-read at fetch
		// time, so a refresh is all any of them needs — but watching them
		// individually got three things wrong:
		//
		//  - `$route.query` and `$route.params` both fire on a single navigation,
		//    so one route change issued TWO identical concurrent fetches, which
		//    `fetchCollection` does not dedup and whose responses can land in
		//    either order;
		//  - they fired on navigation AWAY as well, because the route updates
		//    before this component tears down. The refetch was then scoped by the
		//    DESTINATION route's query (`/cases?status=open` → `GET
		//    …/job_log?status=open`), overwriting the shared store collection that
		//    any other mounted widget on the same objectType reads;
		//  - a workspace / app-config bag mutation refetched even when no
		//    `@workspace.`/`@config.` token was in play, so a volatile bag reset a
		//    token-free page to page 1 on every write.
		//
		// The signature is the RESOLVED filter map, so it changes only when the
		// scope actually changes, and the route-name guard drops the fire that
		// belongs to the page being navigated to. No `immediate` — useListView
		// owns the initial fetch. This also covers a reactive `filter` prop
		// change, which had no watcher of its own at all.
		filterSignature(next, prev) {
			if (!this.list || next === prev) {
				return
			}
			// Guarded only when this page HAS a route name to compare against —
			// a router-less host, or one whose routes are unnamed, keeps the
			// unguarded behaviour rather than losing refetches to a comparison
			// that can never match.
			if (this._ownRouteName !== undefined && this.$route?.name !== this._ownRouteName) {
				return
			}
			this.list.refresh(1)
		},

		register(value, previous) {
			this.onSourcePropChange('register', value, previous)
		},

		schema(value, previous) {
			this.onSourcePropChange('schema', value, previous)
		},

		source(value, previous) {
			this.onSourcePropChange('source', value, previous)
		},

		// A `sourceFilters` page refetches from its first page when what it sends changes.
		sourceSignature(next, prev) {
			if (next === prev || next === '') {
				return
			}
			if (this._ownRouteName !== undefined && this.$route?.name !== this._ownRouteName) {
				return
			}
			this.resetCursor()
			this.fetch()
		},
	},

	created() {
		// The route this page belongs to, captured BEFORE any navigation can
		// change it — the `filterSignature` watcher's guard. CnPageRenderer mounts
		// a page when `$route.name === page.id`, so this is the page's own id.
		this._ownRouteName = this.$route ? this.$route.name : undefined
	},

	mounted() {
		this.applyControlDefaults()
		this.loadReferenceOptions()
		// In store mode useListView's own onMounted owns the initial fetch;
		// calling fetch() here too would double-request on every page load.
		if (!this.list) {
			this.fetch()
		}
	},

	beforeUnmount() {
		clearTimeout(this._textTimer)
	},

	methods: {
		tr(text) {
			return typeof this.cnTranslate === 'function' ? this.cnTranslate(text) : text
		},

		/**
		 * A select control's options for NcSelect, each with its index.
		 *
		 * @param {object} control The control.
		 * @return {Array<{index: number, label: string}>}
		 */
		selectOptions(control) {
			return (Array.isArray(control.options) ? control.options : []).map((option, index) => ({ index, label: this.tr((option && option.label) || String(index)) }))
		},

		/**
		 * The select option the address holds, or null.
		 *
		 * @param {object} control The control.
		 * @return {{index: number, label: string}|null}
		 */
		selectedOption(control) {
			const option = chosenOption(control, (this.$route && this.$route.query) || {})
			return option ? this.selectOptions(control)[control.options.indexOf(option)] : null
		},

		/**
		 * The reference option the address holds, or null. A value whose
		 * label has not loaded shows as itself.
		 *
		 * @param {object} control The control.
		 * @return {{id: string, label: string}|null}
		 */
		selectedReference(control) {
			const value = this.$route && this.$route.query ? this.$route.query[control.key] : undefined
			if (value === undefined || value === null || value === '') {
				return null
			}
			return (this.referenceOptions[control.key] || []).find((o) => String(o.id) === String(value)) || { id: String(value), label: String(value) }
		},

		/**
		 * A date range control's value from the address.
		 *
		 * @param {object} control The control.
		 * @return {{from: string, to: string, preset: string}|null}
		 */
		rangeValue(control) {
			const query = (this.$route && this.$route.query) || {}
			const from = query[`${control.key}[gte]`]
			const to = query[`${control.key}[lte]`]
			return from || to ? { from: from || '', to: to || '', preset: 'custom' } : null
		},

		/**
		 * Write one control's value to the address (`replace`); the list
		 * follows the query.
		 *
		 * @param {object} control The control.
		 * @param {unknown} value The value; null clears.
		 * @spec openspec/changes/logs-page-filter-controls/specs/logs-page-filter-controls/spec.md#requirement-a-filtered-log-view-is-a-link
		 */
		setControl(control, value) {
			if (!this.$router || typeof this.$router.replace !== 'function') {
				return
			}
			const query = queryWithControl((this.$route && this.$route.query) || {}, control, value)
			this.$router.replace({ query }).catch(() => {})
		},

		/**
		 * A text control's value: what is being typed, else the address.
		 *
		 * @param {object} control The control.
		 * @return {string}
		 */
		textValue(control) {
			if (Object.hasOwn(this.textDrafts, control.key)) {
				return this.textDrafts[control.key]
			}
			const value = this.$route && this.$route.query ? this.$route.query[control.key] : undefined
			return value === undefined || value === null ? '' : String(value)
		},

		/**
		 * Keep what is typed and write it to the address once typing pauses.
		 *
		 * @param {object} control The control.
		 * @param {string} value The typed text.
		 */
		setTextControl(control, value) {
			this.textDrafts = { ...this.textDrafts, [control.key]: value }
			clearTimeout(this._textTimer)
			this._textTimer = setTimeout(() => {
				this.setControl(control, String(value ?? '').trim() || null)
			}, 300)
		},

		/**
		 * The filter parameters a `sourceFilters` page sends: the `filter` map
		 * (route params resolved) under the controls' own values.
		 *
		 * @return {object} The parameters.
		 */
		sourceFilterParams() {
			const route = this.$route || {}
			return {
				...resolveFilterMap(this.filter, route.params || {}),
				...sourceParams(this.filterControls, route.query || {}),
			}
		},

		/**
		 * Everything a `source` request sends: the filters with `sourceFilters`,
		 * the cursor and page size with `cursorPagination`.
		 *
		 * @return {object} The query parameters.
		 */
		sourceRequestParams() {
			const params = this.sourceFilters ? this.sourceFilterParams() : {}
			if (this.cursorPagination) {
				params.cursor = this.cursor
				if (this.pagination && this.pagination.limit) {
					params.limit = this.pagination.limit
				}
			}
			return params
		},

		/** Back to the first cursor page. */
		resetCursor() {
			this.cursor = ''
			this.cursorStack = []
			this.nextCursor = null
		},

		/** Open the page after this one. */
		nextPage() {
			if (this.nextCursor === null) {
				return
			}
			this.cursorStack = [...this.cursorStack, this.cursor]
			this.cursor = String(this.nextCursor)
			this.fetch()
		},

		/** Open the page before this one. */
		previousPage() {
			if (this.cursorStack.length === 0) {
				return
			}
			const stack = [...this.cursorStack]
			this.cursor = stack.pop()
			this.cursorStack = stack
			this.fetch()
		},

		/**
		 * Label of one export button.
		 *
		 * @param {string} format The format.
		 * @return {string}
		 */
		exportLabel(format) {
			return t('nextcloud-vue', 'Export {format}', { format: String(format).toUpperCase() })
		},

		/**
		 * Export what the page shows in one format: save the file, or say the
		 * export was queued.
		 *
		 * @param {string} format The format.
		 * @return {Promise<void>}
		 */
		async exportAs(format) {
			if (!this.canExport || this.exporting) {
				return
			}
			this.exporting = true
			const dialogs = await import('@nextcloud/dialogs')
			try {
				const params = { ...(this.usesSource ? this.sourceRequestParams() : {}), format }
				if (this.cursorPagination) {
					params.cursor = ''
				}
				const response = await axios.get(prefixUrl(this.exportUrl), { params })
				const body = response?.data
				if (response?.status === 202 || (body && body.queued === true)) {
					dialogs.showSuccess((body && body.message) || t('nextcloud-vue', 'The export runs in the background. You get a notification when it is ready.'))
					return
				}
				const file = body && typeof body === 'object' && body.data && typeof body.data === 'object' ? body.data : body
				if (file && typeof file === 'object' && typeof file.content === 'string') {
					this.saveFile(file.content, file.filename || `export.${format}`, file.contentType || 'text/plain')
				} else if (typeof body === 'string') {
					this.saveFile(body, `export.${format}`, 'text/plain')
				} else {
					this.saveFile(JSON.stringify(body, null, 2), `export.${format}`, 'application/json')
				}
			} catch (err) {
				const reason = err?.response?.data?.error
				dialogs.showError(typeof reason === 'string' && reason !== '' ? reason : t('nextcloud-vue', 'Export failed'))
			} finally {
				this.exporting = false
			}
		},

		/**
		 * Let the browser save a file.
		 *
		 * @param {string} content The file content.
		 * @param {string} filename The file name.
		 * @param {string} contentType The media type.
		 */
		saveFile(content, filename, contentType) {
			const url = URL.createObjectURL(new Blob([content], { type: contentType }))
			const link = document.createElement('a')
			link.href = url
			link.download = filename
			document.body.appendChild(link)
			link.click()
			link.remove()
			URL.revokeObjectURL(url)
		},

		/** Preselect a date range's last N days when the address holds none. */
		applyControlDefaults() {
			const next = queryWithDefaults((this.$route && this.$route.query) || {}, this.controls)
			if (next && this.$router && typeof this.$router.replace === 'function') {
				this.$router.replace({ query: next }).catch(() => {})
			}
		},

		/**
		 * Read the options of every `reference` control once.
		 *
		 * @return {Promise<void>}
		 */
		async loadReferenceOptions() {
			for (const control of this.controls.filter((c) => c.type === 'reference' && c.optionsFrom)) {
				const from = control.optionsFrom
				try {
					const options = await loadOptionsFrom({ ...from, valueField: from.valueField || from.valueKey, labelField: from.labelField || from.labelKey })
					this.referenceOptions = { ...this.referenceOptions, [control.key]: options }
				} catch {
					this.referenceOptions = { ...this.referenceOptions, [control.key]: [] }
				}
			}
		},

		/**
		 * Capitalise + space a snake_case / camelCase key for a default column label.
		 *
		 * @param {string} key A log-entry property name, e.g. `'created_at'` or `'userAgent'`.
		 * @return {string} The sentence-cased label, e.g. `'Created at'` / `'User agent'`.
		 */
		humanise(key) {
			const spaced = String(key).replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').toLowerCase()
			return spaced.charAt(0).toUpperCase() + spaced.slice(1)
		},

		/**
		 * Label for a row property — the schema's own title when one is loaded.
		 *
		 * @param {string} key The property name.
		 * @return {string} The display label.
		 */
		propertyLabel(key) {
			const title = this.tableSchema?.properties?.[key]?.title
			return (typeof title === 'string' && title !== '') ? title : this.humanise(key)
		},

		/**
		 * Whether a value is a nested bag (object/array) rather than a scalar.
		 *
		 * @param {unknown} value The value to test.
		 * @return {boolean} True for non-null objects and arrays.
		 */
		isBag(value) {
			return value !== null && typeof value === 'object'
		},

		/**
		 * Fetch log entries from the resolved data source.
		 *
		 * Only used in `source` mode and in the legacy store fallback — the
		 * composable owns fetching whenever it is active.
		 */
		async fetch() {
			if (this.register && this.schema) {
				// Legacy fallback: a partial `store` prop that useListView
				// cannot drive (see setup). Unfiltered + unpaginated, as before.
				const store = this.store || useObjectStore()
				this.localLoading = true
				this.localError = null
				try {
					if (typeof store.registerObjectType === 'function') {
						store.registerObjectType(`${this.register}-${this.schema}`, this.schema, this.register)
					}
					if (typeof store.fetchCollection === 'function') {
						await store.fetchCollection(`${this.register}-${this.schema}`)
					}
					this.localRows = store.collections?.[`${this.register}-${this.schema}`] ?? []
				} catch (err) {
					this.localError = err
				} finally {
					this.localLoading = false
				}
				return
			}
			if (this.usesSource) {
				this.localLoading = true
				this.localError = null
				try {
					const params = this.sourceRequestParams()
					const response = Object.keys(params).length > 0
						? await axios.get(prefixUrl(this.source), { params })
						: await axios.get(prefixUrl(this.source))
					const body = response?.data
					if (this.cursorPagination) {
						const next = body && !Array.isArray(body) ? body.nextCursor : null
						this.nextCursor = next === undefined || next === null || next === '' ? null : next
					}
					if (Array.isArray(body)) {
						this.localRows = body
					} else if (body && Array.isArray(body.results)) {
						this.localRows = body.results
					} else if (body && Array.isArray(body.entries)) {
						this.localRows = body.entries
					} else {
						this.localRows = []
					}
				} catch (err) {
					this.localError = err
					this.localRows = []
				} finally {
					this.localLoading = false
				}
				return
			}
			// Misconfigured — surface a console warning so a developer notices.
			// eslint-disable-next-line no-console
			console.warn('[CnLogsPage] Neither register+schema nor source configured; rendering empty state.')
		},

		/**
		 * React to a data-source prop changing on a mounted page.
		 *
		 * Only the legacy / `source` paths can act on it, by refetching. Store
		 * mode cannot: the object type, its store registration and the
		 * `useListView` instance are all built once in `setup()` from the
		 * initial pair, so a new `register`/`schema` needs a remount to take
		 * effect (which CnPageRenderer does on a manifest page swap). That is
		 * documented on the props, but it used to happen in complete silence —
		 * a direct consumer rebinding the prop saw the old collection and no
		 * indication why. Warns in development only, once per change.
		 *
		 * @param {string} name The prop that changed.
		 * @param {unknown} value The new value.
		 * @param {unknown} previous The previous value.
		 * @return {void}
		 */
		onSourcePropChange(name, value, previous) {
			if (!this.list) {
				this.fetch()
				return
			}
			if (process.env.NODE_ENV !== 'production') {
				// eslint-disable-next-line no-console
				console.warn(`[CnLogsPage] \`${name}\` changed from "${previous}" to "${value}" on a mounted store-backed page. `
					+ 'The data source is bound once at setup, so this has no effect — remount the page (e.g. give it a '
					+ ':key) to pick up the new register/schema.')
			}
		},

		/**
		 * Apply a header sort. Server-side in store mode, client-side otherwise.
		 *
		 * @param {{key: string|null, order: string|null, keys?: Array<{key: string, order: string}>}} sort CnDataTable's sort payload.
		 */
		onSort(sort) {
			if (this.list) {
				this.list.onSort(sort)
				return
			}
			this.localSortKeys = Array.isArray(sort.keys)
				? sort.keys
				: (sort.key ? [{ key: sort.key, order: sort.order || 'asc' }] : [])
		},

		/**
		 * Navigate to a page of results.
		 *
		 * @param {number} page The 1-based page number.
		 */
		onPageChange(page) {
			this.list?.onPageChange(page)
		},

		/**
		 * Change the page size, returning to page 1.
		 *
		 * @param {number} size The new page size.
		 */
		onPageSizeChange(size) {
			this.list?.onPageSizeChange(size)
		},

		/**
		 * Handle a row-body click: navigate to `rowRoute` when one is declared,
		 * else open the detail dialog when `rowDetail` is set. Always re-emits
		 * so a host can do its own thing regardless. A ctrl/cmd/shift click
		 * opens `rowRoute` in a new tab.
		 *
		 * @param {object} row The clicked log entry.
		 * @param {MouseEvent} [event] The originating click event.
		 */
		onRowClick(row, event) {
			if (this.rowRoute) {
				markNewTabHandled(event, openRowTarget(event, { name: this.rowRoute, params: { id: row?.[this.rowKey] } }, this.$router))
			} else if (this.rowDetail) {
				this.detailRow = row
			}
			/**
			 * @event row-click Emitted when a log row's body is clicked. Payload: `(row, event)` — the log entry and the native click event.
			 * @type {object}
			 */
			this.$emit('row-click', row, event)
		},

		/**
		 * Handle a row-body middle click: open `rowRoute` in a new tab, never
		 * the detail dialog, and emit `row-aux-click` rather than `row-click`.
		 *
		 * @param {object} row The clicked log entry.
		 * @param {MouseEvent} event The originating auxclick event.
		 */
		onRowAuxClick(row, event) {
			if (this.rowRoute) {
				markNewTabHandled(event, openRowTarget(event, { name: this.rowRoute, params: { id: row?.[this.rowKey] } }, this.$router))
			}
			/**
			 * @event row-aux-click Emitted when a log row's body is middle-clicked. Payload: `(row, event)` — the log entry and the native auxclick event.
			 * @type {object}
			 */
			this.$emit('row-aux-click', row, event)
		},

		/** Close the row-detail dialog. */
		closeDetail() {
			this.detailRow = null
		},

		/**
		 * Re-fetch from the source. Exposed so refresh buttons in
		 * actionsComponent can call `$parent.refresh()`.
		 *
		 * @public
		 */
		refresh() {
			if (this.list) {
				this.list.refresh(1)
				return
			}
			this.resetCursor()
			this.fetch()
		},
	},
}
</script>

<style scoped>
.cn-logs-page__filters {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-end;
	gap: 12px;
	margin-bottom: 12px;
}

.cn-logs-page__filter {
	min-width: 200px;
}

.cn-logs-page__filter-label {
	display: block;
	margin-bottom: 4px;
	font-weight: 600;
}

/* Padding matches CnIndexPage / CnDetailPage (see css/index-page.css and
   css/detail-page.css) — a logs page had none at all, so its table ran flush
   into both edges of the app content area. Gaps are expressed in the same
   grid-baseline unit as the rest of the fleet rather than raw pixels. */
.cn-logs-page {
	display: flex;
	flex-direction: column;
	gap: calc(4 * var(--default-grid-baseline));
	padding: calc(5 * var(--default-grid-baseline));
	box-sizing: border-box;
}

.cn-logs-page__actions {
	display: flex;
	justify-content: flex-end;
	gap: calc(2 * var(--default-grid-baseline));
}

.cn-logs-page__loading,
.cn-logs-page__empty,
.cn-logs-page__error {
	display: flex;
	align-items: center;
	justify-content: center;
	min-height: 200px;
}

.cn-logs-page__export,
.cn-logs-page__cursor {
	display: flex;
	justify-content: flex-end;
	gap: calc(2 * var(--default-grid-baseline));
}

.cn-logs-page__pagination {
	margin-top: calc(3 * var(--default-grid-baseline));
}

.cn-logs-page__detail {
	display: flex;
	flex-direction: column;
	gap: calc(2 * var(--default-grid-baseline));
	padding: 0 calc(3 * var(--default-grid-baseline)) calc(3 * var(--default-grid-baseline));
}

.cn-logs-page__detail-heading {
	margin: calc(3 * var(--default-grid-baseline)) 0 0;
	font-weight: bold;
}

.cn-logs-page__detail-json {
	margin: 0;
	padding: calc(2 * var(--default-grid-baseline));
	overflow-x: auto;
	border-radius: var(--border-radius);
	background-color: var(--color-background-dark);
	font-family: monospace;
	white-space: pre;
}

/* Same breakpoint + step-down as CnDetailPage, so the three page types stay in
   sync on narrow viewports. */
@media (max-width: 768px) {
	.cn-logs-page {
		padding: calc(3 * var(--default-grid-baseline));
	}
}
</style>
