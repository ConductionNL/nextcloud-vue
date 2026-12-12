<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<component
		:is="linkTag"
		class="cn-kpi-card cn-delta-widget"
		:class="[
			{ 'cn-kpi-card--clickable': isLinked, 'cn-delta-widget--linked': isLinked, 'cn-kpi-card--board': isBoardLook },
			'cn-kpi-card--' + cardLayout,
			flat ? 'cn-kpi-card--flat' : 'cn-kpi-card--filled',
		]"
		v-bind="linkAttrs">
		<div
			v-if="content.icon && cardLayout !== 'stacked'"
			class="cn-kpi-card__icon cn-delta-widget__icon"
			:style="iconCircleStyle">
			<CnWidgetIcon :name="content.icon" :size="24" />
		</div>

		<div class="cn-kpi-card__body cn-delta-widget__body">
			<div v-if="content.label" class="cn-kpi-card__title cn-delta-widget__label" :title="resolvedLabel">
				{{ resolvedLabel }}
			</div>

			<div class="cn-kpi-card__value-row cn-delta-widget__value-row">
				<NcLoadingIcon v-if="displayLoading" :size="22" />
				<span v-else-if="displayError" class="cn-delta-widget__error" :title="displayError">—</span>
				<template v-else>
					<span class="cn-kpi-card__value cn-delta-widget__value" :style="valueStyle">{{ formattedCurrent }}</span>
					<span
						v-if="deltaPct !== null"
						class="cn-delta-widget__delta"
						:style="{ color: deltaColor }">
						<component :is="deltaIcon" :size="16" />
						{{ formattedDelta }}
					</span>
				</template>
			</div>

			<div v-if="!displayLoading && !displayError && content.caption" class="cn-kpi-card__label cn-delta-widget__caption">
				{{ resolvedCaption }}
			</div>
		</div>
	</component>
</template>

<script>
import { NcLoadingIcon } from '@nextcloud/vue'
import { inject, ref } from 'vue'
import TrendingDown from 'vue-material-design-icons/TrendingDown.vue'
import TrendingNeutral from 'vue-material-design-icons/TrendingNeutral.vue'
import TrendingUp from 'vue-material-design-icons/TrendingUp.vue'
import CnWidgetIcon from '../CnWidgetGrid/CnWidgetIcon.vue'
import { getByPath, useEndpointSource } from '../../composables/useEndpointSource.js'
import { normalizeLook } from '../../composables/useLook.js'
import widgetLink from '../../mixins/widgetLink.js'
import { widgetLoaded } from '../../mixins/widgetLoaded.js'
import { resolveObjectTokenContext } from '../../utils/detailObjectContext.js'
import { fetchAggregateValue } from '../../utils/fetchAggregate.js'
import { formatMetricValue, unwrapAppConfig } from '../../utils/formatMetric.js'
import { dropOptionalUnresolved, resolveFilterTokens, resolveFilterValue } from '../../utils/resolveFilterTokens.js'
import { sampleNumber } from '../../utils/sampleNumber.js'
import { STATUS_TEXT_COLORS } from '../../utils/statusColors.js'

// The canonical KPI card, shared with CnStatWidget and CnStatsBlock.
// Imported here so the tile is styled even when the consuming app pulls in
// components individually rather than through css/index.css.
import '../../css/kpi-card.css'

