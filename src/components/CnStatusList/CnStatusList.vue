<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div class="cn-status-list" data-testid="cn-status-list">
		<ul
			v-if="shownCounts.length > 0"
			class="cn-status-list__counts"
			:aria-label="countsLabel"
			data-testid="cn-status-list-counts">
			<li
				v-for="entry in shownCounts"
				:key="entry.key"
				class="cn-status-list__count"
				:data-testid="`cn-status-list-count-${entry.key}`">
				<CnStatusBadge :label="entry.label" :variant="variantOf(entry.variant)" size="small" />
				<span class="cn-status-list__count-number">{{ entry.count }}</span>
			</li>
		</ul>

		<!-- While loading, grey bones in the shape of the items (a title, a
		     meta line, a status pill), not a spinner; the words stay for
		     assistive technology. -->
		<div v-if="loading && items.length === 0" class="cn-status-list__state cn-status-list__state--loading" data-testid="cn-status-list-loading">
			<ul class="cn-status-list__items" aria-hidden="true">
				<li v-for="n in 3" :key="n" class="cn-status-list__item cn-status-list__item--bone">
					<span class="cn-status-list__main">
						<span class="cn-status-list__bone cn-status-list__bone--title" />
						<span class="cn-status-list__bone cn-status-list__bone--meta" />
					</span>
					<span class="cn-status-list__bone cn-status-list__bone--pill" />
				</li>
			</ul>
			<span class="hidden-visually">{{ t('nextcloud-vue', 'Loading…') }}</span>
		</div>
		<p v-else-if="error"
			class="cn-status-list__state cn-status-list__state--error"
			role="alert"
			data-testid="cn-status-list-error">
			{{ error }}
		</p>
		<p v-else-if="items.length === 0" class="cn-status-list__state" data-testid="cn-status-list-empty">
			{{ emptyLabel || t('nextcloud-vue', 'Nothing to show') }}
		</p>
		<ul v-else class="cn-status-list__items">
			<li
				v-for="item in shownItems"
				:key="item.id"
				class="cn-status-list__item"
				:class="{ 'cn-status-list__item--badge-below': badgeBelow }"
				data-testid="cn-status-list-item">
				<!-- badgePosition "below": the title with the due date at the end on
				     the first line, the status pill and the detail on the second. -->
				<template v-if="badgeBelow">
					<div class="cn-status-list__line">
						<a
							v-if="item.href"
							:href="item.href"
							class="cn-status-list__title"
							:target="item.external ? '_blank' : undefined"
							:rel="item.external ? 'noopener noreferrer' : undefined">{{ item.title }}</a>
						<span v-else class="cn-status-list__title">{{ item.title }}</span>
						<span
							v-if="item.dueText"
							class="cn-status-list__due cn-status-list__due--end"
							:class="{ 'cn-status-list__due--overdue': item.overdue, 'cn-status-list__due--soon': item.soon }"
							data-testid="cn-status-list-due">{{ item.dueText }}</span>
					</div>
					<div v-if="(item.status && item.status.label) || item.meta" class="cn-status-list__line cn-status-list__line--detail">
						<CnStatusBadge
							v-if="item.status && item.status.label"
							class="cn-status-list__badge"
							:label="item.status.label"
							:variant="variantOf(item.status.variant)"
							size="small" />
						<span v-if="item.meta" class="cn-status-list__meta">{{ item.meta }}</span>
					</div>
					<!-- @slot actions Controls at the end of a row, such as a favourite toggle. Gets `{ item }`. -->
					<slot name="actions" :item="item" />
				</template>
				<template v-else>
					<div class="cn-status-list__main">
						<a
							v-if="item.href"
							:href="item.href"
							class="cn-status-list__title"
							:target="item.external ? '_blank' : undefined"
							:rel="item.external ? 'noopener noreferrer' : undefined">{{ item.title }}</a>
						<span v-else class="cn-status-list__title">{{ item.title }}</span>
						<span v-if="item.meta || item.dueText" class="cn-status-list__meta">
							<span v-if="item.meta">{{ item.meta }}</span>
							<span
								v-if="item.dueText"
								class="cn-status-list__due"
								:class="{ 'cn-status-list__due--overdue': item.overdue }"
								data-testid="cn-status-list-due">{{ item.dueText }}</span>
						</span>
					</div>
					<CnStatusBadge
						v-if="item.status && item.status.label"
						class="cn-status-list__badge"
						:label="item.status.label"
						:variant="variantOf(item.status.variant)"
						size="small" />
					<!-- @slot actions Controls at the end of a row, such as a favourite toggle. Gets `{ item }`. -->
					<slot name="actions" :item="item" />
				</template>
			</li>
		</ul>
	</div>
</template>

<script>
import { getLanguage, translate as t } from '@nextcloud/l10n'
import CnStatusBadge from '../CnStatusBadge/CnStatusBadge.vue'
import { isBadgeVariant } from '../../utils/badgeVariants.js'

