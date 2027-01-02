<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  CnStatWidget renders the CANONICAL KPI card (src/css/kpi-card.css). This tile
  and CnStatsBlock used to be two different-looking KPIs — a transparent
  icon-beside-number row here, a grey card with a circular icon and a large
  coloured number there — so OpenCatalogi's and dossiq's dashboards did not
  match. Both now render the same `cn-kpi-card` markup from the same
  stylesheet. The legacy `cn-stat-widget*` classes stay on the same elements so
  app CSS targeting them keeps working.

  Keep this comment OUT of <template>: a comment node beside the root element
  makes the component multi-root in Vue 3, and a multi-root component has no
  root for its class bindings to land on.
-->
<template>
	<component
		:is="linkTag"
		class="cn-kpi-card cn-stat-widget"
		:class="[
			{ 'cn-kpi-card--clickable': isLinked, 'cn-stat-widget--linked': isLinked },
			'cn-kpi-card--' + cardLayout,
			{ 'cn-kpi-card--board': isBoardLook, 'cn-kpi-card--icon-top': hasTopBadge },
			flat ? 'cn-kpi-card--flat' : 'cn-kpi-card--filled',
		]"
		v-bind="linkAttrs">
		<div
			v-if="resolvedIcon && !isStacked && !isBoardLook"
			class="cn-kpi-card__icon cn-stat-widget__icon"
			:style="iconCircleStyle">
			<CnWidgetIcon :name="resolvedIcon" :size="24" />
		</div>

		<!-- Board look, `content.iconPlacement: "start"`: the icon in a 40px
		     rounded square left of the label and the number (LpDemo boards). -->
		<span
			v-if="hasStartBadge"
			class="cn-kpi-card__badge cn-kpi-card__badge--start cn-stat-widget__badge-icon"
			:class="'cn-kpi-card__badge--' + stateTone"
			data-testid="cn-stat-widget-icon-start"
			aria-hidden="true">
			<CnWidgetIcon :name="resolvedIcon" :size="22" />
		</span>
		<div class="cn-kpi-card__body cn-stat-widget__body">
			<!-- Board look, `content.iconPlacement: "top"`: the icon sits in a
			     42px circle above the label, tinted by the tile's state
			     (LqTlVandaag). -->
			<span
				v-if="hasTopBadge"
				class="cn-kpi-card__badge cn-kpi-card__badge--top cn-stat-widget__badge-icon"
				:class="'cn-kpi-card__badge--' + stateTone"
				data-testid="cn-stat-widget-icon-top"
				aria-hidden="true">
				<CnWidgetIcon :name="resolvedIcon" :size="22" />
			</span>
			<div
				v-if="content.label || rangePresets.length"
				class="cn-kpi-card__title cn-stat-widget__label"
				:class="{ 'cn-kpi-card__title--badge-end': hasEndBadge }">
				<!-- Board look: the icon is an 18px glyph before the label, and
				     only when the tile links to a filtered list. -->
				<span
					v-if="isBoardLook && isLinked && resolvedIcon && !hasEndBadge && !hasTopBadge && !hasStartBadge"
					class="cn-kpi-card__glyph cn-stat-widget__glyph"
					data-testid="cn-stat-widget-glyph"
					aria-hidden="true">
					<CnWidgetIcon :name="resolvedIcon" :size="18" />
				</span>
				<span v-if="content.label" class="cn-kpi-card__title-text" :title="resolvedLabel">
					<template v-if="labelParts"><strong class="cn-kpi-card__title-source">{{ labelParts.source }}</strong><span class="cn-kpi-card__title-sep"> · </span><span class="cn-kpi-card__title-rest">{{ labelParts.rest }}</span></template>
					<template v-else>{{ resolvedLabel }}</template>
				</span>

				<!-- Per-tile range override. Rendered ONLY when the tile declares its
				     own `content.dateRange.presets`; a tile that merely follows the
				     dashboard range shows no control, because the page already has one
				     and two controls for one range read as two ranges. Stops click
				     propagation so choosing a range inside a linked tile does not also
				     navigate. -->
				<select
					v-if="rangePresets.length"
					class="cn-stat-widget__range"
					data-testid="cn-stat-widget-range"
					:aria-label="rangeAriaLabel"
					:value="activeRangePreset"
					@click.stop.prevent
					@change="selectRange($event.target.value)">
					<option
						v-for="preset in rangePresets"
						:key="preset.id"
						:value="preset.id">
						{{ effectiveTranslate(preset.label || preset.id) }}
					</option>
				</select>
				<!-- Board look, `content.iconPlacement: "end"`: the icon sits in a
				     32px circle at the right of the label row, tinted by the
				     tile's state (DqDashboard). -->
				<span
					v-if="hasEndBadge"
					class="cn-kpi-card__badge cn-stat-widget__badge-icon"
					:class="'cn-kpi-card__badge--' + stateTone"
					data-testid="cn-stat-widget-icon-badge"
					aria-hidden="true">
					<CnWidgetIcon :name="resolvedIcon" :size="18" />
				</span>
			</div>

			<div ref="valueRow" class="cn-kpi-card__value-row cn-stat-widget__value-row" :class="{ 'cn-stat-widget__value-row--figure': captionFigureText !== '' }">
				<CnEndpointNotice
					v-if="endpointMode && epAwaitingRequest"
					:awaitingRequest="true"
					:requestLabel="content.endpointSource.requestLabel ? effectiveTranslate(content.endpointSource.requestLabel) : ''"
					:requestHint="content.endpointSource.requestHint ? effectiveTranslate(content.endpointSource.requestHint) : ''"
					:requestDisabled="epBlocked"
					@request="epRequest" />
				<!-- While loading, a grey bone the shape of the number (and of its
				     caption beside it) in a box of the number's line height: the
				     tile is as tall loading as loaded and shows where the figure
				     comes, not a spinner in an empty box. -->
				<span
					v-else-if="displayLoading"
					class="cn-kpi-card__value cn-stat-widget__loading"
					data-testid="cn-stat-widget-loading">
					<span class="cn-stat-widget__bone cn-stat-widget__bone--value" aria-hidden="true" />
				</span>
				<span v-else-if="displayError" class="cn-stat-widget__error" :title="displayError">—</span>
				<template v-else>
					<!-- Badge mode: the value is a state name, so it reads as the
					     library's status pill rather than as a headline number. -->
					<CnStatusBadge
						v-if="isBadge"
						class="cn-stat-widget__badge"
						data-testid="cn-stat-widget-badge"
						:label="shownValue"
						:variant="badgeVariant" />
					<!-- A "68 / 8" or "32 / 40" headline reads to a screen reader as
					     one sentence ("68, of which 8"; "32 of 40"; "32, 8 left"),
					     and the drawn pieces with their slash are hidden from it. -->
					<span
						v-if="!isBadge && accessibleFigureText"
						class="cn-stat-widget__sr-only"
						data-testid="cn-stat-widget-sr-text">{{ accessibleFigureText }}</span>
					<span
						v-if="!isBadge"
						ref="value"
						class="cn-kpi-card__value cn-stat-widget__value"
						:aria-hidden="accessibleFigureText ? 'true' : null"
						:data-testid="isCountdown ? 'cn-stat-widget-countdown' : null"
						:class="{ 'cn-kpi-card__value--text': isTextValue || shownValueIsText, 'cn-stat-widget__value--empty': isEmptyMessage }"
						:title="shownValueIsText ? shownValue : (isTextValue ? String(displayValue) : null)"
						:style="valueStyle">
						{{ limitOfText || shownValue }}
					</span>
					<span
						v-if="formattedLimit !== '' && !limitOfText"
						class="cn-stat-widget__limit"
						data-testid="cn-stat-widget-limit"
						aria-hidden="true">
						/ {{ formattedLimit }}
					</span>
					<span
						v-if="trendPct !== null"
						class="cn-stat-widget__trend"
						data-testid="cn-stat-widget-trend"
						:style="{ color: trendColor }">
						<component :is="trendIcon" :size="14" />
						{{ formattedTrend }}
					</span>
					<span
						v-else-if="noPreviousText"
						class="cn-stat-widget__trend cn-stat-widget__trend--none"
						data-testid="cn-stat-widget-no-previous">
						{{ noPreviousText }}
					</span>
					<!-- `content.captionFigure`: the caption's own count as a
					     second, smaller figure after the number, read as "68 / 8"
					     (the slash in the smaller size too); it wraps below the
					     number in a narrow card. A screen reader hears the
					     sentence above ("68, of which 8") instead. -->
					<span
						v-if="captionFigureText"
						class="cn-stat-widget__figure"
						:class="captionVariantClass"
						data-testid="cn-stat-widget-figure"
						aria-hidden="true">
						<span class="cn-stat-widget__figure-slash">/</span>
						<span class="cn-stat-widget__figure-count">{{ captionFigureText }}</span>
					</span>
				</template>
				<span
					v-if="displayLoading && !isStacked && captionSourceText"
					class="cn-stat-widget__bone cn-stat-widget__bone--caption"
					aria-hidden="true" />
				<span
					v-if="!isStacked && !displayLoading && !displayError && resolvedCaption"
					class="cn-kpi-card__label cn-stat-widget__caption"
					:class="captionVariantClass"
					data-testid="cn-stat-widget-caption">
					{{ resolvedCaption }}
				</span>
			</div>
			<!-- Stacked (`content.layout: "stacked"`): the caption is a line of
			     its own under the number, as the board's "3 new this week". -->
			<span
				v-if="isStacked && !displayLoading && !displayError && resolvedCaption"
				class="cn-kpi-card__label cn-stat-widget__caption cn-kpi-card__caption-line"
				:class="captionVariantClass"
				data-testid="cn-stat-widget-caption">
				{{ resolvedCaption }}
			</span>
			<!-- While loading, an invisible line holds the place of the stacked
			     caption and of the note, so the tile does not grow when they arrive. -->
			<span
				v-if="displayLoading && isStacked && captionSourceText"
				class="cn-kpi-card__label cn-stat-widget__caption cn-kpi-card__caption-line cn-stat-widget__line--placeholder"
				aria-hidden="true">&nbsp;<span class="cn-stat-widget__bone cn-stat-widget__bone--caption" /></span>
			<span
				v-if="displayLoading && resolvedNote"
				class="cn-kpi-card__label cn-stat-widget__note cn-kpi-card__caption-line cn-stat-widget__line--placeholder"
				aria-hidden="true">&nbsp;</span>
			<!-- A second caption line (`content.note`), as LpStart's "3
			     deadlines this week" under the count. Static text for now. -->
			<span
				v-if="!displayLoading && !displayError && resolvedNote"
				class="cn-kpi-card__label cn-stat-widget__note cn-kpi-card__caption-line"
				:class="noteVariantClass"
				data-testid="cn-stat-widget-note">
				{{ resolvedNote }}
			</span>
		</div>
	</component>
</template>

<script>
import { subscribe, unsubscribe } from '@nextcloud/event-bus'
import { translate as t } from '@nextcloud/l10n'
import { inject, ref } from 'vue'
import TrendingDown from 'vue-material-design-icons/TrendingDown.vue'
import TrendingNeutral from 'vue-material-design-icons/TrendingNeutral.vue'
import TrendingUp from 'vue-material-design-icons/TrendingUp.vue'
import CnStatusBadge from '../CnStatusBadge/CnStatusBadge.vue'
import CnWidgetIcon from '../CnWidgetGrid/CnWidgetIcon.vue'
import { fetchSharedResponse, getByPath, useEndpointSource } from '../../composables/useEndpointSource.js'
import { normalizeLook } from '../../composables/useLook.js'
import widgetLink from '../../mixins/widgetLink.js'
import { widgetLoaded } from '../../mixins/widgetLoaded.js'
import { useObjectStore } from '../../store/useObjectStore.js'
import { resolveObjectOpType } from '../../utils/actionsDispatcher.js'
import { getAggregation } from '../../utils/batchedAggregation.js'
import { batchedListCount } from '../../utils/batchedListCount.js'
import { daysUntil } from '../../utils/dateVariant.js'
import { resolveObjectTokenContext } from '../../utils/detailObjectContext.js'
import { aggFilterParam } from '../../utils/fetchAggregate.js'
import { fetchListTotal, needsListEndpoint } from '../../utils/fetchFilterCounts.js'
import { fillTemplate } from '../../utils/fillTemplate.js'
import { formatMetricValue, metricLocale, unwrapAppConfig } from '../../utils/formatMetric.js'
import { followObjectChanges } from '../../utils/objectSignals.js'
import { filterInWindow, previousPeriodWindows } from '../../utils/previousPeriod.js'
import { dropOptionalUnresolved, resolveFilterTokens } from '../../utils/resolveFilterTokens.js'
import { sampleNumber } from '../../utils/sampleNumber.js'
import { STATUS_TEXT_COLORS } from '../../utils/statusColors.js'
import { evaluateVisibleWhenLocal, readVisibleWhenPath } from '../../utils/visibleWhen.js'
import { CnEndpointNotice } from '../CnEndpointNotice/index.js'

// The canonical KPI look lives in one shared stylesheet, imported by BOTH
// this component and CnStatsBlock, so the two cannot drift apart again.
// Importing it here also means the look arrives without the consuming app
// having pulled in the library's global css/index.css.
import '../../css/kpi-card.css'
// Badge mode renders CnStatusBadge, whose colours live in the global badge
// stylesheet. Imported here for the same reason as kpi-card.css above.
import '../../css/badge.css'

const PAGE_REFRESH_CHANNEL = 'cn:page:refresh'

/**
 * Variant → CSS colour token map for the `variantWhen` threshold rules.
 * `danger` is accepted as an alias of `error` (the doriath KPI-card
 * vocabulary); `default` keeps the widget's configured colours.
 *
 * @type {Record<string, string>}
 */
// These paint the number, so they take the text-on-background tokens.
const VARIANT_COLORS = {
	default: '',
	primary: 'var(--color-primary-element)',
	success: STATUS_TEXT_COLORS.success,
	warning: STATUS_TEXT_COLORS.warning,
	error: STATUS_TEXT_COLORS.error,
	danger: STATUS_TEXT_COLORS.error,
}

/**
 * The variants CnStatusBadge accepts. Badge mode normalises every tile
 * variant onto this list: `danger` becomes `error`, anything unknown is
 * skipped so the next rule in line decides.
 *
 * @type {string[]}
 */
const BADGE_VARIANTS = ['default', 'primary', 'success', 'warning', 'error', 'info']

/**
 * A bare `YYYY-MM-DD`, the shape OpenRegister stores a date property in.
 *
 * It is matched BEFORE `new Date()` sees it on purpose. `new Date('2026-09-26')`
 * is specified to parse a date-only string as UTC midnight, so west of
 * Greenwich it lands on the 25th local and every countdown built on it is a
 * day short. A date the schema calls a date has no time and no zone, so it is
 * read as the local calendar day it names.
 *
 * @type {RegExp}
 */
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/

