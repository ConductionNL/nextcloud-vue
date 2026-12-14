<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div
		class="cn-kpi-card cn-countdown-widget"
		:class="[`cn-countdown-widget--${variant}`, { 'cn-kpi-card--board cn-countdown-widget--board': isBoardLook }]">
		<div v-if="!isBoardLook" class="cn-kpi-card__icon cn-countdown-widget__icon" :style="iconCircleStyle">
			<CnWidgetIcon :name="resolvedIcon" :size="24" />
		</div>

		<div class="cn-kpi-card__body">
			<div v-if="resolvedLabel" class="cn-kpi-card__title">
				{{ resolvedLabel }}
			</div>
			<div class="cn-kpi-card__value cn-countdown-widget__value" :style="{ color: valueColor }">
				{{ headline }}
			</div>
			<div v-if="subLabel" class="cn-countdown-widget__sub" data-testid="cn-countdown-sub">
				{{ subLabel }}
			</div>
			<div v-if="facts.length" class="cn-countdown-widget__facts-box">
				<dl class="cn-countdown-widget__facts" data-testid="cn-countdown-facts">
					<template v-for="fact in facts" :key="fact.label">
						<dt>{{ fact.label }}</dt>
						<dd>{{ fact.value }}</dd>
					</template>
				</dl>
			</div>
			<span
				v-if="progress !== null"
				class="cn-countdown-widget__progress"
				role="meter"
				:aria-label="progressLabel"
				:aria-valuenow="Math.round(progress)"
				aria-valuemin="0"
				aria-valuemax="100"
				data-testid="cn-countdown-progress">
				<span class="cn-countdown-widget__progress-fill" :style="{ width: `${progress}%` }" />
			</span>
			<CnNoteCard
				v-if="stateNotice"
				class="cn-countdown-widget__notice"
				:type="stateNotice.type"
				:heading="stateNotice.lead || undefined"
				:text="stateNotice.text"
				data-testid="cn-countdown-notice" />
			<div v-if="actionButtons.length" class="cn-countdown-widget__actions">
				<button
					v-for="button in actionButtons"
					:key="button.index"
					type="button"
					class="cn-countdown-widget__action"
					:class="{ 'cn-countdown-widget__action--primary': button.primary }"
					:disabled="button.disabled"
					:aria-disabled="button.disabled ? 'true' : null"
					data-testid="cn-countdown-action"
					@click="runAction(button.action)">
					{{ button.label }}
				</button>
			</div>
		</div>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { inject } from 'vue'
import CnNoteCard from '../CnNoteCard/CnNoteCard.vue'
import CnWidgetIcon from '../CnWidgetGrid/CnWidgetIcon.vue'
import { getByPath } from '../../composables/useEndpointSource.js'
import { normalizeLook } from '../../composables/useLook.js'
import { dispatchAction } from '../../utils/actionsDispatcher.js'
import { BUILT_IN_FORMATTERS } from '../../utils/builtInFormatters.js'
import { resolveObjectTokenContext } from '../../utils/detailObjectContext.js'
import { firstFilled } from '../../utils/fillTemplate.js'
import { resolveDeepTokens } from '../../utils/resolveFilterTokens.js'
import { userLocale } from '../../utils/userLocale.js'
import { evaluateVisibleWhenLocal } from '../../utils/visibleWhen.js'

const MS_PER_DAY = 24 * 60 * 60 * 1000

/** The note-card types a state notice may take. */
const NOTICE_TYPES = ['success', 'info', 'warning', 'error']

/** The note-card type of each state's notice when the notice names none. */
const DEFAULT_NOTICE_TYPES = Object.freeze({
	onTrack: 'info',
	warning: 'warning',
	danger: 'error',
	overdue: 'error',
	extended: 'info',
})

const VARIANT_COLORS = Object.freeze({
	default: 'var(--color-primary-element)',
	success: 'var(--color-success)',
	warning: 'var(--color-warning)',
	error: 'var(--color-element-error, var(--color-error))',
})

