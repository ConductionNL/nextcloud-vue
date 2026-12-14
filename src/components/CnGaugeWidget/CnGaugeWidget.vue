<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<component
		:is="linkTag"
		v-if="isBoardLook"
		class="cn-kpi-card cn-kpi-card--stacked cn-kpi-card--board cn-gauge-widget cn-gauge-widget--board"
		:class="{ 'cn-kpi-card--clickable': isLinked, 'cn-gauge-widget--linked': isLinked }"
		v-bind="linkAttrs">
		<!-- Board look: the screens' stacked KPI tile, as CnStatWidget and
		     CnDeltaWidget draw it (nextcloud-vue#3225): the muted label, the
		     percentage as the number, then the bar and "value / target" as the
		     caption. The Nextcloud look keeps the label-and-percentage head row. -->
		<div class="cn-kpi-card__body cn-gauge-widget__body">
			<div v-if="content.label" class="cn-kpi-card__title cn-gauge-widget__label" :title="resolvedLabel">
				{{ resolvedLabel }}
			</div>
			<div class="cn-kpi-card__value-row">
				<NcLoadingIcon v-if="loading" :size="22" />
				<span v-else-if="error" class="cn-kpi-card__value cn-gauge-widget__pct" :title="error">—</span>
				<span v-else class="cn-kpi-card__value cn-gauge-widget__pct">{{ pctLabel }}</span>
			</div>
			<div class="cn-gauge-widget__track">
				<div
					class="cn-gauge-widget__fill"
					:style="{ width: fillWidth, backgroundColor: barColor }" />
			</div>
			<span v-if="!loading && !error" class="cn-kpi-card__label cn-kpi-card__caption-line cn-gauge-widget__foot">
				<span class="cn-gauge-widget__value">{{ formattedValue }}</span> <span class="cn-gauge-widget__target">/ {{ formattedTarget }}</span>
			</span>
		</div>
	</component>
	<component
		:is="linkTag"
		v-else
		class="cn-gauge-widget"
		:class="{ 'cn-gauge-widget--linked': isLinked }"
		v-bind="linkAttrs">
		<div class="cn-gauge-widget__head">
			<span v-if="content.label" class="cn-gauge-widget__label">{{ resolvedLabel }}</span>
			<span class="cn-gauge-widget__pct" :style="{ color: pctColor }">
				<NcLoadingIcon v-if="loading" :size="16" />
				<span v-else-if="error" :title="error">—</span>
				<template v-else>{{ pctLabel }}</template>
			</span>
		</div>

		<div class="cn-gauge-widget__track">
			<div
				class="cn-gauge-widget__fill"
				:style="{ width: fillWidth, backgroundColor: barColor }" />
		</div>

		<div v-if="!loading && !error" class="cn-gauge-widget__foot">
			<span class="cn-gauge-widget__value">{{ formattedValue }}</span>
			<span class="cn-gauge-widget__target">/ {{ formattedTarget }}</span>
		</div>
	</component>
</template>

<script>
import { NcLoadingIcon } from '@nextcloud/vue'
import { normalizeLook } from '../../composables/useLook.js'
import widgetLink from '../../mixins/widgetLink.js'
import { widgetLoaded } from '../../mixins/widgetLoaded.js'
import { fetchAggregateValue } from '../../utils/fetchAggregate.js'
import { formatMetricValue, unwrapAppConfig } from '../../utils/formatMetric.js'
import { resolveFilterValue } from '../../utils/resolveFilterTokens.js'
import { sampleNumber } from '../../utils/sampleNumber.js'
import { STATUS_FILL_COLORS, STATUS_TEXT_COLORS } from '../../utils/statusColors.js'

// The stacked board tile the gauge takes in the board look.
import '../../css/kpi-card.css'

/**
 * CnGaugeWidget — an abstract utilization / progress-to-target gauge.
 *
 * Reads a `value` scalar from OpenRegister's aggregation `/value` endpoint and
 * compares it against a `target` (either a static number or a second
 * aggregate), rendering the ratio as a labelled progress bar whose fill
 * percentage and colour reflect utilization. Optional warning / danger
 * thresholds recolour the bar (e.g. green under 80%, amber 80–100%, red over
 * 100%). Use it for budget burn, quota usage, pipeline coverage, SLA capacity,
 * etc. Editable in-app like every catalog widget (ADR-041).
 *
 * Resolved by its registry type key `gauge`; reference it from a manifest
 * placement `{ id, type: 'gauge', content: { label, source, target, ... } }`.
 *
 * Example content blob:
 * ```js
 * content: {
 *   label: 'Pipeline coverage',
 *   format: { style: 'currency', currency: 'EUR', decimals: 0 },
 *   source: { register: 'pipelinq', schema: 'lead', metric: 'sum', field: 'value', filter: { status: 'open' } },
 *   target: { kind: 'static', value: 500000 },
 *   thresholds: { warn: 80, danger: 100, invert: false },
 * }
 * ```
 */
export default {
	name: 'CnGaugeWidget',

	components: {
		NcLoadingIcon,
	},

	mixins: [widgetLoaded, widgetLink],

	inject: {
		/**
		 * The look the app is drawn in (`board` or `nextcloud`), provided by
		 * CnAppRoot. The board look draws the screens' KPI tile.
		 */
		cnLook: { default: 'nextcloud' },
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
		 * manifest-authored `content.label` is run through it, exactly as
		 * CnStatWidget does. Defaults to an identity function so an
		 * untranslated key renders as itself.
		 */
		cnTranslate: { default: () => (key) => key },
	},

	props: {
		/**
		 * The widget's persisted configuration blob. An optional `route`
		 * (vue-router location) or `link` (external href) turns the whole
		 * tile into a click-through target (see the widgetLink mixin).
		 *
		 * @type {{label?: string, route?: (object|string), link?: string, format?: {style?: string, currency?: string, decimals?: number, prefix?: string, suffix?: string}, source?: {register?: string, schema?: string, metric?: string, field?: string, filter?: object}, target?: {kind?: ('static'|'aggregate'), value?: number, metric?: string, field?: string, filter?: object}, thresholds?: {warn?: number, danger?: number, invert?: boolean}}}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * The widget is a miniature in a widget picker: it draws its
		 * `content.sampleValue` against `content.sampleTarget` and sends no request (no aggregate,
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
		 * mounting CnGaugeWidget outside a CnAppRoot ancestor.
		 *
		 * @type {((key: string) => string)|null}
		 */
		translate: {
			type: Function,
			default: null,
		},
	},

	data() {
		return {
			value: null,
			target: null,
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

		/** The unwrapped page-level app config map for `@config.*` resolution. */
		configCtx() {
			return unwrapAppConfig(this.cnAppConfig)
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

		/** Utilization ratio (0–n) of value to target, or null. */
		ratio() {
			const t = Number(this.target)
			const v = Number(this.value)
			if (!Number.isFinite(t) || t === 0 || !Number.isFinite(v)) {
				return null
			}
			return v / t
		},

		/** Percentage label, e.g. "83%". */
		pctLabel() {
			if (this.ratio === null) {
				return '—'
			}
			return Math.round(this.ratio * 100) + '%'
		},

		/** Bar fill width, clamped to 100%. */
		fillWidth() {
			if (this.ratio === null) {
				return '0%'
			}
			return Math.min(100, Math.max(0, this.ratio * 100)) + '%'
		},

		/** Bar colour from the threshold bands. */
		barColor() {
			return this.level ? STATUS_FILL_COLORS[this.level] : 'var(--color-primary-element)'
		},

		/** Percentage text colour, the readable text shade of the bar's band. */
		pctColor() {
			return this.level ? STATUS_TEXT_COLORS[this.level] : 'var(--color-primary-element)'
		},

		/**
		 * The threshold band the value sits in (invert flips good/bad), or null
		 * while there is no value.
		 *
		 * @return {'success'|'warning'|'error'|null}
		 */
		level() {
			if (this.ratio === null) {
				return null
			}
			const th = this.content.thresholds || {}
			const pct = this.ratio * 100
			const warn = Number.isFinite(th.warn) ? th.warn : 80
			const danger = Number.isFinite(th.danger) ? th.danger : 100
			let level
			if (pct >= danger) {
				level = 'danger'
			} else if (pct >= warn) {
				level = 'warn'
			} else {
				level = 'ok'
			}
			if (th.invert) {
				level = level === 'ok' ? 'danger' : level === 'danger' ? 'ok' : 'warn'
			}
			if (level === 'danger') {
				return 'error'
			}
			if (level === 'warn') {
				return 'warning'
			}
			return 'success'
		},

		/**
		 * Whether the app is drawn in the board look (`cnLook`), where the
		 * gauge takes the stacked KPI tile of its siblings.
		 *
		 * @spec openspec/specs/kpi-card-family/spec.md#requirement-the-one-number-widgets-share-the-board-tile
		 * @return {boolean}
		 */
		isBoardLook() {
			return normalizeLook(this.cnLook) === 'board'
		},

		/** The value, number-formatted per content.format. */
		formattedValue() {
			return this.formatNumber(this.value)
		},

		/** The target, number-formatted per content.format. */
		formattedTarget() {
			return this.formatNumber(this.target)
		},

		/** Stable signature so the watcher only refetches on real change. */
		sourceKey() {
			return JSON.stringify({ s: this.content.source || {}, t: this.content.target || {} })
		},
	},

	watch: {
		sourceKey() {
			this.fetchAll()
		},
	},

	mounted() {
		this.fetchAll()
	},

	methods: {
		/**
		 * Format a number per the content.format spec (number/currency/percent).
		 *
		 * @param {unknown} value The raw value.
		 * @return {string} The formatted string.
		 */
		formatNumber(value) {
			return formatMetricValue(value, this.resolvedFormat, this.configCtx, null, this.effectiveTranslate)
		},

		/**
		 * Fetch the value and resolve the target (static or aggregate).
		 *
		 * @return {Promise<void>}
		 */
		async fetchAll() {
			// A miniature draws its sample and reads nothing.
			if (this.preview) {
				this.value = sampleNumber(this.content.sampleValue)
				this.target = sampleNumber(this.content.sampleTarget)
				this.error = ''
				return
			}
			const s = this.content.source || {}
			if (!s.register || !s.schema) {
				this.value = null
				this.target = null
				this.error = ''
				return
			}
			this.loading = true
			this.error = ''
			try {
				const tgt = this.content.target || {}
				const valuePromise = fetchAggregateValue(s)
				const targetPromise = (tgt.kind === 'aggregate')
					? fetchAggregateValue({ register: s.register, schema: s.schema, metric: tgt.metric, field: tgt.field, filter: tgt.filter || {} })
					: Promise.resolve(Number(tgt.value))
				const [v, t] = await Promise.all([valuePromise, targetPromise])
				this.value = v
				this.target = t
			} catch (e) {
				this.error = (e && e.message) || 'error'
				this.value = null
				this.target = null
			} finally {
				this.loading = false
			}
		},
	},
}
</script>

<style scoped>
/* Board look: the card, its padding, the label and the number come from the
   stacked board tile in src/css/kpi-card.css; only the bar is the gauge's. */
.cn-gauge-widget--board .cn-gauge-widget__track {
	margin: 4px 0 2px;
}

.cn-gauge-widget--board .cn-gauge-widget__foot {
	display: block;
}

/* The Nextcloud look's own box; the board tile's box is kpi-card.css's. */
.cn-gauge-widget:not(.cn-gauge-widget--board) {
	display: flex;
	flex-direction: column;
	gap: 8px;
	padding: 10px 4px;
}

/* Whole-tile click target when the widget declares a `route`/`link`. */
.cn-gauge-widget--linked {
	cursor: pointer;
	text-decoration: none;
	color: inherit;
	border-radius: var(--border-radius-large, 8px);
	transition: background-color 0.1s ease-in-out;
}

.cn-gauge-widget--linked:hover {
	background-color: var(--color-background-hover);
}

.cn-gauge-widget--linked:focus-visible {
	outline: 2px solid var(--color-primary-element);
	outline-offset: 2px;
}

.cn-gauge-widget__head {
	display: flex;
	align-items: baseline;
	justify-content: space-between;
	gap: 8px;
}

/* The Nextcloud look's head row only: in the board look the label and the
   number are kpi-card.css's, as on the other KPI tiles (#3225). */
.cn-gauge-widget:not(.cn-gauge-widget--board) .cn-gauge-widget__label {
	font-size: 0.95em;
	font-weight: 600;
	color: var(--color-main-text);
}

.cn-gauge-widget:not(.cn-gauge-widget--board) .cn-gauge-widget__pct {
	font-size: 1.2em;
	font-weight: 700;
}

.cn-gauge-widget__track {
	width: 100%;
	height: 10px;
	border-radius: 5px;
	background: var(--color-background-dark);
	overflow: hidden;
}

.cn-gauge-widget__fill {
	height: 100%;
	border-radius: 5px;
	transition: width 0.3s ease;
}

.cn-gauge-widget__foot {
	display: flex;
	align-items: baseline;
	gap: 6px;
	font-size: 0.9em;
}

.cn-gauge-widget__value {
	font-weight: 700;
	color: var(--color-main-text);
}

.cn-gauge-widget__target {
	color: var(--color-text-maxcontrast);
}
</style>