/** Milliseconds in a day, used only between two UTC-normalised midnights. */
const DAY_MS = 86400000

/** The smallest size `fitValue` steps a number down to, in px; below it the number wraps. */
const MIN_FIT_FONT_SIZE = 14

/**
 * The font size that makes a number `overflow` px too wide fit, or null.
 *
 * @param {number} natural The number's own font size, in px.
 * @param {number} width The number's width, in px.
 * @param {number} overflow How far it runs over its row, in px.
 * @return {number|null} The size, never under MIN_FIT_FONT_SIZE; null when it cannot be worked out.
 */
function fitSize(natural, width, overflow) {
	if (!(width > 0) || !(natural > 0)) {
		return null
	}
	return Math.max(MIN_FIT_FONT_SIZE, Math.floor(natural * ((width - overflow) / width) * 10) / 10)
}

/**
 * The local calendar day a value names, as a UTC midnight timestamp.
 *
 * WHY CALENDAR DAYS AND NOT ELAPSED MILLISECONDS. A deadline is a day on a
 * calendar, not an instant. Subtracting timestamps makes a deadline at 23:00
 * today read as "0 days" and one at 01:00 tomorrow read as "0 days" as well
 * (two hours apart), while 09:00 tomorrow reads as "1 day" — the same calendar
 * distance rendering as two different answers because of the time somebody
 * happened to type. So both ends are collapsed to the LOCAL calendar day they
 * fall on, and the difference is taken between those days.
 *
 * The collapse goes through `Date.UTC` rather than a local `Date`, because two
 * UTC midnights are always exactly `DAY_MS` apart, while two local midnights
 * across a DST change are 23 or 25 hours apart and a plain division then
 * rounds to the wrong day twice a year.
 *
 * @param {unknown} value A date string, a `Date`, or an epoch-milliseconds number.
 * @return {number|null} The UTC-midnight timestamp of that local day, or null when there is no readable date.
 */
function calendarDay(value) {
	if (value === null || value === undefined || value === '') {
		return null
	}
	if (typeof value === 'string') {
		const parts = DATE_ONLY.exec(value.trim())
		if (parts) {
			return Date.UTC(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]))
		}
	}
	const isDate = value instanceof Date
	if (!isDate && typeof value !== 'string' && !Number.isFinite(value)) {
		// A boolean or an object is not a mis-typed date, it is not a date at
		// all; `new Date(true)` would happily answer 1 January 1970.
		return null
	}
	const parsed = isDate ? value : new Date(value)
	if (Number.isNaN(parsed.getTime())) {
		return null
	}
	return Date.UTC(parsed.getFullYear(), parsed.getMonth(), parsed.getDate())
}

/**
 * CnStatWidget — an abstract, manifest-configured KPI / single-statistic tile.
 *
 * Reads ONE scalar value from OpenRegister's ad-hoc aggregation endpoint
 * (`/apps/openregister/api/objects/aggregations/{register}/{schema}/value`)
 * given a `source` config (register, schema, metric, field, filter) and renders
 * it with a configurable label, icon, value colour, and number format. Nothing
 * about the data or presentation is hard-coded — every fleet app gets the same
 * editable KPI tile, replacing per-app coded KPI components (ADR-041).
 *
 * The widget is resolved by its registry type key `stat` (see
 * `CnStatWidget/index.js`); apps reference it from a manifest placement, e.g.
 * `{ id, widgetKey: 'stat', type: 'stat', content: { label, source, ... } }`.
 *
 * Example content blob:
 * ```js
 * content: {
 *   label: 'Revenue',
 *   icon: 'Cash',
 *   valueColor: '#0082c9',
 *   format: { style: 'currency', currency: 'EUR', decimals: 0 },
 *   source: { register: 'pipelinq', schema: 'lead', metric: 'sum', field: 'value', filter: { status: 'won' } },
 * }
 * ```
 *
 * ENDPOINT BINDING (Wave 2, #91) — instead of an OpenRegister `source`, the
 * tile can bind to an arbitrary app REST endpoint through the shared
 * `useEndpointSource` engine (token-resolved params, per-(url+params)
 * request dedup + short-TTL cache, `cn:page:refresh` / `cn:widget:refresh`
 * subscription). Exactly ONE of `source` | `endpointSource` may be
 * configured (validator-enforced); when both slip through, `endpointSource`
 * wins. The pipelinq analytics-KPI contract in full:
 * ```js
 * content: {
 *   label: 'Revenue',
 *   icon: 'CashMultiple',
 *   format: { style: 'currency', currency: 'EUR', decimals: 0 },
 *   endpointSource: {
 *     url: '/apps/pipelinq/api/analytics/commercial',
 *     params: { period: '@workspace.datePreset?' },
 *   },
 *   valueField: 'revenue',                     // dot-path into the payload
 *   previousField: 'previousPeriod.revenue',   // → trend sublabel (arrow + % vs previous)
 *   // deltaField: 'revenueDeltaPct',          // OR a server-computed delta percent
 *   goodDirection: 'up',                       // tints the trend good/bad (default 'up')
 *   noPreviousText: 'No earlier period to compare with', // when the previous value is missing or 0
 *   variantWhen: [                             // first-match threshold styling
 *     { op: 'gte', value: 100000, variant: 'success' },
 *     { op: 'lt', value: 10000, variant: 'warning', icon: 'AlertOutline' },
 *   ],
 *   clickRoute: 'leads',                       // whole-tile click-through (alias of route)
 * }
 * ```
 *
 * BADGE MODE. `display: 'badge'` renders the value as a `CnStatusBadge` pill,
 * for a tile whose value is a state name rather than a count. The badge colour
 * can come from the RESOLVED ROW of an `objectField` reference, not only from
 * the displayed text: `resolve.variantField` names a field on the looked-up
 * row, and `resolve.variantMap` maps its value to a variant (without a map the
 * field value itself must be a variant name). `emptyText` replaces the dash
 * when the value is empty or its reference does not resolve. `overrides` test
 * the BOUND RECORD, first match wins, and replace the label, variant and icon,
 * so a record in a special state reads as that state:
 * ```js
 * content: {
 *   label: 'Status',
 *   display: 'badge',
 *   emptyText: 'Unknown',
 *   objectField: {
 *     field: 'status',
 *     resolve: {
 *       register: 'dossiq',
 *       schema: 'statusType',
 *       labelField: 'name',
 *       variantField: 'isFinal',
 *       variantMap: { true: 'success', false: 'info' },
 *     },
 *   },
 *   overrides: [
 *     { when: { field: 'suspended' }, label: 'Suspended', variant: 'warning' },
 *   ],
 * }
 * ```
 *
 * COUNTDOWN MODE. `display: 'countdown'` reads a DATE off the record (or off an
 * endpoint payload) and renders the time remaining, so a deadline is a
 * configured KPI tile rather than a component an app writes by hand:
 * ```js
 * content: {
 *   label: 'Deadline',
 *   display: 'countdown',
 *   objectField: 'dueDate',
 *   countdown: {
 *     unit: 'days',                      // the only unit; anything else is read as days
 *     warnAt: 14,                        // warning at or below this many days left
 *     dangerAt: 5,                       // error at or below, and it wins over warnAt
 *     pastLabel: 'Overdue by {n} days',  // a date that has passed
 *     emptyText: 'No deadline',          // absent or unreadable date
 *   },
 * }
 * ```
 * A passed date NEVER renders as a negative number: it renders `pastLabel` with
 * `{n}` as the number of days it is past, and it is always the error colour
 * whether or not `dangerAt` is set. Today is 0, not 1 and not −1, and renders
 * `todayLabel` ("Today"). The thresholds are INCLUSIVE. An absent or unreadable
 * date renders `countdown.emptyText`, falling back to `content.emptyText` and
 * then to the dash, never `NaN` or `Invalid Date`. `overrides` outrank the
 * countdown's own label and colour exactly as they outrank a badge's.
 */