/**
 * CnCountdownWidget — a KPI tile for how long is left until a date on the
 * bound record.
 *
 * Every other tile in the catalog answers "how many" by aggregating or calling
 * an endpoint. This one answers "how long", and it needs neither: the record is
 * already loaded by the detail page, so the tile reads the date straight off it
 * and does the arithmetic. No request, and nothing to go stale.
 *
 * It headlines the remaining time and carries the date itself underneath,
 * because "12 days left" and "5 October" answer different questions and a
 * handler asks both.
 *
 * ## Thresholds
 *
 * `thresholds` recolours the tile as the date approaches, in days:
 *
 * ```js
 * content: {
 *   label: 'Time left',
 *   field: 'deadline',
 *   icon: 'ClockAlertOutline',
 *   thresholds: { warn: 14, danger: 5 },
 * }
 * ```
 *
 * A date in the past reads "overdue by N days" in the error colour, never a
 * negative number: "-3 days left" is a puzzle, and an overdue case is the one
 * state a handler must not have to decode.
 *
 * ## A settled record
 *
 * `settledField` names a property on the record that is truthy once the work
 * the date belongs to is done, such as a case in its final status. A settled
 * record reads `settledLabel` (default "Closed") in no threshold colour, never
 * "overdue": a closed case missed nothing that can still be acted on, and a red
 * count of days on it sends a handler after a case that needs nobody.
 *
 * ```js
 * content: { field: 'deadline', settledField: 'isFinalStatus', settledLabel: 'Handled' }
 * ```
 *
 * ## The states of a term
 *
 * A term card reads differently as its date nears. `states` gives each state
 * its own headline, caption and notice, and `actions` puts several buttons
 * under the card, each greyed out in the states its `disabledIn` names:
 *
 * ```js
 * content: {
 *   field: 'deadline',
 *   thresholds: { warn: 14, danger: 7 },
 *   extendedField: 'extendedOn',
 *   states: {
 *     warning: { notice: { lead: 'Watch the term', text: 'Two weeks left.' } },
 *     overdue: { headline: 'Term passed', caption: 'Was due {date}, {count} days ago' },
 *   },
 *   actions: [
 *     { label: 'Extend', type: 'handler', handler: 'extendTerm', disabledIn: ['overdue', 'extended'] },
 *     { label: 'Suspend', type: 'handler', handler: 'suspendTerm' },
 *   ],
 * }
 * ```
 *
 * The state is `overdue` past the date, else `danger` or `warning` by the
 * thresholds, else `extended` when `extendedField` is truthy, else `onTrack`.
 * `extended` also counts for `disabledIn` while a threshold applies, so a
 * term extended once cannot be extended again a week before its end.
 *
 * ## An unset date
 *
 * Renders a dash and no threshold colour. A case with no deadline is not urgent
 * and is not on time; it simply has no deadline, and colouring it green would
 * claim otherwise.
 */
