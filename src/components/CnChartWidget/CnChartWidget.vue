<!--
  CnChartWidget — Renders charts inside dashboard widgets.

  A thin wrapper around ApexCharts for use in CnDashboardPage widget slots.
  Supports area, line, bar, pie, donut, and radialBar chart types.
  Automatically adapts to the widget container size.

  ApexCharts is loaded as a peer dependency — consuming apps must
  install `apexcharts` and `vue-apexcharts` in their own package.json.
-->
<template>
	<CnChartWidget
		v-if="preview"
		v-bind="previewChart"
		data-testid="cn-chart-widget-preview" />
	<div v-else class="cn-chart-widget" :class="{ 'cn-chart-widget--fit': fitToContainer }">
		<!-- In-widget view switcher (Wave-4 amendment folded into Wave 3,
		     #91): a compact pill row that switches which named series /
		     value format render. Pure display — no series arithmetic.
		     Renders only when 2+ views are configured. -->
		<div
			v-if="views.length > 1"
			class="cn-chart-widget__views"
			role="group"
			:aria-label="viewsGroupLabel"
			data-testid="cn-chart-widget-views">
			<button
				v-for="view in views"
				:key="view.key"
				type="button"
				class="cn-chart-widget__view-pill"
				:class="{ 'cn-chart-widget__view-pill--active': activeView && activeView.key === view.key }"
				:aria-pressed="String(Boolean(activeView && activeView.key === view.key))"
				:data-testid="`cn-chart-widget-view-${view.key}`"
				@click="activeViewKey = view.key">
				{{ view.label ? hostTranslate(view.label) : view.key }}
			</button>
		</div>
		<!-- A refused or failed endpoint read shows its sentence instead of
		     the chart; a short one keeps the chart and says it is short. -->
		<CnEndpointNotice
			v-if="!epError && epTruncated"
			:truncated="true" />
		<CnEndpointNotice
			v-if="epAwaitingRequest"
			:awaitingRequest="true"
			:requestLabel="endpointSource.requestLabel ? hostTranslate(endpointSource.requestLabel) : ''"
			:requestHint="endpointSource.requestHint ? hostTranslate(endpointSource.requestHint) : ''"
			:requestDisabled="epBlocked"
			@request="epRequest" />
		<CnEndpointNotice
			v-else-if="epError"
			:error="epError"
			:refused="epRefused"
			:refusedText="endpointSource && endpointSource.refusedLabel ? hostTranslate(endpointSource.refusedLabel) : ''" />
		<div v-else-if="showEmptyState" class="cn-chart-widget__empty" data-testid="cn-chart-widget-empty">
			{{ hostTranslate(emptyLabel) }}
			<a
				v-if="emptyActionHref"
				class="cn-empty-action"
				:href="emptyActionHref"
				data-testid="cn-empty-action"
				@click="onEmptyAction">{{ hostTranslate(emptyAction.label) }}</a>
		</div>
		<!-- Sizing box for the apexcharts mount. apexcharts resolves a
		     percentage `height` against its element's PARENT (Core.js
		     setSVGDimensions → Utils.getDimensions(el.parentNode)), so a
		     container-fitting chart needs a parent whose height is the space
		     left over — not one sized by the chart itself. This box is
		     `flex: 1 1 0` inside the flex column, so its height is the
		     leftover after the view-switcher row, independent of the chart's
		     own height. Without it the percentage would resolve against the
		     content-sized root and either collapse to 0 or ignore the pill
		     row. -->
		<!-- `bar-list`: one row per category, a track filled to the value's
		     share of `barMax` (default the largest value), the value at the
		     end. Rows navigate when the source declares a drilldown. -->
		<div v-else-if="type === 'bar-list'" class="cn-chart-widget__html" data-testid="cn-chart-widget-bar-list">
			<p v-if="barListTotalParts" class="cn-chart-widget__bar-total" data-testid="cn-chart-widget-bar-total">
				{{ barListTotalParts.before }}<strong>{{ barListTotalParts.value }}</strong>{{ barListTotalParts.after }}
			</p>
			<ul class="cn-chart-widget__bar-list" :class="{ 'cn-chart-widget__bar-list--value-at-end': barValueAtEnd, 'cn-chart-widget__bar-list--wide': barListWide, 'cn-chart-widget__bar-list--filter': barListFilter, 'cn-chart-widget__bar-list--avatars': barListAvatars }">
				<li
					v-for="row in barListRows"
					:key="row.index"
					class="cn-chart-widget__bar-row"
					:class="{ [`cn-chart-widget__bar-row--over-norm cn-chart-widget__bar-row--${barNormTone}`]: row.overNorm, [`cn-chart-widget__bar-row--flagged cn-chart-widget__bar-row--flag-${barFlagTone}`]: row.flagged > 0 }"
					:data-over-norm="row.overNorm ? 'true' : null"
					:data-flagged="row.flagged > 0 ? String(row.flagged) : null">
					<component
						:is="row.href ? 'a' : (row.drill ? 'button' : 'div')"
						:href="row.href || null"
						:type="row.drill && !row.href ? 'button' : null"
						class="cn-chart-widget__bar-line"
						:class="{ 'cn-chart-widget__bar-line--drill': row.drill, 'cn-chart-widget__bar-line--selected': row.selected }"
						:aria-pressed="row.drill && !row.href ? String(row.selected) : null"
						:data-selected="row.selected ? 'true' : null"
						data-testid="cn-chart-widget-bar-row"
						@click="onBarRowClick(row, $event)">
						<span v-if="barListAvatars" class="cn-chart-widget__bar-who">
							<span class="cn-chart-widget__bar-avatar" aria-hidden="true" data-testid="cn-chart-widget-bar-avatar">{{ row.initials }}</span>
							<span class="cn-chart-widget__bar-label">{{ row.label }}</span>
						</span>
						<span v-else class="cn-chart-widget__bar-label">{{ row.label }}</span>
						<span v-if="barValueAtEnd" class="cn-chart-widget__bar-track">
							<span class="cn-chart-widget__bar-fill" aria-hidden="true" :style="{ flexBasis: `${row.share}%` }" />
							<span class="cn-chart-widget__bar-value">{{ row.text }}</span>
						</span>
						<template v-else>
							<span class="cn-chart-widget__bar-track" :class="{ 'cn-chart-widget__bar-track--weighted': row.weightedShare !== null }" aria-hidden="true">
								<span class="cn-chart-widget__bar-fill" :style="{ width: `${row.share}%` }" />
								<span
									v-if="row.weightedShare !== null"
									class="cn-chart-widget__bar-fill cn-chart-widget__bar-fill--weighted"
									data-testid="cn-chart-widget-bar-weighted"
									:style="{ width: `${row.weightedShare}%` }" />
								<span
									v-if="barNormShare !== null"
									class="cn-chart-widget__bar-norm"
									data-testid="cn-chart-widget-bar-norm"
									:style="{ insetInlineStart: `${barNormShare}%` }" />
							</span>
							<span class="cn-chart-widget__bar-value">
								<span
									v-if="row.flagged > 0"
									class="cn-chart-widget__bar-flag-count"
									:title="row.flagTitle || null"
									data-testid="cn-chart-widget-bar-flag-count">{{ row.flagText }}</span>
								{{ row.text }}
								<span
									v-if="row.weightedText"
									class="cn-chart-widget__bar-weighted-value"
									data-testid="cn-chart-widget-bar-weighted-value">{{ row.weightedText }}</span>
							</span>
						</template>
					</component>
				</li>
			</ul>
			<p v-if="footnote" class="cn-chart-widget__footnote" :class="{ 'cn-chart-widget__footnote--ruled': barListFilter }">
				{{ hostTranslate(footnote) }}
			</p>
		</div>
		<!-- `matrix`: one row per series, one column per category, each cell
		     tinted by its value's share of the largest value, or by `colorMap`
		     for text cells. -->
		<div v-else-if="type === 'matrix'" class="cn-chart-widget__html" data-testid="cn-chart-widget-matrix">
			<div
				role="table"
				class="cn-chart-widget__matrix"
				:class="{ 'cn-chart-widget__matrix--scroll': matrixColumnTrack !== 'minmax(0, 1fr)' }"
				:aria-label="matrixLabel"
				:style="{ gridTemplateColumns: `${matrixLabelColumn} repeat(${matrix.columns.length}, ${matrixColumnTrack})` }">
				<div role="row" class="cn-chart-widget__matrix-row">
					<span role="columnheader" class="cn-chart-widget__matrix-corner" />
					<span
						v-for="column in matrix.columns"
						:key="column"
						role="columnheader"
						class="cn-chart-widget__matrix-head">{{ column }}</span>
				</div>
				<div
					v-for="row in matrix.rows"
					:key="row.label"
					role="row"
					class="cn-chart-widget__matrix-row">
					<span role="rowheader" class="cn-chart-widget__matrix-label">{{ row.label }}</span>
					<span
						v-for="(cell, column) in row.cells"
						:key="column"
						role="cell"
						class="cn-chart-widget__matrix-cell"
						:class="[`cn-chart-widget__matrix-cell--${cell.level}`, { 'cn-chart-widget__matrix-cell--current': cell.current }]"
						:style="cell.color ? { background: cell.color } : null"
						:aria-current="cell.current ? 'true' : null"
						data-testid="cn-chart-widget-matrix-cell">{{ cell.text }}</span>
				</div>
			</div>
			<p v-if="footnote" class="cn-chart-widget__footnote">
				{{ hostTranslate(footnote) }}
			</p>
		</div>
		<div v-else-if="chartComponent" :ref="setCanvasBox" class="cn-chart-widget__canvas">
			<!-- The chart is drawn inside the box's shadow root (see chartShadow.js). -->
			<Teleport v-if="chartTarget" :to="chartTarget">
				<component
					:is="chartComponent"
					ref="chart"
					:type="type"
					:height="computedHeight"
					:width="computedWidth"
					:options="apexOptions"
					:series="apexSeries" />
			</Teleport>
		</div>
		<div
			v-else-if="!apexFailed"
			class="cn-chart-widget__fallback cn-chart-widget__loading"
			aria-busy="true"
			data-testid="cn-chart-widget-loading" />
		<div v-else class="cn-chart-widget__fallback">
			<!-- @slot Rendered when the ApexCharts peer dependency is not available (defaults to the unavailableLabel text). -->
			<slot name="fallback">
				<p class="cn-chart-widget__error">
					{{ unavailableLabel }}
				</p>
			</slot>
		</div>
		<p
			v-if="footnote && chartComponent && !showEmptyState && type !== 'bar-list' && type !== 'matrix'"
			class="cn-chart-widget__footnote"
			data-testid="cn-chart-widget-footnote">
			{{ hostTranslate(footnote) }}
		</p>
		<!-- `notice`: a toned note card under the chart whose words carry
		     values from the page record (DqHandhaving "Advies: ..."). -->
		<NcNoteCard
			v-if="noticeParts"
			:type="noticeParts.type"
			:data-tone="noticeParts.type"
			class="cn-chart-widget__notice"
			data-testid="cn-chart-widget-notice">
			<p class="cn-chart-widget__notice-text">
				<strong v-if="noticeParts.lead">{{ noticeParts.lead }}</strong>{{ noticeParts.lead && noticeParts.text ? ' ' : '' }}{{ noticeParts.text }}
			</p>
		</NcNoteCard>
	</div>
</template>

<script>
import { subscribe, unsubscribe } from '@nextcloud/event-bus'
import { getLanguage, translate as t } from '@nextcloud/l10n'
import { NcNoteCard } from '@nextcloud/vue'
import { inject, markRaw, ref } from 'vue'
import { useDataSource } from '../../composables/useDataSource.js'
import { getByPath, useEndpointSource } from '../../composables/useEndpointSource.js'
import widgetData, { seriesTotal } from '../../mixins/widgetData.js'
import { widgetLoaded } from '../../mixins/widgetLoaded.js'
import { useObjectStore } from '../../store/useObjectStore.js'
import { resolveObjectOpType } from '../../utils/actionsDispatcher.js'
import { getAggregation } from '../../utils/batchedAggregation.js'
import { fetchReferenceObjects } from '../../utils/boardReferenceColumns.js'
import { resolveObjectTokenContext } from '../../utils/detailObjectContext.js'
import { safeCurrencyCode } from '../../utils/formatMetric.js'
import { isoWeekMonth } from '../../utils/isoWeekMonth.js'
import { followLinkClick, resolveHref } from '../../utils/linkNavigation.js'
import { cellsFromRecord, pivotCells } from '../../utils/matrixCells.js'
import { readKeyVocabulary, readRowsByIds, vocabularyCovers } from '../../utils/readRowsByIds.js'
import { hasUnresolvedTokens, resolveFilterTokens } from '../../utils/resolveFilterTokens.js'
import { resolveNextcloudUser } from '../../utils/userAutocomplete.js'
import { userLocale } from '../../utils/userLocale.js'
import { CnEndpointNotice } from '../CnEndpointNotice/index.js'
import { loadApexCharts, loadedApexCharts } from './apexChartsLoader.js'
import { barListInitials } from './barListInitials.js'
import { hostSelectionOptions, markSelectedMarks, redrawHooks, selectedIndicesOf } from './chartSelection.js'
import { attachChartShadow, createChartContainer, keepSvgMeasurerInShadow } from './chartShadow.js'
import { relativeWindow } from './relativeWindow.js'

/**
 * Nice-ceiling ladder. Deliberately fine-grained: a coarse one (1 / 2 / 5 / 10)
 * sends 62 all the way to 100 and wastes a third of the plot on empty space.
 */
const NICE_CEIL_STEPS = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]

/**
 * Round a value up to the next "nice" axis ceiling — a round multiple of a
 * power of ten (7 → 8, 62 → 80, 210 → 250). Gives the top mark breathing room
 * and lands the axis on round ticks instead of ending exactly on the data's
 * maximum, where the peak sits glued to the plot's ceiling.
 *
 * @param {number} value Data maximum (must be > 0).
 * @return {number} The next nice ceiling at or above `value`.
 */
function niceCeil(value) {
	if (!Number.isFinite(value) || value <= 0) {
		return 1
	}
	const magnitude = 10 ** Math.floor(Math.log10(value))
	for (const step of NICE_CEIL_STEPS) {
		const candidate = step * magnitude
		if (value <= candidate) {
			return candidate
		}
	}
	return 10 * magnitude
}

/**
 * Calendar fields of an aggregation bucket key: `2026`, `2026-08`, `2026-08-10`,
 * and any of those with a `T`/space time part, optional millis, and an optional
 * `Z`/±offset suffix. Anchored, so a shape this does not model (a quarter key
 * like `2026-Q1`) falls through to the Date constructor instead of being
 * mis-parsed as its year alone.
 */
const BUCKET_KEY_RE = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/

/**
 * Parse a bucket key into a Date carrying the key's OWN calendar fields, read in
 * local time so `toLocale*` renders back exactly what the key said.
 *
 * `new Date(key)` cannot be used directly: its assumed zone depends on the key's
 * FORMAT, so one axis mixed both. A date-only `2026-08-10` is UTC midnight per
 * spec, which a formatter west of UTC then renders as "9 Aug" — and a
 * `2026-01-01T00:00:00Z` year bucket renders as "2025" — while `2026-08-10
 * 14:00:00` is parsed as local and would break the other way if the whole axis
 * were simply formatted in UTC. Echoing the key's fields is right for either:
 * the backend mints these as period LABELS, not instants to be re-zoned.
 *
 * @param {string} key The bucket key from the aggregation response.
 * @return {Date|null} The parsed date, or null when the key is not a date at all.
 */
function parseBucketKey(key) {
	const m = BUCKET_KEY_RE.exec(String(key))
	if (!m) {
		const parsed = new Date(key)
		return Number.isNaN(parsed.getTime()) ? null : parsed
	}
	return new Date(
		Number(m[1]),
		Number(m[2] || 1) - 1,
		Number(m[3] || 1),
		Number(m[4] || 0),
		Number(m[5] || 0),
		Number(m[6] || 0),
	)
}

/**
 * An ISO date, date-time or bucket key moved by whole years, keeping the rest
 * as written; 29 February lands on the 28th in a year without one.
 *
 * @param {string} value The date or bucket key.
 * @param {number} years How many years to move (negative is earlier).
 * @return {string} The moved value, or the value itself when it starts with no year.
 */
export function shiftYears(value, years) {
	const m = /^(\d{4})(-\d{2}-\d{2})?/.exec(String(value))
	if (!m) {
		return value
	}
	const year = Number(m[1]) + years
	let day = m[2] || ''
	const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
	if (day === '-02-29' && !leap) {
		day = '-02-28'
	}
	return String(year).padStart(4, '0') + day + String(value).slice(m[0].length)
}

/**
 * A bucket with `seriesFields` read as one metric field per series: the first
 * field becomes the bucket's own `metricField` and every further field an extra
 * source on the same schema. A bucket without `seriesFields` is returned as is.
 *
 * @param {object} bucket The `dataSource.bucket` shorthand.
 * @return {object} The bucket to fetch.
 */
export function expandSeriesFields(bucket) {
	const fields = Array.isArray(bucket?.seriesFields) ? bucket.seriesFields.filter((f) => typeof f === 'string' && f !== '') : []
	if (fields.length === 0) {
		return bucket
	}
	const [first, ...rest] = fields
	return {
		...bucket,
		metricField: first,
		name: bucket.name || first,
		sources: [...rest.map((field) => ({ metricField: field, name: field })), ...(Array.isArray(bucket.sources) ? bucket.sources : [])],
	}
}

/**
 * The values of a query's groups read on another query's bucket keys, in
 * that order; a key the groups do not have gets `missing`.
 *
 * @param {string[]} keys The bucket keys to read on.
 * @param {Array<{key: string, value: number}>} groups The groups to read.
 * @param {number|null} missing The value for a key without a group.
 * @return {Array<number|null>}
 */
export function bucketValuesOn(keys, groups, missing) {
	const byKey = new Map(groups.map((g) => [String(g.key), Number(g.value) || 0]))
	return keys.map((key) => (byKey.has(key) ? byKey.get(key) : missing))
}

/**
 * One series per value of a field, laid onto the sorted union of every
 * value's bucket keys. A key a value has no group for stays null, a gap
 * and not a zero.
 *
 * @param {Array<{name: string, groups: Array<{key: string, value: number}>}>} perValue The groups of every value.
 * @return {{keys: string[], series: Array<{name: string, data: Array<number|null>}>}}
 */
export function mergeSeriesGroups(perValue) {
	const keys = [...new Set(perValue.flatMap((entry) => entry.groups.map((g) => String(g.key))))].sort()
	return {
		keys,
		series: perValue.map((entry) => ({ name: entry.name, data: bucketValuesOn(keys, entry.groups, null) })),
	}
}

/**
 * A theme colour by CSS variable name, as a literal: ApexCharts writes colours
 * into SVG attributes, where `var()` does not resolve.
 *
 * @param {string} name The variable, e.g. `--color-error`.
 * @param {string} fallback The colour when the variable is unset (or no DOM).
 * @return {string} The colour.
 */
function themeColor(name, fallback) {
	if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') {
		return fallback
	}
	const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
	return value || fallback
}

/**
 * The categorical palette of a pie, donut or radial bar (#3220): eight
 * colours that differ from their neighbours, none of them Nextcloud's error
 * red or success green, readable on a light and a dark page.
 */
export const CATEGORICAL_PALETTE = Object.freeze([
	'#4e79a7',
	'#f28e2b',
	'#76b7b2',
	'#edc948',
	'#b07aa1',
	'#ff9da7',
	'#9c755f',
	'#bab0ac',
])

/**
 * One palette colour per slice. Past eight slices the palette repeats; on a
 * ring the last slice touches the first, so when it would get the first
 * slice's colour (9, 17, … slices, as with Top N 8 plus "Other") it takes the
 * second colour instead (#3220).
 *
 * @param {number} count The number of slices.
 * @return {string[]} The colours, at least the whole palette.
 */
export function categoricalColors(count) {
	const size = CATEGORICAL_PALETTE.length
	if (!(count > size)) {
		return [...CATEGORICAL_PALETTE]
	}
	const colors = Array.from({ length: count }, (_, i) => CATEGORICAL_PALETTE[i % size])
	if (count % size === 1) {
		colors[count - 1] = CATEGORICAL_PALETTE[1]
	}
	return colors
}

/**
 * The colour of a label drawn on a slice: black or white, whichever has the
 * most contrast with the slice; one of the two always reaches 4.5:1 (#3220).
 * A colour that is not `#rrggbb` keeps the white label.
 *
 * @param {string} color The slice colour.
 * @return {string} `#000000` or `#ffffff`.
 */
export function sliceLabelColor(color) {
	const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(color || '').trim())
	if (!m) {
		return '#ffffff'
	}
	const [r, g, b] = m.slice(1, 4).map((hex) => {
		const v = parseInt(hex, 16) / 255
		return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
	})
	const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
	return (luminance + 0.05) / 0.05 >= 1.05 / (luminance + 0.05) ? '#000000' : '#ffffff'
}

/** Event-bus channel CnWidgetWrapper's Refresh action broadcasts on. */
const REFRESH_BUS_CHANNEL = 'cn:widget:refresh'

/**
 * Event-bus channel the PAGE-level Refresh action broadcasts on
 * (CnDashboardPage / CnDetailPage pass it to their CnActionsMenu).
 */
const PAGE_REFRESH_BUS_CHANNEL = 'cn:page:refresh'

/**
 * Sentinel raw key of the folded "Other" bucket (Wave 3 aggregate top-N).
 * Never a real category value, so drilldown clicks on it are skipped.
 */
const OTHER_BUCKET_KEY = '__other__'

/**
 * The raw key of an aggregate group as a string, '' for an empty one.
 *
 * @param {{key: (string|number|null|undefined)}} group The group.
 * @return {string}
 */
function aggregateKeyOf(group) {
	return group.key === null || group.key === undefined ? '' : String(group.key)
}

/**
 * The label a raw aggregate key shows without `labelResolve`.
 *
 * @param {string} key The raw key.
 * @return {string}
 */
function aggregateLabelOf(key) {
	return key === '' ? '—' : key
}

/**
 * Fold aggregate groups that carry the same label into one (`mergeByLabel`):
 * values summed, every raw key kept for the drilldown, the first colour
 * kept, sorted again by value.
 *
 * @param {Array<{key: (string|number|null), value: number}>} groups The groups.
 * @param {string[]} labels One label per group.
 * @param {Array<string|undefined>} colors One colour per group, or none.
 * @return {Array<{key: string, keys: string[], label: string, value: number, color?: string}>}
 */
function mergeGroupsByLabel(groups, labels, colors) {
	const byLabel = new Map()
	groups.forEach((group, i) => {
		const label = labels[i]
		const key = aggregateKeyOf(group)
		const entry = byLabel.get(label)
		if (entry) {
			entry.value += Number(group.value) || 0
			entry.keys.push(key)
			entry.color = entry.color || colors[i]
		} else {
			byLabel.set(label, { key, keys: [key], label, value: Number(group.value) || 0, color: colors[i] })
		}
	})
	return [...byLabel.values()].sort((a, b) => b.value - a.value)
}

/** Matrix text-cell tones a `colorMap` may name, as tint classes. */
const TONE_LEVELS = Object.freeze({ success: 'success', warning: 'warning', error: 'error', danger: 'danger' })