export default {
	name: 'CnStatWidget',

	components: {
		CnEndpointNotice,
		CnWidgetIcon,
		CnStatusBadge,
		TrendingUp,
		TrendingDown,
		TrendingNeutral,
	},

	mixins: [widgetLoaded, widgetLink],

	inject: {
		/**
		 * Detail-page object context (`{ objectId, object, register, schema }`)
		 * provided by CnDetailPage — enables `@objectId` / `@object.<field>`
		 * filter tokens so a detail-page KPI can be scoped to the current
		 * object. Null on dashboards (tokens then pass through unresolved).
		 */
		cnObjectContext: { default: null },
		/**
		 * The look the app is drawn in (`board` or `nextcloud`), provided by
		 * CnAppRoot. The board look draws the screens' KPI tile.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-the-board-kpi-tile
		 */
		cnLook: { default: 'nextcloud' },
		/**
		 * v2 slot-grid detail context holder (`{ value: { objectData, schema,
		 * objectType, objectId, register, store } | null }`) provided by
		 * CnPageRenderer — backfills the object token context so
		 * `@objectId` / `@object.<field>` resolve on detail surfaces where
		 * CnDetailPage is not an ancestor (#91 Wave 3).
		 */
		cnDetailObjectContext: { default: null },
		/**
		 * Page-level workspace context (a reactive `{ <key>: value }` map)
		 * provided by CnDashboardPage. Drives `@page.<param>` / `@workspace.<param>`
		 * tokens in an `endpoint` source's URL / params (e.g. a period selector
		 * the page renders that every endpoint KPI reads). Empty `{}` when no
		 * dashboard ancestor provides one.
		 */
		cnWorkspaceContext: { default: () => ({}) },
		/**
		 * Page-level app config (a reactive `{ <key>: value }` map) provided by
		 * CnDashboardPage / CnDetailPage. Drives `@config.<key>` tokens in an
		 * `endpoint` source's URL / params AND in the `format.currency` /
		 * `format.suffix` / `format.prefix` strings (e.g. the reporting currency
		 * the setup wizard captures). Empty `{}` when no ancestor provides one.
		 */
		cnAppConfig: { default: () => ({}) },
		/**
		 * Translate function provided by CnAppRoot (the host app's
		 * `translate`, scoped to its app id). Applied to the manifest-authored
		 * `content.label` / `content.caption` so a KPI tile renders in the
		 * user's Nextcloud language instead of the raw source string. Defaults
		 * to an identity function so the widget stays usable standalone.
		 *
		 * @type {(key: string) => string}
		 */
		cnTranslate: { default: () => (key) => key },
		/**
		 * Reactive date range provided by an ancestor `CnDashboardPage` when its
		 * `dateRange.enabled` is true — `{ from, to, preset }`, else null. Same
		 * ref `CnChartWidget` injects, so a tile and a chart on one dashboard
		 * always agree on the period. A tile follows it only once it declares
		 * `content.dateRange` (see the `content` prop docs for why).
		 *
		 * @type {{value: ({from: string, to: string, preset: string}|null)}}
		 */
		cnDashboardDateRange: { default: () => ref(null) },
	},

	props: {
		/**
		 * The widget's persisted configuration blob. An optional `route`
		 * (vue-router location), `clickRoute` (Wave-2 alias), or `link`
		 * (external href) turns the whole tile into a click-through target
		 * (see the widgetLink mixin).
		 * The `source` resolves the value. Besides the OpenRegister-backed kinds
		 * (plain aggregate / `ratio` / `computed` / `weighted`), an
		 * `{ kind: 'endpoint', url, path?, params? }` source reads an arbitrary
		 * app REST endpoint and extracts the value at the dot-`path` of the
		 * response (default = whole body). The `url` and any string `params`
		 * value interpolate `@page.<param>` / `@workspace.<param>` tokens from the
		 * page-level context (and `@objectId` / `@object.<field>` on a detail
		 * page) — so a page-rendered period selector can drive every endpoint KPI.
		 *
		 * Wave 2 (#91): `endpointSource` (`{ url, method?, params?,
		 * responsePath? }`) binds the tile to an arbitrary endpoint through the
		 * shared `useEndpointSource` engine — exactly one of `source` |
		 * `endpointSource`. `valueField` plucks the displayed value from the
		 * payload; `previousField` (previous-period value) or `deltaField`
		 * (server-computed percent) renders the trend sublabel (arrow +
		 * percent-vs-previous, tinted by `goodDirection`, default `'up'`);
		 * on a plain register aggregate, `comparePrevious: { field, unit }`
		 * reads the same query over the current `unit` (day, week, month,
		 * quarter, year) so far and over the same stretch of the previous one,
		 * limiting the date `field`, and draws the same trend sublabel;
		 * `noPreviousText` replaces that sublabel when `previousField` is set
		 * but the previous value is missing, not numeric or 0;
		 * `variantWhen` (`[{ op, value, variant, icon? }]`, first match wins)
		 * re-tints the value/icon by threshold;
		 * `variantField` (dot-path into the endpoint payload) takes the colour
		 * from a field of the data (`success|warning|error|...`), through the
		 * optional `variantMap` (`{ "busy": "warning" }`) when the data uses
		 * its own words; an unknown value falls back to `variantWhen`.
		 *
		 * `limitField` (dot-path into the payload) or a static `limit` renders the
		 * tile as a capacity pair — `0 / 100` — and tints it `warning` once the
		 * value reaches the limit, unless a `variantWhen` rule already claims the
		 * colour. Use `limitField` for a server-configured quota so the ceiling is
		 * read live rather than duplicated in the manifest.
		 *
		 * `dateRange` opts the tile into the dashboard's period. Present and empty
		 * (`{}`) = follow the ancestor `CnDashboardPage` range; add `presets`
		 * (`[{ id, label?, from?, to? }]`) to render a per-tile picker that
		 * overrides it. With presets and no page range, the tile starts on
		 * `dateRange.default` (a preset id), else on the first preset, so the
		 * picker never opens blank and the first request already carries a
		 * range. The active range is exposed to `endpointSource` (and to the
		 * tile's `route`) as `@range.from` / `@range.to` / `@range.preset`
		 * tokens. A tile that
		 * declares no `dateRange` is unaffected by the page range — that is
		 * deliberate, so adding a range to a dashboard cannot silently change what
		 * an existing tile requests.
		 *
		 * `display: 'badge'` renders the value as a `CnStatusBadge`. On an
		 * `objectField` reference, `resolve.variantField` (a dot-path on the
		 * looked-up row) plus `resolve.variantMap` (`{ rowValue: variant }`)
		 * colour it from the row; without a map the row value must itself be a
		 * variant name. `emptyText` replaces the dash for an empty value, and
		 * for a reference that does not resolve. `overrides`
		 * (`[{ when: { field, op?, value? }, label?, variant?, icon? }]`, first
		 * match wins) test the bound record: `when` is the local `visibleWhen`
		 * grammar, and a `when` with neither `op` nor `value` tests the field
		 * for truthiness. A match replaces the shown label, the colour and the
		 * icon. Precedence of the colour: override, `variantField`, `variantWhen`, the countdown
		 * threshold, the at-limit warning, the resolved row, the static
		 * `variant`.
		 *
		 * `display: 'countdown'` reads the value as a DATE and renders the days
		 * remaining. `countdown.warnAt` / `countdown.dangerAt` are inclusive day
		 * thresholds and `dangerAt` wins; `countdown.pastLabel` (with `{n}`)
		 * words a date that has passed, which is always the error colour and is
		 * never shown as a negative number; `countdown.todayLabel` words a date
		 * due today, which counts as 0; `countdown.futureLabel` (with `{n}`)
		 * words the ordinary case; `countdown.emptyText` words an absent or
		 * unreadable date, falling back to the top-level `emptyText`. Days are
		 * counted between LOCAL CALENDAR DAYS, not as elapsed milliseconds, so
		 * the time of day on a deadline never moves the answer.
		 *
		 * @type {{label?: string, labelFrom?: string, icon?: string, iconPlacement?: ('start'|'top'|'end'), staticValue?: (number|string), iconColor?: string, valueColor?: string, caption?: string, route?: (object|string), clickRoute?: (object|string), link?: string, format?: {style?: string, currency?: string, decimals?: number, prefix?: string, suffix?: string}, source?: {kind?: string, register?: string, schema?: string, metric?: string, field?: string, filter?: object, url?: string, path?: string, params?: object}, endpointSource?: {url: string, method?: string, params?: object, responsePath?: string}, valueField?: string, limitField?: string, limit?: number, dateRange?: {presets?: Array<{id: string, label?: string, from?: string, to?: string}>, default?: string}, previousField?: string, deltaField?: string, comparePrevious?: {field: string, unit: ('day'|'week'|'month'|'quarter'|'year')}, goodDirection?: ('up'|'down'), noPreviousText?: string, variant?: ('default'|'primary'|'success'|'warning'|'error'|'danger'), variantWhen?: Array<{op: string, value: unknown, variant: string, icon?: string}>, variantField?: string, variantMap?: {[key: string]: string}, objectField?: (string|{field: string, resolve?: {register: string, schema: string, labelField?: string, variantField?: string, variantMap?: {[key: string]: string}}}), display?: ('text'|'badge'|'countdown'), countdown?: {unit?: 'days', warnAt?: number, dangerAt?: number, futureLabel?: string, todayLabel?: string, pastLabel?: string, emptyText?: string}, emptyText?: string, captionVariant?: ('default'|'primary'|'success'|'warning'|'error'|'danger'), captionEmptyText?: string, captionVariantWhen?: Array<{op: string, value: unknown, variant: string}>, captionVariantField?: string, captionVariantMap?: {[key: string]: string}, captionFigure?: boolean, captionFormat?: {style?: string, currency?: string, decimals?: number, prefix?: string, suffix?: string}, captionSource?: {kind?: 'ratio', register?: string, schema?: string, metric?: string, field?: string, filter?: object, via?: string, zeroText?: string, numerator?: {metric?: string, field?: string, filter?: object, via?: string}, denominator?: {metric?: string, field?: string, filter?: object, via?: string}, decimals?: number}, overrides?: Array<{when: {field: string, op?: string, value?: unknown}, label?: string, variant?: string, icon?: string, caption?: string, captionVariant?: string}>}}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * The widget is a miniature in a widget picker: it draws its
		 * `content.sampleValue` and sends no request (no aggregate,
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
		 * mounting CnStatWidget outside a CnAppRoot ancestor.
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
		// cn:page:refresh / cn:widget:refresh subscriptions. It is a no-op
		// while `content.endpointSource` is absent, so the OpenRegister
		// `source` path below is untouched. The injects are re-read here in
		// setup — Vue 2.7 resolves them identically to the Options `inject`
		// block (same precedent as CnChartWidget's date-range ref).
		const objectCtxRaw = inject('cnObjectContext', null)
		const detailCtxRaw = inject('cnDetailObjectContext', null)
		const workspaceRaw = inject('cnWorkspaceContext', ref({}))
		const appConfigRaw = inject('cnAppConfig', ref({}))
		const pageRangeRaw = inject('cnDashboardDateRange', ref(null))
		const unwrap = (v) => ((v && typeof v === 'object' && 'value' in v) ? v.value : v)

		// The per-tile range override. Null = follow the dashboard range; set by
		// selectRange() when the tile renders its own preset picker. It lives in
		// setup, not data(), because the ctx closure below must read it reactively
		// — a data() property would be resolved once and never refetch.
		const tileRange = ref(null)
		// With its own presets and no page range, the tile starts on
		// `dateRange.default`, else the first preset. Without this the picker
		// opened blank (its value '' matched no option unless an app added a
		// preset with id '') and the first request carried no range. Only a
		// tile that declares presets gets a default: one that merely follows
		// the dashboard (`dateRange: {}`) keeps following it.
		const defaultRange = () => {
			const dr = props.content && props.content.dateRange
			const presets = (dr && Array.isArray(dr.presets)) ? dr.presets.filter(Boolean) : []
			if (presets.length === 0) {
				return null
			}
			const chosen = (dr.default !== undefined && presets.find((p) => p.id === dr.default)) || presets[0]
			return { preset: chosen.id, from: chosen.from ?? null, to: chosen.to ?? null }
		}
		const activeRange = () => (tileRange.value || unwrap(pageRangeRaw) || defaultRange())

		const { data, loading, error, blocked, awaitingRequest, request, refetch } = useEndpointSource(
			() => (props.content && props.content.endpointSource) || null,
			{
				ctx: () => ({
					...(resolveObjectTokenContext(objectCtxRaw, detailCtxRaw) || {}),
					workspace: unwrap(workspaceRaw) || {},
					config: unwrap(appConfigRaw) || {},
					// `@range.from` / `@range.to` / `@range.preset` tokens, usable in the
					// endpointSource url and params exactly like `@workspace.*`.
					range: activeRange() || {},
				}),
			},
		)
		return { epData: data, epLoading: loading, epError: error, epBlocked: blocked, epAwaitingRequest: awaitingRequest, epRequest: request, epRefetch: refetch, tileRange, activeRange }
	},

	data() {
		return {
			// The value's font size while the number would not fit its row at
			// its own size; null when it fits.
			fitFontSize: null,
			// Resolved display label for an `objectField` that holds a reference
			// uuid. Null until resolved, and null forever when it cannot be.
			referenceLabel: null,
			// The looked-up row behind `referenceLabel`, read by
			// `resolve.variantField` to colour the tile from the row itself.
			referenceRow: null,
			// True once a configured lookup ran and found no usable label.
			referenceFailed: false,
			// True while a configured lookup is in flight. Without it, "not
			// resolved yet" and "cannot be resolved" were the same state, so the
			// tile showed the RAW UUID for the length of the request and then
			// replaced it with the label or the empty text. A person watching a
			// status badge saw `4f2b9c10-…` flash past where a state belonged.
			referencePending: false,
			value: null,
			// The same query over the previous period (`content.comparePrevious`), null until read.
			previousAgg: null,
			// The caption's own count (`content.captionSource`), null until read.
			captionValue: null,
			// The limit `content.limitSource` counted, or null.
			limitCount: null,
			// Whether `content.limitSource` has been read (or failed), so its
			// fallback (`content.limit`) does not flash before the read.
			limitCountRead: false,
			// The parts of a ratio caption (`captionSource.kind: "ratio"`): the
			// numerator read (null: the tile's own value) and the denominator.
			captionRatioParts: null,
			loading: false,
			error: '',
		}
	},

	computed: {
		/**
		 * Whether the app takes the board look (`cnLook` is `board`).
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-the-board-kpi-tile
		 * @return {boolean}
		 */
		isBoardLook() {
			return normalizeLook(this.cnLook) === 'board'
		},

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
		 * With `labelFrom` (a dot-path into the endpoint payload) the payload's
		 * text names the tile once read, as the board names the month itself
		 * ("Oktober"); `label` stands until then and when that text is empty.
		 *
		 * @return {string}
		 * @spec openspec/specs/tile-widget/spec.md
		 */
		resolvedLabel() {
			const from = this.content.labelFrom
			if (typeof from === 'string' && from !== '' && this.endpointMode && this.epData) {
				const read = getByPath(this.epData, from)
				if (typeof read === 'string' && read.trim() !== '') {
					return read.trim()
				}
			}
			const label = this.content.label
			return label ? this.effectiveTranslate(label) : ''
		},

		/**
		 * The board look's label in two parts when it reads "<source> · <name>"
		 * (LpVandaag: "dossiq · Cases"), so the source is set in bold ink.
		 *
		 * @return {{source: string, rest: string}|null} The parts, null for a label without a source.
		 * @spec openspec/specs/tile-widget/spec.md
		 */
		labelParts() {
			const at = this.resolvedLabel.indexOf(' · ')
			if (!this.isBoardLook || at <= 0) {
				return null
			}
			return { source: this.resolvedLabel.slice(0, at), rest: this.resolvedLabel.slice(at + 3) }
		},

		/**
		 * The caption before translation: the matching override's `caption`,
		 * else `content.caption`. A `{ singular, plural }` caption takes the
		 * singular for a count of one and the plural otherwise, counted by the
		 * caption's own count, or by the tile's number when it has none.
		 *
		 * @return {string} The source string, '' for none.
		 * @spec openspec/specs/stat-widget/spec.md#requirement-a-stat-caption-can-take-a-singular-and-a-plural-form
		 */
		captionSourceText() {
			const override = this.activeOverride
			const caption = (override && typeof override.caption === 'string' && override.caption !== '')
				? override.caption
				: this.content.caption
			if (!caption || typeof caption !== 'object') {
				return typeof caption === 'string' ? caption : ''
			}
			const count = this.hasCaptionSource ? this.captionCount : this.displayValue
			const form = Number(count) === 1 ? caption.singular : caption.plural
			return typeof form === 'string' ? form : ''
		},

		/**
		 * The tile caption, translated and then interpolated with the fetched
		 * payload.
		 *
		 * `{field}` tokens are replaced from the endpoint payload by dot-path,
		 * using the same {@link getByPath} that resolves `valueField` — so a
		 * caption can say what the number MEANS rather than repeating it:
		 *
		 *   caption: '{levelName} · {currentStreakDays}-day streak'
		 *
		 * A token may carry a template format (`{annualValue|currency}`,
		 * `{noticeDate|longdate}`), filled as a template token is.
		 *
		 * WHY THIS EXISTS. Without it a tile needing a secondary line had to be
		 * a bespoke component: it could not be expressed as config, so apps
		 * wrote their own card, and that card then re-implemented fetching,
		 * loading and error handling too. Every one of those re-implementations
		 * observed so far swallowed its errors into a zero.
		 *
		 * Translation runs FIRST, so a translator sees `{levelName}` as a
		 * placeholder in the source string and can move it within the sentence —
		 * the same contract as Nextcloud's own `t()` parameters.
		 *
		 * `@object.<field>`, `@objectId`, `@workspace.<key>` and `@config.<key>`
		 * read the page's contexts as a source's tokens do, so a register-counted
		 * tile can name its record's own figure ("of @object.capacity places").
		 *
		 * A token with no matching field resolves to the empty string rather
		 * than being left as `{levelName}` on screen: a caption is decoration,
		 * and showing a reader a raw token is worse than showing them less.
		 *
		 * @return {string}
		 * @spec openspec/specs/stat-widget/spec.md#requirement-a-stat-caption-token-can-carry-a-format
		 * @spec openspec/specs/stat-caption-object-token/spec.md#requirement-a-stat-caption-can-name-a-field-of-the-pages-record
		 */
		resolvedCaption() {
			const caption = this.captionSourceText
			if (!caption) {
				return ''
			}
			// A caption with its own count (`captionSource`) is about that count:
			// nothing to say while it is not read, and at zero the `zeroText`
			// (or nothing) instead of "0 waiting".
			const counted = this.hasCaptionSource
			const count = this.captionCount
			if (counted && !(Number(count) > 0)) {
				const zero = count !== null && this.content.captionSource.zeroText
				return typeof zero === 'string' && zero !== '' ? this.effectiveTranslate(zero) : ''
			}
			// `@object.<field>` names a field of the page's record (PqEvenement
			// "van @object.capacity plaatsen" on a register-counted tile).
			const translated = caption.indexOf('@') === -1
				? this.effectiveTranslate(caption)
				: this.interpolateTokens(this.effectiveTranslate(caption)).replace(/\s{2,}/g, ' ').trim()
			if (translated.indexOf('{') === -1) {
				return translated
			}
			const payload = this.endpointMode ? this.epData : null
			// A field token the answer has no value for: the caption would read
			// "days on average" without its number (dossiq#5299). A tile that
			// declares `captionEmptyText` ('' to show none) shows that instead of
			// the half sentence; without it the token reads as nothing, as before.
			let missing = false
			const filled = translated.replace(/\{([A-Za-z0-9_.]+)(\|[A-Za-z]+(?::[^{}\s]+)?)?\}/g, (whole, path, format) => {
				// `{path|tile}`: the value written as the tile writes its own
				// number (`content.format`), e.g. a previous period's rate.
				if (format === '|tile') {
					const v = payload === null ? undefined : getByPath(payload, path)
					if (v === undefined || v === null || v === '') {
						missing = true
						return ''
					}
					return String(formatMetricValue(v, this.content.format, this.configCtx, this.objectCtx?.object || null, this.effectiveTranslate))
				}
				// `{path|format}`: the token formatted as a template token is
				// (`{annualValue|currency}`, `{noticeDate|longdate}`).
				if (format) {
					return payload === null ? '' : fillTemplate(`{${path}${format}}`, payload, new Date(), { config: this.configCtx })
				}
				// `{count}` is the caption's own count; `{ratio}` the same
				// for a ratio caption, as a percentage.
				if ((path === 'count' || (path === 'ratio' && this.isCaptionRatio)) && counted) {
					// With `captionFigure` the count stands as a figure of its own.
					if (path === 'count' && this.captionFigureText !== '') {
						return ''
					}
					return this.isCaptionRatio ? this.formatCaptionRatio(count) : this.formatCaptionCount(count)
				}
				// `{value}` is the tile's own number, so a caption can read
				// "{value} due today" on a register-counted tile that has no
				// payload to read fields from.
				if (path === 'value' && (payload === null || getByPath(payload, path) === undefined)) {
					return this.formattedValue === undefined || this.formattedValue === null ? '' : String(this.formattedValue)
				}
				const v = payload === null ? undefined : getByPath(payload, path)
				if (v === undefined || v === null || v === '') {
					missing = true
					return ''
				}
				return String(v)
			}).replace(/\s{2,}/g, ' ').trim()
			const empty = this.content.captionEmptyText
			if (missing && typeof empty === 'string') {
				return empty === '' ? '' : this.effectiveTranslate(empty)
			}
			return filled
		},

		/**
		 * The caption's own count as a second figure (`content.captionFigure:
		 * true`), in the reader's locale; '' when the option is off, the caption
		 * has no count of its own, is a share, or its count is zero or unread.
		 *
		 * @return {string}
		 * @spec openspec/specs/stat-widget/spec.md#requirement-a-caption-count-can-stand-as-a-second-figure
		 */
		captionFigureText() {
			if (this.content.captionFigure !== true || !this.hasCaptionSource || this.isCaptionRatio) {
				return ''
			}
			const count = this.captionCount
			if (!(Number(count) > 0)) {
				return ''
			}
			return this.formatCaptionCount(count)
		},

		/**
		 * Whether the caption is a share (`captionSource.kind: "ratio"`).
		 *
		 * @return {boolean}
		 * @spec openspec/specs/stat-widget/spec.md#requirement-a-stat-tiles-caption-can-show-a-share
		 */
		isCaptionRatio() {
			const own = this.content.captionSource
			return !!own && typeof own === 'object' && own.kind === 'ratio'
		},

		/**
		 * The caption's own number: its count, or for a ratio caption the
		 * numerator (the tile's own value when it names none) over the
		 * denominator, times 100. Null while unread, and for a zero or failed
		 * denominator.
		 *
		 * @return {number|null}
		 * @spec openspec/specs/stat-widget/spec.md#requirement-a-stat-tiles-caption-can-show-a-share
		 */
		captionCount() {
			if (!this.isCaptionRatio) {
				return this.captionValue
			}
			const parts = this.captionRatioParts
			if (!parts) {
				return null
			}
			const num = parts.num === null ? this.displayValue : parts.num
			const den = Number(parts.den)
			if (num === null || num === undefined || num === '' || !Number.isFinite(Number(num)) || !Number.isFinite(den) || den === 0) {
				return null
			}
			return (Number(num) / den) * 100
		},

		/**
		 * Whether the limit is a count of its own (`content.limitSource` with
		 * a register and schema, its own or the tile's).
		 *
		 * @spec openspec/specs/stat-widget/spec.md#requirement-a-stat-tile-can-read-its-limit-as-a-count-and-show-value-of-limit
		 * @return {boolean}
		 */
		hasLimitSource() {
			const own = this.content.limitSource
			const base = this.content.source || {}
			return !!own && typeof own === 'object' && !!(own.register || base.register) && !!(own.schema || base.schema)
		},

		/**
		 * `content.limitStyle: "of"`: the value and the limit as one
		 * headline, "9 of 12". Empty without a limit or that style.
		 *
		 * @spec openspec/specs/stat-widget/spec.md#requirement-a-stat-tile-can-read-its-limit-as-a-count-and-show-value-of-limit
		 * @return {string}
		 */
		limitOfText() {
			if (this.content.limitStyle !== 'of' || this.formattedLimit === '' || this.displayValue === null || this.displayValue === undefined) {
				return ''
			}
			return t('nextcloud-vue', '{shown} of {total}', { shown: this.shownValue, total: this.formattedLimit })
		},

		/**
		 * The headline as one sentence for a screen reader, where the eye sees
		 * a slash: "68, of which 8" for a `captionFigure`, "32 of 40" for a
		 * limit, "32, 8 left" for `limitStyle: "remaining"`. Empty when the
		 * headline is a single figure, which then reads as itself.
		 *
		 * @spec openspec/specs/stat-widget/spec.md#requirement-a-caption-count-can-stand-as-a-second-figure
		 * @return {string}
		 */
		accessibleFigureText() {
			const hasLimit = this.formattedLimit !== '' && !this.limitOfText
			if (!hasLimit && !this.captionFigureText) {
				return ''
			}
			let value = this.limitOfText || this.shownValue
			if (hasLimit) {
				value = this.content.limitStyle === 'remaining'
					? t('nextcloud-vue', '{value}, {remaining} left', { value, remaining: this.formattedLimit })
					: t('nextcloud-vue', '{shown} of {total}', { shown: value, total: this.formattedLimit })
			}
			if (this.captionFigureText) {
				value = t('nextcloud-vue', '{value}, of which {count}', { value, count: this.captionFigureText })
			}
			return value
		},

		/**
		 * Whether the caption has a count of its own (`content.captionSource`
		 * with a register and schema, its own or the tile's).
		 *
		 * @spec openspec/specs/stat-widget/spec.md#requirement-a-stat-tiles-caption-can-carry-its-own-count
		 * @return {boolean}
		 */
		hasCaptionSource() {
			const own = this.content.captionSource
			const base = this.content.source || {}
			return !!own && typeof own === 'object' && !!(own.register || base.register) && !!(own.schema || base.schema)
		},

		/**
		 * The first `content.captionVariantWhen` rule the tile's value
		 * matches (`[{ op, value, variant }]`, the `variantWhen` shape), or
		 * null. Colours the caption on the value without recolouring the
		 * tile: "1 due today" turns red while the number stays ink.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-stat-tile-colours-its-caption-by-a-rule
		 * @return {object|null}
		 */
		activeCaptionRule() {
			const rules = this.content.captionVariantWhen
			if (!Array.isArray(rules) || rules.length === 0) {
				return null
			}
			// A caption with its own count is coloured by that count.
			const current = this.hasCaptionSource ? this.captionCount : this.displayValue
			if (current === null || current === undefined) {
				return null
			}
			return rules.find((r) => r && this.matchesRule(current, r)) || null
		},

		/**
		 * The second caption line: `content.note` through the host translate
		 * function, or '' without it.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps-3/spec.md#requirement-a-stat-tile-can-carry-a-second-caption-line
		 * @return {string}
		 */
		resolvedNote() {
			const note = this.content && this.content.note
			return typeof note === 'string' && note !== '' ? this.effectiveTranslate(note) : ''
		},

		/**
		 * The colour class of the second caption line (`content.noteVariant`,
		 * the same names as `captionVariant`), or '' for the muted default.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps-3/spec.md#requirement-a-stat-tile-can-carry-a-second-caption-line
		 * @return {string}
		 */
		noteVariantClass() {
			const variant = this.content && this.content.noteVariant
			if (!variant || variant === 'default' || !Object.hasOwn(VARIANT_COLORS, variant)) {
				return ''
			}
			return `cn-kpi-card__label--${variant === 'danger' ? 'error' : variant}`
		},

		/**
		 * The caption variant the data names through `content.captionVariantField`
		 * (dot-path into the endpoint payload) and the optional
		 * `content.captionVariantMap`, or ''. Without a map the value is used as
		 * is; a value with no entry leaves the caption uncoloured.
		 *
		 * @return {string} The variant name, or ''.
		 */
		captionDataVariant() {
			const path = this.content.captionVariantField
			if (typeof path !== 'string' || path === '' || !this.endpointMode || !this.epData) {
				return ''
			}
			const raw = getByPath(this.epData, path)
			if (raw === undefined || raw === null) {
				return ''
			}
			const map = this.content.captionVariantMap
			const named = (map && typeof map === 'object') ? map[String(raw)] : raw
			return (typeof named === 'string' && Object.hasOwn(VARIANT_COLORS, named)) ? named : ''
		},

		/**
		 * The caption's colour class: the matching override's
		 * `captionVariant`, else `content.captionVariant`, as
		 * `cn-kpi-card__label--<variant>`. '' for `default` or an unknown
		 * variant, so an uncoloured caption is what it always was.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-stat-tile-colours-its-caption-by-a-rule
		 * @return {string}
		 */
		captionVariantClass() {
			const override = this.activeOverride
			const variant = (override && override.captionVariant)
				|| this.captionDataVariant
				|| (this.activeCaptionRule && this.activeCaptionRule.variant)
				|| this.content.captionVariant
			if (!variant || variant === 'default' || !Object.hasOwn(VARIANT_COLORS, variant)) {
				return ''
			}
			// Board look: colour in a tile means a warning and nothing else.
			if (this.isBoardLook && !['warning', 'error', 'danger'].includes(variant)) {
				return ''
			}
			return `cn-kpi-card__label--${variant === 'danger' ? 'error' : variant}`
		},

		/**
		 * The unwrapped detail-page object context for token resolution, or null
		 * on surfaces (dashboards) that don't provide one.
		 *
		 * @return {object|null}
		 */
		objectCtx() {
			return resolveObjectTokenContext(this.cnObjectContext, this.cnDetailObjectContext)
		},

		/**
		 * The unwrapped page-level workspace context map for `@page.*` /
		 * `@workspace.*` token resolution. Always an object (defaults to `{}`).
		 *
		 * @return {object}
		 */
		pageCtx() {
			const c = this.cnWorkspaceContext
			const unwrapped = (c && typeof c === 'object' && 'value' in c) ? c.value : c
			return (unwrapped && typeof unwrapped === 'object') ? unwrapped : {}
		},

		/**
		 * The unwrapped page-level app config map for `@config.*` token
		 * resolution. Always an object (defaults to `{}`).
		 *
		 * @return {object}
		 */
		configCtx() {
			return unwrapAppConfig(this.cnAppConfig)
		},

		/**
		 * Whether the tile is endpoint-bound (Wave 2): a `content.endpointSource`
		 * with a `url` switches the value/loading/error surface to the shared
		 * `useEndpointSource` engine. Exactly one of `source` | `endpointSource`
		 * is allowed (validator-enforced); endpointSource wins when both slip
		 * through.
		 *
		 * @return {boolean}
		 */
		endpointMode() {
			const es = this.content.endpointSource
			return !!(es && es.url)
		},

		/**
		 * The raw display value: in endpoint mode, the payload value plucked at
		 * `content.valueField` (dot-path; omitted = the payload itself);
		 * otherwise the OpenRegister-aggregated `value`.
		 *
		 * @return {unknown}
		 */
		displayValue() {
			if (this.objectFieldMode) {
				return this.objectFieldValue
			}
			if (!this.endpointMode) {
				return this.value
			}
			const v = getByPath(this.epData, this.content.valueField)
			return v === undefined ? null : v
		},

		/**
		 * Whether the headline is text rather than a number.
		 *
		 * The KPI card is built around a number: it never wraps and never
		 * shrinks, because in a narrow tile the decoration should give way and
		 * the figure should not. A NAME needs the opposite, so it gets a variant
		 * that wraps and clamps, plus a title attribute for the full string.
		 *
		 * @return {boolean} true when the value is not numeric.
		 */
		isTextValue() {
			const v = this.displayValue
			if (v === null || v === undefined || v === '') {
				return false
			}
			return !Number.isFinite(Number(v))
		},

		/**
		 * Whether the tile renders its value as a status badge.
		 *
		 * @return {boolean} true when `content.display` is `'badge'`.
		 */
		isBadge() {
			return this.content.display === 'badge'
		},

		/**
		 * Whether the tile renders its value as a time-remaining countdown.
		 *
		 * @return {boolean} true when `content.display` is `'countdown'`.
		 */
		isCountdown() {
			return this.content.display === 'countdown'
		},

		/**
		 * The countdown block, or `{}`. `unit` is accepted and ignored: days is
		 * the only unit this renders, and saying so is better than pretending
		 * an hours or weeks mode exists.
		 *
		 * @return {object} The countdown config.
		 */
		countdownConfig() {
			const cfg = this.content.countdown
			return (cfg && typeof cfg === 'object') ? cfg : {}
		},

		/**
		 * Whole LOCAL CALENDAR DAYS from today to the tile's value read as a
		 * date. Positive is still to come, 0 is today, negative has passed.
		 *
		 * Zero is today because both ends are collapsed onto the calendar day
		 * they fall on and then subtracted: a deadline dated today is the same
		 * day as today, and the same day is a distance of nothing. Not 1 (which
		 * would claim a day that is already being spent) and not −1 (which
		 * would call a deadline that has not passed overdue).
		 *
		 * Null when the tile is not in countdown mode, or when the value holds
		 * no readable date — which is what keeps `NaN` off the tile.
		 *
		 * @return {number|null} The signed day count, or null.
		 */
		countdownDays() {
			if (!this.isCountdown) {
				return null
			}
			const due = calendarDay(this.displayValue)
			if (due === null) {
				return null
			}
			const now = new Date()
			const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
			return Math.round((due - today) / DAY_MS)
		},

		/**
		 * The countdown sentence: the past wording for a date that has gone by,
		 * the today wording for today, the future wording otherwise. `{n}` is
		 * the number of days, never signed — "−3 days left" is exactly the
		 * reading this mode exists to prevent.
		 *
		 * The built-in wordings carry their own singular, so a tile that
		 * configures nothing still reads "1 day left" rather than "1 days
		 * left". A configured `futureLabel` / `pastLabel` replaces both forms,
		 * because a manifest author writing their own wording is the one who
		 * knows how their language counts.
		 *
		 * @return {string} The sentence, or '' when there is nothing to count.
		 */
		countdownText() {
			const days = this.countdownDays
			if (days === null) {
				return ''
			}
			const cfg = this.countdownConfig
			if (days === 0) {
				return this.effectiveTranslate(cfg.todayLabel || 'Today')
			}
			const n = Math.abs(days)
			const past = days < 0
			let template = past ? cfg.pastLabel : cfg.futureLabel
			if (typeof template !== 'string' || template === '') {
				if (past) {
					template = n === 1 ? 'Overdue by {n} day' : 'Overdue by {n} days'
				} else {
					template = n === 1 ? '{n} day left' : '{n} days left'
				}
			}
			return this.effectiveTranslate(template).replace(/\{n\}/g, String(n))
		},

		/**
		 * The colour the countdown itself asks for: error once the date has
		 * passed or the day count is at or below `dangerAt`, warning at or
		 * below `warnAt`, else ''.
		 *
		 * A passed date is the danger colour whether or not `dangerAt` is
		 * configured: overdue is not a threshold anybody has to opt into. Both
		 * thresholds are INCLUSIVE, and `dangerAt` is tested first, so exactly
		 * 5 days with `dangerAt: 5` is danger and not warning even when
		 * `warnAt` also matches.
		 *
		 * @return {string} 'error', 'warning', or ''.
		 */
		countdownVariant() {
			const days = this.countdownDays
			if (days === null) {
				return ''
			}
			if (days < 0) {
				return 'error'
			}
			const cfg = this.countdownConfig
			if (Number.isFinite(cfg.dangerAt) && days <= cfg.dangerAt) {
				return 'error'
			}
			if (Number.isFinite(cfg.warnAt) && days <= cfg.warnAt) {
				return 'warning'
			}
			return ''
		},

		/**
		 * The first `content.overrides` entry whose `when` matches the BOUND
		 * RECORD, or null. Needs a detail-page record: on a dashboard there is
		 * nothing to test, so no override applies.
		 *
		 * @return {object|null} The matching override.
		 */
		activeOverride() {
			const rules = this.content.overrides
			if (!Array.isArray(rules) || rules.length === 0) {
				return null
			}
			const record = this.objectCtx?.object
			if (!record || typeof record !== 'object') {
				return null
			}
			return rules.find((rule) => rule && this.matchesOverride(record, rule.when)) || null
		},

		/**
		 * The translated `content.emptyText` when it applies, else ''.
		 *
		 * It applies to an empty value, and to an `objectField` reference whose
		 * lookup found nothing. Without `emptyText` an unresolvable reference
		 * keeps showing its raw value, as it always has.
		 *
		 * In countdown mode it applies to an UNREADABLE date as well, not only
		 * to an absent one. `'not yet planned'` is a perfectly non-empty value
		 * and there is no countdown to be had from it, so without this the tile
		 * would print the raw string where a deadline belongs.
		 *
		 * @return {string} The text to show instead of the value, or ''.
		 */
		emptyValueText() {
			const text = this.isCountdown
				? (this.countdownConfig.emptyText || this.content.emptyText)
				: this.content.emptyText
			if (typeof text !== 'string' || text === '') {
				return ''
			}
			const v = this.displayValue
			const empty = v === null || v === undefined || v === ''
			if (empty || (this.objectFieldMode && this.referenceFailed) || (this.isCountdown && this.countdownDays === null)) {
				return this.effectiveTranslate(text)
			}
			return ''
		},

		/**
		 * The text the tile shows: an override's label, else the countdown
		 * sentence, else the empty text, else the formatted value.
		 *
		 * The override sits above the countdown for the same reason it sits
		 * above a badge's status: a suspended case is not waiting for its
		 * deadline, so it reads as suspended.
		 *
		 * @return {string} The shown text.
		 */
		shownValue() {
			const override = this.activeOverride
			if (override && typeof override.label === 'string' && override.label !== '') {
				return this.effectiveTranslate(override.label)
			}
			return this.countdownText || this.emptyValueText || this.formattedValue
		},

		/**
		 * Whether the shown text replaced the formatted value. Such a text is a
		 * word, so it takes the wrapping text style of a name.
		 *
		 * @return {boolean} true when an override or the empty text is shown.
		 */
		shownValueIsText() {
			return this.shownValue !== this.formattedValue
		},

		/**
		 * Whether the tile shows its `emptyText` instead of a value. That is
		 * a message ("Matomo niet gekoppeld"), not a figure: it reads in the
		 * caption's size and colour instead of the headline's, where a 28px
		 * stacked value cut it to "Mato mo…".
		 *
		 * @return {boolean}
		 */
		isEmptyMessage() {
			return this.emptyValueText !== '' && this.shownValue === this.emptyValueText
		},

		/**
		 * The variant the data itself names through `content.variantField`
		 * (dot-path into the endpoint payload) and the optional
		 * `content.variantMap`, or ''. Without a map the value is used as is.
		 *
		 * @return {string} The variant name, or ''.
		 */
		dataVariant() {
			const path = this.content.variantField
			if (typeof path !== 'string' || path === '' || !this.endpointMode || !this.epData) {
				return ''
			}
			const raw = getByPath(this.epData, path)
			if (raw === undefined || raw === null) {
				return ''
			}
			const map = this.content.variantMap
			const named = (map && typeof map === 'object') ? map[String(raw)] : raw
			const variant = named === 'danger' ? 'error' : named
			return (typeof variant === 'string' && Object.hasOwn(VARIANT_COLORS, variant) && VARIANT_COLORS[variant]) ? variant : ''
		},

		/**
		 * The variant the RESOLVED ROW asks for through
		 * `objectField.resolve.variantField` / `variantMap`, or ''.
		 *
		 * @return {string} The variant name, or ''.
		 */
		rowVariant() {
			const cfg = this.content.objectField
			const resolve = (cfg && typeof cfg === 'object') ? cfg.resolve : null
			if (!resolve || !resolve.variantField || !this.referenceRow) {
				return ''
			}
			const raw = getByPath(this.referenceRow, resolve.variantField)
			if (raw === undefined || raw === null) {
				return ''
			}
			const map = resolve.variantMap
			if (map && typeof map === 'object') {
				const hit = map[String(raw)]
				return typeof hit === 'string' ? hit : ''
			}
			return typeof raw === 'string' ? raw : ''
		},

		/**
		 * The CnStatusBadge variant in badge mode. Same precedence as the text
		 * colour: override, `variantField`, `variantWhen`, at-limit, resolved row,
		 * static `variant`. The first one that names a badge variant wins.
		 *
		 * @return {string} A CnStatusBadge variant.
		 */
		badgeVariant() {
			const rule = this.activeVariantRule
			const candidates = [
				this.activeOverride?.variant,
				this.dataVariant,
				rule?.variant,
				this.atLimit ? 'warning' : '',
				this.rowVariant,
				this.content.variant,
			]
			for (const candidate of candidates) {
				const variant = candidate === 'danger' ? 'error' : candidate
				if (BADGE_VARIANTS.includes(variant)) {
					return variant
				}
			}
			return 'default'
		},

		/**
		 * Whether the tile reads a field off the BOUND RECORD rather than
		 * aggregating or calling an endpoint (`content.objectField`).
		 *
		 * The record is already loaded by the detail page, so this costs no
		 * request at all. It is what lets a KPI row headline a case's type or
		 * its assignee beside the counts, instead of those facts being buried
		 * three rows down in the properties grid.
		 *
		 * @return {boolean} true in object-field mode.
		 */
		objectFieldMode() {
			const of = this.content.objectField
			return !!(of && (typeof of === 'string' || of.field))
		},

		/**
		 * The bound record's value for `content.objectField`.
		 *
		 * A reference field holds a uuid, which is not something to show a
		 * person, so `resolve` names the register/schema to look the label up in.
		 * The resolved label replaces the uuid; an unresolvable id falls back to
		 * the raw value rather than blanking, exactly as CnFkResolveCell does.
		 *
		 * @return {unknown} The field's value, or null.
		 */
		/**
		 * The bound record's raw value for `content.objectField`, before any
		 * reference resolution.
		 *
		 * @return {unknown} The raw field value, or null.
		 */
		objectFieldRaw() {
			const cfg = this.content.objectField
			const field = typeof cfg === 'string' ? cfg : cfg?.field
			const record = this.objectCtx?.object
			if (!record || !field) {
				return null
			}
			const raw = getByPath(record, field)
			return (raw === undefined || raw === '') ? null : raw
		},

		/**
		 * @return {unknown} The field's value, or null.
		 */
		objectFieldValue() {
			if (this.objectFieldRaw === null) {
				return null
			}
			// An unresolved or unresolvable reference falls back to the raw value
			// rather than blanking, the same way CnFkResolveCell does.
			return this.referenceLabel !== null ? this.referenceLabel : this.objectFieldRaw
		},

		/**
		 * Loading state for the active source (endpoint or OpenRegister).
		 *
		 * @return {boolean}
		 */
		displayLoading() {
			// A reference lookup is a request like any other, and it is the only
			// one the record mode makes. Leaving it out meant the tile rendered
			// the raw uuid as if it were the answer while the request was still
			// out.
			if (this.objectFieldMode) {
				return this.referencePending
			}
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

		/**
		 * `content.comparePrevious` when it names a date field and a known
		 * unit and the tile reads a plain register aggregate, else null.
		 *
		 * @return {{field: string, unit: string}|null}
		 */
		comparePrevious() {
			const c = this.content.comparePrevious
			const s = this.content.source || {}
			if (!c || typeof c !== 'object' || !c.field || !previousPeriodWindows(c.unit) || s.kind || !s.register || !s.schema) {
				return null
			}
			return { field: c.field, unit: c.unit }
		},

		/**
		 * The previous-period value: plucked at `content.previousField` in
		 * endpoint mode, or read with `content.comparePrevious`; null when not
		 * configured / not numeric.
		 *
		 * @return {number|null}
		 */
		previousValue() {
			if (!this.endpointMode && this.comparePrevious) {
				return this.previousAgg
			}
			if (!this.endpointMode || !this.content.previousField) {
				return null
			}
			const v = Number(getByPath(this.epData, this.content.previousField))
			return Number.isFinite(v) ? v : null
		},

		/**
		 * Trend percent for the sublabel (the pipelinq KPI contract): a
		 * server-computed percent plucked at `content.deltaField` when set,
		 * else the client-computed change vs `previousField`
		 * (`(current − previous) ÷ |previous| × 100`). Null when the trend is
		 * not configured or not computable (previous of 0, non-numeric values).
		 *
		 * @return {number|null}
		 */
		trendPct() {
			if (!this.endpointMode && !this.comparePrevious) {
				return null
			}
			if (this.endpointMode && this.content.deltaField) {
				const v = Number(getByPath(this.epData, this.content.deltaField))
				return Number.isFinite(v) ? v : null
			}
			const prev = this.previousValue
			const cur = Number(this.displayValue)
			if (prev === null || prev === 0 || !Number.isFinite(cur)) {
				return null
			}
			return ((cur - prev) / Math.abs(prev)) * 100
		},

		/**
		 * The translated `content.noPreviousText` when `previousField` is set
		 * and the previous value is missing, not numeric or 0, else ''.
		 *
		 * @return {string}
		 */
		noPreviousText() {
			const text = this.content.noPreviousText
			const compares = this.endpointMode ? !!this.content.previousField && !this.content.deltaField : !!this.comparePrevious
			if (typeof text !== 'string' || text === '' || !compares) {
				return ''
			}
			if (this.displayLoading || this.displayError || (this.endpointMode && !this.epData)) {
				return ''
			}
			// With no value there is nothing to compare: the empty text says it all.
			if (this.emptyValueText !== '') {
				return ''
			}
			const prev = this.previousValue
			return prev === null || prev === 0 ? this.effectiveTranslate(text) : ''
		},

		/** The signed trend percent, e.g. "+12.3%". */
		formattedTrend() {
			if (this.trendPct === null) {
				return ''
			}
			const sign = this.trendPct > 0 ? '+' : ''
			return `${sign}${this.trendPct.toFixed(1)}%`
		},

		/** The arrow component for the trend direction. */
		trendIcon() {
			if (this.trendPct === null || Math.abs(this.trendPct) < 0.05) {
				return 'TrendingNeutral'
			}
			return this.trendPct > 0 ? 'TrendingUp' : 'TrendingDown'
		},

		/**
		 * Green when the trend moves in `content.goodDirection` (default
		 * 'up'), red otherwise, neutral for a ~0 change — the CnDeltaWidget
		 * convention.
		 *
		 * @return {string}
		 */
		trendColor() {
			if (this.trendPct === null || Math.abs(this.trendPct) < 0.05) {
				return 'var(--color-text-maxcontrast)'
			}
			const good = this.content.goodDirection || 'up'
			const rising = this.trendPct > 0
			const isGood = good === 'up' ? rising : !rising
			return isGood ? STATUS_TEXT_COLORS.success : STATUS_TEXT_COLORS.error
		},

		/**
		 * The first `content.variantWhen` rule matching the current display
		 * value (first-match wins), or null. Each rule is
		 * `{ op: eq|neq|gt|gte|lt|lte, value, variant, icon? }`.
		 *
		 * @return {object|null}
		 */
		activeVariantRule() {
			const rules = this.content.variantWhen
			if (!Array.isArray(rules) || rules.length === 0) {
				return null
			}
			const current = this.displayValue
			if (current === null || current === undefined) {
				return null
			}
			return rules.find((r) => r && this.matchesRule(current, r)) || null
		},

		/**
		 * The CSS colour for the matched variant rule ('' = keep the
		 * configured colours).
		 *
		 * @return {string}
		 */
		variantColor() {
			// An override describes the RECORD's state (a suspended case), which
			// outranks anything the value itself suggests.
			const override = this.activeOverride
			if (override && override.variant) {
				return VARIANT_COLORS[override.variant] || ''
			}
			// The data's own colour (`variantField`) comes next: the source has
			// already worked out the state, which beats thresholds on the figure.
			if (this.dataVariant) {
				return VARIANT_COLORS[this.dataVariant]
			}
			const rule = this.activeVariantRule
			if (rule && rule.variant) {
				return VARIANT_COLORS[rule.variant] || ''
			}
			// The countdown's own threshold sits below `variantWhen`, which is
			// the author naming a colour outright, and above the at-limit tint,
			// which is the generic one. A passed date reports `error` from here
			// whether or not a threshold was configured.
			if (this.countdownVariant) {
				return VARIANT_COLORS[this.countdownVariant] || ''
			}
			// An explicit variantWhen rule always wins: a tile that says how it
			// wants to be coloured is not overruled by the generic at-limit tint.
			if (this.atLimit) {
				return VARIANT_COLORS.warning || ''
			}
			// The resolved row's colour sits just above the static floor. An
			// unknown name falls through rather than blanking the tile.
			if (this.rowVariant && VARIANT_COLORS[this.rowVariant]) {
				return VARIANT_COLORS[this.rowVariant]
			}
			// A STATIC `variant` is the floor, below both of the above: it is the
			// tile's resting colour, not a signal about the current value, so a
			// threshold rule or an at-limit warning must be able to override it.
			//
			// It exists because that is how CnStatsBlock has always been coloured
			// (`variant="success"`), and a tile migrating from a bespoke card to
			// this component would otherwise silently lose its colour — a change
			// nothing would report, on a dashboard where colour is the fastest
			// thing a reader takes in.
			if (this.content.variant) {
				return VARIANT_COLORS[this.content.variant] || ''
			}
			return ''
		},

		/**
		 * The icon shown in the circle: a matched variant rule's `icon`
		 * override, else `content.icon`.
		 *
		 * @return {string}
		 */
		resolvedIcon() {
			const override = this.activeOverride
			const rule = this.activeVariantRule
			return (override && override.icon) || (rule && rule.icon) || this.content.icon || ''
		},

		/**
		 * Card orientation. Horizontal (icon beside the number) is the
		 * canonical KPI card; `content.layout: 'vertical'` stacks the icon
		 * above a centred number for a tile taller than it is wide;
		 * `content.layout: 'stacked'` is the board look (see `isStacked`).
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps-2/spec.md#requirement-a-stat-tile-can-take-the-stacked-board-look
		 * @return {'horizontal'|'vertical'|'stacked'}
		 */
		cardLayout() {
			const layout = (this.content || {}).layout
			if (layout === 'vertical' || layout === 'stacked') {
				return layout
			}
			// Board look: every KPI tile on the screens is stacked, so a tile
			// that names no layout takes it. An explicit `horizontal` stays.
			if (this.isBoardLook && layout === undefined) {
				return 'stacked'
			}
			return 'horizontal'
		},

		/**
		 * Whether the board look draws the icon in a tinted circle at the
		 * right of the label row (`content.iconPlacement: "end"`), as the
		 * DqDashboard tiles. Off without the board look and without an icon.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-the-board-kpi-tile-can-carry-its-icon-at-the-end
		 * @return {boolean}
		 */
		hasEndBadge() {
			return this.isBoardLook
				&& (this.content || {}).iconPlacement === 'end'
				&& Boolean(this.resolvedIcon)
		},

		/**
		 * Whether the board look draws the icon in a tinted 42px circle above
		 * the label (`content.iconPlacement: "top"`), as the learniq Today
		 * tiles. Off without the board look and without an icon.
		 *
		 * @spec openspec/specs/stat-tile-board-look/spec.md#requirement-a-board-stat-tile-can-carry-its-icon-in-a-circle-above-the-label
		 * @return {boolean}
		 */
		hasTopBadge() {
			return this.isBoardLook
				&& (this.content || {}).iconPlacement === 'top'
				&& Boolean(this.resolvedIcon)
		},

		/**
		 * Whether the board look draws the icon in a tinted 40px rounded
		 * square left of the label and the number
		 * (`content.iconPlacement: "start"`), as the LpDemo boards' counters.
		 * Off without the board look and without an icon.
		 *
		 * @spec openspec/specs/stat-tile-board-look/spec.md#requirement-a-board-stat-tile-can-carry-its-icon-in-a-square-at-the-start
		 * @return {boolean}
		 */
		hasStartBadge() {
			return this.isBoardLook
				&& (this.content || {}).iconPlacement === 'start'
				&& Boolean(this.resolvedIcon)
		},

		/**
		 * The tile's state as a tone name for the end badge: the variant the
		 * value colour comes from (`success`, `warning`, `error`), else
		 * `primary`. A custom `valueColor` has no tone and reads as primary.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-the-board-kpi-tile-can-carry-its-icon-at-the-end
		 * @return {'primary'|'success'|'warning'|'error'}
		 */
		stateTone() {
			const color = this.variantColor
			if (!color) {
				return 'primary'
			}
			const tone = ['success', 'warning', 'error'].find((name) => VARIANT_COLORS[name] === color)
			return tone || 'primary'
		},

		/**
		 * Whether the tile takes the stacked board look (`content.layout:
		 * "stacked"`): a plain muted label, the number at 34px in the text
		 * colour, the caption on a line of its own, and no icon circle. Off by
		 * default.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps-2/spec.md#requirement-a-stat-tile-can-take-the-stacked-board-look
		 * @return {boolean}
		 */
		isStacked() {
			return this.cardLayout === 'stacked'
		},

		/**
		 * Whether the card draws no box of its own. On by default: every stat
		 * tile is rendered inside a CnWidgetWrapper that already draws a card,
		 * so a second box is a card inside a card. Set `content.flat: false`
		 * for a tile mounted somewhere with no wrapper around it.
		 *
		 * @return {boolean}
		 */
		flat() {
			return (this.content || {}).flat !== false
		},

		/** Inline style for the icon circle (variant rule wins over iconColor). */
		iconCircleStyle() {
			const color = this.variantColor || this.content.iconColor || this.content.valueColor || 'var(--color-primary-element)'
			return { color, backgroundColor: this.tint(color) }
		},

		/** Inline style for the value text (variant rule wins over valueColor). */
		valueStyle() {
			const color = this.variantColor || this.content.valueColor
			const style = color ? { color } : {}
			if (this.fitFontSize !== null) {
				style.fontSize = `${this.fitFontSize}px`
				// At the smallest size a number that still does not fit wraps rather than clips.
				if (this.fitFontSize <= MIN_FIT_FONT_SIZE) {
					style.whiteSpace = 'normal'
					style.overflowWrap = 'anywhere'
				}
			}
			return style
		},

		/**
		 * The formatted value string per the `content.format` spec. Resolves
		 * `@config.<key>` tokens (e.g. `currency: '@config.currency'`) against the
		 * page-level app config and guards the currency code, so an unresolved
		 * token or invalid currency falls back to a safe default instead of
		 * throwing. See `formatMetricValue`.
		 *
		 * @return {string}
		 */
		formattedValue() {
			return formatMetricValue(this.displayValue, this.content.format, this.configCtx, this.objectCtx?.object || null, this.effectiveTranslate)
		},

		/**
		 * The capacity this tile is measured against — `content.limitField`
		 * (dot-path into the endpoint payload, so a server-configured quota is
		 * read live) or a static `content.limit`. Null when neither is set or
		 * the resolved value is not a finite number, which is what keeps the
		 * "value / limit" rendering off every tile that has no limit.
		 *
		 * @return {number|null}
		 */
		limitValue() {
			let raw = this.content.limit
			if (this.hasLimitSource) {
				// A count of none (null, or a sum over no records: 0) falls back
				// to the static `content.limit` once read, e.g. a default 40
				// contract hours for a person with no contract on record.
				const counted = this.limitCount
				const none = counted === null || Number(counted) === 0
				raw = none && this.limitCountRead && this.content.limit !== undefined && this.content.limit !== null
					? this.content.limit
					: counted
			} else if (this.endpointMode && this.content.limitField) {
				raw = getByPath(this.epData, this.content.limitField)
			}
			if (raw === null || raw === undefined) {
				return null
			}
			const n = Number(raw)
			return Number.isFinite(n) ? n : null
		},

		/**
		 * The limit rendered beside the value, e.g. the "100" in "0 / 100".
		 * Formatted with the value's own `format` spec minus prefix/suffix —
		 * a suffix belongs to the pair, not to each half, so "0 % / 100 %" is
		 * never produced.
		 *
		 * @return {string}
		 */
		formattedLimit() {
			const limit = this.shownLimit
			if (limit === null) {
				return ''
			}
			const { prefix, suffix, ...rest } = (this.content.format || {})
			return formatMetricValue(limit, rest, this.configCtx, this.objectCtx?.object || null)
		},

		/**
		 * The number drawn after "/": the limit, or with `content.limitStyle:
		 * "remaining"` what is left of it, `limit - value`, never below 0
		 * ("32 / 8": 32 hours booked, 8 still to book of 40). Null without a
		 * limit, and for "remaining" also while the value is unread.
		 *
		 * @spec openspec/specs/stat-widget/spec.md#requirement-a-stat-tile-can-show-what-is-left-of-its-limit
		 * @return {number|null}
		 */
		shownLimit() {
			if (this.limitValue === null) {
				return null
			}
			if (this.content.limitStyle !== 'remaining') {
				return this.limitValue
			}
			const current = Number(this.displayValue)
			if (this.displayValue === null || this.displayValue === undefined || this.displayValue === '' || !Number.isFinite(current)) {
				return null
			}
			return Math.max(0, this.limitValue - current)
		},

		/**
		 * Whether the tile has reached or passed its limit. Drives the warning
		 * tint when no explicit `variantWhen` rule already claims the colour.
		 *
		 * @return {boolean}
		 */
		atLimit() {
			if (this.limitValue === null || this.content.limitStyle === 'of' || this.content.limitStyle === 'remaining') {
				return false
			}
			const current = Number(this.displayValue)
			return Number.isFinite(current) && current >= this.limitValue
		},

		/**
		 * The tile's own range presets (`content.dateRange.presets`). Empty when
		 * the tile has no override, which is also what hides the picker.
		 *
		 * @return {Array<{id: string, label?: string, from?: string, to?: string}>}
		 */
		rangePresets() {
			const presets = this.content.dateRange?.presets
			return Array.isArray(presets) ? presets.filter(Boolean) : []
		},

		/**
		 * The preset id currently selected — the tile's own override when set,
		 * else whatever the dashboard range reports, so the picker opens showing
		 * the page's period rather than a stale default.
		 *
		 * @return {string}
		 */
		activeRangePreset() {
			return (this.tileRange || this.activeRange() || {}).preset || ''
		},

		/** Accessible name for the range picker (no visible label on a compact tile). */
		rangeAriaLabel() {
			const label = this.resolvedLabel || this.effectiveTranslate('Date range')
			return `${label} — ${this.effectiveTranslate('date range')}`
		},

		/** Stable signature of the data source so the watcher only refetches on real change. */
		sourceKey() {
			return JSON.stringify({
				s: this.content.source || {},
				cs: this.content.captionSource || null,
				o: this.objectCtx ? this.objectCtx.objectId : null,
				p: this.pageCtx,
				c: this.configCtx,
			})
		},
	},

	watch: {
		sourceKey() {
			this.fetchValue()
		},

		shownValue() {
			this.scheduleFit()
		},

		objectFieldRaw: {
			immediate: true,
			handler() {
				this.resolveReference()
			},
		},
	},

	mounted() {
		this.fetchValue()
		// The `endpointSource` path refreshes through useEndpointSource; this
		// covers the `source` path, which otherwise never re-read on Refresh.
		this._onPageRefresh = (payload) => {
			if (this.endpointMode) {
				return
			}
			const done = this.fetchValue(payload)
			payload?.waitUntil?.(done)
		}
		subscribe(PAGE_REFRESH_CHANNEL, this._onPageRefresh)
		// Recount when another widget changed objects of the tile's own source
		// (a task ticked in a list); the endpoint path keeps its own refresh.
		this._stopFollowing = followObjectChanges(
			() => (this.endpointMode ? [] : [(this.content || {}).source]),
			() => this.fetchValue(),
		)
		if (typeof ResizeObserver === 'function' && this.$refs.valueRow) {
			// Its first callback comes after the first layout, so it also does the first fit.
			this._fitObserver = new ResizeObserver(() => this.fitValue())
			this._fitObserver.observe(this.$refs.valueRow)
		} else {
			this.$nextTick(() => this.fitValue())
		}
	},

	beforeUnmount() {
		unsubscribe(PAGE_REFRESH_CHANNEL, this._onPageRefresh)
		this._stopFollowing?.()
		this._stopFollowing = null
		this._fitObserver?.disconnect()
		if (this._fitFrame) {
			cancelAnimationFrame(this._fitFrame)
		}
	},

	methods: {
		/**
		 * Step the number's font down until it fits its row, instead of the
		 * card clipping it ("€ 1.012.4" in a narrow tile). A value that fits
		 * keeps its own size; text values wrap and clamp on their own.
		 *
		 * @return {void}
		 * @spec openspec/specs/stat-tile-board-look/spec.md#requirement-a-stat-value-shrinks-instead-of-clipping
		 */
		fitValue() {
			const row = this.$refs.valueRow
			const el = this.$refs.value
			if (!row || !el || el.classList.contains('cn-kpi-card__value--text') || typeof getComputedStyle !== 'function') {
				this.fitFontSize = null
				return
			}
			if (this.fitFontSize === null) {
				// Nothing applied: read as it is, so no write invalidates the style the browser just computed.
				const overflow = row.scrollWidth - row.clientWidth
				if (overflow > 0.5) {
					this.fitFontSize = fitSize(parseFloat(getComputedStyle(el).fontSize), el.offsetWidth, overflow)
				}
				return
			}
			const applied = el.style.fontSize
			const whiteSpace = el.style.whiteSpace
			el.style.fontSize = ''
			el.style.whiteSpace = ''
			const natural = parseFloat(getComputedStyle(el).fontSize)
			const overflow = row.scrollWidth - row.clientWidth
			const width = el.offsetWidth
			el.style.fontSize = applied
			el.style.whiteSpace = whiteSpace
			this.fitFontSize = overflow > 0.5 ? fitSize(natural, width, overflow) : null
		},

		/**
		 * Fit the value once in the next frame, however often it changes before then.
		 *
		 * @return {void}
		 * @spec openspec/specs/stat-tile-board-look/spec.md#requirement-a-stat-value-shrinks-instead-of-clipping
		 */
		scheduleFit() {
			if (typeof requestAnimationFrame !== 'function') {
				this.$nextTick(() => this.fitValue())
				return
			}
			if (this._fitFrame) {
				return
			}
			this._fitFrame = requestAnimationFrame(() => {
				this._fitFrame = null
				this.fitValue()
			})
		},

		/**
		 * Resolve an `objectField` that holds a reference uuid to the referenced
		 * object's label, through the shared object store (per-schema caching and
		 * in-flight dedup come for free).
		 *
		 * Does nothing unless `objectField.resolve` names a register and schema:
		 * a plain scalar field needs no lookup, and guessing that a string looks
		 * like a uuid would turn a legitimate identifier into a failed fetch.
		 *
		 * @return {Promise<void>}
		 */
		async resolveReference() {
			this.referenceLabel = null
			this.referenceRow = null
			this.referenceFailed = false
			this.referencePending = false
			const cfg = this.content.objectField
			const resolve = (cfg && typeof cfg === 'object') ? cfg.resolve : null
			const raw = this.objectFieldRaw
			if (!resolve || !resolve.register || !resolve.schema || !raw) {
				return
			}

			// Assigned by the try below, and the catch returns rather than falling
			// through, so an initialiser here would never be read.
			let store
			try {
				store = useObjectStore()
			} catch {
				// No active Pinia: the tile shows the raw value, which is correct
				// and never blank.
				return
			}
			if (!store) {
				return
			}

			const type = resolveObjectOpType(store, { register: resolve.register, schema: resolve.schema })
			const id = String(raw)
			const cached = store.objects && store.objects[type] && store.objects[type][id]
			// Only an actual request pends. A cache hit resolves in the same
			// tick, and flagging it would flicker a loading icon for nothing.
			if (!cached) {
				this.referencePending = true
			}
			try {
				const obj = cached || await store.fetchObject(type, id)
				// The record may have moved on while the lookup was in flight.
				// The newer call owns the state, so this one touches nothing.
				if (String(this.objectFieldRaw) !== id) {
					return
				}
				this.referencePending = false
				if (obj && typeof obj === 'object') {
					this.referenceRow = obj
				}
				const label = this.pickReferenceLabel(obj, resolve.labelField)
				if (label) {
					this.referenceLabel = label
				} else {
					this.referenceFailed = true
				}
			} catch {
				// Leave the raw value showing, unless `emptyText` says otherwise.
				if (String(this.objectFieldRaw) === id) {
					this.referencePending = false
					this.referenceFailed = true
				}
			}
		},

		/**
		 * Whether an override's `when` matches the bound record. Uses the local
		 * `visibleWhen` grammar (`{ field, op, value }`); a `when` with neither
		 * `op` nor `value` is a truthiness test on the field.
		 *
		 * @param {object} record The bound record.
		 * @param {{field: string, op?: string, value?: unknown}} when The condition.
		 * @return {boolean} True when the override applies.
		 */
		matchesOverride(record, when) {
			if (!when || typeof when !== 'object' || typeof when.field !== 'string' || when.field === '') {
				return false
			}
			const compares = Object.hasOwn(when, 'value') || Boolean(when.op)
			if (!compares) {
				return Boolean(readVisibleWhenPath(record, when.field))
			}
			return evaluateVisibleWhenLocal(when, record)
		},

		/**
		 * Pick a display label off a resolved reference: the configured field
		 * first, then `title`, then `@self.name`. A per-language map collapses to
		 * its first non-empty value.
		 *
		 * @param {object|null} obj The referenced object.
		 * @param {string} [labelField] The preferred label property.
		 * @return {string} The label, or '' when none is usable.
		 */
		pickReferenceLabel(obj, labelField) {
			if (!obj || typeof obj !== 'object') {
				return ''
			}
			const candidates = [obj[labelField || 'title'], obj.title, obj.name, obj['@self'] && obj['@self'].name]
			for (const value of candidates) {
				if (typeof value === 'string' && value !== '') {
					return value
				}
				if (typeof value === 'number') {
					return String(value)
				}
				if (value && typeof value === 'object' && !Array.isArray(value)) {
					const first = Object.values(value).find((v) => typeof v === 'string' && v !== '')
					if (first) {
						return first
					}
				}
			}
			return ''
		},

		/**
		 * Derive a faint background tint for the icon circle from a colour.
		 * Falls back to the NC light primary token for CSS variables / unknowns.
		 *
		 * @param {string} color The base colour (hex or CSS var).
		 * @return {string} A translucent or token background.
		 */
		/**
		 * Apply a per-tile range preset. Writes the tile override, which the
		 * endpoint ctx reads, so the tile refetches on its own period while the
		 * rest of the dashboard stays on the page range.
		 *
		 * @param {string} presetId The chosen preset's id.
		 * @return {void}
		 */
		selectRange(presetId) {
			const preset = this.rangePresets.find((p) => p.id === presetId)
			if (!preset) {
				return
			}
			this.tileRange = { preset: preset.id, from: preset.from ?? null, to: preset.to ?? null }
		},

		tint(color) {
			if (typeof color === 'string' && /^#([0-9a-f]{6})$/i.test(color)) {
				return color + '1f' // ~12% alpha
			}
			return 'var(--color-primary-element-light, rgba(0,130,201,0.1))'
		},

		/**
		 * Whether a `variantWhen` rule matches the current value. Numeric
		 * comparison when both sides coerce to numbers; `eq` / `neq` fall back
		 * to strict string equality for non-numeric values.
		 *
		 * @param {unknown} current The current display value.
		 * @param {{op: string, value: unknown}} rule The threshold rule.
		 * @return {boolean} True when the rule matches.
		 */
		matchesRule(current, rule) {
			const a = Number(current)
			const b = Number(rule.value)
			const numeric = Number.isFinite(a) && Number.isFinite(b)
			switch (rule.op) {
				case 'eq': return numeric ? a === b : String(current) === String(rule.value)
				case 'neq': return numeric ? a !== b : String(current) !== String(rule.value)
				case 'gt': return numeric && a > b
				case 'gte': return numeric && a >= b
				case 'lt': return numeric && a < b
				case 'lte': return numeric && a <= b
				default: return false
			}
		},

		/**
		 * Flatten a filter map into `filter[key]=value` / `filter[key][op]=value`
		 * query params (operator-aware, matching the OpenRegister vocabulary).
		 *
		 * @param {object} target The params object to write into.
		 * @param {object} filter The filter map.
		 * @return {void}
		 */
		flattenFilter(target, filter) {
			if (!filter || typeof filter !== 'object') {
				return
			}
			// Resolve `@objectId` / `@object.*` (detail page), `@workspace.*`
			// (page-level context — e.g. the dashboard date-range pills publish
			// `dateFrom` / `dateTo`) AND `@config.*` (page-level app config), then
			// drop any optional `@workspace.<key>?` / `@config.<key>?` that stayed
			// unresolved so an unset value omits the filter (show all) instead of
			// sending a literal token.
			filter = this.resolveSourceFilter(filter)
			for (const [k, v] of Object.entries(filter)) {
				if (v && typeof v === 'object') {
					for (const [op, ov] of Object.entries(v)) {
						target[`filter[${k}][${op}]`] = ov
					}
				} else if (v !== '' && v !== null && v !== undefined) {
					// `field[gte]` goes out as `filter[field][gte]`, not `filter[field[gte]]`.
					target[aggFilterParam(k)] = v
				}
			}
		},

		/**
		 * A source filter with its @-tokens resolved against the object, page
		 * and config contexts, and unresolved optional clauses dropped.
		 *
		 * @param {object} filter The raw filter map.
		 * @return {object} The resolved filter.
		 */
		resolveSourceFilter(filter) {
			if (!filter || typeof filter !== 'object') {
				return {}
			}
			const ctx = { ...(this.objectCtx || {}), workspace: this.pageCtx, config: this.configCtx }
			return dropOptionalUnresolved(resolveFilterTokens(filter, ctx))
		},

		/**
		 * Fetch one scalar from the OpenRegister `/value` aggregation endpoint.
		 *
		 * @param {object} axios The axios instance.
		 * @param {(url: string, params?: object) => string} generateUrl The router helper.
		 * @param {object} s The source (register/schema).
		 * @param {string} metric The aggregation metric.
		 * @param {?string} field The numeric field (non-count metrics).
		 * @param {object} filter The filter map.
		 * @param {string} [via] `"list"` counts through the list endpoint's total.
		 * @return {Promise<number|null>} The aggregated value.
		 */
		async fetchAggregate(axios, generateUrl, s, metric, field, filter, via) {
			// A count the aggregation endpoint cannot express (a filter holding a
			// list of values, a test for no value (`null` or `{ isnull: true }`),
			// or `via: "list"`) reads the list endpoint's total instead, because
			// the aggregation endpoint has no null operator.
			const resolved = this.resolveSourceFilter(filter)
			if (!metric || metric === 'count') {
				// Counts of tiles that mount together share one batch request.
				const batched = await batchedListCount(s.register, s.schema, resolved)
				if (typeof batched === 'number') {
					return batched
				}
			}
			const listed = Object.values(resolved).some((v) => Array.isArray(v) || (v && typeof v === 'object' && Object.values(v).some(Array.isArray)))
			if ((!metric || metric === 'count') && (via === 'list' || listed || needsListEndpoint(resolved))) {
				return fetchListTotal(s.register, s.schema, resolved, {})
			}
			const url = generateUrl(
				'/apps/openregister/api/objects/aggregations/{register}/{schema}/value',
				{ register: s.register, schema: s.schema },
			)
			const params = { metric: metric || 'count' }
			if (field) {
				params.field = field
			}
			this.flattenFilter(params, filter)
			const res = await getAggregation(axios, url, { kind: 'value', register: s.register, schema: s.schema }, params)
			// OpenRegister answers SQL's NULL for a sum over no rows. The sum of
			// nothing is 0 (board PqProduct: "Waarde op deals € 0"); an average,
			// minimum or maximum of nothing stays empty.
			if (params.metric === 'sum' && res?.data && res.data.value === null) {
				return 0
			}
			return res?.data?.value ?? null
		},

		/**
		 * Read the caption's own count (`content.captionSource`:
		 * `{ register?, schema?, metric?, field?, filter?, via?, zeroText? }`,
		 * register and schema default to the tile's source). With `kind:
		 * "ratio"` it reads the `denominator` part, and the `numerator` part
		 * when one is named, as the tile's `ratio` source does. A failed read
		 * leaves the caption out; it never shows a zero it did not count.
		 *
		 * @spec openspec/specs/stat-widget/spec.md#requirement-a-stat-tiles-caption-can-carry-its-own-count
		 * @return {Promise<void>}
		 */
		async fetchCaptionValue() {
			if (!this.hasCaptionSource) {
				this.captionValue = null
				this.captionRatioParts = null
				return
			}
			const own = this.content.captionSource
			const base = this.content.source || {}
			const source = { register: own.register || base.register, schema: own.schema || base.schema }
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([
					import('@nextcloud/axios'),
					import('@nextcloud/router'),
				])
				if (own.kind === 'ratio') {
					// The parts of the tile's own `ratio` source: each names its
					// metric, field, filter and `via`.
					const part = (p) => this.fetchAggregate(axios, generateUrl, source, (p && p.metric) || own.metric, (p && p.field) || own.field, (p && p.filter) || {}, (p && p.via) || own.via)
					const num = own.numerator ? await part(own.numerator) : null
					const den = await part(own.denominator)
					this.captionRatioParts = { num: num === undefined ? null : num, den }
					return
				}
				const found = own.metric === 'daysSinceEarliest'
					? await this.fetchDaysSinceEarliest(axios, generateUrl, source, own.field, own.filter || {})
					: await this.fetchAggregate(axios, generateUrl, source, own.metric, own.field, own.filter || {}, own.via)
				this.captionValue = found === null || found === undefined || Number.isNaN(Number(found)) ? null : Number(found)
			} catch {
				this.captionValue = null
				this.captionRatioParts = null
			}
		},

		/**
		 * The whole days from the earliest `field` date among the matching
		 * records to today (`captionSource.metric: "daysSinceEarliest"`):
		 * "longest: 9 days" over the days since each case entered its status.
		 * One list read, ordered by the field, of the first record that has
		 * it. 0 when no record matches, null when the date cannot be read.
		 *
		 * @spec openspec/specs/stat-caption-days-since-earliest/spec.md#requirement-a-stat-caption-can-count-the-days-since-the-earliest-date
		 * @param {object} axios The axios instance.
		 * @param {(url: string, params?: object) => string} generateUrl The router helper.
		 * @param {object} s The source (register/schema).
		 * @param {string} field The date field.
		 * @param {object} filter The filter map.
		 * @return {Promise<number|null>} The days, or null.
		 */
		async fetchDaysSinceEarliest(axios, generateUrl, s, field, filter) {
			if (typeof field !== 'string' || field === '') {
				return null
			}
			const params = {}
			for (const [key, value] of Object.entries(this.resolveSourceFilter(filter))) {
				if (value === null) {
					params[`${key}[isnull]`] = 'true'
				} else if (value && typeof value === 'object' && !Array.isArray(value)) {
					for (const [op, operand] of Object.entries(value)) {
						params[`${key}[${op}]`] = operand
					}
				} else if (value !== '' && value !== undefined) {
					params[key] = value
				}
			}
			params[`${field}[isnull]`] = 'false'
			params[`_order[${field}]`] = 'asc'
			params._limit = 1
			const url = generateUrl('/apps/openregister/api/objects/{register}/{schema}', { register: s.register, schema: s.schema })
			const res = await axios.get(url, { params })
			const first = Array.isArray(res?.data?.results) ? res.data.results[0] : undefined
			if (!first) {
				return 0
			}
			const raw = first[field] !== undefined ? first[field] : first['@self']?.[field]
			const days = daysUntil(raw, new Date())
			return days === null ? null : Math.max(0, -days)
		},

		/**
		 * Read the limit's own count (`content.limitSource`: `{ register?,
		 * schema?, metric?, field?, filter?, via? }`, register and schema
		 * default to the tile's source). A failed read leaves the limit out.
		 *
		 * @spec openspec/specs/stat-widget/spec.md#requirement-a-stat-tile-can-read-its-limit-as-a-count-and-show-value-of-limit
		 * @return {Promise<void>}
		 */
		async fetchLimitCount() {
			if (!this.hasLimitSource) {
				this.limitCount = null
				this.limitCountRead = false
				return
			}
			const own = this.content.limitSource
			const base = this.content.source || {}
			const source = { register: own.register || base.register, schema: own.schema || base.schema }
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([
					import('@nextcloud/axios'),
					import('@nextcloud/router'),
				])
				const found = await this.fetchAggregate(axios, generateUrl, source, own.metric, own.field, own.filter || {}, own.via)
				this.limitCount = found === null || found === undefined || Number.isNaN(Number(found)) ? null : Number(found)
			} catch {
				this.limitCount = null
			}
			this.limitCountRead = true
		},

		/**
		 * The caption's own count as text: formatted like the tile's number when
		 * `content.captionFormat` is set (an amount as money), else as a plain
		 * number in the reader's locale.
		 *
		 * @param {number|string} count The caption's count.
		 * @return {string}
		 * @spec openspec/specs/stat-widget/spec.md#requirement-a-caption-count-can-be-written-as-an-amount
		 */
		formatCaptionCount(count) {
			const format = this.content.captionFormat
			if (format && typeof format === 'object') {
				return String(formatMetricValue(Number(count), format, this.configCtx, this.objectCtx?.object || null, this.effectiveTranslate))
			}
			return new Intl.NumberFormat(metricLocale()).format(Number(count))
		},

		/**
		 * A ratio caption's share as the reader's number, with
		 * `captionSource.decimals` fraction digits (0 by default).
		 *
		 * @param {number} share The percentage.
		 * @return {string}
		 * @spec openspec/specs/stat-widget/spec.md#requirement-a-stat-tiles-caption-can-show-a-share
		 */
		formatCaptionRatio(share) {
			const raw = Number(this.content.captionSource && this.content.captionSource.decimals)
			const digits = Number.isInteger(raw) && raw >= 0 && raw <= 4 ? raw : 0
			return new Intl.NumberFormat(metricLocale(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(share)
		},

		/**
		 * Resolve the widget's value from its `source`. Supports three source
		 * kinds (ADR-041): a plain `aggregate` (count/sum/avg/min/max with
		 * operator filters), a `ratio` (numerator ÷ denominator × 100, e.g. a
		 * win-rate), and a `weighted` sum (Σ field × weightField ÷ divisor,
		 * computed client-side over the fetched objects). Lazily imports
		 * axios/router (same pattern as CnFilesWidget).
		 *
		 * @param {object} [refresh] The page refresh event's payload, when this is one.
		 * @return {Promise<void>}
		 */
		async fetchValue(refresh) {
			// A miniature draws its sample and reads nothing.
			if (this.preview) {
				this.value = sampleNumber(this.content.sampleValue)
				this.error = ''
				return
			}
			// The caption's own count and the limit's are read beside the
			// value, whatever the value's source is.
			this.fetchCaptionValue()
			this.fetchLimitCount()
			// Endpoint-bound tiles are fetched by the shared useEndpointSource
			// engine (see setup) — the OpenRegister paths below must not fire.
			if (this.endpointMode) {
				this.value = null
				this.error = ''
				return
			}
			const s = this.content.source || {}
			// An `endpoint` source reads an arbitrary app REST endpoint instead
			// of OpenRegister's per-schema aggregation, so it needs no register/schema.
			// A tile without a source shows its fixed `content.staticValue`, if any.
			if (s.kind !== 'endpoint' && (!s.register || !s.schema)) {
				this.value = sampleNumber(this.content.staticValue)
				this.error = ''
				return
			}
			if (s.kind === 'endpoint' && !s.url) {
				this.value = null
				this.error = ''
				return
			}
			this.loading = true
			this.error = ''
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([
					import('@nextcloud/axios'),
					import('@nextcloud/router'),
				])

				if (s.kind === 'endpoint') {
					this.value = await this.fetchEndpoint(s, refresh)
				} else if (s.kind === 'ratio') {
					// Each part may name its own metric, field and `via`, so "answered
					// in time" over "answered" is two counts, and a share of a sum is
					// two sums.
					const part = (p) => this.fetchAggregate(axios, generateUrl, s, (p && p.metric) || s.metric, (p && p.field) || s.field, (p && p.filter) || {}, (p && p.via) || s.via)
					const num = await part(s.numerator)
					const den = await part(s.denominator)
					this.value = (den && Number(den) !== 0) ? (Number(num) / Number(den)) * 100 : null
				} else if (s.kind === 'elapsed') {
					this.value = await this.fetchElapsed(axios, generateUrl, s)
				} else if (s.kind === 'computed') {
					// Fetch each named part, then evaluate the formula over them.
					const { evalFormula } = await import('../../utils/evalFormula.js')
					const parts = s.parts || {}
					const vars = {}
					for (const [name, p] of Object.entries(parts)) {
						vars[name] = Number(await this.fetchAggregate(axios, generateUrl, s, p.metric || 'count', p.field, p.filter || {})) || 0
					}
					this.value = evalFormula(s.formula || '', vars)
				} else if (s.kind === 'weighted') {
					this.value = await this.fetchWeighted(axios, generateUrl, s)
				} else if (this.comparePrevious) {
					const { field, unit } = this.comparePrevious
					const windows = previousPeriodWindows(unit)
					const [cur, prev] = await Promise.all([
						this.fetchAggregate(axios, generateUrl, s, s.metric, s.field, filterInWindow(s.filter, field, windows.current), s.via),
						this.fetchAggregate(axios, generateUrl, s, s.metric, s.field, filterInWindow(s.filter, field, windows.previous), s.via),
					])
					this.value = cur
					const p = Number(prev)
					this.previousAgg = prev === null || prev === undefined || !Number.isFinite(p) ? null : p
				} else {
					this.value = await this.fetchAggregate(axios, generateUrl, s, s.metric, s.field, s.filter || {}, s.via)
				}
			} catch (e) {
				this.error = (e && e.message) || 'error'
				this.value = null
			} finally {
				this.loading = false
			}
		},

		/**
		 * The average time between two date fields of the matching objects
		 * (`{ from, to, unit?, filter?, limit? }`): an average answer time is
		 * `occurredAt` to `resolvedAt`. Computed client-side over the fetched
		 * objects (capped at `limit`, default 1000), because the aggregation
		 * endpoint averages one numeric field, not a difference. Objects missing
		 * either date, or with `to` before `from`, are left out; null when none
		 * is left. `unit` is `days` (default), `hours` or `minutes`.
		 *
		 * @param {object} axios The axios instance.
		 * @param {(url: string, params?: object) => string} generateUrl The router helper.
		 * @param {object} s The elapsed source.
		 * @return {Promise<number|null>} The average, in `unit`.
		 * @spec openspec/specs/ratio-stat/spec.md#requirement-a-stat-can-average-the-time-between-two-dates
		 */
		async fetchElapsed(axios, generateUrl, s) {
			if (!s.from || !s.to) {
				return null
			}
			const url = generateUrl(
				'/apps/openregister/api/objects/{register}/{schema}',
				{ register: s.register, schema: s.schema },
			)
			const params = { _limit: s.limit || 1000 }
			const filter = this.resolveSourceFilter(s.filter || {})
			for (const [k, v] of Object.entries(filter)) {
				if (v && typeof v === 'object' && !Array.isArray(v)) {
					for (const [op, operand] of Object.entries(v)) {
						params[`${k}[${op}]`] = operand
					}
				} else if (v !== '' && v !== null && v !== undefined) {
					params[k] = v
				}
			}
			const res = await axios.get(url, { params })
			const rows = (res && res.data && res.data.results) || []
			const per = { minutes: 60000, hours: 3600000, days: 86400000 }[s.unit] || 86400000
			let sum = 0
			let n = 0
			for (const r of rows) {
				const from = Date.parse(r && r[s.from])
				const to = Date.parse(r && r[s.to])
				if (Number.isFinite(from) && Number.isFinite(to) && to >= from) {
					sum += (to - from) / per
					n += 1
				}
			}
			return n > 0 ? sum / n : null
		},

		/**
		 * Compute a weighted sum `Σ (field × weightField) ÷ divisor` client-side
		 * (no OpenRegister expression-aggregation primitive yet). Pulls the
		 * matching objects (capped at `limit`, default 1000) and folds them.
		 *
		 * @param {object} axios The axios instance.
		 * @param {(url: string, params?: object) => string} generateUrl The router helper.
		 * @param {object} s The weighted source `{ field, weightField, divisor?, filter?, limit? }`.
		 * @return {Promise<number|null>} The weighted sum.
		 */
		async fetchWeighted(axios, generateUrl, s) {
			if (!s.field || !s.weightField) {
				return null
			}
			const url = generateUrl(
				'/apps/openregister/api/objects/{register}/{schema}',
				{ register: s.register, schema: s.schema },
			)
			const params = { _limit: s.limit || 1000 }
			this.flattenFilter(params, s.filter || {})
			const res = await axios.get(url, { params })
			const rows = (res && res.data && res.data.results) || []
			const divisor = Number(s.divisor) || 1
			let sum = 0
			for (const r of rows) {
				const v = Number(r[s.field])
				const w = Number(r[s.weightField])
				if (Number.isFinite(v) && Number.isFinite(w)) {
					sum += (v * w) / divisor
				}
			}
			return sum
		},

		/**
		 * Resolve `@page.<key>` / `@workspace.<key>` / `@config.<key>` /
		 * `@objectId` / `@object.<field>` tokens inside a string against the page
		 * + config + object contexts. `@page.*` is an alias for `@workspace.*`
		 * (both read the page-level context); `@config.*` reads the page-level app
		 * config. Unresolved tokens collapse to an empty string so a half-built
		 * URL never sends a literal `@page.period`.
		 *
		 * @param {string} str The raw string (URL or param value).
		 * @return {string} The interpolated string.
		 */
		interpolateTokens(str) {
			if (typeof str !== 'string') {
				return str
			}
			return str.replace(/@(page|workspace)\.([A-Za-z0-9_]+)/g, (_, _ns, key) => {
				const v = this.pageCtx[key]
				return (v === undefined || v === null) ? '' : String(v)
			}).replace(/@config\.([A-Za-z0-9_]+)/g, (_, key) => {
				const v = this.configCtx[key]
				return (v === undefined || v === null) ? '' : String(v)
			}).replace(/@objectId/g, () => {
				const id = this.objectCtx && this.objectCtx.objectId
				return (id === undefined || id === null) ? '' : String(id)
			}).replace(/@object\.([A-Za-z0-9_]+)/g, (_, field) => {
				const v = this.objectCtx && this.objectCtx.object && this.objectCtx.object[field]
				return (v === undefined || v === null) ? '' : String(v)
			})
		},

		/**
		 * Read a dot-path off an object (e.g. `"data.totalLeads"`, `"summary.0.count"`).
		 * Returns undefined when any segment is missing.
		 *
		 * @param {object} obj The source object.
		 * @param {string} path The dot-path.
		 * @return {unknown} The resolved value or undefined.
		 */
		getByPath(obj, path) {
			// Delegates to the shared useEndpointSource util so the legacy
			// `source.kind: 'endpoint'` path and the Wave-2 `endpointSource`
			// path pluck identically.
			return getByPath(obj, path)
		},

		/**
		 * Fetch a single value from an arbitrary app REST endpoint. The `url` and
		 * any string `params` value are token-interpolated (`@page.*` etc.), the
		 * response is read at `path` (dot-path; default = whole body), and the
		 * result is coerced to a number when numeric. Lets a dashboard KPI bind
		 * to a custom-aggregation endpoint (e.g. `/api/analytics/summary`) that
		 * OpenRegister's per-schema aggregation can't express.
		 *
		 * Never served from the settled shared cache, so a tile never shows a
		 * count from before a write. Tiles loading at once, or reached by one
		 * page refresh, share a single request per endpoint and params.
		 *
		 * @param {object} s The endpoint source `{ url, path?, params?, method? }`.
		 * @param {object} [refresh] The page refresh event's payload, when this is one.
		 * @return {Promise<number|null>} The extracted value.
		 */
		async fetchEndpoint(s, refresh) {
			const params = {}
			for (const [k, v] of Object.entries(s.params || {})) {
				params[k] = typeof v === 'string' ? this.interpolateTokens(v) : v
			}
			const body = await fetchSharedResponse(
				{ url: this.interpolateTokens(s.url), method: 'GET', params },
				refresh ? { force: true, refresh } : { fresh: true },
			)
			const extracted = this.getByPath(body, s.path)
			if (extracted === undefined || extracted === null) {
				return null
			}
			const num = Number(extracted)
			return Number.isFinite(num) ? num : extracted
		},
	},
}
</script>