export default {
	name: 'CnCountdownWidget',

	components: {
		CnNoteCard,
		CnWidgetIcon,
	},

	props: {
		/**
		 * The tile's config.
		 *
		 * - `field` — property on the bound record holding the target date.
		 * - `label` — the tile's title.
		 * - `icon` — MDI icon name.
		 * - `thresholds` — `{ warn, danger }` in days remaining.
		 * - `showDate` — render the absolute date underneath (default true).
		 * - `settledField` — property on the record that is truthy once the work is done; the tile then reads `settledLabel` and never counts overdue.
		 * - `settledLabel` — the headline of a settled record, run through the host's translate function (default "Closed").
		 * - `daysLabel` — `{ one, other }` with `{count}`, the headline while days remain ("27 dagen").
		 * - `caption` — the line under the headline instead of the date, with `{date}` (the long date) and `{count}` (days left).
		 * - `startField` — property holding the start of the term; a bar then shows how much of it has passed.
		 * - `action` — one manifest action under the card (`{ label, type, variant?, ... }`, the headerActions shape; `variant: "primary"` draws it in the primary tint).
		 * - `emptyLabel` — the headline while the date is unset (default a dash).
		 * - `emptyCaption` — the line under it while the date is unset, with `{date}` read from `emptyDateField`.
		 * - `facts` — rows under the caption: `[{ label, field }]` reads a property; a row with `text` (a template, or a list of candidates of which the first that fills wins, e.g. `"{statutoryTerm|termDuration}, until {statutoryDeadline|date}"`) or `cases` (`[{ when, text }]`, the first whose `when` holds on the record) writes a sentence instead, and `visibleWhen` (a condition over the record) leaves a row out where it does not hold. A row without a value is left out.
		 * - `extendedField` — property on the record that is truthy once the term has been extended.
		 * - `states` — per state (`onTrack`, `warning`, `danger`, `overdue`, `extended`) a `{ headline?, caption?, notice?: { lead?, text?, type? } }`; texts take `{date}` and `{count}` and run through the host's translate.
		 * - `actions` — several manifest actions under the card, each with an optional `disabledIn` (greyed out) and `hiddenIn` (left out) list of states, and an optional `visibleWhen` (a condition over the record; the action is left out where it does not hold).
		 *
		 * @type {{ field?: string, label?: string, icon?: string, thresholds?: {warn?: number, danger?: number}, showDate?: boolean, settledField?: string, settledLabel?: string, daysLabel?: {one?: string, other?: string}, caption?: string, startField?: string, action?: object, emptyLabel?: string, emptyCaption?: string, emptyDateField?: string, facts?: Array<{label: string, field?: string, text?: string|string[], cases?: Array<{when: object, text: string|string[]}>, visibleWhen?: object}>, extendedField?: string, states?: object, actions?: Array<object> }}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * The bound record, when the surface passes it explicitly. Falls back to
		 * the injected `cnObjectContext` a detail page provides.
		 *
		 * @type {object|null}
		 */
		objectData: {
			type: Object,
			default: null,
		},

		/**
		 * A miniature in a widget picker: reads the date from
		 * `content.sampleRecord` instead of a bound record.
		 *
		 * @type {boolean}
		 */
		preview: {
			type: Boolean,
			default: false,
		},
	},

	setup() {
		return {
			cnObjectContextInjected: inject('cnObjectContext', null),
			cnDetailObjectContextInjected: inject('cnDetailObjectContext', null),
			cnTranslate: inject('cnTranslate', null),
			cnLook: inject('cnLook', 'nextcloud'),
			cnDispatchAction: inject('cnDispatchAction', null),
			cnFormatters: inject('cnFormatters', null),
		}
	},

	computed: {
		/**
		 * The record to read the date from.
		 *
		 * @return {object|null} The bound record, or null.
		 */
		record() {
			// A miniature counts down to its sample record and reads nothing.
			if (this.preview) {
				return this.content?.sampleRecord || null
			}
			if (this.objectData) {
				return this.objectData
			}
			const ctx = resolveObjectTokenContext(this.cnObjectContextInjected, this.cnDetailObjectContextInjected)
			return ctx?.object || null
		},

		/**
		 * The target date, or null when unset or unparseable.
		 *
		 * @return {Date|null} The parsed date.
		 */
		targetDate() {
			const field = this.content?.field
			if (!this.record || !field) {
				return null
			}
			const raw = getByPath(this.record, field)
			if (raw === null || raw === undefined || raw === '') {
				return null
			}
			const parsed = new Date(raw)
			return Number.isNaN(parsed.getTime()) ? null : parsed
		},

		/**
		 * Whole days from today until the target. Negative once it has passed.
		 *
		 * Both ends are floored to midnight first, so "tomorrow" is 1 day away
		 * all day today rather than flipping to 0 at lunchtime.
		 *
		 * @return {number|null} Days remaining, or null.
		 */
		daysRemaining() {
			if (!this.targetDate) {
				return null
			}
			const startOfDay = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
			return Math.round((startOfDay(this.targetDate) - startOfDay(new Date())) / MS_PER_DAY)
		},

		/**
		 * Whether the record says its work is done (`settledField` is truthy).
		 *
		 * @return {boolean} True for a settled record.
		 * @spec openspec/specs/countdown-settled-record/spec.md#requirement-a-settled-record-never-reads-as-overdue
		 */
		isSettled() {
			const field = this.content?.settledField
			if (!this.record || !field) {
				return false
			}
			return Boolean(getByPath(this.record, field))
		},

		/**
		 * Whether the date has passed on a record still open.
		 *
		 * @return {boolean} True when overdue.
		 * @spec openspec/specs/countdown-settled-record/spec.md#requirement-a-settled-record-never-reads-as-overdue
		 */
		isOverdue() {
			return !this.isSettled && this.daysRemaining !== null && this.daysRemaining < 0
		},

		/**
		 * The headline: the remaining time in words.
		 *
		 * @return {string} The headline text.
		 * @spec openspec/specs/countdown-settled-record/spec.md#requirement-a-settled-record-never-reads-as-overdue
		 */
		headline() {
			if (this.isSettled) {
				const label = this.content?.settledLabel
				if (label) {
					return typeof this.cnTranslate === 'function' ? this.cnTranslate(label) : label
				}
				return t('nextcloud-vue', 'Closed')
			}
			const days = this.daysRemaining
			if (this.stateConfig.headline) {
				return this.fillStateText(this.stateConfig.headline)
			}
			if (days === null) {
				return this.content?.emptyLabel ? this.translate(this.content.emptyLabel) : '—'
			}
			if (days < 0) {
				const overdue = Math.abs(days)
				return overdue === 1
					? t('nextcloud-vue', '1 day overdue')
					: t('nextcloud-vue', '{count} days overdue', { count: overdue })
			}
			if (days === 0) {
				return t('nextcloud-vue', 'Due today')
			}
			const labels = this.content?.daysLabel
			if (labels && typeof labels === 'object' && (labels.one || labels.other)) {
				const template = this.translate((days === 1 ? labels.one : labels.other) || labels.other || labels.one)
				return template.replace(/\{count\}/g, String(days))
			}
			if (days === 1) {
				return t('nextcloud-vue', '1 day left')
			}
			return t('nextcloud-vue', '{count} days left', { count: days })
		},

		/**
		 * Whether the app takes the board look: no icon circle.
		 *
		 * @return {boolean} True in the board look.
		 * @spec openspec/specs/countdown-board-look/spec.md#requirement-the-countdown-draws-the-boards-term-card
		 */
		isBoardLook() {
			return normalizeLook(this.cnLook) === 'board'
		},

		/**
		 * How much of the term has passed, from `startField` to the date, in
		 * whole days and as a percentage (0 to 100), or null without a usable
		 * start.
		 *
		 * @return {number|null} The share passed.
		 * @spec openspec/specs/countdown-board-look/spec.md#requirement-the-countdown-draws-the-boards-term-card
		 */
		progress() {
			const field = this.content?.startField
			if (!field || !this.record || !this.targetDate || this.isSettled) {
				return null
			}
			const raw = getByPath(this.record, field)
			const start = raw === null || raw === undefined || raw === '' ? null : new Date(raw)
			if (!start || Number.isNaN(start.getTime())) {
				return null
			}
			const startOfDay = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
			const span = startOfDay(this.targetDate) - startOfDay(start)
			if (span <= 0) {
				return null
			}
			return Math.min(100, Math.max(0, ((startOfDay(new Date()) - startOfDay(start)) / span) * 100))
		},

		/**
		 * The `facts` rows under the caption (`[{ label, field }]`), with
		 * their values read off the record; a row without a value is left out.
		 *
		 * @return {Array<{label: string, value: string}>} The rows.
		 * @spec openspec/specs/countdown-board-look/spec.md#requirement-the-countdown-draws-the-boards-term-card
		 */
		facts() {
			const rows = Array.isArray(this.content?.facts) ? this.content.facts : []
			const record = this.record || {}
			return rows
				.filter((row) => row && typeof row.label === 'string' && (typeof row.field === 'string' || row.text !== undefined || Array.isArray(row.cases)))
				.filter((row) => !row.visibleWhen || evaluateVisibleWhenLocal(row.visibleWhen, record))
				.map((row) => ({ label: this.translate(row.label), value: this.factValue(row, record) }))
				.filter((row) => row.value !== '')
		},

		/**
		 * Whether the record says its term has been extended (`extendedField`).
		 *
		 * @return {boolean} True for an extended term.
		 * @spec openspec/specs/countdown-term-states/spec.md#requirement-a-term-card-reads-per-state
		 */
		isExtended() {
			const field = this.content?.extendedField
			return Boolean(field && this.record && getByPath(this.record, field))
		},

		/**
		 * The state of the term: `overdue`, `danger`, `warning`, `extended` or
		 * `onTrack`; null while the date is unset or the record is settled.
		 *
		 * @return {string|null} The state.
		 * @spec openspec/specs/countdown-term-states/spec.md#requirement-a-term-card-reads-per-state
		 */
		termState() {
			if (this.daysRemaining === null || this.isSettled) {
				return null
			}
			if (this.daysRemaining < 0) {
				return 'overdue'
			}
			if (this.variant === 'error') {
				return 'danger'
			}
			if (this.variant === 'warning') {
				return 'warning'
			}
			return this.isExtended ? 'extended' : 'onTrack'
		},

		/**
		 * Every state that holds now: `settled` once the record is done, else the
		 * term state, plus `extended` while a
		 * threshold or the date outranks it.
		 *
		 * @return {string[]} The states.
		 * @spec openspec/specs/countdown-term-states/spec.md#requirement-an-action-can-be-greyed-out-per-state
		 */
		activeStates() {
			if (this.isSettled) {
				return ['settled']
			}
			if (this.termState === null) {
				return []
			}
			return this.isExtended && this.termState !== 'extended' ? [this.termState, 'extended'] : [this.termState]
		},

		/**
		 * The `states` entry of the current state, or an empty object.
		 *
		 * @return {{headline?: string, caption?: string, notice?: object}} The entry.
		 * @spec openspec/specs/countdown-term-states/spec.md#requirement-a-term-card-reads-per-state
		 */
		stateConfig() {
			const states = this.content?.states
			const entry = this.termState && states && typeof states === 'object' ? states[this.termState] : null
			return entry && typeof entry === 'object' ? entry : {}
		},

		/**
		 * The notice of the current state, its texts filled in, or null.
		 *
		 * @return {{lead: string, text: string, type: string}|null} The notice.
		 * @spec openspec/specs/countdown-term-states/spec.md#requirement-a-term-card-reads-per-state
		 */
		stateNotice() {
			const notice = this.stateConfig.notice
			if (!notice || typeof notice !== 'object' || (!notice.lead && !notice.text)) {
				return null
			}
			const type = NOTICE_TYPES.includes(notice.type) ? notice.type : DEFAULT_NOTICE_TYPES[this.termState]
			return {
				lead: notice.lead ? this.fillStateText(notice.lead) : '',
				text: notice.text ? this.fillStateText(notice.text) : '',
				type,
			}
		},

		/**
		 * The buttons under the card: `content.actions`, or `content.action`
		 * alone, each greyed out while a state its `disabledIn` names holds and
		 * left out while one its `hiddenIn` names holds (`settled` once the
		 * record is done), or while its `visibleWhen` (a condition over the
		 * record, as on `facts`) does not hold.
		 *
		 * @return {Array<{index: number, label: string, primary: boolean, disabled: boolean, action: object}>} The buttons.
		 * @spec openspec/specs/countdown-term-states/spec.md#requirement-an-action-can-be-greyed-out-per-state
		 */
		actionButtons() {
			const list = Array.isArray(this.content?.actions) ? this.content.actions : [this.content?.action]
			const record = this.record || {}
			return list
				.map((action, index) => ({ action, index }))
				.filter(({ action }) => action && typeof action === 'object' && typeof action.label === 'string' && action.label !== '')
				.filter(({ action }) => !(Array.isArray(action.hiddenIn) && action.hiddenIn.some((state) => this.activeStates.includes(state))))
				.filter(({ action }) => !action.visibleWhen || evaluateVisibleWhenLocal(action.visibleWhen, record))
				.map(({ action, index }) => ({
					index,
					label: this.translate(action.label),
					primary: action.variant === 'primary',
					disabled: Array.isArray(action.disabledIn) && action.disabledIn.some((state) => this.activeStates.includes(state)),
					action,
				}))
		},

		/** @return {string} The accessible name of the progress bar. */
		progressLabel() {
			return t('nextcloud-vue', 'Time passed')
		},

		/**
		 * The absolute date under the headline, so the tile answers "how long"
		 * and "when" at once.
		 *
		 * @return {string} The formatted date, or ''.
		 */
		subLabel() {
			if (!this.targetDate && typeof this.content?.emptyCaption === 'string' && this.content.emptyCaption !== '') {
				const raw = this.content.emptyDateField && this.record ? getByPath(this.record, this.content.emptyDateField) : null
				const when = raw ? new Date(raw) : null
				const date = when && !Number.isNaN(when.getTime()) ? when.toLocaleDateString(userLocale(), { day: 'numeric', month: 'long', year: 'numeric' }) : ''
				return this.translate(this.content.emptyCaption).replace(/\{date\}/g, date)
			}
			if (!this.targetDate || this.content?.showDate === false) {
				return ''
			}
			if (this.stateConfig.caption) {
				return this.fillStateText(this.stateConfig.caption)
			}
			const date = this.targetDate.toLocaleDateString(userLocale(), { day: 'numeric', month: 'long', year: 'numeric' })
			const caption = this.content?.caption
			if (typeof caption === 'string' && caption !== '') {
				return this.translate(caption).replace(/\{date\}/g, date).replace(/\{count\}/g, String(this.daysRemaining ?? ''))
			}
			return date
		},

		/**
		 * The threshold band this date falls in.
		 *
		 * @return {string} One of default / success / warning / error.
		 * @spec openspec/specs/countdown-settled-record/spec.md#requirement-a-settled-record-never-reads-as-overdue
		 */
		variant() {
			const days = this.daysRemaining
			if (days === null || this.isSettled) {
				return 'default'
			}
			if (days < 0) {
				return 'error'
			}
			const thresholds = this.content?.thresholds || {}
			if (Number.isFinite(thresholds.danger) && days <= thresholds.danger) {
				return 'error'
			}
			if (Number.isFinite(thresholds.warn) && days <= thresholds.warn) {
				return 'warning'
			}
			return 'default'
		},

		/** @return {string} The value colour for the current band. */
		valueColor() {
			if (this.isBoardLook && this.variant === 'default') {
				return 'var(--color-main-text)'
			}
			return VARIANT_COLORS[this.variant] || VARIANT_COLORS.default
		},

		/** @return {string} The tile label. */
		resolvedLabel() {
			return this.content?.label || ''
		},

		/** @return {string} The MDI icon name. */
		resolvedIcon() {
			return this.content?.icon || 'ClockOutline'
		},

		/** @return {object} Inline style for the icon circle. */
		iconCircleStyle() {
			return { color: this.valueColor }
		},
	},

	methods: {
		/**
		 * One facts row's value: the text of its first case that holds, else its
		 * own `text` template(s), else the property `field` names.
		 *
		 * @param {object} row The row config.
		 * @param {object} record The bound record.
		 * @return {string} The value, '' when nothing fills.
		 * @spec openspec/specs/countdown-facts-templates/spec.md#requirement-a-term-card-row-can-write-a-sentence-from-the-record
		 */
		factValue(row, record) {
			const found = Array.isArray(row.cases)
				? row.cases.find((entry) => entry && typeof entry === 'object' && entry.when && evaluateVisibleWhenLocal(entry.when, record))
				: null
			const text = found ? found.text : row.text
			if (typeof text === 'string' || Array.isArray(text)) {
				const context = { formatters: this.cnFormatters || BUILT_IN_FORMATTERS }
				return firstFilled(text, record, (key) => this.translate(key), new Date(), context)
			}
			if (typeof row.field !== 'string') {
				return ''
			}
			const value = getByPath(record, row.field)
			return value === null || value === undefined ? '' : this.translate(String(value))
		},

		/**
		 * The host's translate, or the text unchanged.
		 *
		 * @param {string} text The text.
		 * @return {string} The translation.
		 */
		translate(text) {
			return typeof this.cnTranslate === 'function' ? this.cnTranslate(text) : text
		},

		/**
		 * A state text through the host's translate, with `{date}` the long
		 * date and `{count}` the days left, or the days past once overdue.
		 *
		 * @param {string} text The text.
		 * @return {string} The filled text.
		 * @spec openspec/specs/countdown-term-states/spec.md#requirement-a-term-card-reads-per-state
		 */
		fillStateText(text) {
			const date = this.targetDate ? this.targetDate.toLocaleDateString(userLocale(), { day: 'numeric', month: 'long', year: 'numeric' }) : ''
			const count = this.daysRemaining === null ? '' : String(Math.abs(this.daysRemaining))
			return this.translate(text).replace(/\{date\}/g, date).replace(/\{count\}/g, count)
		},

		/**
		 * Dispatch a manifest action with the record's tokens resolved, through
		 * the page's dispatcher when there is one. A greyed-out action does nothing.
		 *
		 * @param {object} [action] The action; `content.action` when left out.
		 * @return {unknown}
		 * @spec openspec/specs/countdown-term-states/spec.md#requirement-an-action-can-be-greyed-out-per-state
		 */
		runAction(action = this.content?.action) {
			if (!action || typeof action !== 'object') {
				return undefined
			}
			const ctx = resolveObjectTokenContext(this.cnObjectContextInjected, this.cnDetailObjectContextInjected) || {}
			const tokenCtx = { ...ctx, object: this.record || ctx.object || null, objectId: this.record?.id ?? ctx.objectId ?? null }
			const { disabledIn, hiddenIn, visibleWhen, ...declared } = action
			const holds = (states) => Array.isArray(states) && states.some((state) => this.activeStates.includes(state))
			if (holds(disabledIn) || holds(hiddenIn) || (visibleWhen && !evaluateVisibleWhenLocal(visibleWhen, this.record || {}))) {
				return undefined
			}
			const resolved = resolveDeepTokens(declared, tokenCtx)
			if (typeof this.cnDispatchAction === 'function') {
				return this.cnDispatchAction(resolved)
			}
			return dispatchAction(resolved, { router: this.$router || null, tokenCtx })
		},
	},
}
</script>