/**
 * CnStatusList: a short list of items, each a link with a line of detail, an
 * optional due date and a status pill, with an optional row of counts per
 * status above it. It draws what it is given and fetches nothing, so a
 * widget for work packages, cases or wiki pages brings the data and this
 * draws it the same way.
 *
 * An item is `{ id, title, href?, external?, meta?, due?, done?, status?: { label, variant? } }`.
 * `due` is an ISO date; a due date before today on an item that is not
 * `done` reads as overdue. A count is `{ key, label, count, variant? }`.
 *
 * `badgePosition` `below` draws each row on two lines (title and due date,
 * then the status pill and the detail); `end` (default) keeps the pill at
 * the end of a one-block row. `dueFormat` `relative` writes a due date as
 * the reader's "today" / "tomorrow" (marked soon), a weekday and date within
 * the week, a date after that; `label` (default) keeps "Due {date}".
 *
 * @spec openspec/specs/status-list/spec.md
 */
export default {
	name: 'CnStatusList',

	components: { CnStatusBadge },

	props: {
		/** The items, in the order they show. */
		items: {
			type: Array,
			default: () => [],
		},

		/** The counts per status, drawn above the items; empty draws none. */
		counts: {
			type: Array,
			default: () => [],
		},

		/** Whether the items are being read. */
		loading: {
			type: Boolean,
			default: false,
		},

		/** A message that replaces the items when the read failed. */
		error: {
			type: String,
			default: '',
		},

		/** What an empty list says. */
		emptyLabel: {
			type: String,
			default: '',
		},

		/** The day overdue is measured against, `YYYY-MM-DD`; empty is today. */
		today: {
			type: String,
			default: '',
		},

		/**
		 * Where a row's status pill sits: `end` (default) at the end of the
		 * row, `below` under the title, before the detail.
		 */
		badgePosition: {
			type: String,
			default: 'end',
			validator: (value) => ['end', 'below'].includes(value),
		},

		/**
		 * How a due date reads: `label` (default) "Due {date}", `relative`
		 * "today", "tomorrow", a weekday and date within the week, a date
		 * after that.
		 */
		dueFormat: {
			type: String,
			default: 'label',
			validator: (value) => ['label', 'relative'].includes(value),
		},
	},

	computed: {
		/** @return {string} The counts' accessible name. */
		countsLabel() {
			return t('nextcloud-vue', 'Number per status')
		},

		/** @return {Array<object>} The counts with a label. */
		shownCounts() {
			return (Array.isArray(this.counts) ? this.counts : [])
				.filter((entry) => entry && entry.label && Number.isFinite(entry.count))
				.map((entry) => ({ ...entry, key: String(entry.key ?? entry.label) }))
		},

		/** @return {boolean} Whether the pill sits under the title. */
		badgeBelow() {
			return this.badgePosition === 'below'
		},

		/** @return {Array<object>} The items with their due text. */
		shownItems() {
			const today = this.today || isoToday()
			const relative = this.dueFormat === 'relative'
			return this.items
				.filter((item) => item && item.title)
				.map((item, index) => {
					const due = typeof item.due === 'string' ? item.due.slice(0, 10) : ''
					const overdue = due !== '' && item.done !== true && due < today
					const days = due === '' ? null : daysBetween(today, due)
					return {
						...item,
						id: String(item.id ?? index),
						overdue,
						soon: relative && !overdue && (days === 0 || days === 1),
						dueText: due === '' ? '' : (relative && !overdue ? relativeDueText(due, days) : dueText(due, overdue)),
					}
				})
		},
	},

	methods: {
		t,

		/**
		 * A badge variant, `default` for anything else.
		 *
		 * @param {string} variant The candidate.
		 * @return {string}
		 */
		variantOf(variant) {
			return isBadgeVariant(variant) ? variant : 'default'
		},
	},
}

/**
 * Today as `YYYY-MM-DD` in the reader's time zone.
 *
 * @return {string}
 */
function isoToday() {
	const now = new Date()
	const month = String(now.getMonth() + 1).padStart(2, '0')
	const day = String(now.getDate()).padStart(2, '0')
	return `${now.getFullYear()}-${month}-${day}`
}

/**
 * The whole days from one `YYYY-MM-DD` to another.
 *
 * @param {string} from The first day.
 * @param {string} to The second day.
 * @return {number}
 */
function daysBetween(from, to) {
	const day = (iso) => {
		const [year, month, date] = iso.split('-').map(Number)
		return Date.UTC(year, month - 1, date)
	}
	return Math.round((day(to) - day(from)) / 86400000)
}

/**
 * A due date that has not passed, as words: the reader's "today" and
 * "tomorrow", a weekday and date within the week, a date after that.
 *
 * @param {string} due The date, `YYYY-MM-DD`.
 * @param {number} days The days from today.
 * @return {string}
 */