/**
 * CnDeltaWidget — an abstract comparison / delta KPI tile.
 *
 * Reads TWO scalars from OpenRegister's aggregation `/value` endpoint — a
 * `current` value and a `previous` value — and renders the current value
 * alongside the percentage change between them, with a directional arrow tinted
 * good/bad according to `goodDirection`. Use it for period-over-period KPIs
 * (e.g. "this month's revenue vs last month") by combining relative filter
 * tokens (`@monthStart`, `@quarterStart`, …) in each leg's filter. Nothing is
 * hard-coded — every fleet app gets the same editable delta tile (ADR-041).
 *
 * Resolved by its registry type key `delta`; reference it from a manifest
 * placement `{ id, type: 'delta', content: { label, source, format, ... } }`.
 *
 * Example content blob:
 * ```js
 * content: {
 *   label: 'Revenue (MTD)',
 *   icon: 'Cash',
 *   format: { style: 'currency', currency: 'EUR', decimals: 0 },
 *   source: {
 *     register: 'pipelinq', schema: 'lead', metric: 'sum', field: 'value',
 *     goodDirection: 'up',
 *     current: { filter: { status: 'won', closedAt: { gte: '@monthStart' } } },
 *     previous: { filter: { status: 'won', closedAt: { gte: '@monthStart-1mo', lt: '@monthStart' } } },
 *   },
 * }
 * ```
 *
 * ENDPOINT BINDING (Wave 2, #91) — instead of the two OpenRegister legs, the
 * tile can read BOTH values from one app REST payload through the shared
 * `useEndpointSource` engine (token-resolved params, request dedup + TTL
 * cache, `cn:page:refresh` / `cn:widget:refresh` subscription). Exactly ONE
 * of `source` | `endpointSource` may be configured (validator-enforced).
 * The pipelinq `previousPeriod` overview contract:
 * ```js
 * content: {
 *   label: 'Revenue',
 *   format: { style: 'currency', currency: 'EUR', decimals: 0 },
 *   endpointSource: {
 *     url: '/apps/pipelinq/api/analytics/commercial',
 *     params: { period: '@workspace.datePreset?' },
 *   },
 *   valueField: 'revenue',                    // current value (dot-path)
 *   previousField: 'previousPeriod.revenue',  // previous value (dot-path)
 *   // deltaField: 'revenueDeltaPct',         // OR a server-computed percent
 *   goodDirection: 'up',
 * }
 * ```
 */