<style scoped>
.cn-countdown-widget__value {
	white-space: nowrap;
}

/* The bar spans the card: the KPI body aligns its items to the start, which
   left the empty track 0px wide. */
.cn-countdown-widget__progress {
	align-self: stretch;
	background: var(--color-border);
	border-radius: 3px;
	display: block;
	height: 6px;
	margin-block-start: 10px;
	overflow: hidden;
}

.cn-countdown-widget__progress-fill {
	background: var(--color-primary-element);
	display: block;
	height: 100%;
}

.cn-countdown-widget__action {
	align-self: flex-start;
	background: var(--color-background-dark);
	border: 0;
	border-radius: var(--border-radius-pill, 17px);
	color: var(--color-main-text);
	font-weight: 600;
	margin-block-start: 10px;
	min-height: 34px;
	padding: 0 12px;
}

/* The board draws the term card's action as a 34px chip with 13px text and
   a 17px radius (DqZaak "Termijn opschorten"); Nextcloud's pill radius is
   100px and its text 15px. */
.cn-countdown-widget--board .cn-countdown-widget__action {
	border-radius: 17px;
	font-size: 13px;
}

/* The board stacks the term card 10px apart: the days, the date line, the
   bar and the action (DqZaak "Termijn": r33 live 2 / 11.9 / 5 against 10,
   card 182.7 against 188). */