<style scoped>
/*
 * The card itself — its box, body stack, icon circle, title and value
 * typography — is the CANONICAL KPI card in src/css/kpi-card.css, shared with
 * CnStatsBlock. What remains here is only what is specific to THIS widget: the
 * range select, the "/ limit" denominator, the trend chip and the error glyph.
 *
 * Every size below is expressed against the shared `--cn-kpi-*` scale rather
 * than as its own number, so the widget's extras re-scale with the card they
 * sit in. Resist adding card styling back, and resist restating a value the
 * scale already holds; that is what split the two KPI looks apart in the first
 * place.
 */

/* The title row carries an optional range select beside the label, which the
   canonical `__title` (a plain truncating heading) does not account for. */
.cn-stat-widget__label {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	width: 100%;
}

/* Stacked tile: the label and its range select centre over the number rather
   than spreading to the card's edges. */
.cn-kpi-card--vertical .cn-stat-widget__label {
	justify-content: center;
	width: auto;
}

/* Sized down to sit inside the label row without pushing the tile taller —
   the tile's height is fixed by its grid cell (ADR-062). */
.cn-stat-widget__range {
	flex: 0 0 auto;
	max-width: 50%;
	padding: 0 4px;
	border: none;
	border-radius: var(--border-radius);
	background: transparent;
	color: var(--cn-kpi-label-color, var(--color-text-maxcontrast));
	font-size: var(--cn-kpi-label-size, 13px);
	font-weight: normal;
	cursor: pointer;
}