export default {
	name: 'CnDeltaWidget',

	components: {
		NcLoadingIcon,
		CnWidgetIcon,
		TrendingUp,
		TrendingDown,
		TrendingNeutral,
	},

	mixins: [widgetLoaded, widgetLink],

	inject: {
		/**
		 * The look the app is drawn in (`board` or `nextcloud`), provided by
		 * CnAppRoot. The board look draws the screens' KPI tile.
		 */
		cnLook: { default: 'nextcloud' },
		/**
		 * Detail-page object context (`{ objectId, object }`) for `@objectId` /
		 * `@object.<field>` filter tokens. Null off a detail page.
		 */
		cnObjectContext: { default: null },
		/**
		 * v2 slot-grid detail context holder provided by CnPageRenderer —
		 * backfills the object token context where CnDetailPage is not an
		 * ancestor (#91 Wave 3).
		 */
		cnDetailObjectContext: { default: null },
		/**
		 * Page-level workspace context (a reactive `{ <key>: value }` map)
		 * provided by CnDashboardPage. Drives `@workspace.<param>` token
		 * resolution — e.g. the date-range pills publish `dateFrom` / `dateTo`,
		 * so a leg filter can scope to the picked window.
		 */
		cnWorkspaceContext: { default: () => ({}) },
		/**
		 * Page-level app config map (reactive `{ <key>: value }`) provided by
		 * CnDashboardPage / CnDetailPage. Resolves `@config.<key>` tokens in the
		 * `format.currency` / `format.prefix` / `format.suffix` strings (e.g. the
		 * reporting currency captured by the setup wizard). Defaults to `{}`.
		 */
		cnAppConfig: { default: () => ({}) },
		/**
		 * Host translate function provided by CnAppRoot as
		 * `cnTranslate: this.translate` (bound to the host app's id). The
		 * manifest-authored `content.label` / `content.caption` are run
		 * through it, exactly as CnStatWidget does. Defaults to an identity
		 * function so an untranslated key renders as itself.
		 */
		cnTranslate: { default: () => (key) => key },
	},

	props: {
		/**
		 * The widget's persisted configuration blob. An optional `route`
		 * (vue-router location), `clickRoute` (Wave-2 alias), or `link`
		 * (external href) turns the whole tile into a click-through target
		 * (see the widgetLink mixin).
		 *
		 * Wave 2 (#91): `endpointSource` (`{ url, method?, params?,
		 * responsePath? }`) reads BOTH legs from one app REST payload —
		 * `valueField` plucks the current value, `previousField` the previous
		 * value (the delta percent is computed client-side), or `deltaField`
		 * supplies a server-computed percent directly. Exactly one of
		 * `source` | `endpointSource`. `goodDirection` moves to the content
		 * top level in endpoint mode (`source.goodDirection` still wins for
		 * the OpenRegister form).
		 *
		 * @type {{label?: string, icon?: string, iconColor?: string, caption?: string, route?: (object|string), clickRoute?: (object|string), link?: string, format?: {style?: string, currency?: string, decimals?: number, prefix?: string, suffix?: string}, source?: {register?: string, schema?: string, metric?: string, field?: string, goodDirection?: ('up'|'down'), current?: {filter?: object}, previous?: {filter?: object}}, endpointSource?: {url: string, method?: string, params?: object, responsePath?: string}, valueField?: string, previousField?: string, deltaField?: string, goodDirection?: ('up'|'down')}}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * The widget is a miniature in a widget picker: it draws its
		 * `content.sampleValue` (and `content.samplePrevious`) and sends no request (no aggregate,
		 * endpoint, caption, limit or reference lookup).
		 *
		 * @type {boolean}
		 */
		preview: {
			type: Boolean,
			default: false,
		},

		/**
		 * Translate function. Falls back to the injected `cnTranslate`
		 * (itself an identity function by default). Provide explicitly when
		 * mounting CnDeltaWidget outside a CnAppRoot ancestor.
		 *
		 * @type {((key: string) => string)|null}
		 */
		translate: {
			type: Function,
			default: null,
		},
	},

	setup(props) {
		// Endpoint binding (Wave 2): the shared useEndpointSource engine owns
		// token resolution, request dedup + TTL caching, and the
		// cn:page:refresh / cn:widget:refresh subscriptions. No-op while
		// `content.endpointSource` is absent, so the two-leg OpenRegister
		// path below is untouched. Injects re-read in setup (same resolution
		// as the Options `inject` block — the CnChartWidget precedent).
		const objectCtxRaw = inject('cnObjectContext', null)
		const detailCtxRaw = inject('cnDetailObjectContext', null)
		const workspaceRaw = inject('cnWorkspaceContext', ref({}))
		const appConfigRaw = inject('cnAppConfig', ref({}))
		const unwrap = (v) => ((v && typeof v === 'object' && 'value' in v) ? v.value : v)
		const { data, loading, error, refetch } = useEndpointSource(
			() => (props.content && props.content.endpointSource) || null,
			{
				ctx: () => ({
					...(resolveObjectTokenContext(objectCtxRaw, detailCtxRaw) || {}),
					workspace: unwrap(workspaceRaw) || {},
					config: unwrap(appConfigRaw) || {},
				}),
			},
		)
		return { epData: data, epLoading: loading, epError: error, epRefetch: refetch }
	},

	data() {
		return {
			current: null,
			previous: null,
			loading: false,
			error: '',
		}
	},

	computed: {
		/**
		 * Effective translate function: the explicit `translate` prop when
		 * given, else the injected `cnTranslate` (identity by default).
		 *
		 * @return {(key: string) => string}
		 */
		effectiveTranslate() {
			return this.translate ?? this.cnTranslate
		},

		/**
		 * The tile label, run through the host translate function so a
		 * manifest-authored source string localises to the user's language.
		 *
		 * @return {string}
		 */
		resolvedLabel() {
			const label = this.content.label
			return label ? this.effectiveTranslate(label) : ''
		},

		/**
		 * The tile caption, run through the host translate function.
		 *
		 * @return {string}
		 */
		resolvedCaption() {
			const caption = this.content.caption
			return caption ? this.effectiveTranslate(caption) : ''
		},

		/**
		 * The unwrapped page-level app config map for `@config.*` token
		 * resolution. Always an object (defaults to `{}`).
		 *
		 * @return {object}
		 */
		configCtx() {
			const c = this.cnAppConfig
			const unwrapped = (c && typeof c === 'object' && 'value' in c) ? c.value : c
			return (unwrapped && typeof unwrapped === 'object') ? unwrapped : {}
		},

		/**
		 * The `content.format` spec with its `currency` / `prefix` / `suffix`
		 * `@config.<key>` tokens resolved against the page-level app config. A
		 * required token that stays unset is dropped so the downstream default
		 * applies (EUR for currency, empty for prefix/suffix) rather than being
		 * passed to `Intl.NumberFormat` as a literal `@config.…` (which throws).
		 *
		 * @return {object} The resolved format spec.
		 */
		resolvedFormat() {
			const fmt = this.content.format || {}
			const ctx = { config: this.configCtx }
			const out = { ...fmt }
			for (const key of ['currency', 'prefix', 'suffix']) {
				const raw = fmt[key]
				if (typeof raw !== 'string' || raw.charAt(0) !== '@') {
					continue
				}
				const resolved = resolveFilterValue(raw, ctx)
				out[key] = (typeof resolved === 'string' && resolved.charAt(0) === '@') ? undefined : resolved
			}
			return out
		},

		/** Inline style for the icon circle (tinted with iconColor). */
		iconCircleStyle() {
			const color = this.content.iconColor || this.content.valueColor || 'var(--color-primary-element)'
			return { color, backgroundColor: this.tint(color) }
		},

		/**
		 * Card orientation. Horizontal (icon beside the number) is the
		 * canonical KPI card; `content.layout: 'vertical'` stacks the icon
		 * above a centred number; `stacked` is the board's tile (no icon
		 * circle, a muted label above the number), the board look's default.
		 *
		 * @spec openspec/specs/kpi-card-family/spec.md#requirement-the-one-number-widgets-share-the-board-tile
		 * @return {'horizontal'|'vertical'|'stacked'}
		 */
		cardLayout() {
			const layout = (this.content || {}).layout
			if (layout === 'vertical' || layout === 'stacked') {
				return layout
			}
			// Board look: every KPI tile on the screens is stacked, as
			// CnStatWidget's, so a tile that names no layout takes it and the
			// one-number widgets read as one family (nextcloud-vue#3225). An
			// explicit `horizontal` stays.
			if (this.isBoardLook && layout === undefined) {
				return 'stacked'
			}
			return 'horizontal'
		},

		/**
		 * Whether the app is drawn in the board look (`cnLook`, provided by
		 * CnAppRoot).
		 *
		 * @spec openspec/specs/kpi-card-family/spec.md#requirement-the-one-number-widgets-share-the-board-tile
		 * @return {boolean}
		 */
		isBoardLook() {
			return normalizeLook(this.cnLook) === 'board'
		},

		/**
		 * Whether the card draws no box of its own. On by default — the tile
		 * is rendered inside a CnWidgetWrapper that already draws a card.
		 *
		 * @return {boolean}
		 */
		flat() {
			return (this.content || {}).flat !== false
		},

		/** Inline colour for the value, when the tile names one. */
		valueStyle() {
			return this.content.valueColor ? { color: this.content.valueColor } : {}
		},

		/**
		 * Whether the tile is endpoint-bound (Wave 2): a `content.endpointSource`
		 * with a `url` reads both legs from one shared payload instead of the
		 * two OpenRegister aggregation legs. Exactly one of `source` |
		 * `endpointSource` is allowed (validator-enforced); endpointSource
		 * wins when both slip through.
		 *
		 * @return {boolean}
		 */
		endpointMode() {
			const es = this.content.endpointSource
			return !!(es && es.url)
		},

		/**
		 * The current value for the active source: the payload value at
		 * `content.valueField` in endpoint mode, else the OpenRegister
		 * `current` leg.
		 *
		 * @return {number|string|null}
		 */
		effectiveCurrent() {
			if (!this.endpointMode) {
				return this.current
			}
			const v = getByPath(this.epData, this.content.valueField)
			return v === undefined ? null : v
		},

		/**
		 * The previous value for the active source: the payload value at
		 * `content.previousField` in endpoint mode, else the OpenRegister
		 * `previous` leg.
		 *
		 * @return {number|string|null}
		 */
		effectivePrevious() {
			if (!this.endpointMode) {
				return this.previous
			}
			const v = getByPath(this.epData, this.content.previousField)
			return v === undefined ? null : v
		},

		/**
		 * Loading state for the active source (endpoint or OpenRegister).
		 *
		 * @return {boolean}
		 */
		displayLoading() {
			return this.endpointMode ? this.epLoading : this.loading
		},

		/**
		 * Error message for the active source ('' = none).
		 *
		 * @return {string}
		 */
		displayError() {
			return this.endpointMode ? this.epError : this.error
		},

		/** The current value, number-formatted per content.format. */
		formattedCurrent() {
			return this.formatNumber(this.effectiveCurrent)
		},

		/**
		 * Percentage change current vs previous, or null when not computable.
		 * In endpoint mode a `content.deltaField` (a server-computed percent
		 * plucked from the payload) wins over the client-side computation.
		 */
		deltaPct() {
			if (this.endpointMode && this.content.deltaField) {
				const v = Number(getByPath(this.epData, this.content.deltaField))
				return Number.isFinite(v) ? v : null
			}
			const prev = Number(this.effectivePrevious)
			const cur = Number(this.effectiveCurrent)
			if (!Number.isFinite(prev) || prev === 0 || !Number.isFinite(cur)) {
				return null
			}
			return ((cur - prev) / Math.abs(prev)) * 100
		},

		/** The signed percentage, e.g. "+12.3%". */
		formattedDelta() {
			if (this.deltaPct === null) {
				return ''
			}
			const sign = this.deltaPct > 0 ? '+' : ''
			return `${sign}${this.deltaPct.toFixed(1)}%`
		},

		/** The arrow component for the delta direction. */
		deltaIcon() {
			if (this.deltaPct === null || Math.abs(this.deltaPct) < 0.05) {
				return 'TrendingNeutral'
			}
			return this.deltaPct > 0 ? 'TrendingUp' : 'TrendingDown'
		},

		/**
		 * Green when the change is in the configured good direction, else red.
		 * `source.goodDirection` (the OpenRegister form) wins; endpoint-bound
		 * tiles declare `content.goodDirection` at the top level.
		 */
		deltaColor() {
			if (this.deltaPct === null || Math.abs(this.deltaPct) < 0.05) {
				return 'var(--color-text-maxcontrast)'
			}
			const good = (this.content.source && this.content.source.goodDirection)
				|| this.content.goodDirection || 'up'
			const rising = this.deltaPct > 0
			const isGood = good === 'up' ? rising : !rising
			return isGood ? STATUS_TEXT_COLORS.success : STATUS_TEXT_COLORS.error
		},

		/** Stable signature so the watcher only refetches on real change. */
		sourceKey() {
			return JSON.stringify(this.content.source || {})
		},

		/** Merged detail-page object context (`{ objectId, object, register, schema }`) or null — both detail-surface injects (#91 Wave 3). */
		objectCtx() {
			return resolveObjectTokenContext(this.cnObjectContext, this.cnDetailObjectContext)
		},

		/** Unwrapped page-level workspace context map (always an object). */
		pageCtx() {
			const c = this.cnWorkspaceContext
			const v = (c && typeof c === 'object' && 'value' in c) ? c.value : c
			return v || {}
		},

		/** Workspace signature so the widget refetches when the date window changes. */
		workspaceKey() {
			return JSON.stringify(this.pageCtx || {})
		},
	},

	watch: {
		sourceKey() {
			this.fetchValues()
		},

		workspaceKey() {
			this.fetchValues()
		},
	},

	mounted() {
		this.fetchValues()
	},

	methods: {
		/**
		 * Derive a faint background tint for the icon circle from a colour.
		 *
		 * @param {string} color The base colour (hex or CSS var).
		 * @return {string} A translucent or token background.
		 */
		tint(color) {
			if (typeof color === 'string' && /^#([0-9a-f]{6})$/i.test(color)) {
				return color + '1f'
			}
			return 'var(--color-primary-element-light, rgba(0,130,201,0.1))'
		},

		/**
		 * Format a number per the content.format spec (number/currency/percent).
		 *
		 * @param {number|string|null} value The raw value.
		 * @return {string} The formatted string.
		 */
		formatNumber(value) {
			return formatMetricValue(value, this.resolvedFormat, unwrapAppConfig(this.cnAppConfig), null, this.effectiveTranslate)
		},

		/**
		 * Fetch the current and previous aggregates from OpenRegister.
		 *
		 * @return {Promise<void>}
		 */
		async fetchValues() {
			// A miniature draws its sample and reads nothing.
			if (this.preview) {
				this.current = sampleNumber(this.content.sampleValue)
				this.previous = sampleNumber(this.content.samplePrevious)
				this.error = ''
				return
			}
			// Endpoint-bound tiles are fetched by the shared useEndpointSource
			// engine (see setup) — the two-leg OpenRegister path must not fire.
			if (this.endpointMode) {
				this.current = null
				this.previous = null
				this.error = ''
				return
			}
			const s = this.content.source || {}
			if (!s.register || !s.schema) {
				this.current = null
				this.previous = null
				this.error = ''
				return
			}
			this.loading = true
			this.error = ''
			try {
				const base = { register: s.register, schema: s.schema, metric: s.metric, field: s.field }
				// Resolve `@workspace.*` (date-range pills) / `@objectId` / `@object.*`
				// per leg, then drop any optional `@workspace.<key>?` that stayed
				// unresolved (an unset window) so the leg falls back to its base
				// scope instead of sending a literal token. fetchAggregateValue does
				// NOT drop optional tokens itself, so we pre-resolve here.
				const ctx = { ...(this.objectCtx || {}), workspace: this.pageCtx }
				const curFilter = dropOptionalUnresolved(resolveFilterTokens((s.current && s.current.filter) || {}, ctx))
				const prevFilter = dropOptionalUnresolved(resolveFilterTokens((s.previous && s.previous.filter) || {}, ctx))
				const [cur, prev] = await Promise.all([
					fetchAggregateValue({ ...base, filter: curFilter }, ctx),
					fetchAggregateValue({ ...base, filter: prevFilter }, ctx),
				])
				this.current = cur
				this.previous = prev
			} catch (e) {
				this.error = (e && e.message) || 'error'
				this.current = null
				this.previous = null
			} finally {
				this.loading = false
			}
		},
	},
}
</script>