/**
 * CnChartWidget — Chart component for dashboard widgets.
 *
 * Wraps ApexCharts with sensible defaults for Nextcloud theming.
 * Apps must install `apexcharts` and `vue-apexcharts` as dependencies.
 * Basic area chart
 * ```vue
 * <CnChartWidget
 *   type="area"
 *   :series="[{ name: 'Searches', data: [10, 41, 35, 51] }]"
 *   :categories="['Mon', 'Tue', 'Wed', 'Thu']"
 *   :height="250" />
 * Pie chart
 * <CnChartWidget
 *   type="pie"
 *   :series="[44, 55, 13]"
 *   :labels="['Active', 'Pending', 'Closed']" />
 * With custom options
 * <CnChartWidget
 *   type="bar"
 *   :series="barSeries"
 *   :options="{ plotOptions: { bar: { horizontal: true } } }" />
 * ```
 *
 * Manifest usage — when CnDashboardPage's widget dispatcher sees
 * `widgetDef.type === 'chart'` it mounts CnChartWidget automatically,
 * forwarding `widgetDef.props.chartKind` as the `type` prop and
 * `series` / `categories` / `labels` / `options` / `colors` / `toolbar` /
 * `legend` / `height` / `width` / `unavailableLabel` directly. Manifest
 * authors do NOT mount this component themselves — declare a chart
 * widget in `pages[].config.widgets[]` instead. See CnDashboardPage's
 * leading docblock for the manifest example.
 */
/**
 * A value formatter for a `valueFormat`: 'currency' | 'currency-compact' |
 * 'compact' (38000 as "38K", no currency) | 'percent' | 'number', or the
 * object form `{ name, currency?,
 * decimals?, suffix?, divisor? }`. `divisor` divides each value before it is
 * formatted, so amounts stored in cents show as euros (`divisor: 100`).
 * Non-numeric values pass through. Null for no format.
 *
 * @param {string|object|null} vf The value format.
 * @return {((value: unknown) => unknown)|null} The formatter.
 */
function formatterFor(vf) {
	if (!vf) {
		return null
	}
	const name = typeof vf === 'string' ? vf : vf.name
	const currency = safeCurrencyCode(typeof vf === 'object' ? vf.currency : undefined)
	const decimals = (typeof vf === 'object' && Number.isFinite(vf.decimals)) ? vf.decimals : null
	const suffix = typeof vf === 'object' && typeof vf.suffix === 'string' ? vf.suffix : ''
	const divisor = (typeof vf === 'object' && Number.isFinite(vf.divisor) && vf.divisor !== 0) ? vf.divisor : 1
	const numeric = (v, fmt) => {
		const num = Number(v)
		return Number.isFinite(num) ? fmt(num / divisor) : v
	}
	if (name === 'currency') {
		return (v) => numeric(v, (num) => new Intl.NumberFormat(userLocale(), {
			style: 'currency',
			currency,
			minimumFractionDigits: decimals ?? 0,
			maximumFractionDigits: decimals ?? 0,
		}).format(num))
	}
	if (name === 'currency-compact') {
		return (v) => numeric(v, (num) => new Intl.NumberFormat(userLocale(), {
			style: 'currency',
			currency,
			notation: 'compact',
			maximumFractionDigits: decimals ?? 1,
		}).format(num))
	}
	if (name === 'compact') {
		return (v) => numeric(v, (num) => new Intl.NumberFormat(userLocale(), {
			notation: 'compact',
			maximumFractionDigits: decimals ?? 0,
		}).format(num))
	}
	if (name === 'number') {
		return (v) => numeric(v, (num) => new Intl.NumberFormat(userLocale(), {
			minimumFractionDigits: decimals ?? 0,
			maximumFractionDigits: decimals ?? 0,
		}).format(num) + suffix)
	}
	if (name === 'percent') {
		return (v) => numeric(v, (num) => new Intl.NumberFormat(userLocale(), {
			minimumFractionDigits: decimals ?? 0,
			maximumFractionDigits: decimals ?? 0,
		}).format(num) + '%')
	}
	return null
}