.cn-stat-widget__range:hover,
.cn-stat-widget__range:focus-visible {
	background: var(--color-background-hover);
	color: var(--color-main-text);
}

/* Badge mode: the pill takes the value's place in the row. Sized to the
   card's label scale so it sits in the row without pushing the tile taller. */
.cn-stat-widget__badge {
	flex: 0 1 auto;
	min-width: 0;
	max-width: 100%;
	overflow: hidden;
	text-overflow: ellipsis;
	font-size: var(--cn-kpi-label-size, 13px);
}

/* The denominator of a "value / limit" pair. Deliberately quieter and smaller
   than the value: the tile's subject is what the number IS, not what it is
   allowed to reach. Shares the value's `nowrap` so the pair never breaks. */
.cn-stat-widget__limit {
	flex: 0 0 auto;
	font-size: var(--cn-kpi-value-size-compact, 1.25rem);
	font-weight: var(--cn-kpi-title-weight, 600);
	line-height: var(--cn-kpi-value-line, 1.1);
	color: var(--cn-kpi-label-color, var(--color-text-maxcontrast));
	white-space: nowrap;
}

/* `captionFigure`: the caption's count after the number, half its size, in
   the caption's colour. In a card under ~230px it goes below the number. */
.cn-stat-widget__figure {
	flex: 0 0 auto;
	font-size: calc(var(--cn-kpi-value-size, 2rem) * 0.5);
	font-weight: var(--cn-kpi-value-weight, 700);
	line-height: var(--cn-kpi-value-line, 1.1);
	white-space: nowrap;
}