.cn-countdown-widget--board .cn-kpi-card__body {
	gap: 10px;
}

.cn-countdown-widget--board .cn-countdown-widget__progress.cn-countdown-widget__progress,
.cn-countdown-widget--board .cn-countdown-widget__action.cn-countdown-widget__action {
	margin: 0;
}

.cn-countdown-widget__actions {
	align-self: stretch;
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	margin-block-start: 10px;
}

.cn-countdown-widget__actions .cn-countdown-widget__action {
	margin: 0;
}

.cn-countdown-widget__action:disabled {
	background: var(--color-background-hover);
	color: var(--color-text-maxcontrast);
	cursor: not-allowed;
}

.cn-countdown-widget__notice {
	align-self: stretch;
	margin: 10px 0 0;
}

.cn-countdown-widget--board .cn-countdown-widget__actions,
.cn-countdown-widget--board .cn-countdown-widget__notice {
	margin: 0;
}

.cn-countdown-widget__action--primary {
	background: var(--color-primary-element-light);
	color: var(--color-primary-element-light-text);
}

.cn-countdown-widget__facts {
	display: grid;
	gap: 8px 16px;
	grid-template-columns: max-content 1fr;
	margin: 10px 0 0;
}

/* Nextcloud's server.css draws every dt 130px wide, right-aligned and unwrapped, and pads dt and dd; a long label ran into its value. */
.cn-countdown-widget__facts dt {
	width: auto;
	padding: 0;
	color: var(--color-text-maxcontrast);
	text-align: start;
	white-space: normal;
}

.cn-countdown-widget__facts dd {
	margin: 0;
	padding: 0;
	overflow-wrap: break-word;
}

/* The box is the query container, so the rows read the card's width rather than the page's. A container takes no width from its content, hence the explicit one. */
.cn-countdown-widget__facts-box {
	container-type: inline-size;
	width: 100%;
}

/* In a narrow side column a long label (Ontvangstbevestiging) left its value too little room and the value was cut off at the card's edge: stack each label over its value there. */
@container (max-width: 320px) {
	.cn-countdown-widget__facts {
		grid-template-columns: minmax(0, 1fr);
		gap: 0;
	}

	.cn-countdown-widget__facts dd + dt {
		margin-top: 8px;
	}
}

.cn-countdown-widget__action:not(:disabled):hover,
.cn-countdown-widget__action:focus-visible {
	background: var(--color-background-hover);
}

.cn-countdown-widget__sub {
	color: var(--color-text-maxcontrast);
	font-size: 0.85em;
}
</style>