export default {
	name: 'CnChartWidget',

	components: { CnEndpointNotice, NcNoteCard },

	mixins: [widgetData, widgetLoaded],

	inject: {
		/**
		 * Reactive date-range provided by an ancestor `CnDashboardPage`.
		 * When the dashboard's `dateRange.enabled` is `true`, the ref's
		 * value is `{ from, to, preset }`; otherwise it stays `null`.
		 * The widget passes this through to `useDataSource` so the
		 * bucket shorthand's `fromVar` / `toVar` GraphQL variables
		 * track the dashboard's range automatically.
		 *
		 * Default factory: `() => ref(null)`. This keeps isolated
		 * mounts (Storybook, jest with `shallowMount`) safe — there's
		 * always a ref to inject, even outside a dashboard.
		 */
		cnDashboardDateRange: { default: () => ref(null) },
		/**
		 * Host translate function provided by CnAppRoot: manifest-authored
		 * view labels and series names are i18n keys (screens-dashboard-i18n).
		 */
		cnTranslate: { default: () => (key) => key },
	},

	props: {
		/**
		 * The widget's stored content. Only read in `preview`: `chartKind`,
		 * `sampleSeries`, `sampleCategories` and `sampleLabels`.
		 *
		 * @type {{chartKind?: string, sampleSeries?: Array, sampleCategories?: string[], sampleLabels?: string[]}|null}
		 */
		content: {
			type: Object,
			default: null,
		},

		/**
		 * The widget is a miniature in a widget picker: it draws
		 * `content.sampleSeries` as a `content.chartKind` chart (area by
		 * default), without toolbar or legend, and sends no request.
		 */
		preview: {
			type: Boolean,
			default: false,
		},

		/**
		 * Let a reader pick a category: a slice, bar or bar-list row click
		 * emits `select` with the grouped field and the category's raw key,
		 * so a host can turn it into a filter on other widgets. A drilldown
		 * still navigates; `select` is emitted on every pick either way.
		 *
		 * @spec openspec/specs/chart-widget-select-event/spec.md#requirement-a-chart-can-say-which-category-the-reader-picked
		 */
		selectable: {
			type: Boolean,
			default: false,
		},

		/**
		 * The raw keys of the categories to show as selected, such as the
		 * filter a host made from an earlier `select`. A selected bar-list
		 * row is ringed and pressed; a selected bar or slice is outlined.
		 * Area and line charts show no selection.
		 *
		 * @type {Array<string|number>}
		 * @spec openspec/specs/chart-widget-selected/spec.md#requirement-a-chart-shows-the-categories-a-host-marks-as-selected
		 */
		selected: {
			type: Array,
			default: () => [],
		},

		/**
		 * Chart type: area, line, bar, pie, donut, radialBar, or one of the
		 * two drawn without ApexCharts: `bar-list` (a labelled track per
		 * category, the value at the end) and `matrix` (a series per row, a
		 * category per column, each cell tinted by its value).
		 *
		 * @type {string}
		 * @spec openspec/specs/chart-bar-list-and-matrix/spec.md#requirement-a-chart-can-draw-a-bar-list
		 */
		type: {
			type: String,
			default: 'area',
			validator: (v) => ['area', 'line', 'bar', 'pie', 'donut', 'radialBar', 'bar-list', 'matrix'].includes(v),
		},

		/**
		 * The value a full `bar-list` track stands for (100 for percentages).
		 * Null, the default, takes the largest value.
		 *
		 * @spec openspec/specs/chart-bar-list-and-matrix/spec.md#requirement-a-chart-can-draw-a-bar-list
		 */
		barMax: {
			type: Number,
			default: null,
		},

		/**
		 * A `bar-list` without a track: each bar as long as its share and its
		 * value right after the bar's end (DqProcesanalyse "Doorlooptijd per
		 * status"). False, the default, keeps the track and the value column.
		 *
		 * @spec openspec/specs/chart-bar-list-value-at-end/spec.md#requirement-a-bar-list-can-put-each-value-at-its-bars-end
		 */
		barValueAtEnd: {
			type: Boolean,
			default: false,
		},

		/**
		 * The wide `bar-list` of a share per category: a 220px label column,
		 * a 90px value column and 12px bars 12px apart (DqTermijnen "Op tijd
		 * beslist per zaaktype"). False, the default, keeps the compact list
		 * (DqDashboard "Zaken per status").
		 *
		 * @spec openspec/specs/chart-bar-list-wide/spec.md
		 */
		barListWide: {
			type: Boolean,
			default: false,
		},

		/**
		 * A `bar-list` of people: a 28px round avatar with the person's
		 * initials before each label, and rows 42px apart (LpTeamLead
		 * "Werkvoorraad per medewerker"). Initials come from the label: the
		 * first letter of the first word and of the next capitalised word
		 * ("Lotte de Graaf" reads LG). False, the default, draws labels only.
		 *
		 * @spec openspec/specs/chart-bar-list-avatars/spec.md#requirement-a-bar-list-can-show-an-avatar-per-row
		 */
		barListAvatars: {
			type: Boolean,
			default: false,
		},

		/**
		 * The `bar-list` of a filtering dashboard (LpDemoDrilldown
		 * "Provincies"): 150px labels, 18px bars, rows 32px tall and 4px
		 * apart, the chosen row bold with a darker bar instead of a ring,
		 * and the footnote under a rule at the card's foot. False, the
		 * default, keeps the compact list.
		 *
		 * @spec openspec/changes/chart-bar-list-filter/specs/chart-bar-list-filter/spec.md#requirement-a-bar-list-can-be-drawn-as-a-filter-list
		 */
		barListFilter: {
			type: Boolean,
			default: false,
		},

		/**
		 * A line over a `bar-list` that sums its rows, in the host's words
		 * with `{total}` where the sum goes, bold ('Totaal {total}
		 * meldingen'). With a `groupBy.limit` the sum still covers every
		 * group: the list is cut after the read. Empty, the default, draws
		 * no line.
		 *
		 * @spec openspec/changes/chart-bar-list-filter/specs/chart-bar-list-filter/spec.md#requirement-a-bar-list-can-show-its-total
		 */
		barListTotal: {
			type: String,
			default: '',
		},

		/**
		 * A norm for a `bar-list`: `{ value?, valuePath?, direction?, tone? }`.
		 * A row past the norm (above it, or below it with `direction:
		 * 'below'`) draws its bar and value in the `tone` colour (`warning`,
		 * the default, or `error`), and a thin mark on each track shows where
		 * the norm lies. `valuePath` reads the norm from the endpoint answer,
		 * as a reference line does. `mark: false` keeps the colouring but
		 * draws no mark on the tracks. `comparePath` names a list in the
		 * endpoint answer, one number per row (a rise in percent beside the
		 * counts drawn): each row is then judged by that number instead of its
		 * drawn value, and no mark is drawn. Null, the default, draws no norm.
		 *
		 * @type {{value?: number, valuePath?: string, comparePath?: string, direction?: 'above'|'below', tone?: 'warning'|'error', mark?: boolean}|null}
		 * @spec openspec/specs/chart-bar-list-norm/spec.md#requirement-a-bar-list-can-show-a-norm
		 */
		barNorm: {
			type: Object,
			default: null,
		},

		/**
		 * A second, weighted bar in each `bar-list` row, drawn over the first
		 * on the same scale: a stage's pipeline value and that value times the
		 * stage's win chance. `factors` maps a row's key (its group key, else
		 * its label) to its factor, as an object or as a list of
		 * `{ key|id|name|title, probability|factor }`; `factorsPath` reads
		 * that map or list from the endpoint answer instead. With `percent`
		 * (the default) a factor of 30 is 30 %. `label` (translated, `{value}`
		 * filled) writes the weighted value after the row's value. A row
		 * without a factor draws no weighted bar; null draws the bar-list as
		 * before. Not drawn with `barValueAtEnd`.
		 *
		 * @type {{factors?: (object|Array<object>), factorsPath?: string, percent?: boolean, label?: string}|null}
		 */
		barListWeighted: {
			type: Object,
			default: null,
		},

		/**
		 * A `matrix`'s row-label column width in px. Null, the default, sizes
		 * the column to its longest label (at least 120px); a width wraps a
		 * long label instead (DqProcesanalyse "Dagen per fase": 240).
		 *
		 * @spec openspec/specs/chart-matrix-label-width/spec.md#requirement-a-matrix-can-give-its-row-labels-a-fixed-width
		 */
		matrixLabelWidth: {
			type: Number,
			default: null,
		},

		/**
		 * A `matrix`'s smallest column width in px. Null, the default, lets
		 * every column take its share of the width however narrow (a board's
		 * five phases). With a width a column never gets narrower, and a
		 * matrix of more columns than fit scrolls sideways instead of breaking
		 * its heads letter by letter and clipping its cells (DqProcesanalyse
		 * "Heatmap van doorlooptijd", 28 weeks: 48).
		 *
		 * @spec openspec/specs/chart-matrix-column-min-width/spec.md#requirement-a-matrix-can-keep-its-columns-legible
		 */
		matrixColumnMinWidth: {
			type: Number,
			default: null,
		},

		/**
		 * A toned note card under the chart whose words carry values from the
		 * page record: `{ lead?, text?, values?, labels?, tone? }`. `lead`
		 * (bold) and `text` go through the host's translate, then each
		 * `{name}` is filled from `values[name]`, a literal or a token such as
		 * `@object.recommendedIntervention`. `labels[name]` turns a key into
		 * words: `"rows"`, `"columns"` or `"values"` read the matrix's
		 * cellSource label maps, an object is its own map. `tone` is info
		 * (default), success, warning or error. Hidden while a value is
		 * missing, so a half-filled sentence never shows.
		 *
		 * @spec openspec/specs/chart-notice/spec.md#requirement-a-chart-can-carry-a-notice-with-record-values
		 */
		notice: {
			type: Object,
			default: null,
		},

		/**
		 * A line under the chart ("Klik een balk om de zaken te zien"),
		 * through the host's translate: under the rows of a `bar-list` or
		 * `matrix`, and under the plot of an ApexCharts type.
		 *
		 * @spec openspec/specs/chart-bar-list-and-matrix/spec.md#requirement-a-chart-can-draw-a-bar-list
		 */
		footnote: {
			type: String,
			default: '',
		},

		/**
		 * Horizontal reference lines on the value axis of a line, area or bar
		 * chart, such as a norm: `[{ value, label?, color? }]`. Drawn dashed;
		 * the label goes through the host's translate. The colour defaults to
		 * the theme's error colour. `valuePath` reads the value from the
		 * endpoint answer instead, `{value}` in the label writes it, and a
		 * line without a value is not drawn.
		 *
		 * A target that differs per category (a monthly target) takes
		 * `values` instead: a list in category order, or a map from category
		 * key to value; `valuesPath` reads that list or map from the endpoint
		 * answer. It is drawn as a short line at each category's value on a
		 * vertical bar, line or area chart; a category without a value gets
		 * none, and the label sits on the last one.
		 *
		 * @type {Array<{value?: number, valuePath?: string, values?: (Array<number>|object), valuesPath?: string, label?: string, color?: string}>}
		 */
		referenceLines: {
			type: Array,
			default: () => [],
		},

		/**
		 * How date categories read on the x-axis: `month` ("jan") or
		 * `month-year` ("jan 2026"), in the user's language. A category that
		 * is not a date is shown as is. Empty shows the categories unchanged.
		 *
		 * `week` writes an ISO week key (`2026-W40`) as "w40".
		 *
		 * @type {''|'month'|'month-year'|'week'}
		 */
		categoryFormat: {
			type: String,
			default: '',
		},

		/**
		 * The `matrix` cell to outline, usually the record's on a detail page:
		 * `{ row, column, columnKeys? }`, where `row` and `column` take tokens
		 * such as `@object.behaviour`.
		 *
		 * @spec openspec/specs/chart-bar-list-and-matrix/spec.md#requirement-a-chart-can-draw-a-matrix
		 */
		highlight: {
			type: Object,
			default: null,
		},

		/**
		 * `matrix`: read the cells from records that each hold one cell, in
		 * a register: `{ register, schema, filter?, rowField, columnField,
		 * valueField, rowLabelField?, columnLabelField?, rowLabels?,
		 * columnLabels?, valueLabels?, rowOrder?, columnOrder?, rowOrderField?,
		 * columnOrderField?, limit? }`. `filter` takes tokens such as
		 * `@object.matrixVersion`; the list waits while one is unresolved.
		 * With `cellsPath` the matrix sits inside ONE record instead: the
		 * first record `filter` finds (else `fallbackFilter`), its array at
		 * `cellsPath` narrowed by `cellFilter` (tokens allowed), the axis
		 * order from `rowOrderPath` / `columnOrderPath` on that record.
		 * Wins over `series` / `categories`.
		 *
		 * @spec openspec/specs/matrix-cell-records/spec.md#requirement-a-matrix-can-read-its-cells-from-records
		 */
		cellSource: {
			type: Object,
			default: null,
		},

		/**
		 * Chart data series. Format depends on chart type.
		 * For line/area/bar: [{ name: string, data: number[] }]
		 * For pie/donut: number[]
		 *
		 * @type {Array}
		 */
		series: {
			type: Array,
			default: () => [],
		},

		/**
		 * X-axis categories (for line, area, bar charts)
		 *
		 * @type {Array<string>}
		 */
		categories: {
			type: Array,
			default: () => [],
		},

		/**
		 * Labels (for pie, donut charts)
		 *
		 * @type {Array<string>}
		 */
		labels: {
			type: Array,
			default: () => [],
		},

		/**
		 * Chart height. A number (or `'250px'`) pins the height in pixels. A
		 * percentage — `'100%'` — fits the chart to its container instead, which
		 * is what a fixed-height surface such as a dashboard tile wants: a
		 * pinned height taller than the tile turns the tile into a scroll
		 * region. `'auto'` derives the height from the width (16:10 for axis
		 * charts). Container fitting needs an ancestor with a resolved height.
		 *
		 * @type {number|string}
		 */
		height: {
			type: [Number, String],
			default: 250,
		},

		/**
		 * Chart width. Defaults to '100%' (fills container).
		 *
		 * @type {number|string}
		 */
		width: {
			type: [Number, String],
			default: '100%',
		},

		/**
		 * Custom ApexCharts options (deep-merged with defaults).
		 *
		 * @type {object}
		 */
		options: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Chart color palette. Defaults to Nextcloud theme colors.
		 *
		 * @type {Array<string>}
		 */
		colors: {
			type: Array,
			default: () => [],
		},

		/**
		 * Show or hide the toolbar (zoom, download, etc.)
		 *
		 * @type {boolean}
		 */
		toolbar: {
			type: Boolean,
			default: false,
		},

		/**
		 * Show or hide the legend
		 *
		 * @type {boolean}
		 */
		legend: {
			type: Boolean,
			default: true,
		},

		/**
		 * Label shown when ApexCharts is not available
		 *
		 * @type {string}
		 */
		unavailableLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Chart library not available'),
		},

		/**
		 * Render bar charts horizontally (row bars instead of columns).
		 * Only meaningful for `type: "bar"`; an explicit
		 * `options.plotOptions.bar.horizontal` still wins (deep-merge).
		 *
		 * @type {boolean}
		 */
		horizontal: {
			type: Boolean,
			default: false,
		},

		/**
		 * How the value axis picks its baseline — the guard against a chart
		 * that turns a trivial difference into a dramatic one.
		 *
		 * - `"auto"` (default) — anchor magnitude marks (bar / area) at zero,
		 *   and stop line charts from zooming so far in that noise fills the
		 *   plot. Never clamps when the data goes negative.
		 * - `"zero"` — always anchor at zero (ignored when data goes negative).
		 * - `"fit"` — the old behaviour: let ApexCharts frame the data range.
		 *   Use for series that live far from zero (a percentage hovering
		 *   95–99, a temperature) where a zero baseline flattens the signal.
		 *
		 * An explicit `options.yaxis.min` / `max` still wins through the
		 * deep-merge.
		 *
		 * @type {string}
		 */
		valueAxisBaseline: {
			type: String,
			default: 'auto',
			validator: (v) => ['auto', 'zero', 'fit'].includes(v),
		},

		/**
		 * Legend placement override: `top | bottom | left | right`. Empty (the
		 * default) keeps the pre-existing automatic placement (bottom for
		 * pie-family charts, top otherwise).
		 *
		 * @type {string}
		 */
		legendPosition: {
			type: String,
			default: '',
			validator: (v) => ['', 'top', 'bottom', 'left', 'right'].includes(v),
		},

		/**
		 * Write each slice's value after its name in a pie or donut legend
		 * ("Afval 18"), in the value format of the chart.
		 *
		 * @type {boolean}
		 */
		legendValues: {
			type: Boolean,
			default: false,
		},

		/**
		 * Named value formatter applied to the VALUE axis labels and the
		 * tooltip: `"currency"` (Intl currency, 0 decimals), `"currency-compact"`
		 * (compact notation, e.g. `€ 1,2K`), or `"percent"` (appends `%`). The
		 * object form `{ name, currency?, decimals? }` overrides the ISO-4217
		 * currency code (EUR default, guarded) and the fraction digits.
		 * `null` (the default) keeps raw values.
		 *
		 * @type {string|{name: string, currency?: string, decimals?: number}|null}
		 */
		valueFormat: {
			type: [String, Object],
			default: null,
		},

		/**
		 * Per-category colour map (`{ categoryLabel: cssColor }`) applied to
		 * pie / donut / radialBar slices and (distributed) bar categories.
		 * Categories without an entry keep the default palette colour. `null`
		 * (the default) keeps the palette-based colouring.
		 *
		 * @type {Record<string, string>|null}
		 */
		colorMap: {
			type: Object,
			default: null,
		},

		/**
		 * Empty-state message rendered INSTEAD of the chart when the resolved
		 * series contain no data points. Empty (the default) keeps the
		 * pre-existing behaviour (an empty chart canvas).
		 *
		 * @type {string}
		 */
		emptyLabel: {
			type: String,
			default: '',
		},

		/**
		 * A link under the empty state: `{ label, route }`, `route` a URL or a
		 * vue-router location, `label` through the host's translate ("Add a
		 * lead"). Null (the default) shows the empty text alone, as before.
		 *
		 * @type {{label: string, route: (string|object)}|null}
		 */
		emptyAction: {
			type: Object,
			default: null,
		},

		/**
		 * `matrix`: the text of a cell without a value ("geen"), through the
		 * host's translate. Empty (the default) leaves the cell blank.
		 *
		 * @spec openspec/specs/chart-bar-list-and-matrix/spec.md#requirement-a-chart-can-draw-a-matrix
		 */
		emptyCellLabel: {
			type: String,
			default: '',
		},

		/**
		 * Manifest dataSource block. When set, `series` /
		 * `categories` / `labels` are resolved from the GraphQL
		 * response via the dataSource selectors and override the
		 * static props of the same names. Static props remain the
		 * fallback while the query is loading or when no
		 * dataSource is configured.
		 *
		 * Supported shapes (one of):
		 * - Count shorthand: `{ register?, schema, filter?, aggregate: 'count' }`
		 * - Bucket shorthand: `{ register?, schema, filter?,
		 *     bucket: { field, interval, metric?, metricField?,
		 *               fromVar?, toVar?, staticRange?, relativeRange? } }` — emits OR's
		 *     `groupBy` argument. When mounted under a CnDashboardPage
		 *     with `dateRange.enabled`, `from` / `to` come from the
		 *     injected `cnDashboardDateRange` ref; otherwise they come
		 *     from `bucket.staticRange`. `bucket.relativeRange: { unit?,
		 *     offset?, count }` wins over both: `count` periods of `unit`
		 *     (default month) from the current one, moved by `offset`.
		 *     If none is available no
		 *     query is fired and the chart shows its fallback.
		 *     `bucket.name` names its series (default the metric field).
		 *     `bucket.sources: [{ name?, register?, schema?, filter?, field?,
		 *     metric?, metricField? }]` adds a series per further register
		 *     query over the same interval and window (unset keys come from
		 *     the first source), read on the first source's buckets, so two
		 *     registers stack in one chart with `options.chart.stacked`.
		 *     `bucket.compare: 'previous-year'` adds the same query a year
		 *     earlier as a dashed "Previous year" line on this year's buckets.
		 * - Raw GraphQL: `{ graphql: { query, variables?, selectors } }`.
		 * - Aggregation shorthand (Wave 3, #91): `aggregate` as an OBJECT —
		 *   `{ groupBy, metric?: 'count'|'sum', sumField?, topN?,
		 *     otherBucket?, labelResolve?: { register?, schema, labelField?,
		 *     colorField? } }` — a categorical group-by over the schema's
		 *   objects. Served by OpenRegister's `/grouped` facet endpoint
		 *   (the server aggregates); when that endpoint is unavailable the
		 *   widget falls back to fetching the collection and grouping
		 *   client-side. `topN` keeps the N largest groups (sorted by value
		 *   desc) and `otherBucket: true` folds the remainder into a single
		 *   translated "Other" slice (sum of the rest). `labelResolve`
		 *   swaps reference (uuid) group keys for the referenced objects'
		 *   `labelField` labels via the shared object store (per-id cache +
		 *   request dedup — the fkResolve pattern), and `colorField` reads a
		 *   per-category colour off each referenced object (feeding the
		 *   same per-category colour path as the `colorMap` prop, which
		 *   wins on overlap). `metric: 'sum'` requires `sumField`.
		 *   `mergeByLabel: true` folds groups whose labels read the same
		 *   into one, summed, before `topN`; a merged bar drills down with
		 *   all its keys as a list.
		 *
		 * Drilldown (Wave 3, #91): a sibling `drilldown: { route,
		 * filterParam }` block makes every segment / bar click navigate to
		 * `route` (a route NAME, or a PATH when it starts with `/`) with
		 * the clicked category's RAW key in the query —
		 * `{ [filterParam]: rawKey }` — so an index page opens pre-filtered.
		 * The folded "Other" bucket never navigates (it has no single
		 * category value).
		 *
		 * @type {{
		 *   register?: string,
		 *   schema?: string,
		 *   filter?: object,
		 *   aggregate?: ('count'|{ groupBy: string, metric?: string, sumField?: string, topN?: number, otherBucket?: boolean, mergeByLabel?: boolean, labelResolve?: { register?: string, schema: string, labelField?: string, colorField?: string } }),
		 *   drilldown?: { route: string, filterParam: string },
		 *   bucket?: { field: string, fieldFormat?: 'isoWeek', fractionOf?: { target: number }, interval: string, metric?: string, metricField?: string, name?: string, sources?: Array<{ name?: string, register?: string, schema?: string, filter?: object, field?: string, metric?: string, metricField?: string }>, compare?: 'previous-year', fromVar?: string, toVar?: string, staticRange?: { from: string, to: string }, relativeRange?: { unit?: 'day'|'week'|'month'|'quarter'|'year', offset?: number, count: number } },
		 *   graphql?: { query: string, variables?: object, selectors: object }
		 * }|null}
		 */
		dataSource: {
			type: Object,
			default: null,
		},

		/**
		 * Endpoint data binding (Wave 2, #91). Reads `series` / `categories` /
		 * `labels` from an arbitrary app REST endpoint through the shared
		 * `useEndpointSource` engine (token-resolved `params`, per-(url+params)
		 * request dedup + short-TTL cache, `cn:page:refresh` subscription).
		 * Exactly one of `dataSource` | `endpointSource` (validator-enforced);
		 * endpoint data wins when both slip through. Static `series` /
		 * `categories` / `labels` props stay the fallback while loading.
		 *
		 * The response mapping keys live INSIDE this block (not as sibling
		 * props) because the flat `series` / `labels` prop names already carry
		 * the static data:
		 * - `responsePath` — dot-path pluck of the payload (default whole body).
		 * - When the payload is an ARRAY of points (e.g. pipelinq
		 *   `/api/analytics/trends` → `series: [{ date, value }]` with
		 *   `responsePath: 'series'`): `labelsPath` / `series[].path` are
		 *   PER-ITEM field paths — `labelsPath: 'date'`,
		 *   `series: [{ name: 'Leads', path: 'value' }]`.
		 * - When the payload is an OBJECT: `labelsPath` / `series[].path`
		 *   point at parallel arrays — `labelsPath: 'labels'`,
		 *   `series: [{ name: 'Total', path: 'totals' }]`.
		 *
		 * Pie-family charts (`pie` / `donut` / `radialBar`) flatten the FIRST
		 * mapped series into the flat value array ApexCharts expects. `params`
		 * values use the shared filter-token grammar (`@workspace.dateFrom?`,
		 * `@workspace.datePreset?`, `@me`, `@today±Nd`, …) and re-resolve +
		 * refetch automatically when the dashboard date range changes (the
		 * page publishes `dateFrom` / `dateTo` / `datePreset` into the
		 * workspace context).
		 *
		 * `series[].namePath` names a series from the whole response (before
		 * `responsePath`), for an endpoint that says what its numbers measure.
		 * `series[].scale` multiplies each value (0.125 turns working hours
		 * into eight-hour working days).
		 *
		 * For an ARRAY answer, `sort: 'asc'|'desc'` orders the items by the
		 * first series' value (default: the answer's order), and `labels`
		 * (`{ raw: shown }`) shows a shorter or other word for a label, run
		 * through the host's translate; a label it does not name stays.
		 *
		 * `seriesFrom` is the path of an array of `{ name, data }` in the answer:
		 * the endpoint decides how many series there are and what they are
		 * called (one per workflow column, per team); it excludes `series[]`.
		 *
		 * @type {{url: string, method?: string, params?: object, responsePath?: string, labelsPath?: string, seriesFrom?: string, sort?: 'asc'|'desc', labels?: object, series?: Array<{name?: string, namePath?: string, path: string, scale?: number}>}|null}
		 */
		endpointSource: {
			type: Object,
			default: null,
		},

		/**
		 * In-widget view switcher (the Wave-4 amendment folded into Wave 3,
		 * #91): each entry declares a named display view —
		 * `{ key, label?, series?, valueFormat? }`. When 2+ views are
		 * configured a compact pill row renders above the chart; the active
		 * view's `series` (an array of series NAMES) filters which of the
		 * resolved cartesian series render, and its `valueFormat` overrides
		 * the widget-level `valueFormat` (same named-formatter grammar).
		 * This is PURE DISPLAY — no series arithmetic — covering the €/%
		 * and hours/% toggles (shillinq Margin / BillableHours) with zero
		 * client-side computation. Empty (the default) renders no switcher.
		 *
		 * @type {Array<{key: string, label?: string, series?: string[], valueFormat?: (string|object)}>}
		 */
		views: {
			type: Array,
			default: () => [],
		},

		/**
		 * Widget id used to match `cn:widget:refresh` event-bus events
		 * (broadcast by CnWidgetWrapper's Refresh action). When the bus
		 * fires with a matching `widgetId`, the chart re-queries its
		 * `dataSource`. Passed by CnDashboardPage from the layout item.
		 * Empty disables bus-driven refresh (the chart still refetches
		 * reactively when its dataSource / range changes).
		 *
		 * @type {string}
		 */
		widgetId: {
			type: String,
			default: '',
		},
	},

	setup(props) {
		// useDataSource is a no-op when `dataSource` is null/undefined
		// — it never fires a request and always resolves `data.value`
		// to null, so the static `series`/`categories`/`labels` props
		// remain the source of truth in that case.
		//
		// We pipe the injected `cnDashboardDateRange` ref through as
		// the `range` source; useDataSource only reads it for the
		// bucket shorthand, so the other shorthand forms are
		// unaffected.
		//
		// Inject is also exposed via Options API (above), but reading
		// it again here in setup ensures we hand the SAME ref to
		// useDataSource — Vue treats inject() within setup and the
		// Options `inject:` declaration as the same resolution.
		const range = inject('cnDashboardDateRange', null) || ref(null)
		// The `bucket` (time), `groupBy` (category), and OBJECT-form
		// `aggregate` (Wave 3) shorthands are fetched over REST by this
		// component (fetchTimeBucket / fetchGroupBy / fetchAggregateSource)
		// against OpenRegister's /timeseries + /grouped aggregation
		// endpoints — the GraphQL bucket path is bypassed. Hide those shapes
		// from useDataSource so it stays a no-op for them (raw `graphql` /
		// the STRING `aggregate: 'count'` still flow through it).
		const dsForGraphql = () => {
			const ds = props.dataSource
			if (ds && (ds.bucket || ds.groupBy)) {
				return null
			}
			if (ds && ds.aggregate && typeof ds.aggregate === 'object') {
				return null
			}
			return ds
		}
		const { data, loading: dsLoading, refetch } = useDataSource(dsForGraphql, { range })

		// Endpoint binding (Wave 2, #91): the shared useEndpointSource engine
		// resolves `params` tokens against the page-level workspace context
		// (the dashboard publishes dateFrom / dateTo / datePreset into it), so
		// a date-range change re-resolves + refetches automatically. No-op
		// while `endpointSource` is null. The chart's existing
		// cn:widget:refresh handler routes through refresh() (which also
		// re-runs this source), so no widgetId is passed here — the composable
		// still covers cn:page:refresh.
		const objectCtxRaw = inject('cnObjectContext', null)
		// v2 slot-grid detail context (CnPageRenderer holder) — backfills the
		// object token context so `@objectId` / `@object.<field>` params
		// resolve on detail surfaces where CnDetailPage is not an ancestor
		// (the ZGW sidebar-tab contract, #91 Wave 3).
		const detailCtxRaw = inject('cnDetailObjectContext', null)
		const workspaceRaw = inject('cnWorkspaceContext', ref({}))
		const appConfigRaw = inject('cnAppConfig', ref({}))
		const unwrap = (v) => ((v && typeof v === 'object' && 'value' in v) ? v.value : v)
		// One token context for EVERY declarative binding on this widget —
		// the endpoint params AND the REST-aggregation source filters, so
		// `@objectId` / `@object.<field>` / `@workspace.<key>` /
		// `@config.<key>` resolve identically in both (#91 Wave 3).
		const chartTokenCtx = () => ({
			...(resolveObjectTokenContext(objectCtxRaw, detailCtxRaw) || {}),
			workspace: unwrap(workspaceRaw) || {},
			config: unwrap(appConfigRaw) || {},
		})
		const ep = useEndpointSource(
			() => props.endpointSource,
			{ ctx: chartTokenCtx },
		)
		return { dsData: data, dsLoading, dsRefetch: refetch, epData: ep.data, epLoading: ep.loading, epBody: ep.body, epError: ep.error, epRefused: ep.refused, epTruncated: ep.truncated, epBlocked: ep.blocked, epAwaitingRequest: ep.awaitingRequest, epRequest: ep.request, epRefetch: ep.refetch, chartTokenCtx }
	},

	data() {
		return {
			chartComponent: null,
			// ApexCharts could not be loaded: the fallback shows instead of the loading box.
			apexFailed: false,
			// Series/categories resolved from a categorical `dataSource.groupBy`
			// (REST /grouped) or a time `dataSource.bucket` (REST /timeseries),
			// kept separate from the raw-GraphQL path (`dsData`). Null until the
			// respective source resolves.
			groupByData: null,
			bucketData: null,
			// Series/categories resolved from the OBJECT-form
			// `dataSource.aggregate` (Wave 3, #91): server /grouped facet with
			// a client-side collection fallback, top-N + Other folding, and
			// fkResolve-style label/colour resolution. Shape when resolved:
			// `{ series, categories, labels, rawKeys, colorMap? }` — `rawKeys`
			// carries the UNRESOLVED group keys (uuids / raw values) so a
			// `drilldown` click navigates with the filterable value, not the
			// display label.
			aggregateData: null,
			// The `cellSource` matrix, laid out (`{ series, categories, columnKeys }`), or null.
			cellData: null,
			// The record a `cellSource` with `cellsPath` read its cells from, for
			// `@source.<field>` in the notice.
			cellRecord: null,
			// The REST sources (group-by, time bucket, aggregate, cells) whose
			// first fetch, started on mount, has not settled yet (`loading`).
			restFirstPending: 0,
			// Active `views[]` switcher key (null = the first view). Local
			// UI state only — never persisted.
			activeViewKey: null,
			// Pre-translated aria-label for the views pill group, evaluated
			// once at creation (data, not computed — matches the dashboard
			// date-chip convention).
			viewsGroupLabel: t('nextcloud-vue', 'Chart view'),
			// What the apexcharts wrapper is bound to: one raw object and one raw
			// array, kept equal to `mergedOptions` / `plottedSeries` by filling
			// them in place. The wrapper builds a chart from them (on mount and
			// on its own type / size rebuilds) but never sees them change, so
			// its watchers never fire; `updateChart` updates the live chart.
			apexOptions: markRaw({}),
			apexSeries: markRaw([]),
			// The element ApexCharts is mounted in, moved into the canvas box's
			// shadow root when the box enters the DOM.
			chartTarget: null,
		}
	},

	computed: {
		/**
		 * The empty-state link's href, or '' when there is none to show.
		 *
		 * @return {string}
		 */
		emptyActionHref() {
			const action = this.emptyAction
			if (!action || typeof action.label !== 'string' || action.label === '' || !action.route) {
				return ''
			}
			return resolveHref(action.route, this.$router)
		},

		/**
		 * The props of the plain chart a preview (gallery miniature) draws in
		 * place of the widget: its kind and sample data from `content`, no
		 * data source, so it sends no request.
		 *
		 * @return {object}
		 */
		previewChart() {
			const content = this.content || {}
			const series = Array.isArray(content.sampleSeries) ? content.sampleSeries : []
			const categories = Array.isArray(content.sampleCategories) ? content.sampleCategories : []
			return {
				type: typeof content.chartKind === 'string' && content.chartKind ? content.chartKind : 'area',
				series,
				categories,
				labels: Array.isArray(content.sampleLabels) ? content.sampleLabels : categories,
				toolbar: false,
				legend: false,
			}
		},

		/**
		 * Whether the chart's first load is still open: a first REST fetch
		 * started on mount, the GraphQL `dataSource` or the `endpointSource`.
		 * The `widgetLoaded` mixin emits `loaded` once, the first time this
		 * turns back to false, whatever the outcome (series, empty or error).
		 * A chart with static `series` starts no load and is loaded with its
		 * first render.
		 *
		 * @return {boolean}
		 * @spec openspec/changes/archive/2026-12-05-widget-placeholder-shape/specs/widget-renderer/spec.md#requirement-the-renderer-reports-its-first-load
		 */
		loading() {
			return this.restFirstPending > 0 || this.dsLoading === true || this.epLoading === true
		},

		/**
		 * Whether `height` asks the chart to fit its container (a percentage)
		 * rather than pin a pixel height. Switches the root to a flex column
		 * with a leftover-sized canvas box so apexcharts' own percentage maths
		 * resolves against the available space.
		 *
		 * @return {boolean} true for a percentage height.
		 */
		fitToContainer() {
			return typeof this.height === 'string' && this.height.trim().endsWith('%')
		},

		computedHeight() {
			return this.height
		},

		computedWidth() {
			return this.width
		},

		/**
		 * Series/categories/labels mapped from a resolved `endpointSource`
		 * payload (Wave 2), or null while the source is absent / unresolved.
		 *
		 * Mapping rules (see the `endpointSource` prop docblock):
		 * - ARRAY payload → `labelsPath` / `series[].path` are per-item field
		 *   paths (one point per array item).
		 * - OBJECT payload → they point at parallel arrays.
		 * - Pie-family types flatten the first mapped series into the flat
		 *   value array ApexCharts expects.
		 * - `rowsPath` names an array of rows, one series each: the series'
		 *   name at `rowLabelPath` (default `label`), its values at
		 *   `rowValuesPath` (default `values`).
		 *
		 * @return {{series: Array, categories: Array<string>, labels: Array<string>}|null}
		 */
		endpointChartData() {
			const es = this.endpointSource
			if (!es || !es.url) {
				return null
			}
			const payload = this.epData
			if (payload === null || payload === undefined) {
				return null
			}
			const seriesDefs = Array.isArray(es.series) ? es.series.filter((s) => s && s.path) : []
			let labels = []
			let mapped
			if (es.rowsPath) {
				return this.endpointRows(payload, es)
			}
			if (es.entries === true) {
				return this.endpointEntries(payload, es)
			}
			if (es.seriesFrom) {
				return this.endpointSeriesFrom(payload, es)
			}
			if (Array.isArray(payload)) {
				const items = this.sortedEndpointItems(payload, es, seriesDefs[0])
				if (es.labelsPath) {
					labels = items.map((pt) => {
						const v = getByPath(pt, es.labelsPath)
						return this.endpointLabel(es, (v === null || v === undefined) ? '' : String(v))
					})
				}
				mapped = seriesDefs.map((s) => ({
					name: this.endpointSeriesName(s),
					data: items.map((pt) => this.scaledSeriesValue(s, getByPath(pt, s.path))),
				}))
			} else {
				const rawLabels = es.labelsPath ? getByPath(payload, es.labelsPath) : undefined
				labels = Array.isArray(rawLabels)
					? rawLabels.map((v) => ((v === null || v === undefined) ? '' : String(v)))
					: []
				mapped = seriesDefs.map((s) => {
					const values = getByPath(payload, s.path)
					return {
						name: this.endpointSeriesName(s),
						data: Array.isArray(values) ? values.map((v) => this.scaledSeriesValue(s, v)) : [],
					}
				})
			}
			if (['pie', 'donut', 'radialBar'].includes(this.type)) {
				return { series: (mapped[0] && mapped[0].data) || [], categories: labels, labels }
			}
			return { series: mapped, categories: labels, labels }
		},

		/**
		 * Series shown to ApexCharts. An `endpointSource` (Wave 2) wins,
		 * then the REST aggregate/bucket/groupBy data, then `dsData.series`
		 * from a GraphQL `dataSource`; otherwise falls back to the static
		 * `series` prop. Same fallback rule applies to `categories`
		 * and `labels`.
		 */
		resolvedSeries() {
			if (this.cellData) {
				return this.cellData.series
			}
			const ep = this.endpointChartData
			if (ep) {
				return ep.series
			}
			const rest = this.aggregateData || this.bucketData || this.groupByData
			if (rest?.series !== undefined) {
				return rest.series
			}
			const fromDs = this.dsData?.series
			return fromDs !== undefined ? fromDs : this.series
		},

		/**
		 * What the chart shows, for the `data` event: its series, categories,
		 * labels and the total of its first series; null until it has a series.
		 *
		 * @return {{series: Array, categories: Array, labels: Array, total: number|null}|null}
		 * @spec openspec/specs/widget-data-event/spec.md#requirement-a-self-fetching-widget-tells-its-host-what-it-shows
		 */
		widgetData() {
			const series = this.resolvedSeries
			if (!Array.isArray(series) || series.length === 0) {
				return null
			}
			const categories = Array.isArray(this.resolvedCategories) ? this.resolvedCategories : []
			const rest = this.aggregateData || this.bucketData || this.groupByData
			const labels = Array.isArray(rest?.labels) ? rest.labels : (Array.isArray(this.labels) ? this.labels : categories)
			return { series, categories, labels, total: seriesTotal(series) }
		},

		resolvedCategories() {
			if (this.cellData) {
				return this.cellData.categories
			}
			const ep = this.endpointChartData
			if (ep) {
				return ep.categories
			}
			const rest = this.aggregateData || this.bucketData || this.groupByData
			if (rest?.categories !== undefined) {
				return rest.categories
			}
			const fromDs = this.dsData?.categories
			return fromDs !== undefined ? fromDs : this.categories
		},

		resolvedLabels() {
			if (this.cellData) {
				return this.cellData.categories
			}
			const ep = this.endpointChartData
			if (ep) {
				return ep.labels
			}
			const rest = this.aggregateData || this.bucketData || this.groupByData
			if (rest?.labels !== undefined) {
				return rest.labels
			}
			const fromDs = this.dsData?.labels
			return fromDs !== undefined ? fromDs : this.labels
		},

		/**
		 * The OBJECT-form `dataSource.aggregate` block (Wave 3), or null —
		 * the STRING form (`aggregate: 'count'`) stays on the GraphQL path.
		 *
		 * @return {object|null}
		 */
		aggregateDef() {
			const agg = this.dataSource && this.dataSource.aggregate
			return (agg && typeof agg === 'object' && agg.groupBy) ? agg : null
		},

		/**
		 * The field a picked category belongs to: the aggregate's or the
		 * source's `groupBy`, else the drilldown's `filterParam`; '' without one.
		 *
		 * @return {string}
		 * @spec openspec/specs/chart-widget-select-event/spec.md#requirement-a-chart-can-say-which-category-the-reader-picked
		 */
		selectionField() {
			const agg = this.aggregateDef
			if (agg && typeof agg.groupBy === 'string') {
				return agg.groupBy
			}
			const gb = this.dataSource && this.dataSource.groupBy
			if (typeof gb === 'string') {
				return gb
			}
			if (gb && typeof gb.field === 'string') {
				return gb.field
			}
			return (this.drilldownDef && this.drilldownDef.filterParam) || ''
		},

		/**
		 * The `dataSource.drilldown` block (Wave 3) when it is actionable —
		 * both `route` and `filterParam` set — else null.
		 *
		 * @return {{route: string, filterParam: string}|null}
		 */
		drilldownDef() {
			const d = this.dataSource && this.dataSource.drilldown
			return (d && d.route && d.filterParam) ? d : null
		},

		/**
		 * The RAW (unresolved) category keys backing the rendered
		 * slices/bars, index-aligned with the resolved labels — what a
		 * drilldown click puts in the route query. Aggregate and groupBy
		 * data carry explicit `rawKeys`; other paths fall back to the
		 * display labels/categories (raw == label there).
		 *
		 * @return {string[]}
		 */
		drilldownKeys() {
			const rest = this.aggregateData || this.groupByData
			if (rest && Array.isArray(rest.rawKeys)) {
				return rest.rawKeys
			}
			const keys = ['pie', 'donut', 'radialBar'].includes(this.type)
				? this.resolvedLabels
				: this.resolvedCategories
			return Array.isArray(keys) ? keys.map((k) => String(k)) : []
		},

		/** Stable signature of the aggregate source (else null). */
		aggregateKey() {
			const agg = this.aggregateDef
			if (!agg || !this.dataSource.schema) {
				return null
			}
			return JSON.stringify({
				register: this.dataSource.register || '',
				schema: this.dataSource.schema,
				filter: this.dataSource.filter || {},
				aggregate: agg,
			})
		},

		/** Stable signature of a categorical groupBy source (else null). */
		groupByKey() {
			const gb = this.dataSource && this.dataSource.groupBy
			if (!gb || !this.dataSource.schema) {
				return null
			}
			return JSON.stringify({
				register: this.dataSource.register || '',
				schema: this.dataSource.schema,
				filter: this.dataSource.filter || {},
				groupBy: gb,
			})
		},

		/**
		 * The injected dashboard date range as a plain `{from, to, preset}`
		 * object, or null.
		 *
		 * Vue 3 auto-unwraps a ref reached through the Options `inject:`
		 * declaration, so `this.cnDashboardDateRange` is ALREADY the value and
		 * reading `.value` off it yields undefined. That deref survived the
		 * Vue 2.7 → Vue 3 move and pinned every bucket chart to its fallback
		 * window — while the chip label, which reads the value correctly, kept
		 * updating. Still tolerates a raw ref, for a consumer that provides one
		 * outside the Options inject path.
		 *
		 * @return {{from: string, to: string, preset?: string}|null} The active range.
		 */
		activeRange() {
			const r = this.cnDashboardDateRange
			if (!r || typeof r !== 'object') {
				return null
			}
			return ('value' in r) ? (r.value || null) : r
		},

		/** Stable signature of a time-bucket source + the active range (else null). */
		bucketKey() {
			const b = this.dataSource && this.dataSource.bucket
			if (!b || !this.dataSource.schema) {
				return null
			}
			const r = this.activeRange
			return JSON.stringify({
				register: this.dataSource.register || '',
				schema: this.dataSource.schema,
				filter: this.dataSource.filter || {},
				bucket: b,
				range: r ? { from: r.from, to: r.to } : null,
			})
		},

		defaultColors() {
			if (this.colors.length > 0) {
				return this.colors
			}
			// #3220: slices are categories, not states: eight distinct colours.
			if (['pie', 'donut', 'radialBar'].includes(this.type)) {
				const labels = this.resolvedLabels
				return categoricalColors(Array.isArray(labels) ? labels.length : 0)
			}
			// Element tokens stay bright in dark mode, where the plain status
			// tokens are dark background tints. Each falls back for Nextcloud < 32.
			return [
				'var(--color-primary-element, #0082c9)',
				'var(--color-element-success, var(--color-success, #46ba61))',
				'var(--color-element-warning, var(--color-warning, #e9a300))',
				'var(--color-element-error, var(--color-error, #e04224))',
				'var(--color-text-maxcontrast, #767676)',
				'var(--color-element-info, #0099e0)',
			]
		},

		/**
		 * The active `views[]` entry: the one matching `activeViewKey`,
		 * else the FIRST configured view, else null (no switcher).
		 *
		 * @return {{key: string, label?: string, series?: string[], valueFormat?: (string|object)}|null}
		 */
		activeView() {
			if (!Array.isArray(this.views) || this.views.length === 0) {
				return null
			}
			return this.views.find((v) => v && v.key === this.activeViewKey) || this.views[0]
		},

		/**
		 * The series actually handed to ApexCharts: the resolved series,
		 * filtered to the active view's named `series` when the view
		 * declares any (cartesian charts only — pie-family series are flat
		 * value arrays with no names to filter on). Falls back to the full
		 * resolved series when the filter matches nothing, so a typo'd view
		 * never blanks the chart.
		 *
		 * @return {Array} The displayed series.
		 */
		/**
		 * The displayed series with each series name through the host
		 * translate function, so a manifest series named "Revenue" reads in
		 * the user's language in the legend and the tooltip. Views still
		 * filter on the name as written (`displayedSeries`).
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-chart-view-labels-and-series-names-are-translated
		 * @return {Array} The series handed to ApexCharts.
		 */
		plottedSeries() {
			const series = this.displayedSeries
			if (!Array.isArray(series)) {
				return series
			}
			return series.map((entry) => (entry && typeof entry === 'object' && typeof entry.name === 'string' && entry.name !== '')
				? { ...entry, name: this.hostTranslate(entry.name) }
				: entry)
		},

		displayedSeries() {
			const series = this.resolvedSeries
			const view = this.activeView
			if (!view || !Array.isArray(view.series) || view.series.length === 0) {
				return series
			}
			if (['pie', 'donut', 'radialBar'].includes(this.type)) {
				return series
			}
			if (!Array.isArray(series)) {
				return series
			}
			const filtered = series.filter((s) => s && view.series.includes(s.name))
			return filtered.length > 0 ? filtered : series
		},

		/**
		 * Every plotted number across the displayed series, flattened.
		 * Handles both cartesian (`[{name, data: []}]`) and flat
		 * (`[1, 2, 3]`) series shapes, and all three datapoint forms
		 * ApexCharts accepts: a bare number, `{x, y}`, and `[x, y]`.
		 * Non-numeric entries are dropped.
		 *
		 * @return {number[]} The plotted values.
		 */
		plottedValues() {
			const out = []
			const push = (v) => {
				// A datapoint's VALUE is `y` — the second slot in the tuple form.
				// Without the tuple case an `[x, y]` series read as all-NaN and
				// dropped every point, which silently disabled `valueAxisBounds`.
				let raw = v
				if (Array.isArray(v)) {
					raw = v[1]
				} else if (typeof v === 'object' && v !== null) {
					raw = v.y
				}
				const n = Number(raw)
				if (Number.isFinite(n)) {
					out.push(n)
				}
			}
			for (const s of (Array.isArray(this.displayedSeries) ? this.displayedSeries : [])) {
				if (Array.isArray(s)) {
					s.forEach(push)
				} else if (s && Array.isArray(s.data)) {
					s.data.forEach(push)
				} else {
					push(s)
				}
			}
			return out
		},

		/**
		 * Value-axis bounds that keep a small difference looking small.
		 *
		 * ApexCharts frames the data range by default, so a series of 7 and 6
		 * renders as a full-height drop — the reader sees a collapse where the
		 * data says "one fewer". Bar and area encode magnitude by length and
		 * area, so their baseline MUST be zero or the mark misstates the ratio;
		 * line encodes position, so it may sit off zero but still shouldn't
		 * zoom until noise fills the plot.
		 *
		 * Returns null to leave ApexCharts' own scaling alone — for pie-family
		 * charts, `"fit"`, empty data, any series that goes negative (where
		 * clamping to zero would crop real values), and stacked charts.
		 *
		 * Stacked is the subtle one: `plottedValues` flattens INDIVIDUAL
		 * datapoints, but a stacked mark's height is the per-category SUM, which is
		 * larger — two series of [6, 7] and [5, 4] reach 11 against a ceiling of
		 * niceCeil(7) = 8, so the bars would clip. ApexCharts already baselines
		 * stacked charts at zero, so deferring to it costs only the rounded
		 * headroom, not the honest baseline. There is no `stacked` prop; it arrives
		 * via `options.chart.stacked`, which the deep-merge honours.
		 *
		 * @return {{min: number, max: number}|null} Axis bounds, or null to autoscale.
		 */
		valueAxisBounds() {
			if (this.valueAxisBaseline === 'fit') {
				return null
			}
			if (['pie', 'donut', 'radialBar'].includes(this.type)) {
				return null
			}
			if (this.options?.chart?.stacked) {
				return null
			}
			const values = this.plottedValues
			if (values.length === 0) {
				return null
			}
			// A single pass, not `Math.min(...values)`: the spread passes one
			// ARGUMENT per datapoint, which throws RangeError once the series
			// outgrows the engine's argument limit (~65k). Minute buckets over
			// the 12-month window `fetchTimeBucket` falls back to reach that.
			let dataMin = values[0]
			let dataMax = values[0]
			for (const v of values) {
				if (v < dataMin) {
					dataMin = v
				}
				if (v > dataMax) {
					dataMax = v
				}
			}
			// Negative values: a zero floor would crop them. Leave the framing
			// to ApexCharts, which already spans zero for magnitude marks.
			if (dataMin < 0) {
				return null
			}
			// A flat all-zero series has no scale to infer — give it a token
			// ceiling so the axis renders instead of collapsing.
			if (dataMax === 0) {
				return { min: 0, max: 1 }
			}
			const zeroBaseline = this.valueAxisBaseline === 'zero'
				|| ['bar', 'area'].includes(this.type)
			if (zeroBaseline) {
				return { min: 0, max: niceCeil(dataMax) }
			}
			// Line/scatter: keep a non-zero baseline, but require the visible
			// window to cover at least a quarter of the data's magnitude so a
			// 1-in-1000 wiggle can't fill the plot.
			const spread = dataMax - dataMin
			const minSpread = dataMax * 0.25
			if (spread >= minSpread) {
				return null
			}
			const pad = (minSpread - spread) / 2
			return { min: Math.max(0, dataMin - pad), max: niceCeil(dataMax + pad) }
		},

		/**
		 * The value-formatter function derived from `valueFormat` (the
		 * active `views[]` entry's `valueFormat` wins when set), or null.
		 * Applied to the value-axis labels and the tooltip so both read
		 * identically. Non-numeric values pass through untouched.
		 *
		 * @return {((value: unknown) => string)|null}
		 */
		valueFormatterFn() {
			return formatterFor((this.activeView && this.activeView.valueFormat) || this.valueFormat)
		},

		/**
		 * The effective per-category colour map: the explicit `colorMap`
		 * prop wins; otherwise the map an aggregate `labelResolve.colorField`
		 * built from the referenced objects (Wave 3). Null when neither is
		 * available.
		 *
		 * @return {Record<string, string>|null}
		 */
		effectiveColorMap() {
			if (this.colorMap && typeof this.colorMap === 'object') {
				return this.colorMap
			}
			const fromAggregate = this.aggregateData && this.aggregateData.colorMap
			return (fromAggregate && typeof fromAggregate === 'object') ? fromAggregate : null
		},

		/**
		 * Palette with the effective per-category colour map applied: one
		 * colour per resolved label/category (map hit, else the default
		 * palette colour by position). Null when no map is set or nothing
		 * resolved yet — the default palette then applies unchanged.
		 *
		 * @return {string[]|null}
		 */
		mappedColors() {
			const map = this.effectiveColorMap
			if (!map) {
				return null
			}
			const keys = ['pie', 'donut', 'radialBar'].includes(this.type)
				? this.resolvedLabels
				: this.resolvedCategories
			if (!Array.isArray(keys) || keys.length === 0) {
				return null
			}
			const palette = this.defaultColors
			return keys.map((key, i) => map[key] || palette[i % palette.length])
		},

		/**
		 * Whether the resolved series carry any data point (pie-family charts
		 * use a flat value array; cartesian charts use `[{ data: [...] }]`).
		 *
		 * @return {boolean}
		 */
		hasChartData() {
			const series = this.resolvedSeries
			if (!Array.isArray(series) || series.length === 0) {
				return false
			}
			if (['pie', 'donut', 'radialBar'].includes(this.type)) {
				return true
			}
			return series.some((s) => Array.isArray(s && s.data) && s.data.length > 0)
		},

		/**
		 * Whether the declarative empty state renders instead of the chart —
		 * only when an `emptyLabel` is configured (default keeps the
		 * pre-existing empty-canvas behaviour).
		 *
		 * @return {boolean}
		 */
		showEmptyState() {
			return this.emptyLabel !== '' && !this.hasChartData
		},

		/**
		 * The `cellSource` list as it would be asked, tokens resolved, or null
		 * while there is none or a filter token is unresolved. Refetches when
		 * it changes.
		 *
		 * @return {string|null} The key.
		 * @spec openspec/specs/matrix-cell-records/spec.md#requirement-a-matrix-can-read-its-cells-from-records
		 */
		cellSourceKey() {
			const src = this.cellSource
			if (!src || typeof src !== 'object' || !src.register || !src.schema || !src.rowField || !src.columnField || !src.valueField) {
				return null
			}
			const ctx = this.chartTokenCtx()
			const resolve = (value) => resolveFilterTokens(value && typeof value === 'object' ? value : {}, ctx)
			const filter = resolve(src.filter)
			const cellFilter = resolve(src.cellFilter)
			if (hasUnresolvedTokens(filter) || hasUnresolvedTokens(cellFilter)) {
				return null
			}
			const fallbackFilter = src.fallbackFilter ? resolve(src.fallbackFilter) : null
			return JSON.stringify({ register: src.register, schema: src.schema, filter, fallbackFilter, cellFilter, limit: src.cellsPath ? 1 : (src.limit || 500) })
		},

		/** @return {string} The matrix row-label column's grid track. */
		matrixLabelColumn() {
			const width = Number(this.matrixLabelWidth)
			return Number.isFinite(width) && width > 0 ? `${width}px` : 'minmax(120px, max-content)'
		},

		/**
		 * The matrix's value column track: its share of the width, at least
		 * `matrixColumnMinWidth` px when that is a positive number.
		 *
		 * @return {string} The grid track.
		 * @spec openspec/specs/chart-matrix-column-min-width/spec.md#requirement-a-matrix-can-keep-its-columns-legible
		 */
		matrixColumnTrack() {
			const width = Number(this.matrixColumnMinWidth)
			return this.matrixColumnMinWidth !== null && Number.isFinite(width) && width > 0 ? `minmax(${width}px, 1fr)` : 'minmax(0, 1fr)'
		},

		/**
		 * The rows of a `bar-list`: the categories of the first displayed
		 * series, each with its value's share of `barMax` (or the largest
		 * value) and the formatted value.
		 *
		 * @return {Array<{index: number, label: string, share: number, text: string, drill: boolean}>}
		 * @spec openspec/specs/chart-bar-list-and-matrix/spec.md#requirement-a-chart-can-draw-a-bar-list
		 */
		barListRows() {
			const series = Array.isArray(this.plottedSeries) ? this.plottedSeries[0] : null
			const values = Array.isArray(series?.data) ? series.data.map((v) => Number(v) || 0) : []
			const labels = Array.isArray(this.resolvedCategories) ? this.resolvedCategories : []
			const max = this.barListMax
			const drill = Boolean(this.drilldownDef && this.$router) || this.selectable
			const norm = this.barNormValue
			const below = this.barNorm && this.barNorm.direction === 'below'
			const flagged = this.barListFlagged
			const flagLabel = this.dataSource?.groupBy?.flag?.label
			const compared = this.barNormCompared
			const past = (value) => norm !== null && Number.isFinite(value) && (below ? value < norm : value > norm)
			return values.map((value, index) => ({
				overNorm: past(compared ? compared[index] : value),
				flagged: flagged && flagged.length === values.length ? flagged[index] : 0,
				flagText: flagged && flagged[index] > 0 ? this.formatPlain(flagged[index]) : '',
				flagTitle: flagged && flagged[index] > 0 && typeof flagLabel === 'string' && flagLabel !== ''
					? this.hostTranslate(flagLabel).replace('{n}', this.formatPlain(flagged[index]))
					: '',
				index,
				label: String(labels[index] ?? ''),
				initials: this.barListAvatars ? barListInitials(labels[index]) : '',
				share: max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0,
				text: this.formatPlain(value),
				...this.barWeightedParts(value, index, max),
				drill: drill && this.drilldownKeys[index] !== undefined && this.drilldownKeys[index] !== OTHER_BUCKET_KEY,
				href: drill && !this.selectable && this.drilldownKeys[index] !== undefined && this.drilldownKeys[index] !== OTHER_BUCKET_KEY ? this.drilldownHref(this.drilldownKeys[index]) : null,
				selected: this.selectedIndices.includes(index),
			}))
		},

		/**
		 * The `barListWeighted` factors as a map from row key to a fraction
		 * (0.3 for 30 %), or null when no weighted bar is declared.
		 *
		 * @return {Map<string, number>|null}
		 */
		barWeightFactors() {
			const def = this.barListWeighted
			if (!def || typeof def !== 'object' || this.barValueAtEnd) {
				return null
			}
			const raw = typeof def.factorsPath === 'string' && def.factorsPath !== ''
				? (this.epData ? getByPath(this.epData, def.factorsPath) : null)
				: def.factors
			const divisor = def.percent === false ? 1 : 100
			const map = new Map()
			const put = (key, factor) => {
				const n = Number(factor)
				if (key !== undefined && key !== null && String(key) !== '' && factor !== null && factor !== '' && Number.isFinite(n)) {
					map.set(String(key), n / divisor)
				}
			}
			if (Array.isArray(raw)) {
				for (const entry of raw) {
					if (entry && typeof entry === 'object') {
						const factor = entry.probability ?? entry.factor
						for (const key of [entry.key, entry.id, entry.name, entry.title]) {
							put(key, factor)
						}
					}
				}
			} else if (raw && typeof raw === 'object') {
				for (const [key, factor] of Object.entries(raw)) {
					put(key, factor)
				}
			}
			return map
		},

		/**
		 * The value a full `bar-list` track stands for: `barMax`, else the
		 * largest value or the norm, whichever is larger, so the norm mark
		 * always lies on the track.
		 *
		 * @return {number} The track's full value, 0 when nothing is drawn.
		 */
		barListMax() {
			if (Number.isFinite(this.barMax) && this.barMax > 0) {
				return this.barMax
			}
			const series = Array.isArray(this.plottedSeries) ? this.plottedSeries[0] : null
			const values = Array.isArray(series?.data) ? series.data.map((v) => Number(v) || 0) : []
			// A norm judged against another figure (`comparePath`, a rise in
			// percent beside a count) is not on this track's scale: it would
			// shrink every bar to its share of the norm (5 of 50 drew at 10 %).
			const norm = this.barNormCompared === null ? this.barNormValue : null
			return Math.max(0, ...values, norm === null ? 0 : norm)
		},

		/**
		 * The `barNorm` value, read from the endpoint answer when it names a
		 * `valuePath`; null when there is no usable norm.
		 *
		 * @return {number|null}
		 * @spec openspec/specs/chart-bar-list-norm/spec.md#requirement-a-bar-list-can-show-a-norm
		 */
		barNormValue() {
			if (!this.barNorm || typeof this.barNorm !== 'object') {
				return null
			}
			const hasValue = this.barNorm.value !== null && this.barNorm.value !== undefined && this.barNorm.value !== ''
			const value = hasValue || this.barNorm.valuePath ? this.referenceValue(this.barNorm) : NaN
			return Number.isFinite(value) ? value : null
		},

		/**
		 * Where the norm mark sits on a track, as a percentage; null without
		 * a norm or with the value-at-end look, which has no track.
		 *
		 * @return {number|null}
		 */
		barNormShare() {
			const norm = this.barNormValue
			if (norm === null || this.barNorm.mark === false || this.barNormCompared || this.barValueAtEnd || this.barListMax <= 0) {
				return null
			}
			return Math.min(100, Math.max(0, (norm / this.barListMax) * 100))
		},

		/**
		 * With `barNorm.comparePath`, the number each row is judged by, read
		 * from the endpoint answer (a missing or empty entry is never past the
		 * norm); null without it.
		 *
		 * @return {number[]|null}
		 * @spec openspec/specs/chart-bar-list-norm/spec.md#requirement-a-bar-list-row-can-be-judged-by-a-figure-beside-its-value
		 */
		barNormCompared() {
			const path = this.barNorm && typeof this.barNorm === 'object' ? this.barNorm.comparePath : ''
			if (typeof path !== 'string' || path === '') {
				return null
			}
			const list = this.epData ? getByPath(this.epData, path) : null
			return Array.isArray(list)
				? list.map((entry) => (entry === null || entry === undefined || entry === '' ? NaN : Number(entry)))
				: []
		},

		/**
		 * The colour a row past the norm takes: `warning` or `error`.
		 *
		 * @return {string}
		 */
		barNormTone() {
			return this.barNorm && this.barNorm.tone === 'error' ? 'error' : 'warning'
		},

		/**
		 * Per `bar-list` row, how many of its records also match
		 * `dataSource.groupBy.flag.filter` (e.g. the cases over their
		 * deadline), index-aligned with the grouped rows; null without a flag.
		 *
		 * @return {number[]|null}
		 * @spec openspec/specs/chart-bar-list-flag/spec.md#requirement-a-bar-list-can-flag-rows-by-a-second-filter
		 */
		barListFlagged() {
			const data = this.groupByData
			return data && Array.isArray(data.flagged) ? data.flagged : null
		},

		/**
		 * The tone of a flagged `bar-list` row: `error` (default) or `warning`.
		 *
		 * @return {'error'|'warning'}
		 */
		barFlagTone() {
			return this.dataSource?.groupBy?.flag?.tone === 'warning' ? 'warning' : 'error'
		},

		/**
		 * The `barListTotal` line split around its bold sum, or null when
		 * there is no line or nothing to sum.
		 *
		 * @return {{before: string, value: string, after: string}|null}
		 * @spec openspec/changes/chart-bar-list-filter/specs/chart-bar-list-filter/spec.md#requirement-a-bar-list-can-show-its-total
		 */
		barListTotalParts() {
			if (!this.barListTotal) {
				return null
			}
			const series = Array.isArray(this.plottedSeries) ? this.plottedSeries[0] : null
			if (!Array.isArray(series?.data) || series.data.length === 0) {
				return null
			}
			const own = this.groupByData && Number.isFinite(this.groupByData.total) ? this.groupByData.total : null
			const total = own !== null ? own : series.data.reduce((sum, v) => sum + (Number(v) || 0), 0)
			const words = this.hostTranslate(this.barListTotal)
			const at = words.indexOf('{total}')
			const value = this.formatPlain(total)
			if (at === -1) {
				return { before: words + ' ', value, after: '' }
			}
			return { before: words.slice(0, at), value, after: words.slice(at + '{total}'.length) }
		},

		/**
		 * The indices of the categories `selected` names, matched on their
		 * raw keys.
		 *
		 * @return {number[]}
		 * @spec openspec/specs/chart-widget-selected/spec.md#requirement-a-chart-shows-the-categories-a-host-marks-as-selected
		 */
		selectedIndices() {
			return selectedIndicesOf(this.drilldownKeys, this.selected, OTHER_BUCKET_KEY)
		},

		/**
		 * The `matrix`: the categories as columns, each displayed series as a
		 * row, and each cell's tint level (1 to 4) by its share of the
		 * largest value.
		 *
		 * @return {{columns: string[], rows: Array<{label: string, cells: Array<{text: string, level: number}>}>}}
		 * @spec openspec/specs/chart-bar-list-and-matrix/spec.md#requirement-a-chart-can-draw-a-matrix
		 */
		matrix() {
			const columns = (Array.isArray(this.resolvedCategories) ? this.resolvedCategories : []).map((c) => this.hostTranslate(String(c)))
			const series = Array.isArray(this.plottedSeries) ? this.plottedSeries.filter((entry) => entry && typeof entry === 'object') : []
			const max = Math.max(0, ...series.flatMap((entry) => (Array.isArray(entry.data) ? entry.data.map((v) => Number(v) || 0) : [])))
			const levelOf = (value) => {
				const share = max > 0 ? value / max : 0
				if (share >= 0.9) {
					return 4
				}
				if (share >= 0.6) {
					return 3
				}
				return share >= 0.25 ? 2 : 1
			}
			const map = this.effectiveColorMap || {}
			const current = this.matrixHighlight
			return {
				columns,
				rows: series.map((entry, rowIndex) => ({
					label: this.hostTranslate(String(entry.name ?? '')),
					cells: columns.map((column, index) => {
						const raw = Array.isArray(entry.data) ? entry.data[index] : undefined
						const isCurrent = current !== null && current.row === rowIndex && current.column === index
						const valueLabels = this.cellSource && typeof this.cellSource.valueLabels === 'object' ? this.cellSource.valueLabels : null
						if (valueLabels && raw !== null && raw !== undefined && typeof valueLabels[String(raw)] === 'string') {
							const label = valueLabels[String(raw)]
							const tone = map[String(raw)] || map[label]
							const level = TONE_LEVELS[tone] ?? 0
							return { text: this.hostTranslate(label), level: level || 'tone', color: level ? '' : (tone || ''), current: isCurrent }
						}
						if (typeof raw === 'string') {
							const tone = map[raw]
							const level = TONE_LEVELS[tone] ?? 0
							return { text: this.hostTranslate(raw), level: level || 'tone', color: level ? '' : (tone || ''), current: isCurrent }
						}
						const value = Number(raw)
						return Number.isFinite(value) && raw !== null && raw !== undefined
							? { text: this.formatPlain(value), level: levelOf(value), color: '', current: isCurrent }
							: { text: this.emptyCellLabel ? this.hostTranslate(this.emptyCellLabel) : '', level: 0, color: '', current: isCurrent }
					}),
				})),
			}
		},

		/**
		 * The notice's bold lead, text and note-card type, values filled in;
		 * null when there is none or a value is missing.
		 *
		 * @return {{lead: string, text: string, type: string}|null} The notice.
		 * @spec openspec/specs/chart-notice/spec.md#requirement-a-chart-can-carry-a-notice-with-record-values
		 */
		noticeParts() {
			const def = this.notice
			if (!def || typeof def !== 'object' || (!def.lead && !def.text)) {
				return null
			}
			const declared = def.values && typeof def.values === 'object' ? def.values : {}
			const resolved = resolveFilterTokens(declared, this.chartTokenCtx())
			// `@source.<field>`: a field of the record the matrix read its cells
			// from (the matrix's name and version on an enforcement advice).
			for (const [name, token] of Object.entries(declared)) {
				if (typeof token === 'string' && token.startsWith('@source.')) {
					const value = token.slice('@source.'.length).split('.').reduce((at, key) => (at && typeof at === 'object' ? at[key] : undefined), this.cellRecord)
					resolved[name] = value === undefined ? null : value
				}
			}
			const source = this.cellSource && typeof this.cellSource === 'object' ? this.cellSource : {}
			const maps = { rows: source.rowLabels, columns: source.columnLabels, values: source.valueLabels }
			const words = {}
			for (const name of Object.keys(declared)) {
				const raw = resolved[name]
				if (raw === null || raw === undefined || raw === '' || (typeof raw === 'string' && raw.charAt(0) === '@')) {
					return null
				}
				const ref = def.labels && def.labels[name]
				const map = typeof ref === 'string' ? maps[ref] : ref
				const label = map && typeof map === 'object' && typeof map[String(raw)] === 'string' ? map[String(raw)] : null
				words[name] = label ? this.hostTranslate(label) : String(raw)
			}
			const fill = (key) => (key ? this.hostTranslate(key).replace(/\{(\w+)\}/g, (match, name) => (name in words ? words[name] : match)) : '')
			const type = ['info', 'success', 'warning', 'error'].includes(def.tone) ? def.tone : 'info'
			return { lead: fill(def.lead), text: fill(def.text), type }
		},

		/**
		 * The matrix cell of the record (`highlight: { row, column }`, tokens
		 * such as `@object.behaviour` resolved), as row and column indexes. A
		 * row matches its series `key`, its name or its 1-based position; a
		 * column its entry in `highlight.columnKeys`, its label or its
		 * 1-based position. Null when either does not match.
		 *
		 * @return {{row: number, column: number}|null} The cell.
		 * @spec openspec/specs/chart-bar-list-and-matrix/spec.md#requirement-a-chart-can-draw-a-matrix
		 */
		matrixHighlight() {
			const def = this.highlight
			if (!def || typeof def !== 'object') {
				return null
			}
			const resolved = resolveFilterTokens({ row: def.row, column: def.column }, this.chartTokenCtx())
			const want = (v) => (v === null || v === undefined || v === '' ? null : String(v))
			const row = want(resolved.row)
			const column = want(resolved.column)
			if (row === null || column === null) {
				return null
			}
			const series = Array.isArray(this.plottedSeries) ? this.plottedSeries : []
			const rowIndex = series.findIndex((entry, i) => entry && (String(entry.key ?? '') === row || String(entry.name ?? '') === row || String(i + 1) === row))
			const columns = Array.isArray(this.resolvedCategories) ? this.resolvedCategories.map((c) => String(c)) : []
			const declared = Array.isArray(def.columnKeys) ? def.columnKeys : (this.cellData ? this.cellData.columnKeys : [])
			const keys = declared.map((k) => String(k))
			let columnIndex = keys.indexOf(column)
			if (columnIndex < 0) {
				columnIndex = columns.findIndex((c, i) => c === column || String(i + 1) === column)
			}
			return rowIndex >= 0 && columnIndex >= 0 ? { row: rowIndex, column: columnIndex } : null
		},

		/** @return {string} The matrix table's accessible name. */
		matrixLabel() {
			return this.footnote ? this.hostTranslate(this.footnote) : t('nextcloud-vue', 'Chart data')
		},

		/**
		 * The x-axis categories as shown: with `categoryFormat`, date
		 * categories as short months in the user's language.
		 *
		 * @return {Array<string|number>} The categories.
		 */
		displayCategories() {
			const categories = Array.isArray(this.resolvedCategories) ? this.resolvedCategories : []
			if (this.categoryFormat === 'week') {
				return categories.map((category) => {
					const week = /^\d{4}-W(\d{1,2})$/.exec(String(category))
					return week ? t('nextcloud-vue', 'w{week}', { week: Number(week[1]) }) : category
				})
			}
			if (this.categoryFormat !== 'month' && this.categoryFormat !== 'month-year') {
				return categories
			}
			const options = this.categoryFormat === 'month' ? { month: 'short' } : { month: 'short', year: 'numeric' }
			return categories.map((category) => {
				// A year bucket ("2026") names no month, so it stays as written.
				if (/^\d{4}$/.test(String(category))) {
					return category
				}
				const date = typeof category === 'string' || typeof category === 'number' ? parseBucketKey(category) : null
				return date ? date.toLocaleDateString(userLocale(), options) : category
			})
		},

		/**
		 * The `referenceLines` as ApexCharts annotations: dashed, labelled,
		 * in the theme's error colour unless a line names its own.
		 *
		 * @return {Array<object>} The annotations, possibly empty.
		 */
		referenceAnnotations() {
			// A line with `valuePath` reads its value from the endpoint answer
			// (DqDoorlooptijd's norm); one without a usable value is not drawn.
			const valueOf = (line) => this.referenceValue(line)
			const lines = (Array.isArray(this.referenceLines) ? this.referenceLines : [])
				.filter((line) => line && Number.isFinite(valueOf(line)))
			if (lines.length === 0) {
				return []
			}
			const fallback = themeColor('--color-error', '#e04224')
			return lines.map((line) => {
				const color = line.color || fallback
				const value = valueOf(line)
				return {
					y: value,
					x: value,
					borderColor: color,
					strokeDashArray: 6,
					label: line.label
						? { text: this.hostTranslate(line.label).replace(/\{value\}/g, String(value)), borderColor: color, style: { color: '#fff', background: color } }
						: { text: '' },
				}
			})
		},

		/**
		 * The per-category `referenceLines` (`values` / `valuesPath`) as
		 * ApexCharts point annotations: a short line in the line's colour at
		 * each category's value, the label on the last one. Empty on a pie
		 * type or a horizontal bar chart.
		 *
		 * @return {Array<object>} The point annotations, possibly empty.
		 * @spec openspec/specs/chart-reference-values-per-category/spec.md#requirement-a-reference-line-can-differ-per-category
		 */
		referencePointAnnotations() {
			if (['pie', 'donut', 'radialBar', 'bar-list', 'matrix'].includes(this.type) || (this.type === 'bar' && this.horizontal)) {
				return []
			}
			const categories = Array.isArray(this.displayCategories) ? this.displayCategories : []
			const keys = this.drilldownKeys
			const fallback = themeColor('--color-error', '#e04224')
			const points = []
			for (const line of (Array.isArray(this.referenceLines) ? this.referenceLines : [])) {
				const values = line ? this.referenceValuesPerCategory(line) : null
				if (!values) {
					continue
				}
				const color = line.color || fallback
				const drawn = []
				categories.forEach((category, index) => {
					const raw = Array.isArray(values) ? values[index] : values[String(keys[index] ?? category)]
					const value = raw === null || raw === undefined || raw === '' ? NaN : Number(raw)
					if (Number.isFinite(value)) {
						drawn.push({
							x: category,
							y: value,
							marker: { size: 12, shape: 'line', strokeColor: color, strokeWidth: 3, fillColor: color },
							label: { text: '' },
						})
					}
				})
				if (drawn.length > 0 && line.label) {
					const last = drawn[drawn.length - 1]
					last.label = { text: this.hostTranslate(line.label).replace(/\{value\}/g, String(last.y)), borderColor: color, style: { color: '#fff', background: color } }
				}
				points.push(...drawn)
			}
			return points
		},

		/**
		 * The options and series the chart draws, as one value, so a data
		 * change that moves both reaches the chart as one update.
		 *
		 * @return {Array} `[mergedOptions, plottedSeries]`.
		 */
		chartPayload() {
			return [this.mergedOptions, this.plottedSeries]
		},

		/**
		 * The ApexCharts options: the component's defaults deep-merged with `options`.
		 *
		 * @return {object}
		 * @spec openspec/specs/chart-widget-selected/spec.md#requirement-a-chart-shows-the-categories-a-host-marks-as-selected
		 */
		mergedOptions() {
			const isPieType = ['pie', 'donut', 'radialBar'].includes(this.type)

			const defaults = {
				chart: {
					type: this.type,
					toolbar: { show: this.toolbar },
					zoom: { enabled: false },
					fontFamily: 'var(--default-font, system-ui, sans-serif)',
					foreColor: 'var(--color-main-text, #222)',
					background: 'transparent',
				},

				colors: this.mappedColors || this.defaultColors,
				stroke: {
					curve: 'smooth',
					width: this.type === 'area' ? 2 : (this.type === 'bar' ? 0 : 2),
				},

				fill: this.type === 'area'
					? {
							type: 'gradient',
							gradient: {
								shade: 'light',
								type: 'vertical',
								opacityFrom: 0.5,
								opacityTo: 0.1,
							},
						}
					: { opacity: 1 },

				grid: {
					borderColor: 'var(--color-border, #ededed)',
					strokeDashArray: 4,
				},

				legend: {
					show: this.legend,
					position: this.legendPosition || (isPieType ? 'bottom' : 'top'),
					labels: {
						colors: 'var(--color-main-text, #222)',
					},
				},

				dataLabels: isPieType
					? {
							enabled: true,
							// #3220: each slice's label in black or white, whichever
							// reads on that slice; no shadow to blur it.
							style: { colors: (this.mappedColors || this.defaultColors).map(sliceLabelColor) },
							dropShadow: { enabled: false },
						}
					: { enabled: false },

				tooltip: {
					// Nominal: it only decides which class apexcharts stamps on
					// the tooltip, and BOTH of its themes are restyled with
					// Nextcloud tokens in this component's stylesheet. Neither
					// apexcharts theme is theme-responsive on its own — see the
					// `apexcharts-tooltip` block at the bottom of <style>.
					theme: 'light',
				},
			}

			// A previous-year line (`bucket.compare`) is dashed beside the chart's own series.
			const series = Array.isArray(this.displayedSeries) ? this.displayedSeries : []
			if (!isPieType && series.some((s) => s && s.cnCompare)) {
				const width = defaults.stroke.width
				defaults.stroke.width = series.map((s) => (s && s.cnCompare ? 2 : width))
				defaults.stroke.dashArray = series.map((s) => (s && s.cnCompare ? 5 : 0))
			}

			if (isPieType && this.legendValues) {
				defaults.legend.formatter = (name, opts) => {
					const value = opts?.w?.globals?.series?.[opts.seriesIndex]
					const text = String(name ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
					return value === undefined || value === null
						? text
						: `${text} <strong class="cn-chart-widget__legend-value">${this.formatPlain(value)}</strong>`
				}
			}

			// Named value formatter (currency / currency-compact / percent) —
			// applied to the tooltip and, below, to the VALUE axis so both read
			// identically. An explicit `options.tooltip/xaxis/yaxis` formatter
			// still wins through the deep-merge.
			if (this.valueFormatterFn) {
				defaults.tooltip.y = { formatter: this.valueFormatterFn }
			}

			// Drilldown (Wave 3, #91): a segment / bar click navigates to the
			// configured route with the clicked category's RAW key in the
			// query. Wired through ApexCharts' own selection event so it
			// works identically for pie slices and (distributed) bars; the
			// cursor hint makes the affordance visible. An explicit
			// `options.chart.events` still wins through the deep-merge.
			if ((this.drilldownDef && this.$router) || this.selectable) {
				defaults.chart.events = {
					dataPointSelection: this.onDataPointSelection,
					dataPointMouseEnter: (event) => {
						if (event && event.target) {
							event.target.style.cursor = 'pointer'
						}
					},

					...redrawHooks(this.markSelection),
				}
				Object.assign(defaults, hostSelectionOptions(isPieType))
			}

			// Add categories for cartesian charts
			if (!isPieType) {
				if (this.resolvedCategories.length > 0) {
					defaults.xaxis = {
						categories: this.displayCategories,
						labels: {
							style: {
								colors: 'var(--color-text-maxcontrast, #767676)',
							},
						},
					}
					defaults.yaxis = {
						labels: {
							style: {
								colors: 'var(--color-text-maxcontrast, #767676)',
							},
						},
					}
				}
				// The value formatter and the baseline guard apply to EVERY
				// cartesian chart, not only a categorical one: a series of
				// `{x, y}` datapoints (or `[x, y]` tuples) needs no `categories`,
				// and while these lived inside the block above such a chart
				// ignored even an explicit `valueAxisBaseline="zero"`. The axis
				// object is created on demand so a chart that had no `xaxis` /
				// `yaxis` default before still gets none unless it needs one.
				const bounds = this.valueAxisBounds
				if (this.valueFormatterFn || bounds) {
					// The VALUE axis is the y-axis normally, the x-axis when bars
					// render horizontally (ApexCharts flips the axes).
					const axisKey = (this.type === 'bar' && this.horizontal) ? 'xaxis' : 'yaxis'
					const valueAxis = defaults[axisKey] || (defaults[axisKey] = {})
					if (this.valueFormatterFn) {
						valueAxis.labels = { ...valueAxis.labels, formatter: this.valueFormatterFn }
					}
					// Baseline guard — see `valueAxisBounds`. `forceNiceScale` keeps
					// the ticks on round numbers rather than slicing the span into
					// fractions (a 0–8 count axis ticks 0/2/4/6/8, not 0/1.6/3.2/…).
					if (bounds) {
						valueAxis.min = bounds.min
						valueAxis.max = bounds.max
						valueAxis.forceNiceScale = true
					}
				}
			}

			// Reference lines, such as a norm, on the value axis.
			if (!isPieType && this.referenceAnnotations.length > 0) {
				const axisKey = (this.type === 'bar' && this.horizontal) ? 'xaxis' : 'yaxis'
				defaults.annotations = { [axisKey]: this.referenceAnnotations }
			}
			// A target per category: a short line at each category's value.
			if (this.referencePointAnnotations.length > 0) {
				defaults.annotations = { ...(defaults.annotations || {}), points: this.referencePointAnnotations }
			}

			// Add labels for pie/donut
			if (isPieType && this.resolvedLabels.length > 0) {
				defaults.labels = this.resolvedLabels
			}

			// Bar-specific defaults
			if (this.type === 'bar') {
				defaults.plotOptions = {
					bar: {
						horizontal: this.horizontal,
						columnWidth: '55%',
						borderRadius: 4,
						// Per-category colours need distributed bars — otherwise
						// apexcharts colours per SERIES and the map has no effect.
						...(this.mappedColors ? { distributed: true } : {}),
					},
				}
			}

			return this.deepMerge(defaults, this.options)
		},
	},

	watch: {
		selectedIndices: 'markSelection',

		chartPayload() {
			this.updateChart()
		},

		groupByKey() {
			this.fetchGroupBy()
		},

		bucketKey() {
			this.fetchTimeBucket()
		},

		aggregateKey() {
			this.fetchAggregateSource()
		},

		cellSourceKey() {
			this.fetchCells()
		},
	},

	created() {
		// ApexCharts is loaded with the first chart, not with the bundle that
		// imports the widget. markRaw: `data()` is deeply reactive and would
		// proxy the component.
		const apexCharts = loadedApexCharts()
		if (apexCharts) {
			this.chartComponent = markRaw(apexCharts)
		} else {
			loadApexCharts().then((component) => {
				if (component) {
					this.chartComponent = markRaw(component)
				} else {
					this.apexFailed = true
				}
			})
		}
		const container = createChartContainer()
		this.chartTarget = container ? markRaw(container) : null
		keepSvgMeasurerInShadow()
		this.syncChartBinding()
	},

	mounted() {
		// A preview's own chart draws the sample; this one reads nothing.
		if (this.preview) {
			return
		}
		this.trackFirstLoad([
			this.fetchGroupBy(),
			this.fetchTimeBucket(),
			this.fetchAggregateSource(),
			this.fetchCells(),
		])
		// Subscribe to the widget Refresh bus (B3 event-bus opt-in mode)
		// FIRST, before the ResizeObserver early-return — environments
		// without ResizeObserver (jsdom) must still get the subscription.
		this._onWidgetRefresh = (payload) => {
			if (!this.widgetId) {
				return
			}
			if (payload?.widgetId !== this.widgetId) {
				return
			}
			this.refresh()
		}
		subscribe(REFRESH_BUS_CHANNEL, this._onWidgetRefresh)

		// Page-level Refresh means "refresh everything on the page", so it
		// carries no widgetId to match on. Without this the action reached ONLY
		// charts bound to an `endpointSource` — useEndpointSource subscribes to
		// this channel itself — while every chart fed by `dataSource` (the
		// bucket / group-by / aggregate REST paths) silently ignored it.
		//
		// It deliberately skips the endpoint half rather than calling refresh():
		// the composable already force-refetches on this same channel. A forced
		// fetch joins an in-flight one only when both carry the same refresh
		// payload, and refresh() carries none, so it would send a real duplicate.
		this._onPageRefresh = (payload) => {
			const done = this.refreshLocalSources()
			payload?.waitUntil?.(done)
		}
		subscribe(PAGE_REFRESH_BUS_CHANNEL, this._onPageRefresh)

		if (typeof ResizeObserver === 'undefined') {
			return
		}
		this._lastWidth = this.$el.offsetWidth
		this._lastHeight = this.$el.offsetHeight
		this._resizeTimer = null
		this._resizeObserver = new ResizeObserver((entries) => {
			const rect = entries[0]?.contentRect
			const newWidth = rect?.width ?? this.$el.offsetWidth
			const newHeight = rect?.height ?? this.$el.offsetHeight
			// A container-fitting chart must also re-render when only the
			// HEIGHT changes: apexcharts reads the parent's height once, at
			// create time, and its own re-measure hook is the window resize —
			// which a GridStack tile resize is not. This is also what recovers
			// a chart created while its tile had no height yet (percentage of
			// zero is zero), so it is correctness, not just resize polish.
			// Pinned-height charts keep the width-only behaviour: their height
			// never depends on the box.
			const heightChanged = this.fitToContainer && newHeight !== this._lastHeight
			if (newWidth === this._lastWidth && !heightChanged) {
				return
			}
			this._lastWidth = newWidth
			this._lastHeight = newHeight
			clearTimeout(this._resizeTimer)
			this._resizeTimer = setTimeout(() => {
				this.redrawForResize()
			}, 100)
		})
		this._resizeObserver.observe(this.$el)
	},

	beforeUnmount() {
		clearTimeout(this._resizeTimer)
		if (this._resizeObserver) {
			this._resizeObserver.disconnect()
			this._resizeObserver = null
		}
		if (this._onWidgetRefresh) {
			unsubscribe(REFRESH_BUS_CHANNEL, this._onWidgetRefresh)
			this._onWidgetRefresh = null
		}
		if (this._onPageRefresh) {
			unsubscribe(PAGE_REFRESH_BUS_CHANNEL, this._onPageRefresh)
			this._onPageRefresh = null
		}
	},

	methods: {
		/**
		 * Follow the empty-state link in the app's router; a modified click
		 * or a plain URL is left to the browser.
		 *
		 * @param {MouseEvent} event The click.
		 * @return {void}
		 */
		onEmptyAction(event) {
			followLinkClick(event, this.emptyAction && this.emptyAction.route, this.$router)
		},

		/**
		 * An array endpoint answer in the order `endpointSource.sort` asks
		 * for (by the first series' value), or as answered.
		 *
		 * @param {Array} payload The answer's items.
		 * @param {object} es The endpoint source.
		 * @param {object|undefined} first The first series definition.
		 * @return {Array}
		 * @spec openspec/specs/chart-endpoint-sort-labels/spec.md#requirement-an-endpoint-chart-can-sort-its-items
		 */
		sortedEndpointItems(payload, es, first) {
			if (!first || (es.sort !== 'asc' && es.sort !== 'desc')) {
				return payload
			}
			const value = (pt) => {
				const n = Number(getByPath(pt, first.path))
				return Number.isFinite(n) ? n : 0
			}
			const dir = es.sort === 'asc' ? 1 : -1
			return payload.map((pt, i) => ({ pt, i })).sort((a, b) => (value(a.pt) - value(b.pt)) * dir || a.i - b.i).map((e) => e.pt)
		},

		/**
		 * The word shown for an endpoint label: its `endpointSource.labels`
		 * entry through the host's translate, else the label itself.
		 *
		 * @param {object} es The endpoint source.
		 * @param {string} label The answered label.
		 * @return {string}
		 * @spec openspec/specs/chart-endpoint-sort-labels/spec.md#requirement-an-endpoint-chart-can-rename-its-labels
		 */
		endpointLabel(es, label) {
			const map = es.labels && typeof es.labels === 'object' ? es.labels : null
			if (!map || typeof map[label] !== 'string' || map[label] === '') {
				return label
			}
			return this.hostTranslate(map[label])
		},

		/**
		 * A per-category reference line's values: its `values`, or the list
		 * or map at `valuesPath` in the endpoint answer; null when it has
		 * neither (a single-value line).
		 *
		 * @param {{values?: (Array|object), valuesPath?: string}} line The reference line.
		 * @return {Array|object|null}
		 */
		referenceValuesPerCategory(line) {
			const raw = typeof line.valuesPath === 'string' && line.valuesPath !== ''
				? (this.epData ? getByPath(this.epData, line.valuesPath) : null)
				: line.values
			return raw && typeof raw === 'object' ? raw : null
		},

		/**
		 * The weighted bar of one `bar-list` row: its value, its share of the
		 * track and its text, or nulls when the row has no factor.
		 *
		 * @param {number} value The row's value.
		 * @param {number} index The row's position.
		 * @param {number} max The value a full track stands for.
		 * @return {{weighted: number|null, weightedShare: number|null, weightedText: string}}
		 * @spec openspec/specs/chart-bar-list-weighted/spec.md#requirement-a-bar-list-can-draw-a-weighted-second-bar
		 */
		barWeightedParts(value, index, max) {
			const factors = this.barWeightFactors
			const none = { weighted: null, weightedShare: null, weightedText: '' }
			if (!factors) {
				return none
			}
			const keys = [this.drilldownKeys[index], (Array.isArray(this.resolvedCategories) ? this.resolvedCategories : [])[index]]
			const key = keys.find((candidate) => candidate !== undefined && candidate !== null && factors.has(String(candidate)))
			if (key === undefined) {
				return none
			}
			const weighted = value * factors.get(String(key))
			const label = this.barListWeighted.label
			const formatted = this.formatPlain(weighted)
			return {
				weighted,
				weightedShare: max > 0 ? Math.min(100, Math.max(0, (weighted / max) * 100)) : 0,
				weightedText: typeof label === 'string' && label !== '' ? this.hostTranslate(label).replace(/\{value\}/g, formatted) : formatted,
			}
		},

		/**
		 * The value of a reference line or norm: its `value`, or the number at
		 * its `valuePath` in the endpoint answer. NaN when neither holds one.
		 *
		 * @param {{value?: number, valuePath?: string}} line The line or norm.
		 * @return {number}
		 */
		referenceValue(line) {
			if (typeof line.valuePath === 'string' && line.valuePath !== '') {
				const raw = this.epData ? getByPath(this.epData, line.valuePath) : null
				return raw === null || raw === undefined || raw === '' ? NaN : Number(raw)
			}
			return Number(line.value)
		},

		/**
		 * An endpoint series value as a number, times the series' `scale`
		 * (hours to working days: 0.125).
		 *
		 * @param {{scale?: number}} def The series definition.
		 * @param {*} raw The value read from the answer.
		 * @return {number}
		 */
		scaledSeriesValue(def, raw) {
			const value = Number(raw) || 0
			const scale = Number(def && def.scale)
			return Number.isFinite(scale) && scale !== 0 ? value * scale : value
		},

		/**
		 * A manifest-authored label through the host translate function.
		 *
		 * @spec openspec/specs/dashboard-page/spec.md#requirement-chart-view-labels-and-series-names-are-translated
		 * @param {string} key The label.
		 * @return {string} The translated label.
		 */
		/**
		 * The name of an endpoint series: the text at its `namePath` in the
		 * whole response (so an endpoint can name what its numbers measure),
		 * else its `name`, else its `path`.
		 *
		 * @param {{name?: string, namePath?: string, path: string}} def The series definition.
		 * @return {string} The name.
		 */
		endpointSeriesName(def) {
			if (def.namePath) {
				const named = getByPath(this.epBody, def.namePath)
				if (typeof named === 'string' && named !== '') {
					return named
				}
			}
			return def.name || def.path
		},

		hostTranslate(key) {
			const translate = typeof this.cnTranslate === 'function' ? this.cnTranslate : null
			const out = translate ? translate(key) : key
			return (typeof out === 'string' && out !== '') ? out : key
		},

		/**
		 * Re-query the chart's dataSource / endpointSource. Exposed as a
		 * ref-callable method (B3 canonical refresh mode) AND invoked by the
		 * `cn:widget:refresh` bus subscription. No-op when the chart has
		 * neither (static series/labels mode). The endpoint refetch is
		 * force-mode: it bypasses the shared useEndpointSource cache.
		 *
		 * @return {void}
		 */
		refresh() {
			this.refreshLocalSources()
			if (typeof this.epRefetch === 'function') {
				this.epRefetch()
			}
		},

		/**
		 * Move the chart's container into the canvas box's shadow root when the
		 * box enters the DOM.
		 *
		 * @param {HTMLElement|null} el The canvas box, or null when it unmounts.
		 * @return {void}
		 */
		setCanvasBox(el) {
			if (el) {
				attachChartShadow(el, this.chartTarget)
			}
		},

		/**
		 * Fill the wrapper's bound options and series with the current ones,
		 * in place, so a chart the wrapper (re)builds starts from them.
		 *
		 * @return {void}
		 */
		syncChartBinding() {
			const options = this.apexOptions
			for (const key of Object.keys(options)) {
				delete options[key]
			}
			Object.assign(options, this.mergedOptions)
			const series = this.plottedSeries
			this.apexSeries.splice(0, this.apexSeries.length, ...(Array.isArray(series) ? series : []))
		},

		/**
		 * Show new options and series in the live chart as one in-place,
		 * unanimated `updateOptions`, instead of the wrapper's
		 * `updateOptions` + `updateSeries` pair: every ApexCharts update clears
		 * and redraws the whole SVG and measures each label again, which on a
		 * full dashboard page costs far more than the data change itself. The
		 * entry animation on first draw is unaffected. ApexCharts skips a
		 * payload identical to the last one.
		 *
		 * @return {void}
		 */
		updateChart() {
			this.syncChartBinding()
			const apex = this.$refs.chart?.chart
			if (typeof apex?.updateOptions !== 'function') {
				return
			}
			apex.updateOptions({ ...this.mergedOptions, series: this.plottedSeries }, false, false)
		},

		/**
		 * Re-measure and redraw the chart after its box changed size, without
		 * rebuilding it.
		 *
		 * `vue3-apexcharts`' `refresh()` is `destroy()` + `init()`: it throws the
		 * ApexCharts instance away, builds a new one, and replays the entry
		 * animation. With container-fitting charts now the dashboard default,
		 * every GridStack layout settle ran that for every chart tile on the page.
		 *
		 * `_windowResize()` is the path ApexCharts itself uses for its own
		 * parent/window resize observers: it flags the redraw as a resize (so the
		 * entry animation does NOT replay) and calls `update()`, which re-runs
		 * `setupElements` — the step that re-resolves a percentage height against
		 * the parent — while keeping the instance and its listeners. It is
		 * private, hence the capability check and the `refresh()` fallback; note
		 * that the public `updateOptions()` is NOT usable here, because
		 * ApexCharts skips an update whose options are identical to the last one
		 * and a fitted chart's height stays the literal string `'100%'` on every
		 * resize.
		 *
		 * @return {void}
		 */
		redrawForResize() {
			const apex = this.$refs.chart?.chart
			if (typeof apex?._windowResize === 'function') {
				apex._windowResize()
				return
			}
			if (this.$refs.chart?.refresh) {
				this.$refs.chart.refresh()
			}
		},

		/**
		 * Re-query every source this component fetches ITSELF: the `dataSource`
		 * GraphQL path plus the three REST aggregations (time bucket, group-by,
		 * aggregate). Excludes `endpointSource`, which useEndpointSource owns
		 * and refetches on its own event-bus subscriptions — see the
		 * page-refresh handler in `mounted()`.
		 *
		 * @return {Promise<unknown[]>} Settles when every re-query has.
		 */
		refreshLocalSources() {
			return Promise.all([
				typeof this.dsRefetch === 'function' ? this.dsRefetch() : null,
				this.fetchGroupBy(),
				this.fetchTimeBucket(),
				this.fetchAggregateSource(),
				this.fetchCells(),
			])
		},

		/**
		 * Hold `loading` until the first REST fetches started on mount have
		 * settled. A fetch that has nothing to read returns at once; one that
		 * fails settles too (its error is the content), so a failed chart
		 * never stays in its placeholder.
		 *
		 * @param {Array<Promise<void>|void>} fetches The first fetches.
		 * @return {Promise<void>} Resolves once all of them settled.
		 * @spec openspec/changes/archive/2026-12-05-widget-placeholder-shape/specs/widget-renderer/spec.md#requirement-the-renderer-reports-its-first-load
		 */
		trackFirstLoad(fetches) {
			this.restFirstPending += 1
			return Promise.allSettled(fetches).then(() => {
				this.restFirstPending -= 1
			})
		},

		/**
		 * Fetch a time series from OpenRegister's REST `/timeseries` aggregation
		 * when `dataSource.bucket` is set, mapping `{groups:[{key,value}]}` into
		 * ApexCharts `series` + date `categories`. The window comes from the
		 * dashboard date chip and is sent as-is, unless `bucket.relativeRange` is set, which
		 * wins; `bucket.staticRange` fills any
		 * half the chip leaves empty, and a 12-month lookback covers the case
		 * where neither supplies a bound. Replaces the GraphQL bucket path.
		 * Lazily imports axios/router.
		 *
		 * @spec openspec/specs/chart-bucket-data-source/spec.md
		 * @return {Promise<void>}
		 */
		async fetchTimeBucket() {
			const ds = this.dataSource || {}
			const b = ds.bucket ? expandSeriesFields(ds.bucket) : ds.bucket
			if (!b || !b.field || !ds.schema) {
				this.bucketData = null
				return
			}
			// Stale-response guard, same shape as `fetchAggregateSource`. The date
			// chip changes `bucketKey`, which re-enters here while the previous
			// request is still open; a narrower window usually answers faster, so
			// without this the slower WIDER series could land last and sit under
			// the new chip's label.
			const requestKey = this.bucketKey
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([
					import('@nextcloud/axios'),
					import('@nextcloud/router'),
				])
				// Resolve the [from, to] window: chip range, else staticRange,
				// else a 12-month lookback. The chip window is used VERBATIM —
				// an earlier revision widened any span under 90 days to a
				// 365-day lookback, which silently discarded the user's `from`
				// for every built-in preset (all are shorter than 90 days) and
				// left the chip label disagreeing with the plotted data.
				const chip = this.activeRange || {}
				const sr = b.staticRange || {}
				// A relative window ignores the chip: it is the same on any day of its first period.
				const rel = relativeWindow(b.relativeRange) || {}
				let from = rel.from || chip.from || sr.from || ''
				let to = rel.to || chip.to || sr.to || ''
				// A cleared ("All") range leaves both halves empty, but the OR
				// /timeseries endpoint 400s on a missing bound whenever
				// `interval` is set — so fall back to a 12-month lookback
				// rather than firing a request we know is rejected.
				if (!from || !to) {
					to = to || new Date().toISOString()
					from = from || new Date(new Date(to).getTime() - (365 * 86400000)).toISOString()
				}
				const fetchGroups = (source, bucket, rangeFrom, rangeTo) => this.fetchBucketGroups(
					{ axios, generateUrl },
					{ source, bucket, from: rangeFrom, to: rangeTo },
				)
				if (typeof b.seriesField === 'string' && b.seriesField !== '' && !Array.isArray(ds.bucket.seriesFields)) {
					const values = await this.fetchSeriesValues({ axios, generateUrl }, ds, b.seriesField)
					const perValue = await Promise.all(values.map(async (value) => ({
						name: value,
						groups: await fetchGroups({ ...ds, filter: { ...(ds.filter || {}), [b.seriesField]: value } }, b, from, to),
					})))
					const merged = mergeSeriesGroups(perValue)
					if (requestKey !== this.bucketKey) {
						return
					}
					const labels = merged.keys.map((key) => this.formatBucketKey(key, b.interval))
					this.bucketData = { series: merged.series, categories: labels, labels }
					return
				}
				const groups = await fetchGroups(ds, b, from, to)
				const keys = groups.map((g) => String(g.key))
				const categories = groups.map((g) => this.formatBucketKey(g.key, b.interval))
				const series = [{ name: b.name || b.metricField || b.metric || 'count', data: groups.map((g) => Number(g.value) || 0) }]
				// Further sources share the interval and window; each is read on the first source's keys.
				for (const extra of (Array.isArray(b.sources) ? b.sources : [])) {
					const source = {
						register: extra.register || ds.register,
						schema: extra.schema || ds.schema,
						filter: extra.filter || ds.filter,
					}
					const bucket = { ...b, field: extra.field || b.field, metric: extra.metric || b.metric, metricField: extra.metricField || b.metricField }
					const values = bucketValuesOn(keys, await fetchGroups(source, bucket, from, to), 0)
					series.push({ name: extra.name || bucket.metricField || bucket.metric || 'count', data: values })
				}
				if (b.compare === 'previous-year') {
					const compared = await this.previousYearSeries(fetchGroups, { source: ds, bucket: b, from, to, keys })
					if (compared) {
						series.push(compared)
					}
				}
				// `fractionOf.target`: every value as a share of the target, in percent (pair with `valueFormat: 'percent'`).
				const target = Number(b.fractionOf && typeof b.fractionOf === 'object' ? b.fractionOf.target : NaN)
				if (target > 0) {
					for (const line of series) {
						line.data = line.data.map((v) => (v === null ? null : Math.round((v / target) * 1000) / 10))
					}
				}
				if (requestKey !== this.bucketKey) {
					return
				}
				this.bucketData = { series, categories, labels: categories }
			} catch {
				if (requestKey === this.bucketKey) {
					this.bucketData = null
				}
			}
		},

		/**
		 * The distinct values of a field on the chart's schema, from /grouped.
		 *
		 * @param {{axios: object, generateUrl: (path: string, params: object) => string}} http The lazily imported http helpers.
		 * @param {object} source The data source (register, schema, filter).
		 * @param {string} field The field whose values become series.
		 * @return {Promise<string[]>}
		 */
		async fetchSeriesValues({ axios, generateUrl }, source, field) {
			const url = generateUrl(
				'/apps/openregister/api/objects/aggregations/{register}/{schema}/grouped',
				{ register: source.register, schema: source.schema },
			)
			const res = await getAggregation(axios, url, { kind: 'grouped', register: source.register, schema: source.schema }, { groupBy: field, metric: 'count' })
			const groups = (res && res.data && res.data.groups) || []
			return groups.map((g) => String(g.key)).filter((key) => key !== '')
		},

		/**
		 * The groups of one time-bucket query on OpenRegister's /timeseries endpoint.
		 *
		 * @param {{axios: object, generateUrl: (path: string, params: object) => string}} http The lazily imported http helpers.
		 * @param {{source: object, bucket: object, from: string, to: string}} query The source, bucket and window.
		 * @return {Promise<Array<{key: string, value: number}>>}
		 */
		async fetchBucketGroups({ axios, generateUrl }, { source, bucket, from, to }) {
			if (bucket.fieldFormat === 'isoWeek') {
				return this.fetchIsoWeekMonthGroups({ axios, generateUrl }, { source, bucket, from, to })
			}
			const url = generateUrl(
				'/apps/openregister/api/objects/aggregations/{register}/{schema}/timeseries',
				{ register: source.register, schema: source.schema },
			)
			const params = {
				field: bucket.field,
				interval: String(bucket.interval || 'month').toUpperCase(),
				metric: bucket.metric || 'count',
				from,
				to,
			}
			if (bucket.metricField) {
				params.metricField = bucket.metricField
			}
			const _f = resolveFilterTokens(source.filter || {}, this.chartTokenCtx())
			if (_f && typeof _f === 'object') {
				for (const [k, v] of Object.entries(_f)) {
					if (v && typeof v === 'object') {
						for (const [op, ov] of Object.entries(v)) {
							params[`filter[${k}][${op}]`] = ov
						}
					} else if (v !== '' && v !== null && v !== undefined) {
						params[`filter[${k}]`] = v
					}
				}
			}
			const res = await getAggregation(axios, url, { kind: 'timeseries', register: source.register, schema: source.schema }, params)
			return (res && res.data && res.data.groups) || []
		},

		/**
		 * The groups of a month bucket over a field that holds an ISO week
		 * (`bucket.fieldFormat: 'isoWeek'`): the weeks are read grouped, each
		 * is placed in the month of its Thursday, and the months inside the
		 * window are summed. Only `count` and `sum` can be summed over weeks.
		 *
		 * @param {{axios: object, generateUrl: (path: string, params: object) => string}} http The lazily imported http helpers.
		 * @param {{source: object, bucket: object, from: string, to: string}} query The source, bucket and window.
		 * @return {Promise<Array<{key: string, value: number}>>}
		 */
		async fetchIsoWeekMonthGroups({ axios, generateUrl }, { source, bucket, from, to }) {
			const url = generateUrl(
				'/apps/openregister/api/objects/aggregations/{register}/{schema}/grouped',
				{ register: source.register, schema: source.schema },
			)
			const params = { groupBy: bucket.field, metric: bucket.metric === 'sum' ? 'sum' : 'count' }
			if (bucket.metricField && params.metric === 'sum') {
				params.field = bucket.metricField
			}
			const _f = resolveFilterTokens(source.filter || {}, this.chartTokenCtx())
			if (_f && typeof _f === 'object') {
				for (const [k, v] of Object.entries(_f)) {
					if (v && typeof v === 'object') {
						for (const [op, ov] of Object.entries(v)) {
							params[`filter[${k}][${op}]`] = ov
						}
					} else if (v !== '' && v !== null && v !== undefined) {
						params[`filter[${k}]`] = v
					}
				}
			}
			const res = await getAggregation(axios, url, { kind: 'grouped', register: source.register, schema: source.schema }, params)
			const months = {}
			for (const g of ((res && res.data && res.data.groups) || [])) {
				const month = isoWeekMonth(String(g.key))
				if (month !== null && month >= String(from).slice(0, 7) && month <= String(to).slice(0, 7)) {
					months[month] = (months[month] || 0) + (Number(g.value) || 0)
				}
			}
			return Object.keys(months).sort().map((key) => ({ key, value: months[key] }))
		},

		/**
		 * The same query a year earlier, as a dashed line on this year's buckets;
		 * null when it cannot be read, so the chart still shows this year.
		 *
		 * @param {(source: object, bucket: object, from: string, to: string) => Promise<Array<object>>} fetchGroups Reads the groups of one source, bucket and window.
		 * @param {{source: object, bucket: object, from: string, to: string, keys: string[]}} query The current query and its bucket keys.
		 * @return {Promise<object|null>}
		 */
		async previousYearSeries(fetchGroups, { source, bucket, from, to, keys }) {
			try {
				const groups = await fetchGroups(source, bucket, shiftYears(from, -1), shiftYears(to, -1))
				const moved = groups.map((g) => ({ ...g, key: shiftYears(String(g.key), 1) }))
				return {
					name: t('nextcloud-vue', 'Previous year'),
					type: 'line',
					data: bucketValuesOn(keys, moved, null),
					cnCompare: true,
				}
			} catch {
				return null
			}
		},

		/**
		 * Format a time-bucket key (ISO date) into a short axis label, at the
		 * granularity of the bucket's own interval. Without the interval every
		 * key rendered as month + year, so a day-bucketed week collapsed onto
		 * one repeated label ("Aug 26" for all of August 2026).
		 *
		 * The year is added to day / week labels only when the bucket falls
		 * outside the current year, mirroring `formatRangeLabel` on the
		 * dashboard chip.
		 *
		 * @param {string} key The bucket key (ISO date string).
		 * @param {string} [interval] Bucket interval (`minute|hour|day|week|month|quarter|year`, case-insensitive). Defaults to the month/year form.
		 * @return {string} A short, locale-aware label.
		 */
		formatBucketKey(key, interval) {
			if (!key) {
				return ''
			}
			const d = parseBucketKey(key)
			if (!d) {
				return String(key)
			}
			const thisYear = new Date().getFullYear()
			const year = d.getFullYear() === thisYear ? {} : { year: 'numeric' }
			switch (String(interval || '').toLowerCase()) {
				case 'minute':
					return d.toLocaleString(userLocale(), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
				case 'hour':
					return d.toLocaleString(userLocale(), { month: 'short', day: 'numeric', hour: '2-digit' })
				case 'day':
				case 'week':
					return d.toLocaleDateString(userLocale(), { day: 'numeric', month: 'short', ...year })
				case 'year':
					return d.toLocaleDateString(userLocale(), { year: 'numeric' })
				default:
					return d.toLocaleDateString(userLocale(), { month: 'short', year: '2-digit' })
			}
		},

		/**
		 * Fetch a categorical breakdown from OpenRegister's REST `/grouped`
		 * aggregation when `dataSource.groupBy` is set, mapping `{groups}` into
		 * ApexCharts `series` + `categories`/`labels` (pie/donut use a flat
		 * value array + labels; other types use one named series + categories).
		 * No-op for the time-bucket (GraphQL) path. Lazily imports axios/router.
		 *
		 * @spec openspec/specs/chart-bucket-data-source/spec.md
		 * @return {Promise<void>}
		 */
		async fetchGroupBy() {
			const ds = this.dataSource || {}
			const gb = ds.groupBy
			if (!gb || !gb.field || !ds.schema) {
				this.groupByData = null
				return
			}
			// Stale-response guard — see `fetchTimeBucket`. This path has the extra
			// `resolveGroupByLabels` round trip after the fetch, so its window for
			// a filter-token change to overtake it is the wider of the two.
			const requestKey = this.groupByKey
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([
					import('@nextcloud/axios'),
					import('@nextcloud/router'),
				])
				const url = generateUrl(
					'/apps/openregister/api/objects/aggregations/{register}/{schema}/grouped',
					{ register: ds.register, schema: ds.schema },
				)
				const params = { groupBy: gb.field, metric: gb.metric || 'count' }
				if (gb.metricField) {
					params.field = gb.metricField
				}
				if (gb.sort === 'asc' || gb.sort === 'desc') {
					params.sort = gb.sort
				}
				// A total line sums every group, and an Other slice folds the
				// groups past the limit, so both cut the list after the read.
				if (gb.limit && !this.barListTotal && gb.otherBucket !== true) {
					params.limit = gb.limit
				}
				const addFilter = (target, filter) => {
					const _f = resolveFilterTokens(filter || {}, this.chartTokenCtx())
					if (_f && typeof _f === 'object') {
						for (const [k, v] of Object.entries(_f)) {
							if (v && typeof v === 'object') {
								for (const [op, ov] of Object.entries(v)) {
									target[`filter[${k}][${op}]`] = ov
								}
							} else if (v !== '' && v !== null && v !== undefined) {
								target[`filter[${k}]`] = v
							}
						}
					}
				}
				addFilter(params, ds.filter)
				// `flag`: a second grouped count under an extra filter (the
				// records over their deadline), read beside the main one.
				const flag = this.type === 'bar-list' && gb.flag && typeof gb.flag.filter === 'object' && gb.flag.filter !== null ? gb.flag : null
				let flagRead = null
				if (flag) {
					const flagParams = { groupBy: gb.field, metric: 'count' }
					addFilter(flagParams, ds.filter)
					addFilter(flagParams, flag.filter)
					flagRead = axios.get(url, { params: flagParams }).then(
						(r) => (r && r.data && Array.isArray(r.data.groups) ? r.data.groups : null),
						() => null,
					)
				}
				// A reference keyed on a code field is a small vocabulary: read it
				// beside the aggregation, not after it (resolveGroupByLabels).
				const ref = gb.reference && gb.reference.schema ? gb.reference : null
				const refKeyField = ref && typeof ref.keyField === 'string' && ref.keyField !== '' && ref.keyField !== 'id' ? ref.keyField : ''
				const vocabularyRead = refKeyField ? readKeyVocabulary(ref.register || ds.register, ref.schema, refKeyField) : null
				const res = await getAggregation(axios, url, { kind: 'grouped', register: ds.register, schema: ds.schema }, params)
				const flagGroups = flagRead ? await flagRead : null
				if (requestKey !== this.groupByKey) {
					return
				}
				let groups = (res && res.data && res.data.groups) || []
				// Client-side sort + top-N (robust even if the backend ignored them).
				if (gb.sort === 'asc' || gb.sort === 'desc') {
					groups = [...groups].sort((a, b) => (gb.sort === 'desc' ? b.value - a.value : a.value - b.value))
				}
				// `otherBucket`: what falls past `limit` is one "Other" slice, as
				// `aggregate.otherBucket` does, so a donut keeps its total.
				let other = null
				const total = groups.reduce((sum, g) => sum + (Number(g.value) || 0), 0)
				if (gb.limit) {
					if (gb.otherBucket === true && groups.length > gb.limit) {
						other = groups.slice(gb.limit).reduce((sum, g) => sum + (Number(g.value) || 0), 0)
					}
					groups = groups.slice(0, gb.limit)
				}
				let keys = groups.map((g) => (g.key === null || g.key === undefined ? '—' : String(g.key)))
				// Raw (unresolved) keys, index-aligned with the display labels —
				// a `dataSource.drilldown` click navigates with these (Wave 3).
				const rawKeys = groups.map((g) => (g.key === null || g.key === undefined ? '' : String(g.key)))
				const values = groups.map((g) => Number(g.value) || 0)
				// When the grouped field is a reference (uuid), swap the raw ids for
				// the referenced objects' display labels (e.g. client name).
				if (gb.reference && gb.reference.schema) {
					keys = await this.resolveGroupByLabels(ds.register, gb.reference, groups, vocabularyRead)
					if (requestKey !== this.groupByKey) {
						return
					}
				}
				// `users`: the keys are Nextcloud user ids (an assignee); show each
				// person's display name, the bare id when it cannot be resolved.
				if (gb.users === true) {
					keys = await Promise.all(keys.map((key, i) => (rawKeys[i] === ''
						? key
						: resolveNextcloudUser(rawKeys[i]).then((option) => option.label, () => key))))
					if (requestKey !== this.groupByKey) {
						return
					}
				}
				// `labels`: words for an enum's raw values ({ in_progress: 'In
				// progress' }), through the app's catalogue; a value without one
				// keeps its key.
				if (gb.labels && typeof gb.labels === 'object') {
					keys = keys.map((key, i) => (typeof gb.labels[rawKeys[i]] === 'string' ? this.cnTranslate(gb.labels[rawKeys[i]]) : key))
				}
				if (other !== null) {
					keys = [...keys, t('nextcloud-vue', 'Other')]
					rawKeys.push(OTHER_BUCKET_KEY)
					values.push(other)
				}
				if (['pie', 'donut', 'radialBar'].includes(this.type)) {
					this.groupByData = { series: values, labels: keys, categories: keys, rawKeys }
				} else {
					const flagged = flagGroups
						? rawKeys.map((key) => {
								const hit = flagGroups.find((g) => (g.key === null || g.key === undefined ? '' : String(g.key)) === key)
								return hit ? Number(hit.value) || 0 : 0
							})
						: undefined
					this.groupByData = { series: [{ name: gb.metricField || gb.metric || 'count', data: values }], categories: keys, labels: keys, rawKeys, total, flagged }
				}
			} catch {
				if (requestKey === this.groupByKey) {
					this.groupByData = null
				}
			}
		},

		/**
		 * Read the `cellSource` records and lay them out as the matrix: one
		 * record per cell, or with `cellsPath` the cells inside one record. A
		 * failed read leaves the matrix empty rather than showing stale
		 * cells; an answer to an older request is dropped.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/matrix-cell-records/spec.md#requirement-a-matrix-can-read-its-cells-from-records
		 * @spec openspec/specs/matrix-cell-records/spec.md#requirement-a-matrix-can-read-its-cells-from-one-record
		 */
		async fetchCells() {
			const key = this.cellSourceKey
			if (key === null) {
				this.cellData = null
				return
			}
			const { register, schema, filter, fallbackFilter, cellFilter, limit } = JSON.parse(key)
			this._cellRequest = key
			let records = await fetchReferenceObjects({ register, schema, filter, limit }).catch(() => [])
			if (this.cellSource.cellsPath && records.length === 0 && fallbackFilter) {
				records = await fetchReferenceObjects({ register, schema, filter: fallbackFilter, limit }).catch(() => [])
			}
			if (this._cellRequest !== key) {
				return
			}
			this.cellRecord = this.cellSource.cellsPath ? (records[0] || null) : null
			if (this.cellSource.cellsPath) {
				const { cells, config } = cellsFromRecord(records[0] || null, this.cellSource, cellFilter)
				this.cellData = pivotCells(cells, config)
				return
			}
			this.cellData = pivotCells(records, this.cellSource)
		},

		/**
		 * Resolve the OBJECT-form `dataSource.aggregate` (Wave 3, #91) into
		 * chart data: a categorical group-by over the schema's objects with
		 * top-N + Other folding and optional reference label/colour
		 * resolution.
		 *
		 * Server-first: OpenRegister's `/grouped` facet endpoint does the
		 * aggregation (count, or sum of `sumField`) — the same facet the
		 * existing `groupBy` shorthand reaches — so the client never pulls
		 * the collection just to count it. Only when that endpoint is
		 * unavailable (older OR) does the widget fall back to fetching the
		 * collection and grouping client-side. Any remaining failure leaves
		 * `aggregateData` null (static props / fallback render).
		 *
		 * @return {Promise<void>}
		 */
		async fetchAggregateSource() {
			const ds = this.dataSource || {}
			const agg = this.aggregateDef
			if (!agg || !ds.schema) {
				this.aggregateData = null
				return
			}
			const metric = agg.metric === 'sum' ? 'sum' : 'count'
			if (metric === 'sum' && !agg.sumField) {
				// eslint-disable-next-line no-console
				console.warn('[CnChartWidget] aggregate.metric "sum" requires aggregate.sumField — skipping.')
				this.aggregateData = null
				return
			}
			const requestKey = this.aggregateKey
			let groups
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([
					import('@nextcloud/axios'),
					import('@nextcloud/router'),
				])
				const url = generateUrl(
					'/apps/openregister/api/objects/aggregations/{register}/{schema}/grouped',
					{ register: ds.register, schema: ds.schema },
				)
				const params = { groupBy: agg.groupBy, metric }
				if (metric === 'sum') {
					params.field = agg.sumField
				}
				const _f = resolveFilterTokens(ds.filter || {}, this.chartTokenCtx())
				if (_f && typeof _f === 'object') {
					for (const [k, v] of Object.entries(_f)) {
						if (v && typeof v === 'object') {
							for (const [op, ov] of Object.entries(v)) {
								params[`filter[${k}][${op}]`] = ov
							}
						} else if (v !== '' && v !== null && v !== undefined) {
							params[`filter[${k}]`] = v
						}
					}
				}
				const res = await getAggregation(axios, url, { kind: 'grouped', register: ds.register, schema: ds.schema }, params)
				groups = (res && res.data && res.data.groups) || []
			} catch {
				// Facet endpoint unavailable → client-side fallback aggregation.
				groups = await this.aggregateFromCollection(ds, agg, metric)
			}
			if (!groups) {
				if (requestKey === this.aggregateKey) {
					this.aggregateData = null
				}
				return
			}
			const built = await this.buildAggregateData(groups, agg)
			// Guard against a stale (slower) response overwriting a newer
			// source signature — mirrors the endpoint-source seq guard.
			if (requestKey === this.aggregateKey) {
				this.aggregateData = built
			}
		},

		/**
		 * Client-side fallback aggregation (Wave 3): fetch the collection and
		 * group it locally — count per `aggregate.groupBy` value, or the sum
		 * of `sumField`. Used only when OpenRegister's `/grouped` facet
		 * endpoint is unavailable; capped at 1000 objects (the fleet's
		 * established client-fetch bound). Returns the same
		 * `[{ key, value }]` group shape the facet returns, or null on
		 * failure.
		 *
		 * @param {object} ds The dataSource block.
		 * @param {object} agg The aggregate block.
		 * @param {string} metric Normalised metric (`count` | `sum`).
		 * @return {Promise<Array<{ key: string|number|null, value: number }>|null>}
		 */
		async aggregateFromCollection(ds, agg, metric) {
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([
					import('@nextcloud/axios'),
					import('@nextcloud/router'),
				])
				const url = generateUrl(
					'/apps/openregister/api/objects/{register}/{schema}',
					{ register: ds.register, schema: ds.schema },
				)
				const params = { _limit: 1000 }
				const _f = resolveFilterTokens(ds.filter || {}, this.chartTokenCtx())
				if (_f && typeof _f === 'object') {
					for (const [k, v] of Object.entries(_f)) {
						if (v && typeof v === 'object' && !Array.isArray(v)) {
							for (const [op, ov] of Object.entries(v)) {
								params[`${k}[${op}]`] = ov
							}
						} else if (v !== '' && v !== null && v !== undefined) {
							params[k] = v
						}
					}
				}
				const res = await axios.get(url, { params })
				const results = (res && res.data && res.data.results) || []
				const totals = new Map()
				for (const obj of results) {
					const raw = obj && obj[agg.groupBy]
					const key = (raw === null || raw === undefined || raw === '') ? null : raw
					const increment = metric === 'sum' ? (Number(obj && obj[agg.sumField]) || 0) : 1
					totals.set(key, (totals.get(key) || 0) + increment)
				}
				return Array.from(totals.entries()).map(([key, value]) => ({ key, value }))
			} catch {
				return null
			}
		},

		/**
		 * Turn raw `[{ key, value }]` groups into the chart-ready
		 * `aggregateData` blob: sort by value (desc), apply `topN`, fold the
		 * remainder into a translated "Other" bucket when `otherBucket` is
		 * true, resolve reference labels/colours via `labelResolve`, and
		 * shape series/labels per chart family. `rawKeys` keeps the
		 * UNRESOLVED keys index-aligned for drilldown.
		 *
		 * @param {Array<{ key: string|number|null, value: number }>} groups The raw groups.
		 * @param {object} agg The aggregate block.
		 * @return {Promise<{series: Array<{ name: string, data: Array<number> }>, categories: string[], labels: string[], rawKeys: string[], colorMap?: Record<string, string>}>}
		 */
		async buildAggregateData(groups, agg) {
			let sorted = [...groups].sort((a, b) => (Number(b.value) || 0) - (Number(a.value) || 0))
			if (agg.mergeByLabel) {
				// Merging needs every group's label before the top N is cut,
				// so resolve them all and fold same-label groups first.
				const keys = sorted.map((g) => aggregateKeyOf(g))
				const resolved = agg.labelResolve && agg.labelResolve.schema
					? await this.resolveAggregateLabels(agg, keys)
					: { labels: keys.map(aggregateLabelOf), colors: [] }
				sorted = mergeGroupsByLabel(sorted, resolved.labels, resolved.colors)
			}
			const topN = Number(agg.topN)
			let other = null
			if (Number.isFinite(topN) && topN > 0 && sorted.length > topN) {
				const rest = sorted.slice(topN)
				sorted = sorted.slice(0, topN)
				if (agg.otherBucket === true) {
					other = {
						key: OTHER_BUCKET_KEY,
						label: t('nextcloud-vue', 'Other'),
						value: rest.reduce((sum, g) => sum + (Number(g.value) || 0), 0),
					}
				}
			}
			const rawKeys = sorted.map((g) => (Array.isArray(g.keys) && g.keys.length > 1 ? g.keys : aggregateKeyOf(g)))
			let labels = sorted.map((g) => (typeof g.label === 'string' ? g.label : aggregateLabelOf(aggregateKeyOf(g))))
			let colorMap = null
			if (agg.mergeByLabel) {
				const withColor = sorted.filter((g) => g.color)
				if (withColor.length > 0) {
					colorMap = {}
					withColor.forEach((g) => {
						colorMap[g.label] = g.color
					})
				}
			} else if (agg.labelResolve && agg.labelResolve.schema) {
				const resolved = await this.resolveAggregateLabels(agg, rawKeys)
				labels = resolved.labels
				const colors = resolved.colors
				if (colors.some(Boolean)) {
					colorMap = {}
					colors.forEach((color, i) => {
						if (color) {
							colorMap[labels[i]] = color
						}
					})
				}
			}
			const values = sorted.map((g) => Number(g.value) || 0)
			if (other) {
				rawKeys.push(other.key)
				labels.push(other.label)
				values.push(other.value)
			}
			const base = { rawKeys, labels, categories: labels }
			if (colorMap) {
				base.colorMap = colorMap
			}
			if (['pie', 'donut', 'radialBar'].includes(this.type)) {
				return { ...base, series: values }
			}
			const name = agg.sumField || agg.metric || 'count'
			return { ...base, series: [{ name, data: values }] }
		},

		/**
		 * The display labels and colours of aggregate keys through
		 * `labelResolve`. A configured `labelResolve` means a key IS an
		 * opaque reference id, so a key that resolves to nothing (a deleted
		 * or never-existing target) reads "Unknown", never the raw id; an
		 * empty key keeps its '—' placeholder.
		 *
		 * @param {object} agg The aggregate block.
		 * @param {string[]} keys The raw keys ('' for an empty one).
		 * @return {Promise<{labels: string[], colors: Array<string|undefined>}>}
		 */
		async resolveAggregateLabels(agg, keys) {
			const resolved = await this.resolveAggregateRefs(
				(this.dataSource && this.dataSource.register) || '',
				agg.labelResolve,
				keys,
			)
			return {
				labels: resolved.map((r, i) => {
					if (r.label) {
						return r.label
					}
					return keys[i] === '' ? '—' : t('nextcloud-vue', 'Unknown')
				}),

				colors: resolved.map((r) => r.color || undefined),
			}
		},

		/**
		 * Resolve reference (uuid) aggregate keys to their referenced
		 * objects' display labels (and optional per-category colours) —
		 * the fkResolve pattern: the SHARED object store first (per-id
		 * cache + in-flight dedup, so 10 slices pointing at 10 clients
		 * resolve once each across the whole page), a direct per-id GET
		 * when no Pinia store is active. Unresolvable ids degrade to an
		 * empty label (the caller keeps the raw key) — a chart never
		 * regresses to a blank slice.
		 *
		 * @param {string} defaultRegister Register used when `labelResolve` omits one.
		 * @param {{register?: string, schema: string, labelField?: string, colorField?: string}} labelResolve The labelResolve block.
		 * @param {string[]} keys The raw group keys (uuids; '' entries skip).
		 * @return {Promise<Array<{label: string, color: string}>>} One entry per key, in order.
		 */
		async resolveAggregateRefs(defaultRegister, labelResolve, keys) {
			const register = labelResolve.register || defaultRegister
			const schema = labelResolve.schema
			const labelField = labelResolve.labelField || 'name'
			const colorField = labelResolve.colorField || ''
			let store = null
			try {
				store = useObjectStore()
			} catch {
				store = null
			}
			const type = store ? resolveObjectOpType(store, { register, schema }) : null
			const fetchViaAxios = async (id) => {
				const [{ default: axios }, { generateUrl }] = await Promise.all([
					import('@nextcloud/axios'),
					import('@nextcloud/router'),
				])
				const url = generateUrl(
					'/apps/openregister/api/objects/{register}/{schema}/{id}',
					{ register, schema, id },
				)
				const res = await axios.get(url)
				return (res && res.data) || null
			}
			const batched = await this.readAggregateRefsBatched(store, type, keys)
			return Promise.all(keys.map(async (id) => {
				if (!id) {
					return { label: '', color: '' }
				}
				try {
					const cached = (store && store.objects && store.objects[type] && store.objects[type][id]) || batched.get(id)
					const obj = cached || (store ? await store.fetchObject(type, id) : await fetchViaAxios(id))
					if (!obj || typeof obj !== 'object') {
						return { label: '', color: '' }
					}
					let raw = obj[labelField]
					if (raw === undefined || raw === null || raw === '') {
						raw = obj['@self'] && obj['@self'].name
					}
					const color = colorField && typeof obj[colorField] === 'string' ? obj[colorField] : ''
					return { label: this.displayString(raw), color }
				} catch {
					return { label: '', color: '' }
				}
			}))
		},

		/**
		 * Read the referenced objects the shared store does not hold yet in ONE
		 * `_ids` request, instead of one GET per slice. A row an options read
		 * already fetched (`store.knownRow`, after the running ones settle)
		 * answers without a request. An id the read does not
		 * return (failed read, deleted or hidden object) is left out, so the
		 * caller reads it on its own exactly as before; a single id keeps the
		 * store's own per-id read (and its in-flight dedup).
		 *
		 * @param {object|null} store The shared object store, or null.
		 * @param {string|null} type  The store's object type for the referenced schema.
		 * @param {string[]}    keys  The raw group keys ('' entries skip).
		 * @return {Promise<Map<string, object>>} Row by id.
		 * @spec openspec/changes/archive/2026-12-06-ref-labels-batched-per-tick/tasks.md#task-3
		 */
		async readAggregateRefsBatched(store, type, keys) {
			const rows = new Map()
			if (!store || !type) {
				return rows
			}
			const held = (store.objects && store.objects[type]) || {}
			// A whole row an options read already fetched answers without a request.
			const takeKnown = (ids) => ids.filter((id) => {
				const row = typeof store.knownRow === 'function' ? store.knownRow(id) : null
				if (row) {
					rows.set(id, row)
					return false
				}
				return true
			})
			let wanted = takeKnown([...new Set(keys.filter((id) => id && !held[id]).map(String))])
			if (wanted.length > 0 && typeof store.knownRowsSettled === 'function' && await store.knownRowsSettled().catch(() => false)) {
				wanted = takeKnown(wanted)
			}
			if (wanted.length < 2 || typeof store.fetchCollectionForOptions !== 'function') {
				return rows
			}
			let result
			try {
				result = await store.fetchCollectionForOptions(type, { _ids: wanted.join(','), _limit: wanted.length })
			} catch {
				result = []
			}
			const list = Array.isArray(result) ? result : []
			list.forEach((row) => {
				const id = row && (row.id ?? row.uuid ?? (row['@self'] && row['@self'].id))
				if (id !== undefined && id !== null && wanted.includes(String(id))) {
					rows.set(String(id), row)
				}
			})
			return rows
		},

		/**
		 * A value as a `bar-list` or `matrix` cell reads it: through
		 * `valueFormat` when set, else as a localised number.
		 *
		 * @param {number} value The value.
		 * @return {string} The text.
		 */
		formatPlain(value) {
			if (this.valueFormatterFn) {
				return String(this.valueFormatterFn(value))
			}
			return new Intl.NumberFormat(userLocale(), { maximumFractionDigits: 2 }).format(value)
		},

		/**
		 * Map an endpoint payload that is an object of label: value pairs
		 * (`entries: true`), such as pipelinq's channel distribution
		 * `{ telefoon: 12, email: 4 }`: one category per key, in the order
		 * sent, named through `entryLabels`, and one series of the values.
		 *
		 * @param {unknown} payload The plucked payload.
		 * @param {object} es The `endpointSource` block.
		 * @return {{series: Array, categories: Array<string>, labels: Array<string>}} The chart data.
		 * @spec openspec/specs/reports-page/spec.md#requirement-a-chart-reads-an-object-of-label-value-pairs
		 */
		endpointEntries(payload, es) {
			const pairs = payload && typeof payload === 'object' && !Array.isArray(payload) ? Object.entries(payload) : []
			const names = es.entryLabels && typeof es.entryLabels === 'object' ? es.entryLabels : {}
			const labels = pairs.map(([key]) => (typeof names[key] === 'string' && names[key] !== '' ? this.hostTranslate(names[key]) : String(key)))
			const data = pairs.map(([, value]) => Number(value) || 0)
			const name = typeof es.entriesName === 'string' && es.entriesName !== '' ? this.hostTranslate(es.entriesName) : ''
			if (['pie', 'donut', 'radialBar'].includes(this.type)) {
				return { series: data, categories: labels, labels }
			}
			return { series: [{ name, data }], categories: labels, labels }
		},

		/**
		 * Map an endpoint payload whose `seriesFrom` names an array of
		 * `{ name, data }`: the answer decides how many series there are and what
		 * they are called, the categories are at `labelsPath`.
		 *
		 * @param {unknown} payload The plucked payload.
		 * @param {object} es The `endpointSource` block.
		 * @return {{series: Array, categories: Array<string>, labels: Array<string>}} The chart data.
		 * @spec openspec/changes/chart-series-from-endpoint/specs/chart-widget/spec.md#requirement-a-chart-takes-its-series-from-the-endpoint-answer
		 */
		endpointSeriesFrom(payload, es) {
			const list = getByPath(payload, es.seriesFrom)
			const rawLabels = es.labelsPath ? getByPath(payload, es.labelsPath) : undefined
			const labels = Array.isArray(rawLabels) ? rawLabels.map((v) => ((v === null || v === undefined) ? '' : String(v))) : []
			const mapped = (Array.isArray(list) ? list : [])
				.filter((entry) => entry && typeof entry === 'object')
				.map((entry) => ({
					name: entry.name === null || entry.name === undefined ? '' : String(entry.name),
					data: Array.isArray(entry.data) ? entry.data.map((v) => this.scaledSeriesValue({}, v)) : [],
				}))
			if (['pie', 'donut', 'radialBar'].includes(this.type)) {
				return { series: (mapped[0] && mapped[0].data) || [], categories: labels, labels }
			}
			return { series: mapped, categories: labels, labels }
		},

		/**
		 * Map an endpoint payload whose `rowsPath` names an array of rows:
		 * each row is a series (name at `rowLabelPath`, values at
		 * `rowValuesPath`), the categories are at `labelsPath`.
		 * A missing value stays null; a `matrix` keeps a text value ("none")
		 * as text, other types read it as 0.
		 *
		 * @param {unknown} payload The plucked payload.
		 * @param {object} es The `endpointSource` block.
		 * @return {{series: Array, categories: Array<string>, labels: Array<string>}} The chart data.
		 * @spec openspec/specs/chart-bar-list-and-matrix/spec.md#requirement-a-chart-can-draw-a-matrix
		 */
		endpointRows(payload, es) {
			const rows = getByPath(payload, es.rowsPath)
			const rawLabels = es.labelsPath ? getByPath(payload, es.labelsPath) : undefined
			const labels = Array.isArray(rawLabels) ? rawLabels.map((v) => ((v === null || v === undefined) ? '' : String(v))) : []
			const keepText = this.type === 'matrix'
			const cellOf = (v) => {
				if (v === null || v === undefined) {
					return null
				}
				const num = typeof v === 'string' && v.trim() === '' ? NaN : Number(v)
				if (Number.isFinite(num)) {
					return num
				}
				return keepText && typeof v === 'string' ? v : 0
			}
			const series = (Array.isArray(rows) ? rows : []).map((row) => {
				const name = getByPath(row, es.rowLabelPath || 'label')
				const values = getByPath(row, es.rowValuesPath || 'values')
				return {
					name: (name === null || name === undefined) ? '' : String(name),
					data: Array.isArray(values) ? values.map(cellOf) : [],
				}
			})
			return { series, categories: labels, labels }
		},

		/**
		 * Mark the drawn bars and slices of the `selected` categories with
		 * `data-cn-selected`, which the chart's shadow rules outline.
		 *
		 * @return {void}
		 * @spec openspec/specs/chart-widget-selected/spec.md#requirement-a-chart-shows-the-categories-a-host-marks-as-selected
		 */
		markSelection() {
			markSelectedMarks(this.chartTarget, this.selectedIndices)
		},

		/**
		 * A bar-list row click: drill down or select. A row that is a link
		 * leaves a modified or middle click to the browser (new tab, window).
		 *
		 * @param {object} row The bar-list row.
		 * @param {MouseEvent} event The click.
		 * @return {void}
		 */
		onBarRowClick(row, event) {
			if (!row.drill) {
				return
			}
			// A link's modified or middle click is the browser's: a new tab or window.
			if (row.href && event && (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || (typeof event.button === 'number' && event.button !== 0))) {
				return
			}
			if (row.href && event) {
				event.preventDefault()
			}
			this.onDataPointSelection(null, null, { dataPointIndex: row.index })
		},

		/**
		 * The href of a drilldown to one category (dossiq#5296: a row that
		 * navigates is a link), or null when the router cannot resolve one.
		 *
		 * @param {string} key The category's raw key.
		 * @return {string|null}
		 */
		drilldownHref(key) {
			const drill = this.drilldownDef
			if (!drill || !this.$router || typeof this.$router.resolve !== 'function') {
				return null
			}
			const query = { [drill.filterParam]: key }
			const location = String(drill.route).startsWith('/') ? { path: drill.route, query } : { name: drill.route, query }
			try {
				const resolved = this.$router.resolve(location)
				return (resolved && typeof resolved.href === 'string' && resolved.href !== '') ? resolved.href : null
			} catch {
				return null
			}
		},

		/**
		 * ApexCharts `dataPointSelection` handler backing the declarative
		 * `dataSource.drilldown` (Wave 3, #91): navigate to the configured
		 * route with the clicked category's RAW key in the query
		 * (`{ [filterParam]: rawKey }`). A route starting with `/` is
		 * treated as a PATH, anything else as a route NAME. The folded
		 * "Other" bucket never navigates. Navigation errors (duplicate
		 * route, guards) are swallowed.
		 *
		 * @param {Event} _event The DOM event (unused).
		 * @param {object} _chartContext The ApexCharts instance (unused).
		 * @param {{dataPointIndex: number}} config The selection payload.
		 * @return {void}
		 */
		onDataPointSelection(_event, _chartContext, config) {
			const idx = config && config.dataPointIndex
			if (typeof idx !== 'number' || idx < 0) {
				return
			}
			const key = this.drilldownKeys[idx]
			if (key === undefined || key === OTHER_BUCKET_KEY) {
				return
			}
			if (this.selectable) {
				const labels = ['pie', 'donut', 'radialBar'].includes(this.type) ? this.resolvedLabels : this.resolvedCategories
				/**
				 * A reader picked a category (`selectable`): the field the
				 * chart groups by, the category's raw key and its label.
				 *
				 * @event select
				 * @type {{field: string, value: string, label: string, index: number}}
				 */
				this.$emit('select', { field: this.selectionField, value: key, label: String((labels || [])[idx] ?? key), index: idx })
			}
			const drill = this.drilldownDef
			if (!drill || !this.$router) {
				return
			}
			const query = { [drill.filterParam]: key }
			const location = String(drill.route).startsWith('/')
				? { path: drill.route, query }
				: { name: drill.route, query }
			this.$router.push(location).catch(() => {})
		},

		/**
		 * Resolve reference (uuid) group keys to their referenced objects'
		 * display labels. Fetches each referenced object once and maps its
		 * `labelField` (default `name`) — falling back to the raw key when the
		 * object can't be loaded, so a chart never regresses to a blank bar.
		 *
		 * @param {string} defaultRegister Register to use when the reference omits one.
		 * @param {{ register?: string, schema: string, labelField?: string, keyField?: string }} reference Reference descriptor from `groupBy.reference` (`keyField`: the field the group keys match, default the id).
		 * @param {Array<{ key: string|number|null }>} groups Raw grouped rows from OpenRegister.
		 * @param {Promise<Map<string, object>>|null} [vocabularyRead] A keyed reference's vocabulary, read beside the aggregation; used when it names every group.
		 * @return {Promise<string[]>} One resolved label per group, in order.
		 * @spec openspec/specs/chart-widget/spec.md#requirement-a-charts-keyed-reference-labels-are-read-beside-its-aggregation
		 */
		async resolveGroupByLabels(defaultRegister, reference, groups, vocabularyRead = null) {
			const register = reference.register || defaultRegister
			const schema = reference.schema
			const labelField = reference.labelField || 'name'
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([
					import('@nextcloud/axios'),
					import('@nextcloud/router'),
				])
				// Every group's object in one request; one that is missing is read on its own.
				// A reference keyed on another field than the id (`keyField`) is matched on
				// that field, and a key the answered read lacks names no object.
				const keyField = typeof reference.keyField === 'string' && reference.keyField !== '' && reference.keyField !== 'id' ? reference.keyField : ''
				const vocabulary = keyField && vocabularyRead ? await vocabularyRead : null
				const batch = vocabularyCovers(vocabulary, groups.map((g) => g.key))
					? vocabulary
					: await readRowsByIds(register, schema, groups.map((g) => g.key), keyField || undefined)
				return await Promise.all(groups.map(async (g) => {
					const key = g.key
					if (key === null || key === undefined || key === '') {
						return '—'
					}
					try {
						let obj = batch.get(String(key))
						if (!obj && keyField && batch.answered) {
							return String(key)
						}
						if (!obj) {
							const url = generateUrl(
								'/apps/openregister/api/objects/{register}/{schema}/{id}',
								{ register, schema, id: key },
							)
							const res = await axios.get(url)
							obj = (res && res.data) || {}
						}
						let raw = obj[labelField]
						if (raw === undefined || raw === null || raw === '') {
							raw = obj['@self'] && obj['@self'].name
						}
						return this.displayString(raw) || String(key)
					} catch {
						return String(key)
					}
				}))
			} catch {
				return groups.map((g) => (g.key === null || g.key === undefined ? '—' : String(g.key)))
			}
		},

		/**
		 * Pick a display string from a value that may be a plain string or a
		 * translatable `{ <lang>: value }` map — falls back to the active
		 * Nextcloud language, then its base subtag, then the first available
		 * translation.
		 *
		 * @param {string|Record<string, string>|null} value Raw property value (string or per-language map).
		 * @return {string} A display-ready string.
		 */
		displayString(value) {
			if (value === null || value === undefined) {
				return ''
			}
			if (typeof value === 'object' && !Array.isArray(value)) {
				const lang = getLanguage() || ''
				const short = lang.split('-')[0]
				if (value[lang] !== undefined) {
					return String(value[lang])
				}
				if (value[short] !== undefined) {
					return String(value[short])
				}
				const vals = Object.values(value)
				return vals.length ? String(vals[0]) : ''
			}
			return String(value)
		},

		/**
		 * Deep merge two objects (target wins on conflict)
		 *
		 * @param {object} base Base object
		 * @param {object} override Override object
		 * @return {object} Merged result
		 */
		deepMerge(base, override) {
			const result = { ...base }
			for (const key of Object.keys(override)) {
				if (
					override[key]
					&& typeof override[key] === 'object'
					&& !Array.isArray(override[key])
					&& base[key]
					&& typeof base[key] === 'object'
					&& !Array.isArray(base[key])
				) {
					result[key] = this.deepMerge(base[key], override[key])
				} else {
					result[key] = override[key]
				}
			}
			return result
		},
	},
}
</script>