.cn-stat-widget__figure-slash {
	margin-inline-end: 0.25em;
}

.cn-stat-widget__sr-only {
	position: absolute;
	width: 1px;
	height: 1px;
	overflow: hidden;
	clip-path: inset(50%);
	white-space: nowrap;
}

@container cn-kpi (max-width: 230px) {
	.cn-stat-widget__value-row--figure {
		flex-wrap: wrap;
	}

	.cn-stat-widget__figure {
		flex-basis: 100%;
	}
}

.cn-stat-widget__trend {
	display: inline-flex;
	align-items: center;
	gap: 2px;
	font-size: var(--cn-kpi-label-size, 13px);
	font-weight: var(--cn-kpi-title-weight, 600);
}

.cn-stat-widget__trend--none {
	color: var(--color-text-maxcontrast);
	font-weight: normal;
}

/* The dash shown when the number could not be fetched. It stands where the
   value stands, so it takes the value's size and weight — CnStatsBlock's own
   error dash is literally a `cn-kpi-card__value`, and two components showing
   the same failure at two different sizes is the drift this consolidation
   exists to remove. Only the colour differs: a failure is not a number. */
/* The loading spinner in a box of the number's line height (no layout shift). */
.cn-stat-widget__loading {
	display: inline-flex;
	align-items: center;
	min-height: calc(var(--cn-kpi-value-line, 1.1) * 1em);
}