<style scoped>
/*
 * The card itself — its box, body stack, icon circle, title and value
 * typography — is the CANONICAL KPI card in src/css/kpi-card.css, shared with
 * CnStatWidget and CnStatsBlock. This tile is the one the canonical look was
 * modelled on, and it used to draw that look from its OWN copy of the rules
 * here: a 44px circle, a 16px gap, a 1.8em value. That copy is exactly how a
 * "canonical" card ends up with a second definition, so it is gone. What is
 * left is only what belongs to THIS widget: the delta chip and the error glyph.
 */

/* The percentage-change chip beside the value. Tinted good/bad at runtime from
 * `goodDirection`, so the colour is an inline style, not a class. */
.cn-delta-widget__delta {
	display: inline-flex;
	align-items: center;
	gap: 2px;
	font-size: var(--cn-kpi-label-size, 13px);
	font-weight: var(--cn-kpi-title-weight, 600);
}

/* The dash shown when the number could not be fetched. It stands where the
 * value stands, so it takes the value's size and weight — only the colour
 * differs, because a failure is not a number. */
.cn-delta-widget__error {
	font-size: var(--cn-kpi-value-size, 2rem);
	font-weight: var(--cn-kpi-value-weight, 700);
	line-height: var(--cn-kpi-value-line, 1.1);
	color: var(--cn-kpi-label-color, var(--color-text-maxcontrast));
}
</style>