<style scoped>
.cn-chart-widget {
	width: 100%;
	/* A chart FITS its container — it is never a scroll region. apexcharts
	   sizes its SVG from the element it is mounted in, but it also enforces
	   its own minimum widths (axis labels, legend, a bar's minimum body), so
	   on a narrow tile the SVG comes out wider than the box and the widget
	   card grows a horizontal scrollbar. `max-width` + `overflow: hidden`
	   settle it in the box's favour: the graph clips its own margins rather
	   than handing the user a bar to drag. Applies in BOTH modes, not just
	   the percentage-height `--fit` one — the horizontal overflow has nothing
	   to do with how the height was configured, which is why the existing
	   `--fit` rules never caught it. */
	max-width: 100%;
	min-height: 100px;
	overflow-x: hidden;
}

/* Container-fitting mode (`height` given as a percentage). The root claims the
   full height it is given and lays its children out as a column; the canvas box
   takes what is left, so the chart is sized by the box rather than sizing it.
   `min-height: 0` drops the 100px floor — on a fixed-height surface a floor is
   the thing that produces the overflow it was meant to prevent. */
.cn-chart-widget--fit {
	height: 100%;
	min-height: 0;
	display: flex;
	flex-direction: column;
}

.cn-chart-widget__canvas {
	min-width: 0;
	max-width: 100%;
	/* Never a scroll region (see the root). `overflow-x: hidden` alone made
	   the other axis `auto`, and the chart's inline SVG sat on a text line:
	   its descender gap made the box 4 to 7px taller than the chart and drew a
	   vertical scrollbar (pipelinq Rapportage). */
	overflow: hidden;
}