/* The place of a caption or note line that arrives with the data. */
.cn-stat-widget__line--placeholder {
	visibility: hidden;
}

/* Loading bones: the number and its caption in grey, pulsing as the widget
 * placeholders do (css/widget-placeholder.css); no spinner. */
.cn-stat-widget__bone {
	display: inline-block;
	visibility: visible;
	border-radius: var(--border-radius, 3px);
	background-color: var(--color-background-dark);
	animation: cn-stat-widget-bone 1.8s ease-in-out infinite alternate;
}

.cn-stat-widget__bone--value {
	width: 2.2em;
	height: 0.8em;
}

.cn-stat-widget__bone--caption {
	flex: 0 1 7em;
	min-width: 3em;
	height: 0.75em;
	align-self: center;
}

@keyframes cn-stat-widget-bone {
	from {
		opacity: 1;
	}

	to {
		opacity: 0.55;
	}
}

@media (prefers-reduced-motion: reduce) {
	.cn-stat-widget__bone {
		animation: none;
	}
}

.cn-stat-widget__error {
	font-size: var(--cn-kpi-value-size, 2rem);
	font-weight: var(--cn-kpi-value-weight, 700);
	line-height: var(--cn-kpi-value-line, 1.1);
	color: var(--cn-kpi-label-color, var(--color-text-maxcontrast));
}
</style>