function relativeDueText(due, days) {
	const [year, month, day] = due.split('-').map(Number)
	try {
		if (days === 0 || days === 1) {
			return new Intl.RelativeTimeFormat(getLanguage(), { numeric: 'auto' }).format(days, 'day')
		}
		const options = days < 7 ? { weekday: 'short', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short' }
		return new Date(year, month - 1, day).toLocaleDateString(getLanguage(), options)
	} catch {
		return due
	}
}

/**
 * The due date as the reader reads it.
 *
 * @param {string} due The date, `YYYY-MM-DD`.
 * @param {boolean} overdue Whether it has passed.
 * @return {string}
 */
function dueText(due, overdue) {
	const [year, month, day] = due.split('-').map(Number)
	let date = due
	try {
		date = new Date(year, month - 1, day).toLocaleDateString(getLanguage(), { day: 'numeric', month: 'short' })
	} catch {
		// An unknown language keeps the ISO date.
	}
	return overdue
		? t('nextcloud-vue', 'Overdue since {date}', { date })
		: t('nextcloud-vue', 'Due {date}', { date })
}
</script>

<style scoped>
.cn-status-list {
	display: flex;
	flex-direction: column;
	gap: 8px;
	min-height: 0;
}

.cn-status-list__counts {
	display: flex;
	flex-wrap: wrap;
	gap: 8px 12px;
	margin: 0;
	padding: 0;
	list-style: none;
}

.cn-status-list__count {
	display: inline-flex;
	align-items: center;
	gap: 4px;
}

.cn-status-list__count-number {
	font-weight: 700;
	font-variant-numeric: tabular-nums;
}

.cn-status-list__items {
	margin: 0;
	padding: 0;
	list-style: none;
	overflow-y: auto;
}

.cn-status-list__item {
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 6px 0;
	border-bottom: 1px solid var(--color-border);
}

.cn-status-list__item:last-child {
	border-bottom: 0;
}

.cn-status-list__main {
	display: flex;
	flex: 1;
	flex-direction: column;
	min-width: 0;
}

.cn-status-list__title {
	overflow: hidden;
	font-weight: 600;
	text-overflow: ellipsis;
	white-space: nowrap;
	/* A theme that underlines and colours every link with !important (NL
	   Design) drew linked titles underlined in link blue. */
	color: var(--color-main-text) !important;
	text-decoration: none !important;
}

/* The theme's link colour rule carries an id; two `:not(#…)` outrank it, so a
   linked title keeps the main text colour (LpWerkplek work packages, cases). */
.cn-status-list__title:not(#cn-status-list-a):not(#cn-status-list-b) {
	color: var(--color-main-text) !important;
}

a.cn-status-list__title:hover,
a.cn-status-list__title:focus-visible {
	text-decoration: underline;
}

.cn-status-list__meta {
	display: flex;
	flex-wrap: wrap;
	gap: 0 8px;
	color: var(--color-text-maxcontrast);
	font-size: var(--font-size-small, 13px);
}

.cn-status-list__due--overdue {
	color: var(--color-error-text, var(--color-error));
	font-weight: 600;
}

.cn-status-list__badge {
	flex-shrink: 0;
}

/* badgePosition "below": two lines per row, the padding and gaps themable. */
.cn-status-list__item--badge-below {
	flex-direction: column;
	align-items: stretch;
	gap: var(--cn-status-list-line-gap, 6px);
	padding: var(--cn-status-list-row-padding, 12px 0);
}

.cn-status-list__line {
	display: flex;
	align-items: baseline;
	gap: 8px;
	min-width: 0;
}

.cn-status-list__line .cn-status-list__title {
	flex: 1;
	min-width: 0;
}

.cn-status-list__line--detail {
	align-items: center;
}

.cn-status-list__due--end {
	flex-shrink: 0;
	color: var(--color-text-maxcontrast);
	font-size: var(--font-size-small, 13px);
}

.cn-status-list__due--end.cn-status-list__due--overdue {
	color: var(--color-error-text, var(--color-error));
	font-weight: 600;
}

.cn-status-list__due--soon {
	color: var(--cn-status-list-due-soon-color, var(--color-warning-text, var(--color-warning)));
	font-weight: 700;
}

.cn-status-list__state {
	margin: 0;
	color: var(--color-text-maxcontrast);
}

/* Loading bones, pulsing as the widget placeholders do. */
.cn-status-list__bone {
	display: block;
	height: 12px;
	border-radius: var(--border-radius, 3px);
	background-color: var(--color-background-dark);
	animation: cn-status-list-bone 1.8s ease-in-out infinite alternate;
}

.cn-status-list__item--bone .cn-status-list__main {
	display: flex;
	flex: 1;
	flex-direction: column;
	gap: 6px;
}

.cn-status-list__bone--title {
	width: 70%;
}

.cn-status-list__bone--meta {
	width: 40%;
}

.cn-status-list__bone--pill {
	flex: none;
	width: 64px;
	height: 20px;
	border-radius: var(--border-radius-pill, 10px);
}

@keyframes cn-status-list-bone {
	from {
		opacity: 1;
	}

	to {
		opacity: 0.55;
	}
}

@media (prefers-reduced-motion: reduce) {
	.cn-status-list__bone {
		animation: none;
	}
}

.cn-status-list__state--error {
	color: var(--color-error-text, var(--color-error));
}
</style>
