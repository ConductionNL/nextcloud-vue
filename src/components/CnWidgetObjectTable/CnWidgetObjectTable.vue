<!--
  CnWidgetObjectTable — built-in v2 widget wrapping CnDataTable.

  Referenced in v2 manifests via `widgetKey: "object-table"`. Renders the
  table on the shared CnWidgetWrapper chrome (title + standard overflow
  Actions menu: Refresh / Documentation / Request a feature) and forwards
  all data props to CnDataTable so the table itself is a transparent
  pass-through.

  ADR-049 enrichment: a declarative token-resolved `source` drives
  CnDataTable's existing self-fetch (externally supplied `rows` always win),
  the compact-list surface (hideHeader / borderless / rowRoute /
  viewAllRoute / emptyText / rowIcon / #footer) passes straight through,
  and a declarative `actions[]` renders row-scoped actions via CnRowActions
  plus widget-scoped `object-op` create affordances in the footer.

  Spec: REQ-MVR-006 (manifest-v2-renderer) — built-in widget: object-table
  Spec: openspec/specs/manifest-v2-renderer/spec.md
-->
<template>
	<!-- `refreshing` mirrors the endpoint fetch so the chrome's Refresh
	     action spins (and stays disabled) for the real duration of an
	     in-flight refetch. -->
	<component
		:is="hideWrapper ? 'CnWidgetHostShell' : 'CnWidgetWrapper'"
		v-bind="hideWrapper ? {} : { title, widgetId, documentationUrl, flush: true, refreshing: epLoading }">
		<div class="cn-widget-object-table">
			<!-- An endpoint read that was refused, failed or came back short
			     says so; a refused or failed read shows no table, so it is
			     never mistaken for an empty one. -->
			<CnEndpointNotice
				v-if="endpointActive"
				:error="epError"
				:refused="epRefused"
				:truncated="epTruncated"
				:truncatedText="endpointText('truncatedText')"
				:awaitingRequest="epAwaitingRequest"
				:requestLabel="endpointText('requestLabel')"
				:requestHint="endpointText('requestHint')"
				:requestDisabled="epBlocked"
				@request="epRequest" />
			<CnDataTable
				v-if="!(endpointActive && (epError || epAwaitingRequest))"
				ref="dataTable"
				v-bind="{ ...innerProps, ...$attrs }"
				@sort="onHeaderSort"
				@columnFilter="onHeaderFilter">
				<!-- Forward every host-supplied CnDataTable scoped slot verbatim
				     (#footer { total, shown }, #empty, #column-<key>, …). The
				     #row-actions slot is NOT forwarded while the widget renders
				     its own declarative actions[] menu. -->
				<template v-for="(_, name) in forwardedScopedSlots" #[name]="slotData">
					<!-- @slot Any CnDataTable scoped slot, forwarded verbatim — e.g. #footer ({ total, shown }), #empty, #column-<key>. #row-actions is withheld while the declarative actions[] menu renders. -->
					<slot :name="name" v-bind="slotData" />
				</template>
				<template v-if="rowScopedActions.length > 0" #row-actions="{ row }">
					<CnRowActions :actions="mappedRowActions" :row="row" :rowLabel="rowActionsLabel(row)" />
				</template>
			</CnDataTable>

			<!-- `footnote`: a muted line under the table, through the host
			     translate; not while a refused or failed read shows no table. -->
			<p
				v-if="footnote && !(endpointActive && (epError || epAwaitingRequest))"
				class="cn-widget-object-table__footnote"
				data-testid="cn-widget-object-table-footnote">
				{{ cnTranslate(footnote) }}
			</p>

			<!-- Widget-scoped object-op create affordance: `create` has no row
			     to mutate, so it renders in the list footer, never inside the
			     per-row actions menu (ADR-049 / list-widget-enrichment). -->
			<div v-if="exportCsv && !(endpointActive && (epError || epAwaitingRequest))" class="cn-widget-object-table__footer cn-widget-object-table__footer--export">
				<NcButton
					variant="tertiary"
					data-testid="cn-widget-export-csv"
					:disabled="csvRows.length === 0"
					@click="downloadCsv">
					<template #icon>
						<DownloadIcon :size="20" />
					</template>
					{{ t('nextcloud-vue', 'Export CSV') }}
				</NcButton>
			</div>

			<div v-if="createActions.length > 0" class="cn-widget-object-table__footer">
				<NcButton
					v-for="action in createActions"
					:key="action.id || action.label"
					variant="tertiary"
					:data-testid="`cn-widget-create-${action.id || 'action'}`"
					@click="onActionTriggered(action, null)">
					<template v-if="action.icon" #icon>
						<CnIcon :name="action.icon" :size="20" />
					</template>
					{{ action.label }}
				</NcButton>
			</div>

			<!-- A rejected write (OpenRegister RBAC) surfaces here — local row
			     state is never mutated on failure (the store only writes its
			     caches on success). -->
			<p v-if="opError" class="cn-widget-object-table__error" data-testid="cn-widget-object-table-error">
				{{ opError }}
			</p>

			<CnConfirmDialog
				v-if="confirmAction"
				ref="confirmDialog"
				:dialogTitle="confirmAction.label"
				:message="confirmMessage"
				:variant="confirmAction.op === 'delete' ? 'error' : 'primary'"
				:confirmLabel="confirmAction.label"
				@confirm="onConfirmConfirmed"
				@close="closeConfirm" />
		</div>
	</component>
</template>

<script>
import { subscribe, unsubscribe } from '@nextcloud/event-bus'
import { translate as t } from '@nextcloud/l10n'
import { NcButton } from '@nextcloud/vue'
import { inject, ref } from 'vue'
import DownloadIcon from 'vue-material-design-icons/Download.vue'
import CnConfirmDialog from '../../dialogs/CnConfirmDialog.vue'
import CnDataTable from '../CnDataTable/CnDataTable.vue'
import { getByPath, useEndpointSource } from '../../composables/useEndpointSource.js'
import { useObjectStore } from '../../store/useObjectStore.js'
import { dispatchAction, interpolateActionTarget, resolveObjectOpType } from '../../utils/actionsDispatcher.js'
import { resolveObjectTokenContext } from '../../utils/detailObjectContext.js'
import { headerFilterParams, nextHeaderFilters, withSortableColumns } from '../../utils/headerFilterState.js'
import { localHeaderRows } from '../../utils/localHeaderRows.js'
import { objectDisplayName } from '../../utils/objectName.js'
import { pageFilter, pageSort } from '../../utils/pageControls.js'
import { readPath } from '../../utils/readPath.js'
import { dropOptionalUnresolved, hasUnresolvedTokens, resolveFilterTokens } from '../../utils/resolveFilterTokens.js'
import { compileRowClass } from '../../utils/rowClassRules.js'
import { fieldsFromSchema } from '../../utils/schema.js'
import { CnEndpointNotice } from '../CnEndpointNotice/index.js'
import { CnIcon } from '../CnIcon/index.js'
import { rowsToCsv } from '../CnIndexPage/rowsToCsv.js'
import { CnRowActions } from '../CnRowActions/index.js'
import { CnWidgetWrapper } from '../CnWidgetWrapper/index.js'
// Chrome-less pass-through used when `hideWrapper` is set (see hostShell.js
// for why it lives in its own module).
import { CnWidgetHostShell } from './hostShell.js'

/**
 * CnWidgetObjectTable — built-in v2 widget wrapping CnDataTable.
 *
 * Renders a data table on the shared CnWidgetWrapper chrome, which supplies
 * the widget title and the standard overflow Actions menu (Refresh /
 * Documentation / Request a feature). All data props are forwarded to the
 * inner CnDataTable; the chrome props (`title`, `documentationUrl`,
 * `widgetId`) are consumed by the wrapper and not passed down.
 *
 * A declarative `source` makes the widget self-fetch from OpenRegister:
 * `source.filter` is token-resolved with the shared `resolveFilterTokens`
 * grammar (`@me`, `@today`, `@workspace.*`, `?`-optional clauses dropped
 * when unresolved via `dropOptionalUnresolved`), `source.order` /
 * `source.limit` drive the fetch, and an `@resolve:` register sentinel is
 * passed through unexpanded (resolution is the host loader's job).
 * Externally supplied `rows` always win — the pre-existing pass-through
 * interface is unchanged.
 *
 * Wave 2 (#91): a declarative `endpointSource` (`{ url, method?, params?,
 * responsePath? }`) is the alternative to the OpenRegister `source` — rows
 * come from an app REST endpoint's payload at `responsePath`, fetched by the
 * shared `useEndpointSource` engine (token-resolved params, request dedup +
 * short-TTL cache, `cn:page:refresh` / `cn:widget:refresh` subscription).
 * Exactly one of `source` | `endpointSource`; columns / formatters /
 * `rowRoute` / `actions` apply unchanged on top of endpoint rows.
 *
 * A declarative `actions[]` array renders `patch` / `delete` `object-op`
 * actions (and reused `handler` / `open-modal` / `open-page` / `navigate`
 * actions) per row through `CnRowActions`; an `object-op` `create` action
 * renders as a widget-scoped footer affordance. `delete` is ALWAYS
 * confirm-gated through `CnConfirmDialog`; `patch` / `create` confirm only
 * on `confirm: true`. Mutations dispatch via the shared object store —
 * the manifest declares intent only, OpenRegister RBAC is the authority,
 * and a rejected write surfaces as an error without local mutation.
 *
 * A declarative `rowClass` (#91) — `[{ when: { field, op?, value }, class }]` reusing
 * the shared `visibleWhen` predicate grammar — is compiled into CnDataTable's
 * `rowClass` function so overdue / at-risk rows can be highlighted from the manifest
 * (a host-supplied `rowClass` FUNCTION still passes straight through).
 */
export default {
	name: 'CnWidgetObjectTable',

	components: { CnDataTable, CnEndpointNotice, DownloadIcon, CnWidgetWrapper, CnWidgetHostShell, CnRowActions, CnIcon, NcButton, CnConfirmDialog },

	inject: {
		/**
		 * Detail-page object context (`{ objectId, object, register, schema }`)
		 * provided by CnDetailPage — enables `@objectId` / `@object.<field>`
		 * tokens in `source.filter`. Null on dashboards.
		 */
		cnObjectContext: { default: null },
		/**
		 * v2 slot-grid detail context holder (`{ value: { objectData, schema,
		 * objectType, objectId, register, store } | null }`) provided by
		 * CnPageRenderer — backfills the object token context so
		 * `@objectId` / `@object.<field>` resolve on detail surfaces where
		 * CnDetailPage is not an ancestor (#91 Wave 3).
		 */
		cnDetailObjectContext: { default: null },
		/**
		 * Page-level workspace context (reactive `ref({})`) provided by
		 * CnDashboardPage — enables `@workspace.<key>` tokens in
		 * `source.filter`. Null on pages that don't provide it.
		 */
		cnWorkspaceContext: { default: null },
		/**
		 * Pre-bound `dispatchAction` provided by CnPageRenderer (router,
		 * registry, handlers, openModal already wired). Used for the reused
		 * non-mutating action types; falls back to a direct `dispatchAction`
		 * call when mounted outside a CnPageRenderer tree.
		 */
		cnDispatchAction: { default: null },
		/** The app's translate, for manifest-authored strings. */
		cnTranslate: { default: () => (key) => key },
	},

	inheritAttrs: false,

	props: {
		/**
		 * Widget title shown in the CnWidgetWrapper header.
		 */
		title: {
			type: String,
			default: () => t('nextcloud-vue', 'Table'),
		},

		/**
		 * Documentation link surfaced in the widget's overflow Actions menu.
		 * Empty (the default) hides the Documentation item; the Refresh and
		 * Request-a-feature items always render.
		 */
		documentationUrl: {
			type: String,
			default: '',
		},

		/**
		 * Stable id forwarded to the widget chrome for the Refresh /
		 * Request-a-feature payloads.
		 */
		widgetId: {
			type: String,
			default: '',
		},

		/**
		 * Render content-only, WITHOUT the widget's own CnWidgetWrapper
		 * chrome. Set by hosts that already provide the card chrome — e.g.
		 * CnDashboardPage's dashboard widget grid, whose registry branch
		 * wraps every catalog widget in its own CnWidgetWrapper (a naive
		 * mount would double-card). Default `false` keeps the pre-existing
		 * self-chromed v2 rendering byte-for-byte.
		 */
		hideWrapper: {
			type: Boolean,
			default: false,
		},

		/** Register slug. Forwarded to CnDataTable. */
		register: {
			type: String,
			default: null,
		},

		/** Schema slug. Forwarded to CnDataTable. */
		schema: {
			type: String,
			default: null,
		},

		/**
		 * Column definitions. Forwarded to CnDataTable — bare string keys OR
		 * the object form (`{ key, label, sortable, width, cellClass,
		 * formatter, widget, format, aggregate }`) both pass straight through.
		 *
		 * A column that holds a reference shows the referenced object's label
		 * with `labelField` (the property to show) and/or `resolve`
		 * (`{ register, schema, labelField? }`, where the reference points).
		 * Without `resolve` the target is read off the source schema's `$ref`
		 * for that property. Such a column renders as an `fkResolve` cell.
		 *
		 * @type {Array<object|string>}
		 */
		columns: {
			type: Array,
			default: () => [],
		},

		/** Rows array. Forwarded to CnDataTable. External rows always win over `source`. */
		rows: {
			type: Array,
			default: () => [],
		},

		/** Loading state. Forwarded to CnDataTable. */
		loading: {
			type: Boolean,
			default: false,
		},

		/**
		 * Declarative self-fetch source (ADR-049). When set and no external
		 * `rows` are supplied, the widget resolves `filter` @-tokens and
		 * drives CnDataTable's existing self-fetch with the resolved filter,
		 * `order`, and `limit`. `register` MAY carry an `@resolve:` sentinel —
		 * it is passed through unexpanded. `extend` (#91 Wave 3) forwards
		 * OpenRegister `_extend[]` values (e.g. `["calculations"]`) on the
		 * fetch so virtual/declarative calc fields ride along and render as
		 * ordinary columns. Default `null` keeps the pre-existing
		 * pass-through behaviour byte-for-byte.
		 *
		 * @type {{register?: string, schema?: string, filter?: object, order?: object, limit?: number, extend?: string[]}|null}
		 */
		source: {
			type: Object,
			default: null,
		},

		/**
		 * Endpoint data binding (Wave 2, #91) — the alternative to the
		 * OpenRegister `source` for rows an app REST endpoint computes (e.g. a
		 * per-source performance report). Rows come from the payload at
		 * `responsePath` (a dot-path; the plucked value must be an array —
		 * anything else renders as empty). `params` values use the shared
		 * filter-token grammar (`@workspace.dateFrom?`, `@me`, `@today±Nd`, …)
		 * and re-resolve + refetch when the page context changes. Requests are
		 * deduped + short-TTL cached per (url+params) by the shared
		 * `useEndpointSource` engine, which also subscribes to
		 * `cn:page:refresh` / `cn:widget:refresh`. Exactly one of `source` |
		 * `endpointSource` (validator-enforced); external `rows` still win
		 * over both. `columns` / formatters / `rowRoute` / `actions` apply
		 * unchanged on top of endpoint rows.
		 *
		 * @type {{url: string, method?: string, params?: object, responsePath?: string}|null}
		 */
		endpointSource: {
			type: Object,
			default: null,
		},

		/**
		 * Declarative actions (unified manifest action shape — `handler` |
		 * `open-modal` | `open-page` | `navigate` | `object-op`). `object-op`
		 * `patch` / `delete` (and every non-mutating type) render per row via
		 * CnRowActions; `object-op` `create` renders as a widget-scoped footer
		 * affordance. `delete` always confirms; `patch` / `create` confirm on
		 * `confirm: true`. Authorization-shaped fields on an action have no
		 * effect — OpenRegister RBAC is the only authority.
		 *
		 * @type {Array<object>}
		 */
		actions: {
			type: Array,
			default: () => [],
		},

		/**
		 * Hide the column-header row. Forwarded to CnDataTable — the compact
		 * dashboard-list surface.
		 */
		hideHeader: {
			type: Boolean,
			default: false,
		},

		/**
		 * Drop CnDataTable's card chrome (border, radius, shadow) so the table
		 * sits flush inside the widget card. Forwarded to CnDataTable.
		 */
		borderless: {
			type: Boolean,
			default: false,
		},

		/**
		 * Fit the table to the tile: the title column (a column's `grow: true`,
		 * else `title` or `name`, else the first) shrinks and ends in an
		 * ellipsis so the trailing columns stay visible. On by default; pass
		 * `false` for the table's own auto layout. Forwarded to CnDataTable.
		 *
		 * @spec openspec/specs/narrow-object-table-widgets/spec.md#requirement-a-narrow-object-table-keeps-its-trailing-columns-in-view
		 */
		fitWidth: {
			type: Boolean,
			default: true,
		},

		/**
		 * Show an "Export CSV" button under the table that downloads the rows
		 * it holds, one column per table column headed by its label. The
		 * values are the row values, not the formatted cell text, so a
		 * spreadsheet can compute with them.
		 */
		exportCsv: {
			type: Boolean,
			default: false,
		},

		/**
		 * The name a page header `export` action uses to ask this table for
		 * its rows as CSV (`{ type: "export", exportId }`), so the page's
		 * "Download" downloads this table. Empty: no header download.
		 */
		exportId: {
			type: String,
			default: '',
		},

		/**
		 * The downloaded file's name without `.csv`. Defaults to the title,
		 * slugged, else `export`.
		 */
		exportFileName: {
			type: String,
			default: '',
		},

		/**
		 * Route NAME for row-click navigation. Mapped onto CnDataTable's
		 * `rowClickRoute` as `{ name: rowRoute, params: { id } }` with the
		 * row's `id` (or `@self.id`). Empty (the default) = no navigation.
		 */
		rowRoute: {
			type: String,
			default: '',
		},

		/**
		 * The row field (a dot-path) holding the id `rowRoute` opens, for a row
		 * that links to another record (a payment row opening its case:
		 * `rowIdField: "case"`). Empty (the default) uses the row's own id; a
		 * row whose field is empty does not link.
		 *
		 * @spec openspec/specs/object-table/spec.md#requirement-a-row-can-link-to-the-record-a-field-names
		 */
		rowIdField: {
			type: String,
			default: '',
		},

		/**
		 * The name of the route param the row's id fills when `rowRoute` opens,
		 * for a detail route whose param is not called `id` (`rowRouteParam:
		 * "objectId"`). Empty (the default) fills `id`.
		 *
		 * @spec openspec/specs/object-table/spec.md#requirement-a-row-can-fill-a-named-route-param
		 */
		rowRouteParam: {
			type: String,
			default: '',
		},

		/**
		 * Client-side row cap, forwarded to CnDataTable (`0` = all rows).
		 * This is what makes `viewAllRoute` reachable for `endpointSource`
		 * tables: the endpoint's full payload stays the `totalRowCount`
		 * while CnDataTable renders only the first `limit` rows, so the
		 * "View all" footer condition (total > shown) can finally hold.
		 * The OpenRegister `source` mode keeps using `source.limit` (an
		 * explicit assignment that wins over this passthrough).
		 */
		limit: {
			type: Number,
			default: 0,
		},

		/**
		 * Rows per page: the board's pager under the table ("4 of 7", page
		 * buttons, Next), forwarded to CnDataTable. It pages the rows the
		 * widget holds; with a `source`, `source.limit` is how many are read
		 * (OpenRegister's default page otherwise). 0 (the default) shows no
		 * pager.
		 *
		 * @spec openspec/specs/object-table/spec.md#requirement-an-object-table-can-page-its-rows
		 */
		pageSize: {
			type: Number,
			default: 0,
		},

		/**
		 * vue-router route object for the "View all" footer link. Forwarded
		 * to CnDataTable (footer shows when the rows are a `limit`-ed subset).
		 *
		 * @type {object|null}
		 */
		viewAllRoute: {
			type: Object,
			default: null,
		},

		/** "View all" footer label, through the app's translate. Forwarded to CnDataTable. */
		viewAllLabel: {
			type: String,
			default: undefined,
		},

		/** Text shown when there are no rows, through the app's translate. Forwarded to CnDataTable. */
		emptyText: {
			type: String,
			default: undefined,
		},

		/**
		 * A link under the empty state, `{ label, route }` (a URL or a
		 * vue-router location). Forwarded to CnDataTable; null shows the
		 * empty text alone.
		 *
		 * @type {{label: string, route: (string|object)}|null}
		 */
		emptyAction: {
			type: Object,
			default: undefined,
		},

		/**
		 * App wording for an unavailable personal lens (a `source.filter._recent`
		 * tile on an instance that does not log reads), keyed `<lens>.<reason>`
		 * or `<reason>`. Forwarded to CnDataTable, which shows the library's
		 * object-neutral text without it.
		 *
		 * @spec openspec/specs/personal-lens-availability/spec.md#requirement-an-unavailable-lens-explains-its-empty-page
		 */
		lensReasonTexts: {
			type: Object,
			default: undefined,
		},

		/**
		 * Leading per-row icon: a static MDI icon name string, or a function
		 * `(row) => iconName`. Forwarded to CnDataTable.
		 *
		 * @type {string|((row: object) => string)|null}
		 */
		rowIcon: {
			type: [String, Function],
			default: null,
		},

		/**
		 * Column heads that sort, as the index table's: `true` for every
		 * column, or the keys that do. A column's own `sortable` wins. The
		 * sort goes out with the widget's fetch (`source`), replacing
		 * `source.order` while it is set; `endpointSource` rows are sorted
		 * here.
		 */
		sortable: {
			type: [Boolean, Array],
			default: false,
		},

		/**
		 * Column heads with the index table's filter button. A header filter
		 * goes out with the widget's fetch (`source`) as the same parameters
		 * the index page sends; `endpointSource` rows are filtered here.
		 */
		filterable: {
			type: Boolean,
			default: false,
		},

		/**
		 * A muted line under the table (DqTermijnen Ingebrekestellingen
		 * "Een ingebrekestelling telt pas ..."), through the host translate.
		 *
		 * @spec openspec/specs/object-table-footnote/spec.md#requirement-an-object-table-can-carry-a-footnote
		 */
		footnote: {
			type: String,
			default: '',
		},

		/**
		 * Per-row CSS class binding (#91). Two forms:
		 *  - a FUNCTION `(row) => string` — passed straight through to
		 *    CnDataTable's `rowClass` (the pre-existing host-supplied contract).
		 *  - an ARRAY of declarative rules `[{ when: { field, op?, value }, class }]`
		 *    compiled here into that function. Each rule adds its `class` to a
		 *    row when the shared `visibleWhen` predicate holds against the row:
		 *    `field` is a dot-path into the row, `op` is `eq|neq|gt|gte|lt|lte`
		 *    (default `eq`), `value` is the literal right-hand side. Rules are
		 *    evaluated in order and every matching `class` is space-joined, so an
		 *    overdue / at-risk row can be highlighted declaratively from a
		 *    manifest with no bespoke function. Default `null` = no row class.
		 *
		 * @type {((row: object) => string)|Array<{when: {field: string, op?: string, value: unknown}, class: string}>|null}
		 */
		rowClass: {
			type: [Function, Array],
			default: null,
		},
	},

	emits: ['object-op'],

	setup(props) {
		// Endpoint binding (Wave 2, #91): the shared useEndpointSource engine
		// owns token resolution, request dedup + TTL caching, and the
		// cn:page:refresh / cn:widget:refresh subscriptions (the widget's own
		// `widgetId` is matched against widget-scoped refresh payloads).
		// No-op while `endpointSource` is null, so the OpenRegister `source`
		// self-fetch path is untouched. Injects re-read in setup (same
		// resolution as the Options `inject` block).
		const objectCtxRaw = inject('cnObjectContext', null)
		const detailCtxRaw = inject('cnDetailObjectContext', null)
		const workspaceRaw = inject('cnWorkspaceContext', ref(null))
		const appConfigRaw = inject('cnAppConfig', ref({}))
		const unwrap = (v) => ((v && typeof v === 'object' && 'value' in v) ? v.value : v)
		// External rows always win — and suppress the request entirely (the
		// pre-existing "when rows are provided, no API calls are made"
		// contract), so the getter resolves to null while `rows` are supplied.
		const { data, body, loading, error, refused, truncated, blocked, awaitingRequest, request, refetch } = useEndpointSource(
			() => ((props.rows && props.rows.length > 0) ? null : props.endpointSource),
			{
				ctx: () => ({
					...(resolveObjectTokenContext(objectCtxRaw, detailCtxRaw) || {}),
					workspace: unwrap(workspaceRaw) || {},
					config: unwrap(appConfigRaw) || {},
				}),
				widgetId: () => props.widgetId,
			},
		)
		return { epData: data, epBody: body, epLoading: loading, epError: error, epRefused: refused, epTruncated: truncated, epBlocked: blocked, epAwaitingRequest: awaitingRequest, epRequest: request, epRefetch: refetch }
	},

	data() {
		return {
			/** The sort a column head set (`sortable`), or null for `source.order`. */
			headerSort: null,
			/** The column-head filters (`filterable`), `{ paramKey: values[] }`. */
			headerFilters: {},
			/** Error message from the last rejected object-op write ('' = none). */
			opError: '',
			/** @type {object|null} The object-op action awaiting confirmation (null = no dialog). */
			confirmAction: null,
			/** @type {object|null} The row the pending confirm-gated action targets. */
			confirmRow: null,
			/** Where each label column's references point, read off the source schema, by column key. */
			refTargets: {},
		}
	},

	computed: {
		/**
		 * The merged detail-page object context for token resolution — both
		 * detail-surface injects, holder fields backfilling (#91 Wave 3) —
		 * or null on surfaces (dashboards) that don't provide one.
		 *
		 * @return {object|null}
		 */
		objectCtx() {
			return resolveObjectTokenContext(this.cnObjectContext, this.cnDetailObjectContext)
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
		 * Token-resolution context merged from the detail-page object context
		 * and the page-level workspace bag (`@workspace.<key>`).
		 *
		 * @return {object}
		 */
		tokenCtx() {
			const base = this.objectCtx ? { ...this.objectCtx } : {}
			base.workspace = this.workspaceCtx || {}
			return base
		},

		/**
		 * `source.filter` with every @-token resolved against `tokenCtx`, then
		 * with any UNRESOLVED OPTIONAL clause (`@workspace.<key>?`) dropped —
		 * an optional clause simply shows all rows until its context is set.
		 *
		 * @return {object}
		 */
		resolvedFilter() {
			const filter = pageFilter(this.source && this.source.pageControls, this.workspaceCtx, this.source && this.source.filter)
			return dropOptionalUnresolved(resolveFilterTokens(filter, this.tokenCtx))
		},

		/**
		 * Whether a REQUIRED context token in `source.filter` is still
		 * unresolved — the widget then skips the fetch instead of querying the
		 * whole register.
		 *
		 * @return {boolean}
		 */
		waitingForContext() {
			return !!this.source && hasUnresolvedTokens(this.resolvedFilter)
		},

		/**
		 * Whether the Wave-2 `endpointSource` drives the rows: a usable
		 * endpoint config and no external rows (external rows always win).
		 *
		 * @return {boolean}
		 */
		endpointActive() {
			return !!(this.endpointSource && this.endpointSource.url)
				&& (!this.rows || this.rows.length === 0)
		},

		/**
		 * Rows resolved from the endpoint payload. The payload (after the
		 * `responsePath` pluck the shared engine applies) must be an ARRAY;
		 * anything else renders as an empty table rather than crashing the
		 * column renderer.
		 *
		 * @return {Array<object>}
		 */
		endpointRows() {
			return Array.isArray(this.epData) ? this.epData : []
		},

		/**
		 * The rows the CSV export writes: the endpoint rows, else the
		 * external rows.
		 *
		 * @return {Array<object>}
		 */
		csvRows() {
			return this.endpointActive ? this.endpointRows : (this.rows || [])
		},

		/**
		 * Whether the declarative `source` drives a self-fetch: a usable
		 * source, no external rows (external rows always win), no active
		 * endpoint binding (exactly-one-of — endpointSource wins when both
		 * slip past the validator), and no unresolved required token.
		 *
		 * @return {boolean}
		 */
		selfFetchActive() {
			return !!(this.source && this.source.register && this.source.schema)
				&& (!this.rows || this.rows.length === 0)
				&& !this.endpointActive
				&& !this.waitingForContext
		},

		/**
		 * Query params handed to CnDataTable's self-fetch: the resolved filter
		 * as direct field params (OpenRegister object-search shape),
		 * `_order[field]` entries from `source.order`, and — when
		 * `source.limit` is set — `_limit` of limit + 1 so CnDataTable's
		 * View-all footer can detect that more rows exist while the display
		 * caps at `limit`.
		 *
		 * IN-lists: an ARRAY filter value (either directly on the field or via
		 * the `{ in: [...] }` operator form) is emitted as the bare field with
		 * the array value, which axios serializes as repeated bracket params
		 * (`field[]=a&field[]=b`) — the same shape `buildQueryString` /
		 * `useObjectStore` send and the only IN form OpenRegister parses (a
		 * `field[in]`-style key is NOT understood server-side). Empty arrays
		 * are skipped (no constraint).
		 *
		 * @return {object}
		 */
		resolvedFetchParams() {
			const src = this.source || {}
			const params = {}
			// A page sort control (`source.pageControls.sort`) replaces the order.
			// An entry with `rank` (a sort by an enum's rank) is the record list's:
			// this table pages, and a rank order over pages needs the server.
			const picked = pageSort(src.pageControls, this.workspaceCtx, null)
			const chosen = picked && !Array.isArray(picked.rank) ? picked : null
			const order = this.headerSort ? { [this.headerSort.field]: this.headerSort.dir } : (chosen ? { [chosen.field]: chosen.dir } : (src.order || {}))
			for (const [field, dir] of Object.entries(order)) {
				params[`_order[${field}]`] = dir === 'desc' ? 'desc' : 'asc'
			}
			if (typeof src.limit === 'number' && src.limit > 0) {
				// Under a pager `limit` is how many rows the pages hold, not a
				// "View all" cap that needs to see one more.
				params._limit = this.pageSize > 0 ? src.limit : src.limit + 1
			}
			// `source.extend` (#91 Wave 3): forwarded as OR's repeated
			// `_extend[]` param so virtual/declarative fields (e.g.
			// `calculations` — procest daysOverdue) ride the fetch and are
			// displayable as ordinary columns. Serialized by the shared
			// query builder (array value → repeated `key[]`).
			if (Array.isArray(src.extend) && src.extend.length > 0) {
				params._extend = src.extend.filter((e) => typeof e === 'string' && e !== '')
			}
			const filter = this.resolvedFilter
			if (filter && typeof filter === 'object') {
				for (const [k, v] of Object.entries(filter)) {
					if (Array.isArray(v)) {
						if (v.length > 0) {
							params[k] = v
						}
					} else if (v && typeof v === 'object') {
						for (const [op, ov] of Object.entries(v)) {
							if (op === 'in' && Array.isArray(ov)) {
								// OR's IN form is the bare repeated field param.
								if (ov.length > 0) {
									params[k] = ov
								}
							} else {
								params[`${k}[${op}]`] = ov
							}
						}
					} else if (v !== '' && v !== null && v !== undefined) {
						params[k] = v
					}
				}
			}
			return { ...params, ...headerFilterParams(this.headerFilters) }
		},

		/**
		 * Columns that ask for the label of the object they reference
		 * (`labelField` or `resolve`) and draw no cell widget of their own.
		 *
		 * @return {Array<object>}
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-dashboard-table-shows-a-referenced-objects-label
		 */
		refLabelColumns() {
			return (this.columns || []).filter((col) => col && typeof col === 'object' && !col.widget
				&& ((typeof col.labelField === 'string' && col.labelField !== '') || (col.resolve && typeof col.resolve === 'object')))
		},

		/**
		 * The columns handed to CnDataTable: a label column whose target is
		 * known renders as an `fkResolve` cell; every other column as given.
		 *
		 * @return {Array<object|string>}
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-dashboard-table-shows-a-referenced-objects-label
		 */
		renderedColumns() {
			if (this.refLabelColumns.length === 0) {
				return this.columns
			}
			return this.columns.map((col) => {
				if (!this.refLabelColumns.includes(col)) {
					return col
				}
				const target = this.refTargetOf(col)
				if (!target) {
					return col
				}
				const labelField = (col.resolve && typeof col.resolve.labelField === 'string' && col.resolve.labelField) || col.labelField || 'name'
				return { ...col, widget: 'fkResolve', widgetProps: { ...(col.widgetProps || {}), register: target.register, schema: target.schema, labelField } }
			})
		},

		/**
		 * The label columns whose target has to be read off the source schema.
		 *
		 * @return {string[]} Their keys.
		 */
		schemaRefKeys() {
			return this.refLabelColumns.filter((col) => !this.explicitTarget(col)).map((col) => col.key)
		},

		/** @return {string} The label columns to look up and the source schema, to read again when either changes. */
		refTargetsKey() {
			const src = this.source || {}
			return `${src.register || ''}/${src.schema || ''}:${this.schemaRefKeys.join('|')}`
		},

		/**
		 * `$props` minus the chrome props (`title`, `documentationUrl`,
		 * `widgetId`, `hideWrapper`) and the widget-only props (`source`,
		 * `endpointSource`, `actions`, `rowRoute`), so they are consumed here
		 * and never forwarded to the inner CnDataTable. `undefined` values are
		 * dropped so CnDataTable's own prop defaults apply. When the
		 * declarative `source` is active it supplies `register` / `schemaId` /
		 * `fetchParams` / `limit`; an `@resolve:` register sentinel passes
		 * through unexpanded. When the Wave-2 `endpointSource` is active it
		 * supplies the resolved `rows` + `loading` instead — columns,
		 * formatters, and row navigation apply unchanged on top.
		 *
		 * @return {object}
		 */
		innerProps() {
			const { title, documentationUrl, widgetId, hideWrapper, source, endpointSource, actions, rowRoute, rowIdField, rowRouteParam, rowClass, schema, exportCsv, exportFileName, exportId, sortable, filterable, footnote, ...rest } = this.$props
			const inner = {}
			for (const [k, v] of Object.entries(rest)) {
				if (v !== undefined) {
					inner[k] = v
				}
			}
			// The manifest writes these in English; a host that already
			// translated them passes its words, which translate to themselves.
			for (const key of ['viewAllLabel', 'emptyText']) {
				if (typeof inner[key] === 'string' && inner[key] !== '') {
					inner[key] = this.cnTranslate(inner[key])
				}
			}
			// This widget's `schema` is a slug, while CnDataTable's `schema` is a
			// schema object, so it is not forwarded. Nor is it mapped to `schemaId`:
			// that would turn on CnDataTable's unscoped self-fetch whenever the
			// widget's own rows are empty. Self-fetch comes from `source` alone.
			// `rowClass` is consumed here (function or declarative rules[]) and
			// forwarded to CnDataTable as a compiled `(row) => class` function.
			if (this.compiledRowClass) {
				inner.rowClass = this.compiledRowClass
			}
			if (this.refLabelColumns.length > 0) {
				inner.columns = this.renderedColumns
			}
			if (this.endpointActive && this.columns.some((col) => col && typeof col === 'object' && col.labelPath)) {
				inner.columns = this.labelledColumns(inner.columns || this.columns)
			}
			// Header sort and filter (`sortable`, `filterable`): the server sorts
			// and filters a self-fetch; endpoint rows are sorted and filtered here.
			if ((this.selfFetchActive || this.endpointActive) && (this.sortable !== false || this.filterable)) {
				inner.columns = withSortableColumns(inner.columns || this.columns, this.sortable)
				inner.filterable = this.filterable
				inner.activeFilters = this.headerFilters
				if (this.headerSort) {
					inner.sortKey = this.headerSort.field
					inner.sortOrder = this.headerSort.dir
				}
			}
			if (this.selfFetchActive) {
				inner.register = this.source.register
				inner.schemaId = this.source.schema
				inner.fetchParams = this.resolvedFetchParams
				if (typeof this.source.limit === 'number' && this.source.limit > 0 && !(this.pageSize > 0)) {
					inner.limit = this.source.limit
				}
			}
			if (this.endpointActive) {
				inner.rows = localHeaderRows(this.endpointRows, this.headerSort, this.headerFilters)
				inner.loading = this.epLoading || this.loading
			}
			if (this.rowRoute) {
				inner.rowClickRoute = this.rowRouteFn
			}
			return inner
		},

		/**
		 * The effective `rowClass` function forwarded to CnDataTable. A
		 * host-supplied FUNCTION passes straight through; a declarative
		 * rules[] array is compiled into a `(row) => string` that space-joins
		 * every rule whose shared `visibleWhen` predicate holds against the
		 * row (`field` dot-path + `op` + `value`). Null when `rowClass` is
		 * unset or an empty array — the widget then forwards nothing so
		 * CnDataTable's own default applies.
		 *
		 * @return {?(row: object) => string} The row-class function, or null.
		 */
		compiledRowClass() {
			return compileRowClass(this.rowClass)
		},

		/**
		 * Row-click navigation function derived from the `rowRoute` route
		 * name (CnDataTable's `rowClickRoute` shape).
		 *
		 * @return {(row: object) => (object|null)} A vue-router location, or null for a row with no id.
		 */
		rowRouteFn() {
			return (row) => {
				const id = this.rowIdField
					? readPath(row, this.rowIdField)
					: row && (row.id || (row['@self'] && row['@self'].id))
				return id !== null && id !== undefined && id !== '' && typeof id !== 'object' ? { name: this.rowRoute, params: { [this.rowRouteParam || 'id']: String(id) } } : null
			}
		},

		/**
		 * Actions rendered per row: every non-`object-op` type plus
		 * `object-op` `patch` / `delete` (they mutate THAT row's object).
		 *
		 * @return {Array<object>}
		 */
		rowScopedActions() {
			return (this.actions || []).filter((a) => a && (a.type !== 'object-op' || a.op === 'patch' || a.op === 'delete'))
		},

		/**
		 * `object-op` `create` actions — widget-scoped (no row to mutate), so
		 * they render in the list footer, never in the row menu.
		 *
		 * @return {Array<object>}
		 */
		createActions() {
			return (this.actions || []).filter((a) => a && a.type === 'object-op' && a.op === 'create')
		},

		/**
		 * Row-scoped actions mapped onto the CnRowActions shape: label + icon
		 * pass through, `object-op` `delete` renders destructive, and the
		 * handler routes back through the widget's confirm-gated dispatcher.
		 * `visibleWhen` and `visible` pass through, so CnRowActions decides per
		 * row whether the entry shows.
		 *
		 * @return {Array<object>}
		 */
		mappedRowActions() {
			return this.rowScopedActions.map((action) => ({
				label: action.label,
				icon: action.icon,
				destructive: action.type === 'object-op' && action.op === 'delete',
				handler: (row) => this.onActionTriggered(action, row),
				...(action.visibleWhen ? { visibleWhen: action.visibleWhen } : {}),
				...(action.visible !== undefined ? { visible: action.visible } : {}),
			}))
		},

		/**
		 * Host-supplied CnDataTable scoped slots to forward (keys only). The
		 * `row-actions` slot is withheld while the widget renders its own
		 * declarative actions menu.
		 *
		 * @return {object}
		 */
		forwardedScopedSlots() {
			const out = {}
			for (const name of Object.keys(this.$slots || {})) {
				if (name === 'row-actions' && this.rowScopedActions.length > 0) {
					continue
				}
				out[name] = true
			}
			return out
		},

		/**
		 * Confirmation question for the pending confirm-gated action —
		 * destructive copy for `delete`, a generic confirm otherwise.
		 *
		 * @return {string}
		 */
		confirmMessage() {
			if (this.confirmAction && this.confirmAction.op === 'delete') {
				return t('nextcloud-vue', 'Are you sure you want to delete this item? This action cannot be undone.')
			}
			return t('nextcloud-vue', 'Are you sure you want to continue?')
		},
	},

	watch: {
		refTargetsKey() {
			this.loadRefTargets()
		},
	},

	mounted() {
		this.loadRefTargets()
		if (this.exportId !== '') {
			this.onHeaderExport = (payload) => {
				if (payload && payload.exportId === this.exportId) {
					this.downloadCsv()
				}
			}
			subscribe('cn:widget:export', this.onHeaderExport)
		}
	},

	beforeUnmount() {
		if (this.onHeaderExport) {
			unsubscribe('cn:widget:export', this.onHeaderExport)
		}
	},

	methods: {
		/**
		 * A column head's sort (`sortable`): it replaces `source.order` until
		 * it is cleared.
		 *
		 * @param {{key: string|null, order: string|null}} payload CnDataTable's sort.
		 * @return {void}
		 * @spec openspec/specs/table-widget-header-controls/spec.md
		 */
		onHeaderSort(payload) {
			const key = payload && payload.key
			this.headerSort = key ? { field: key, dir: payload.order === 'desc' ? 'desc' : 'asc' } : null
		},

		/**
		 * A column head's filter (`filterable`), kept with the others.
		 *
		 * @param {{key: string, params: object}} payload CnDataTable's column-filter.
		 * @return {void}
		 * @spec openspec/specs/table-widget-header-controls/spec.md
		 */
		onHeaderFilter(payload) {
			this.headerFilters = nextHeaderFilters(this.headerFilters, payload)
		},

		t,

		/**
		 * A string the `endpointSource` block carries, through the app's
		 * translate ('' when absent).
		 *
		 * @param {string} key The key in the block.
		 * @return {string} The translated text.
		 */
		endpointText(key) {
			const text = this.endpointSource && this.endpointSource[key]
			return typeof text === 'string' && text !== '' ? this.cnTranslate(text) : ''
		},

		/**
		 * Columns whose `labelPath` names their heading in the endpoint's
		 * whole response, so an endpoint can say what a column measures (a
		 * working-hours column counted on the calendar or approximated). The
		 * `label` stays the heading until the response names one.
		 *
		 * @param {Array<object|string>} columns The columns.
		 * @return {Array<object|string>} The columns with response-named headings.
		 */
		labelledColumns(columns) {
			return columns.map((col) => {
				if (!col || typeof col !== 'object' || !col.labelPath) {
					return col
				}
				const named = getByPath(this.epBody, col.labelPath)
				return (typeof named === 'string' && named !== '') ? { ...col, label: named } : col
			})
		},

		/**
		 * Download the rows as CSV with the table's columns (#exportCsv).
		 *
		 * @return {void}
		 */
		downloadCsv() {
			const columns = (this.innerProps.columns || this.columns || [])
				.map((col) => (typeof col === 'string' ? { key: col, label: col } : col))
			const csv = rowsToCsv(this.csvRows, columns)
			const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
			const url = URL.createObjectURL(blob)
			const link = document.createElement('a')
			const name = String(this.exportFileName || this.title || 'export').trim().toLowerCase()
				.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'export'
			link.href = url
			link.download = `${name}.csv`
			document.body.appendChild(link)
			link.click()
			link.remove()
			URL.revokeObjectURL(url)
		},

		/**
		 * Entry point for every declarative action trigger (row menu or
		 * footer create button). `object-op` `delete` ALWAYS confirms;
		 * `patch` / `create` confirm only when the action sets
		 * `confirm: true`; everything else dispatches immediately.
		 *
		 * @param {object} action The manifest action.
		 * @param {object|null} row The row for row-scoped actions (null for create).
		 * @return {Promise<void>|void}
		 */
		onActionTriggered(action, row) {
			if (action && action.type === 'object-op' && (action.op === 'delete' || action.confirm === true)) {
				this.confirmAction = action
				this.confirmRow = row
				return
			}
			return this.runAction(action, row)
		},

		/**
		 * Confirm-dialog primary button: run the pending action and report
		 * the outcome back into the dialog's result phase.
		 *
		 * @return {Promise<void>}
		 */
		async onConfirmConfirmed() {
			const outcome = await this.runAction(this.confirmAction, this.confirmRow)
			const dialog = this.$refs.confirmDialog
			if (dialog) {
				dialog.setResult(outcome.ok ? { success: true } : { error: outcome.error })
			}
		},

		/**
		 * Close/cancel the confirm dialog and clear the pending action.
		 */
		/**
		 * The row's name for its action menu ("Actions for <name>", #2186): the
		 * first column's value, else the object's display name.
		 *
		 * @param {object} row The row.
		 * @return {string} The name, '' when the row has none.
		 */
		rowActionsLabel(row) {
			const first = (this.columns || []).find((col) => col && typeof col === 'object' && typeof col.key === 'string' && col.key !== '')
			const value = first ? readPath(row || {}, first.key) : undefined
			if (typeof value === 'string' || typeof value === 'number') {
				return String(value)
			}
			return objectDisplayName(row || {})
		},

		closeConfirm() {
			this.confirmAction = null
			this.confirmRow = null
		},

		/**
		 * Dispatch an action. Non-mutating types go through the page's
		 * pre-bound `cnDispatchAction` (falling back to a bare
		 * `dispatchAction`); for `handler` actions the row is appended as the
		 * final handler argument so row context reaches the registry function.
		 * `object-op` actions dispatch via the shared object store — a
		 * rejected (RBAC) write surfaces `opError` and mutates NO local state;
		 * a success clears the error and refreshes the self-fetched rows.
		 *
		 * @param {object} action The manifest action.
		 * @param {object|null} row The target row (null for create).
		 * @return {Promise<{ok: boolean, error?: string}>}
		 */
		async runAction(action, row) {
			if (!action) {
				return { ok: false, error: '' }
			}
			if (action.type !== 'object-op') {
				let wrapped = action
				if (!action.type || action.type === 'handler') {
					wrapped = { ...action, args: [...(action.args || []), row] }
				} else if (action.type === 'navigate' && row) {
					// A row's navigate reads that row: `{objectId}` / `@objectId` is its id, `@object.<field>` its fields.
					wrapped = { ...action, target: interpolateActionTarget(action.target, { objectId: row.id, object: row }) }
				}
				if (typeof this.cnDispatchAction === 'function') {
					this.cnDispatchAction(wrapped)
				} else {
					dispatchAction(wrapped, { router: this.$router || null })
				}
				return { ok: true }
			}

			const store = this.getObjectStore()
			const result = await dispatchAction(action, {
				objectStore: store,
				source: this.source,
				row,
			})
			const ok = !(result === null || result === false || result === undefined)
			if (!ok) {
				const error = this.readStoreError(store)
				this.opError = error
				return { ok: false, error }
			}
			this.opError = ''
			this.refresh()
			/**
			 * @event object-op Emitted after a successful declarative mutation
			 * so a host that supplies external `rows` can refetch them.
			 * @type {{action: object, row: (object|null), result: unknown}}
			 */
			this.$emit('object-op', { action, row, result })
			return { ok: true }
		},

		/**
		 * Re-run the active fetch: the endpoint binding (force-refetch past
		 * the shared cache) or the inner CnDataTable's self-fetch. No-op when
		 * the widget is fed external rows.
		 */
		refresh() {
			if (this.endpointActive) {
				this.epRefetch()
				return
			}
			const table = this.$refs.dataTable
			if (this.selfFetchActive && table && typeof table.fetchData === 'function') {
				table.fetchData()
			}
		},

		/**
		 * Where a label column's references point when the column says so
		 * itself (`resolve.register` and `resolve.schema`).
		 *
		 * @param {object} col The column.
		 * @return {{register: string, schema: string}|null}
		 */
		explicitTarget(col) {
			const r = col && col.resolve
			if (r && typeof r === 'object' && typeof r.register === 'string' && r.register !== '' && typeof r.schema === 'string' && r.schema !== '') {
				return { register: r.register, schema: r.schema }
			}
			return null
		},

		/**
		 * Where a label column's references point: the column's `resolve`, else
		 * the source schema's `$ref` for the property, else null (the column
		 * then shows the raw value).
		 *
		 * @param {object} col The column.
		 * @return {{register: string, schema: string}|null}
		 */
		refTargetOf(col) {
			return this.explicitTarget(col) || this.refTargets[col.key] || null
		},

		/**
		 * Read the source schema once and note, for each label column without a
		 * `resolve`, the register and schema its property's `$ref` names. A
		 * failed or missing schema leaves those columns showing raw values.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-dashboard-table-shows-a-referenced-objects-label
		 */
		async loadRefTargets() {
			const keys = this.schemaRefKeys
			const src = this.source
			if (keys.length === 0 || !src || typeof src.register !== 'string' || src.register === '' || src.register.startsWith('@') || typeof src.schema !== 'string' || src.schema === '') {
				return
			}
			const store = this.getObjectStore()
			if (!store || typeof store.fetchSchema !== 'function') {
				return
			}
			const type = resolveObjectOpType(store, { register: src.register, schema: src.schema }, { exactSchema: true })
			const schema = await store.fetchSchema(type).catch(() => null)
			if (!schema || typeof schema !== 'object') {
				return
			}
			const fields = fieldsFromSchema(schema, { includeReadOnly: true })
			const found = {}
			for (const key of keys) {
				const field = fields.find((f) => f.key === key)
				const ref = field && field.reference
				if (ref && ref.schema !== undefined && ref.schema !== null) {
					found[key] = { register: ref.register || src.register, schema: String(ref.schema) }
				}
			}
			this.refTargets = { ...this.refTargets, ...found }
		},

		/**
		 * The shared object store instance, or null when no Pinia is active
		 * (`dispatchAction` then warns and no-ops).
		 *
		 * @return {object|null}
		 */
		getObjectStore() {
			try {
				return useObjectStore()
			} catch {
				return null
			}
		},

		/**
		 * Human-readable message for the last store error on this widget's
		 * source type (RBAC rejection, network failure, …).
		 *
		 * @param {object|null} store The object store used for the dispatch.
		 * @return {string}
		 */
		readStoreError(store) {
			try {
				if (store && this.source) {
					const type = resolveObjectOpType(store, this.source)
					const err = store.errors && store.errors[type]
					if (err && err.message) {
						return err.message
					}
				}
			} catch {
				// fall through to the generic message
			}
			return t('nextcloud-vue', 'The operation was rejected')
		},
	},
}
</script>

<style scoped>
.cn-widget-object-table {
	width: 100%;
}

.cn-widget-object-table__footnote {
	margin: 12px 0 0;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
	line-height: normal;
}

.cn-widget-object-table__footer {
	display: flex;
	gap: 4px;
	padding: 4px 8px;
	border-top: 1px solid var(--color-border);
}

.cn-widget-object-table__error {
	color: var(--color-text-error, var(--color-error-text));
	font-size: 0.85em;
	margin: 4px 8px 0;
}
</style>