/* `flex: 1 1 0` (not `1 1 auto`) is load-bearing: with an `auto` basis the box
   would grow to its content, i.e. to the chart, and the percentage height would
   resolve against a box the chart itself defined. `overflow: hidden` keeps a
   sub-pixel rounding difference from reintroducing a scrollbar. */
.cn-chart-widget--fit .cn-chart-widget__canvas {
	flex: 1 1 0;
	min-height: 0;
	overflow: hidden;
}

.cn-chart-widget__fallback {
	display: flex;
	align-items: center;
	justify-content: center;
	min-height: 150px;
	color: var(--color-text-maxcontrast);
}

.cn-chart-widget__html {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.cn-chart-widget__bar-list {
	display: flex;
	flex-direction: column;
	gap: var(--cn-chart-bar-list-gap, 10px);
	list-style: none;
	margin: 0;
	padding: 0;
}

.cn-chart-widget__bar-line {
	align-items: center;
	background: none;
	border: 0;
	color: var(--color-main-text);
	/* A row that navigates is a link (dossiq#5296); the label underlines on hover only. */
	text-decoration: none;
	display: grid;
	font: inherit;
	gap: 12px;
	grid-template-columns: var(--cn-chart-bar-line-columns, minmax(80px, 170px) minmax(0, 1fr) minmax(36px, max-content));
	margin: 0;
	min-height: 0;
	padding: 0;
	text-align: start;
	width: 100%;
}

.cn-chart-widget__bar-line--drill {
	border-radius: var(--border-radius-small, 4px);
	cursor: pointer;
}

.cn-chart-widget__bar-line--drill:hover .cn-chart-widget__bar-label,
.cn-chart-widget__bar-line--drill:focus-visible .cn-chart-widget__bar-label {
	text-decoration: underline;
}

.cn-chart-widget__bar-line--selected {
	border-radius: var(--border-radius-small, 4px);
	box-shadow: 0 0 0 2px var(--color-main-text);
}

.cn-chart-widget__bar-line--selected .cn-chart-widget__bar-label {
	font-weight: 700;
}

.cn-chart-widget__bar-label {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.cn-chart-widget__bar-track {
	background: var(--color-background-dark);
	border-radius: var(--cn-chart-bar-track-radius, 4px);
	display: block;
	height: var(--cn-chart-bar-track-height, 14px);
	overflow: hidden;
}

.cn-chart-widget__bar-fill {
	background: var(--color-primary-element);
	display: block;
	height: 100%;
}

.cn-chart-widget__bar-value {
	font-weight: var(--cn-chart-bar-value-weight, 600);
	text-align: end;
	white-space: nowrap;
}

/* `barNorm`: a row past the norm in the tone colour, a mark at the norm.
   The fill takes the ELEMENT tone colour: on Nextcloud 34 --color-warning
   and --color-error are pale backgrounds (#FFEEC5, #FFE7E7) that vanish on
   the grey track (chart-bar-norm-fill-visible). */
.cn-chart-widget__bar-list .cn-chart-widget__bar-track {
	position: relative;
}

/* A weighted second bar over the first: the total fades, the weighted part is solid. */
.cn-chart-widget__bar-track--weighted .cn-chart-widget__bar-fill {
	opacity: 0.35;
}

.cn-chart-widget__bar-track--weighted .cn-chart-widget__bar-fill--weighted {
	inset-block-start: 0;
	inset-inline-start: 0;
	opacity: 1;
	position: absolute;
}

.cn-chart-widget__bar-weighted-value {
	color: var(--color-text-maxcontrast);
	font-weight: normal;
	margin-inline-start: 4px;
}

.cn-chart-widget__bar-norm {
	background: var(--color-main-text);
	display: block;
	height: 100%;
	inset-block-start: 0;
	opacity: 0.6;
	position: absolute;
	width: 2px;
}

.cn-chart-widget__bar-row--warning .cn-chart-widget__bar-fill {
	background: var(--color-element-warning, var(--color-warning));
}

.cn-chart-widget__bar-row--warning .cn-chart-widget__bar-value {
	color: var(--color-warning-text, var(--color-warning));
}

.cn-chart-widget__bar-row--error .cn-chart-widget__bar-fill {
	background: var(--color-element-error, var(--color-error));
}

.cn-chart-widget__bar-row--error .cn-chart-widget__bar-value {
	color: var(--color-error-text, var(--color-error));
}

/* `groupBy.flag`: a row with flagged records draws its bar in the flag
   tone and the flagged count, muted, before its value. */
.cn-chart-widget__bar-row--flag-error .cn-chart-widget__bar-fill {
	background: var(--cn-chart-bar-flag-color, var(--color-element-error, var(--color-error)));
}

.cn-chart-widget__bar-row--flag-warning .cn-chart-widget__bar-fill {
	background: var(--cn-chart-bar-flag-color, var(--color-warning));
}

.cn-chart-widget__bar-flag-count {
	color: var(--cn-chart-bar-flag-count-color, var(--color-text-maxcontrast));
	font-weight: var(--cn-chart-bar-flag-count-weight, 400);
}

/* `barListWide`: the boards' wide share list (DqTermijnen "Op tijd beslist
   per zaaktype"). */
.cn-chart-widget__bar-list--wide {
	gap: var(--cn-chart-bar-list-gap, 12px);
}

.cn-chart-widget__bar-list--wide .cn-chart-widget__bar-line {
	grid-template-columns: var(--cn-chart-bar-line-columns, 220px minmax(0, 1fr) 90px);
}

.cn-chart-widget__bar-list--wide .cn-chart-widget__bar-track {
	height: var(--cn-chart-bar-track-height, 12px);
	border-radius: var(--cn-chart-bar-track-radius, 6px);
}

/* `barListAvatars`: a round initials avatar before each label, rows 42px
   apart (LpTeamLead "Werkvoorraad per medewerker"). */
.cn-chart-widget__bar-list--avatars {
	gap: var(--cn-chart-bar-list-gap, 14px);
}

.cn-chart-widget__bar-who {
	align-items: center;
	display: flex;
	gap: 10px;
	min-width: 0;
}

.cn-chart-widget__bar-avatar {
	align-items: center;
	background: var(--color-primary-element-light);
	border-radius: 50%;
	color: var(--color-primary-element-light-text, var(--color-primary-element));
	display: inline-flex;
	flex: none;
	font-size: 11px;
	font-weight: 700;
	height: 28px;
	justify-content: center;
	line-height: 1;
	width: 28px;
}

/* `barListTotal`: the sum over the rows. */
.cn-chart-widget__bar-total {
	color: var(--color-text-maxcontrast);
	font-size: 13px;
	line-height: 1.2;
	margin: 0;
}

.cn-chart-widget__bar-total strong {
	color: var(--color-main-text);
}

/* `barListFilter`: LpDemoDrilldown's filter list. Rows 32px tall, 4px apart;
   the chosen row bold with a darker bar, no ring. The widget takes its card's
   height, so the footnote sits at the card's foot; rows that do not fit
   scroll inside the list instead of pushing the footnote out of the card. */
.cn-chart-widget:has(> .cn-chart-widget__html > .cn-chart-widget__bar-list--filter) {
	height: 100%;
}

.cn-chart-widget__html:has(> .cn-chart-widget__bar-list--filter) {
	gap: 4px;
	height: 100%;
	min-height: 0;
}

.cn-chart-widget__bar-list--filter {
	flex: 1 1 auto;
	gap: 4px;
	min-height: 0;
	overflow-y: auto;
}

.cn-chart-widget__bar-list--filter .cn-chart-widget__bar-line {
	font-size: 14px;
	gap: 10px;
	grid-template-columns: 150px minmax(0, 1fr) 64px;
	line-height: 22px;
	padding: 5px 0;
}

.cn-chart-widget__bar-list--filter .cn-chart-widget__bar-track {
	border-radius: 4px;
	height: 18px;
}

.cn-chart-widget__bar-list--filter .cn-chart-widget__bar-value {
	font-variant-numeric: tabular-nums;
	font-weight: 400;
}

.cn-chart-widget__bar-list--filter .cn-chart-widget__bar-line--selected {
	box-shadow: none;
	font-weight: 700;
}

.cn-chart-widget__bar-list--filter .cn-chart-widget__bar-line--selected .cn-chart-widget__bar-fill {
	background: color-mix(in srgb, var(--color-primary-element) 66%, #000);
}

.cn-chart-widget__footnote.cn-chart-widget__footnote--ruled {
	border-top: 1px solid var(--color-border);
	font-size: 12px;
	margin-top: auto;
	padding-top: 8px;
}

/* `barValueAtEnd`: no track; the bar takes its share of the row and gives way
   to the value right after its end, so the longest bar still fits. */
.cn-chart-widget__bar-list--value-at-end .cn-chart-widget__bar-line {
	grid-template-columns: minmax(80px, 130px) minmax(0, 1fr);
}

.cn-chart-widget__bar-list--value-at-end .cn-chart-widget__bar-track {
	align-items: center;
	background: none;
	display: flex;
	gap: 6px;
	height: auto;
	overflow: visible;
}

.cn-chart-widget__bar-list--value-at-end .cn-chart-widget__bar-fill {
	border-radius: 4px;
	flex: 0 1 auto;
	height: 18px;
	min-width: 2px;
}

.cn-chart-widget__bar-list--value-at-end .cn-chart-widget__bar-value {
	flex: none;
	text-align: start;
}

.cn-chart-widget__footnote {
	color: var(--color-text-maxcontrast);
	margin: 0;
}

.cn-chart-widget__notice {
	margin: 12px 0 0;
}

.cn-chart-widget__notice-text {
	margin: 0;
}

/* Under an ApexCharts plot the footnote is a sibling of the canvas, so it keeps
   its own line height while the canvas takes the rest of a fitted column. */
.cn-chart-widget > .cn-chart-widget__footnote {
	flex: 0 0 auto;
	margin-top: 8px;
}

.cn-chart-widget__matrix {
	display: grid;
	gap: 4px;
}

.cn-chart-widget__matrix-row {
	display: contents;
}

/* `matrixColumnMinWidth`: columns that no longer fit scroll sideways inside
   the card instead of narrowing below their minimum. */
.cn-chart-widget__matrix--scroll {
	overflow-x: auto;
	padding-bottom: 4px;
}

/* A column takes its share of the width (minmax(0, 1fr)), so a long phase
   name breaks inside its own column instead of running into the next. */
.cn-chart-widget__matrix-head {
	--nldesign-color-on-surface: var(--color-text-maxcontrast);
	color: var(--color-text-maxcontrast);
	padding: 6px;
	hyphens: auto;
	overflow-wrap: anywhere;
}

.cn-chart-widget__matrix-label {
	padding: 10px 6px;
}

.cn-chart-widget__matrix-cell {
	border-radius: 6px;
	padding: 10px;
	text-align: center;
}

/* The tone cells (board DqHandhaving: green remedial action, yellow warning,
   red order, deeper red enforcement) mix the status colour into the card
   itself rather than reading Nextcloud's *-light variables, which sit within
   2% of the card in the light theme and are near-black in the dark one
   (dossiq#6067). The shares keep the main ink at 4.5:1 or more on every tone
   in both themes, and danger is the strongest. */
.cn-chart-widget__matrix-cell--success,
.cn-chart-widget__matrix-cell--warning,
.cn-chart-widget__matrix-cell--error,
.cn-chart-widget__matrix-cell--danger {
	--nldesign-color-on-surface: var(--color-main-text);
	color: var(--color-main-text);
}

.cn-chart-widget__matrix-cell--success {
	background: color-mix(in srgb, var(--color-success) 35%, var(--color-main-background));
}

.cn-chart-widget__matrix-cell--warning {
	background: color-mix(in srgb, var(--color-warning) 45%, var(--color-main-background));
}

.cn-chart-widget__matrix-cell--error {
	background: color-mix(in srgb, var(--color-element-error, var(--color-error)) 35%, var(--color-main-background));
}

.cn-chart-widget__matrix-cell--danger {
	background: color-mix(in srgb, var(--color-element-error, var(--color-error)) 60%, var(--color-main-background));
}

.cn-chart-widget__matrix-cell--current {
	font-weight: 700;
	outline: 3px solid var(--color-primary-element);
	outline-offset: -3px;
}

/* A cell is a span: its ink also goes to --nldesign-color-on-surface, which a
   theme that forces the body ink onto every span (thematiq) reads. The four
   levels are the boards' tones (DqProcesanalyse): the light primary, the
   primary at 35% and at 70%, and level 1 inverted. Levels 1 to 3 take a dark
   ink; the board's white on level 3 is about 3.1:1, and 70% is as deep as the
   dark ink stays at 4.5:1 in Nextcloud's dark theme. */
.cn-chart-widget__matrix-cell--1 {
	--nldesign-color-on-surface: var(--color-primary-element-light-text);
	background: var(--color-primary-element-light);
	color: var(--color-primary-element-light-text);
}

.cn-chart-widget__matrix-cell--2 {
	background: color-mix(in srgb, var(--color-primary-element) 35%, var(--color-main-background));
	color: var(--color-main-text);
}

.cn-chart-widget__matrix-cell--3 {
	--nldesign-color-on-surface: var(--color-main-text);
	background: color-mix(in srgb, var(--color-primary-element) 70%, var(--color-main-background));
	color: var(--color-main-text);
}

.cn-chart-widget__matrix-cell--4 {
	--nldesign-color-on-surface: var(--color-primary-element-light);
	background: var(--color-primary-element-light-text);
	color: var(--color-primary-element-light);
}

.cn-chart-widget__empty {
	display: flex;
	align-items: center;
	justify-content: center;
	min-height: 150px;
	color: var(--color-text-maxcontrast);
	font-size: 14px;
	text-align: center;
	padding: 12px;
}

/* The empty / fallback placeholders carry a 150px floor for the normal
   content-sized case; in fit mode they take the leftover space and centre in it
   instead, since the floor would overflow a short tile. Declared after the base
   rules so the cascade order matches specificity (no-descending-specificity). */
.cn-chart-widget--fit .cn-chart-widget__empty,
.cn-chart-widget--fit .cn-chart-widget__fallback {
	flex: 1 1 0;
	min-height: 0;
}

.cn-chart-widget__error {
	font-size: 14px;
	margin: 0;
}

/* In-widget view switcher pills (views[] prop) — compact segmented row,
   mirroring the dashboard date-range pill styling. */
.cn-chart-widget__views {
	display: flex;
	gap: 4px;
	margin-bottom: 6px;
	justify-content: flex-end;
}

.cn-chart-widget__view-pill {
	padding: 2px 10px;
	border: 1px solid var(--color-border);
	border-radius: 999px;
	background: var(--color-main-background);
	color: var(--color-text-maxcontrast);
	font-size: 12px;
	cursor: pointer;
}

.cn-chart-widget__view-pill--active {
	background: var(--color-primary-element-light, #aad2ed);
	color: var(--color-main-text);
	border-color: var(--color-primary-element, #0082c9);
}

/* ApexCharts' own markup is styled inside the chart's shadow root: see
   chartShadow.js. */
</style>
