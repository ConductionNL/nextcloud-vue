<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-calendar-widget">
		<!-- `content.showTitle: false` and `content.showViewModes: false` drop
		     the sub-heading and the Month / Week / Agenda buttons, for an agenda
		     placement whose card already names it; without both the header
		     row goes. -->
		<header v-if="showsTitle || showsViewModes" class="cn-calendar-widget__header">
			<span v-if="showsTitle" class="cn-calendar-widget__title">{{ t('nextcloud-vue', 'Calendar') }}</span>
			<div v-if="showsViewModes" class="cn-calendar-widget__modes">
				<button
					v-for="mode in viewModes"
					:key="mode"
					type="button"
					class="cn-calendar-widget__mode-btn"
					:class="{ 'is-active': activeMode === mode }"
					@click="setMode(mode)">
					{{ modeLabel(mode) }}
				</button>
			</div>
		</header>

		<div class="cn-calendar-widget__body">
			<div v-if="loading && !slow" class="cn-calendar-widget__state">
				{{ t('nextcloud-vue', 'Loading calendars…') }}
			</div>

			<div v-else-if="loading" class="cn-calendar-widget__state" role="status">
				<p>{{ t('nextcloud-vue', 'The calendars are taking too long to load.') }}</p>
				<button type="button" class="cn-calendar-widget__retry" @click="fetchEvents">
					{{ t('nextcloud-vue', 'Retry') }}
				</button>
			</div>

			<div v-else-if="error" class="cn-calendar-widget__state cn-calendar-widget__state--error">
				<p>{{ t('nextcloud-vue', 'Failed to load events') }}</p>
				<button type="button" class="cn-calendar-widget__retry" @click="fetchEvents">
					{{ t('nextcloud-vue', 'Retry') }}
				</button>
			</div>

			<div v-else-if="!hasSource" class="cn-calendar-widget__state">
				{{ t('nextcloud-vue', 'No calendar available') }}
			</div>

			<div v-else-if="hasNoCalendarChosen" class="cn-calendar-widget__state">
				{{ t('nextcloud-vue', 'No calendar is selected yet. Choose one in this widget’s settings.') }}
			</div>

			<template v-else>
				<!-- A source that failed is named, not hidden: small above the
				     events, prominent when nothing could be shown at all. -->
				<div
					v-if="failures.length > 0"
					class="cn-calendar-widget__notice"
					:class="{ 'cn-calendar-widget__notice--prominent': events.length === 0 }"
					:role="events.length === 0 ? 'alert' : 'status'">
					<button
						type="button"
						class="cn-calendar-widget__notice-toggle"
						:aria-expanded="showFailures ? 'true' : 'false'"
						@click="showFailures = !showFailures">
						{{ failureSummary }}
					</button>
					<ul v-if="showFailures" class="cn-calendar-widget__notice-list">
						<li v-for="(failure, index) in failures" :key="index">
							{{ failureLabel(failure) }}
						</li>
					</ul>
				</div>

				<div v-if="events.length === 0 && activeMode === 'agenda'" class="cn-calendar-widget__state">
					{{ emptyMessage }}
				</div>

				<!-- Month view: 7-column grid padded to whole weeks. -->
				<div v-else-if="activeMode === 'month'" class="cn-calendar-widget__month">
					<div
						v-for="(weekday, idx) in weekdayHeaders"
						:key="'wh-' + idx"
						class="cn-calendar-widget__month-header">
						{{ weekday }}
					</div>
					<div
						v-for="day in monthGrid"
						:key="day.iso"
						class="cn-calendar-widget__month-cell"
						:class="{ 'is-today': day.isToday, 'is-other-month': day.isOtherMonth }">
						<span class="cn-calendar-widget__month-day">{{ day.dayNum }}</span>
						<ul v-if="day.events.length" class="cn-calendar-widget__month-events">
							<li
								v-for="event in day.events.slice(0, 3)"
								:key="event.uid + '-' + event.start"
								class="cn-calendar-widget__month-event"
								:title="event.title"
								:style="eventStyle(event)">
								{{ event.title }}
							</li>
							<li
								v-if="day.events.length > 3"
								class="cn-calendar-widget__month-overflow">
								+{{ day.events.length - 3 }}
							</li>
						</ul>
					</div>
				</div>

				<!-- Week view: 7 day columns. -->
				<div v-else-if="activeMode === 'week'" class="cn-calendar-widget__week">
					<div
						v-for="day in weekDays"
						:key="day.iso"
						class="cn-calendar-widget__week-col"
						:class="{ 'is-today': day.isToday }">
						<header class="cn-calendar-widget__week-day">
							<span class="cn-calendar-widget__week-name">{{ day.weekday }}</span>
							<span class="cn-calendar-widget__week-num">{{ day.dayNum }}</span>
						</header>
						<ul v-if="day.events.length" class="cn-calendar-widget__week-events">
							<li
								v-for="event in day.events"
								:key="event.uid + '-' + event.start"
								class="cn-calendar-widget__week-event"
								:style="eventStyle(event)">
								<span class="cn-calendar-widget__week-time">{{ formatTime(event) }}</span>
								<span class="cn-calendar-widget__week-title">{{ event.title }}</span>
							</li>
						</ul>
						<p v-else class="cn-calendar-widget__week-empty">
							—
						</p>
					</div>
				</div>

				<!-- Agenda as a list (`content.agendaLayout: 'list'`): each
				     event's time beside its title and place, ruled apart, with a
				     day heading only when the list spans more than one day
				     (LpVandaag "Agenda vandaag", LpWerkplek "Agenda"). -->
				<ul
					v-else-if="listLayout"
					class="cn-calendar-widget__list"
					:class="{ 'cn-calendar-widget__list--stacked': stackedLayout, 'cn-calendar-widget__list--start': startTimeLayout, 'cn-calendar-widget__list--marked': markedLayout }"
					data-testid="cn-calendar-widget-list">
					<template v-for="group in agendaGroups" :key="group.iso">
						<li v-if="agendaGroups.length > 1 && !startTimeLayout && !markedLayout" class="cn-calendar-widget__agenda-header">
							{{ group.label }}
						</li>
						<li
							v-for="event in group.events"
							:key="event.uid + '-' + event.start"
							class="cn-calendar-widget__list-row"
							:class="{ 'cn-calendar-widget__list-row--join': showsJoin(event) }">
							<span
								v-if="markedLayout"
								class="cn-calendar-widget__list-mark"
								:style="markStyle(event)"
								aria-hidden="true" />
							<span v-else class="cn-calendar-widget__list-time">{{ startTimeLayout ? formatStart(event) : formatTimeRange(event, ' - ') }}</span>
							<span class="cn-calendar-widget__list-text">
								<span class="cn-calendar-widget__list-title">{{ markedLayout ? formatStart(event) + ' ' + event.title : event.title }}</span>
								<span v-if="event.location" class="cn-calendar-widget__list-place">{{ event.location }}</span>
							</span>
							<a
								v-if="showsJoin(event)"
								class="cn-calendar-widget__list-join"
								:class="{ 'cn-calendar-widget__list-join--upcoming': joinIsUpcoming(event) }"
								:href="joinUrl(event)"
								target="_blank"
								rel="noopener noreferrer"
								:aria-label="joinAriaLabel(event)">
								{{ joinLabel }}
							</a>
						</li>
					</template>
				</ul>

				<!-- Agenda view: chronological list grouped by day. -->
				<ul v-else class="cn-calendar-widget__agenda">
					<template v-for="group in agendaGroups" :key="group.iso">
						<li class="cn-calendar-widget__agenda-header">
							{{ group.label }}
						</li>
						<li
							v-for="event in group.events"
							:key="event.uid + '-' + event.start"
							class="cn-calendar-widget__agenda-row"
							:style="eventStyle(event)">
							<span class="cn-calendar-widget__agenda-time">{{ formatTimeRange(event) }}</span>
							<span class="cn-calendar-widget__agenda-title">{{ event.title }}</span>
							<span v-if="event.calendarName" class="cn-calendar-widget__agenda-cal">{{ event.calendarName }}</span>
						</li>
					</template>
				</ul>
			</template>
		</div>
	</div>
</template>

<script>
import { translatePlural as n, translate as t } from '@nextcloud/l10n'
import { widgetLoaded } from '../../mixins/widgetLoaded.js'
import { translateUnescaped } from '../../utils/translateUnescaped.js'
import { userLocale } from '../../utils/userLocale.js'

const VIEW_MODES = ['month', 'week', 'agenda']
const DEFAULT_DAYS_AHEAD = 14
// After this long a pending load says it is taking too long and offers Retry.
const SLOW_AFTER_MS = 30000

/**
 * CnCalendarWidget — renders aggregated upcoming events as a chronological,
 * per-day grouped agenda.
 *
 * Data origin (decoupling seam): events are read through a consumer-supplied
 * `dataSource` prop OR the `cnCalendarSource` injection — an object exposing
 * `fetchEvents({ from, to }) => Promise<{ events, failures }>`. The canonical
 * backing is the Nextcloud Calendar app (internal calendars + external ICS
 * feeds) surfaced by the consuming app; this renderer never imports a
 * sibling-app module path nor assumes a backend route. When neither prop nor
 * injection is supplied the widget shows an empty agenda ("No calendar
 * available") and performs no request; an empty result simply renders the
 * "no events" empty state.
 *
 * No event field is ever rendered via `v-html` — all values flow through Vue
 * interpolation, so a malicious ICS feed cannot inject markup.
 *
 * @spec openspec/specs/cn-widget-library/spec.md
 */
export default {
	name: 'CnCalendarWidget',

	mixins: [widgetLoaded],

	inject: {
		cnCalendarSource: {
			default: null,
		},
	},

	props: {
		/**
		 * Persisted widget content `{viewMode, daysAhead, colorByCalendar,
		 * showTitle, showViewModes}`. `showTitle: false` drops the "Calendar"
		 * sub-heading and `showViewModes: false` the Month / Week / Agenda
		 * buttons (both shown by default).
		 *
		 * @type {object}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Consumer-supplied data source overriding the `cnCalendarSource`
		 * injection. Must expose `fetchEvents({from, to}) => Promise<{events,
		 * failures}>`. When `null` the injection (then the empty state) is used.
		 *
		 * @type {object|null}
		 */
		dataSource: {
			type: Object,
			default: null,
		},

		/**
		 * The dashboard placement the widget draws, `{ id }`. A host's
		 * `cn-calendar-widget:today` window event that names this placement
		 * (`detail.placementId`) brings the widget back to today, as a card
		 * menu's "Today" action asks. Null: the widget hears no such event.
		 *
		 * @type {object|null}
		 */
		placement: {
			type: Object,
			default: null,
		},
	},

	data() {
		const initialMode = VIEW_MODES.includes(this.content && this.content.viewMode)
			? this.content.viewMode
			: 'agenda'
		return {
			activeMode: initialMode,
			events: [],
			failures: [],
			loading: false,
			slow: false,
			showFailures: false,
			error: null,
			today: new Date(),
		}
	},

	computed: {
		/**
		 * `content.joinAction` (`{ field, label }`): the event field that holds
		 * the call address and the pill's label; null when not set.
		 *
		 * @return {object|null} the join action.
		 */
		joinAction() {
			const action = this.content && this.content.joinAction
			return action && typeof action === 'object' ? action : null
		},

		/**
		 * The Join pill's label: `content.joinAction.label`, else Join.
		 *
		 * @return {string} the label.
		 */
		joinLabel() {
			return (this.joinAction && this.joinAction.label) || t('nextcloud-vue', 'Join')
		},

		/**
		 * Whether the "Calendar" sub-heading renders (`content.showTitle`).
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps-3/spec.md#requirement-an-agenda-placement-can-drop-the-calendar-chrome
		 * @return {boolean}
		 */
		showsTitle() {
			return !(this.content && this.content.showTitle === false)
		},

		/**
		 * Whether the Month / Week / Agenda buttons render
		 * (`content.showViewModes`).
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps-3/spec.md#requirement-an-agenda-placement-can-drop-the-calendar-chrome
		 * @return {boolean}
		 */
		showsViewModes() {
			return !(this.content && this.content.showViewModes === false)
		},

		/**
		 * Whether the agenda draws as a ruled list of time, title and place
		 * (`content.agendaLayout: 'list'`) instead of day-grouped bars.
		 *
		 * @return {boolean} true for the list layout.
		 */
		listLayout() {
			return Boolean(this.content && ['list', 'stacked', 'start', 'marked'].includes(this.content.agendaLayout))
		},

		/**
		 * Whether the list puts each event's time above its title
		 * (`content.agendaLayout: 'stacked'`), for a narrow card (LpWerkplek
		 * "Agenda").
		 *
		 * @return {boolean} true for the stacked list.
		 */
		stackedLayout() {
			return Boolean(this.content && this.content.agendaLayout === 'stacked')
		},

		/**
		 * Whether the list shows only each event's start time, in a narrow
		 * column beside a bold title (`content.agendaLayout: 'start'`), as
		 * the LpDemo boards draw a day plan.
		 *
		 * @return {boolean} true for the start-time list.
		 */
		startTimeLayout() {
			return Boolean(this.content && this.content.agendaLayout === 'start')
		},

		/**
		 * Whether the list opens each title with its start time and marks the
		 * row with a bar in the event's colour (`content.agendaLayout:
		 * 'marked'`), as a list of row-marked work items reads beside it.
		 *
		 * @return {boolean} true for the marked list.
		 */
		markedLayout() {
			return Boolean(this.content && this.content.agendaLayout === 'marked')
		},

		/**
		 * The available view modes.
		 *
		 * @return {string[]} the mode keys.
		 */
		viewModes() {
			return VIEW_MODES
		},

		/**
		 * The active data source (prop wins over injection).
		 *
		 * @return {object|null} the resolved source, or `null`.
		 */
		source() {
			const candidate = this.dataSource || this.cnCalendarSource
			return candidate && typeof candidate.fetchEvents === 'function' ? candidate : null
		},

		/**
		 * Whether a usable calendar source is configured.
		 *
		 * @return {boolean} true when a source exists.
		 */
		hasSource() {
			return this.source !== null
		},

		/**
		 * The validated look-ahead window in days; 0 is today alone.
		 *
		 * @return {number} the days-ahead value.
		 */
		daysAhead() {
			const value = parseInt((this.content && this.content.daysAhead) ?? DEFAULT_DAYS_AHEAD, 10)
			// 0 is today alone (LpVandaag "Agenda vandaag").
			return Number.isFinite(value) && value >= 0 ? value : DEFAULT_DAYS_AHEAD
		},

		/**
		 * Whether events are tinted by their calendar colour.
		 *
		 * @return {boolean} the colorByCalendar flag.
		 */
		colorByCalendar() {
			return !(this.content && this.content.colorByCalendar === false)
		},

		/**
		 * Whether the widget is configured with no calendar at all.
		 *
		 * The host fetches events for the calendars named in
		 * `content.internalCalendars` / `content.externalIcsUrls`, and it
		 * skips the fetch entirely when both are empty: LaunchPad's
		 * `CalendarWidgetService::getEvents()` guards each branch with
		 * `!== []`, so an unconfigured widget returns zero events AND zero
		 * failures. That is indistinguishable from a genuinely empty week.
		 *
		 * It is not a rare state. The registry's own `defaultContent` for
		 * this widget type is `internalCalendars: []`, so EVERY freshly added
		 * Calendar widget starts here and says "No events in the next 14
		 * days" forever, which is a false statement about the user's diary
		 * rather than a prompt to finish configuring it.
		 *
		 * Only claims the state when both lists are present and empty. A host
		 * that drives the widget through `dataSource` alone, with no content
		 * blob, keeps the ordinary empty message.
		 *
		 * @return {boolean} true when no calendar has been chosen.
		 */
		hasNoCalendarChosen() {
			const c = this.content
			if (!c) {
				return false
			}
			const internal = c.internalCalendars
			const external = c.externalIcsUrls
			if (!Array.isArray(internal) && !Array.isArray(external)) {
				return false
			}
			return (internal || []).length === 0 && (external || []).length === 0
		},

		/**
		 * The empty-agenda message.
		 *
		 * @return {string} the empty message.
		 * @spec openspec/specs/calendar-widget/spec.md
		 */
		emptyMessage() {
			if (this.daysAhead === 0) {
				return t('nextcloud-vue', 'No events today')
			}
			// One day ahead is today and tomorrow (computeRange); "the next 1 days" read wrong.
			if (this.daysAhead === 1) {
				return t('nextcloud-vue', 'No events today or tomorrow')
			}
			return t('nextcloud-vue', 'No events in the next {n} days').replace('{n}', String(this.daysAhead))
		},

		/**
		 * The failure notice's summary: how many sources could not be read.
		 *
		 * @return {string} the summary.
		 */
		failureSummary() {
			const count = this.failures.length
			return n('nextcloud-vue', '{count} calendar source unavailable', '{count} calendar sources unavailable', count, { count })
		},

		/**
		 * Localised short weekday names (Sun-first).
		 *
		 * @return {string[]} the weekday labels.
		 */
		weekdayHeaders() {
			return [
				t('nextcloud-vue', 'Sun'),
				t('nextcloud-vue', 'Mon'),
				t('nextcloud-vue', 'Tue'),
				t('nextcloud-vue', 'Wed'),
				t('nextcloud-vue', 'Thu'),
				t('nextcloud-vue', 'Fri'),
				t('nextcloud-vue', 'Sat'),
			]
		},

		/**
		 * The first/last day of the current month (month-view window).
		 *
		 * @return {{from: Date, to: Date}} the month window.
		 */
		monthRange() {
			const today = this.today
			const first = new Date(today.getFullYear(), today.getMonth(), 1)
			const last = new Date(today.getFullYear(), today.getMonth() + 1, 0)
			return { from: first, to: last }
		},

		/**
		 * The Sun–Sat window containing today (week-view window).
		 *
		 * @return {{from: Date, to: Date}} the week window.
		 */
		weekRange() {
			const today = this.today
			const start = new Date(today)
			start.setDate(today.getDate() - today.getDay())
			start.setHours(0, 0, 0, 0)
			const end = new Date(start)
			end.setDate(start.getDate() + 6)
			end.setHours(23, 59, 59, 999)
			return { from: start, to: end }
		},

		/**
		 * Events bucketed by `YYYY-MM-DD` for grid lookup.
		 *
		 * @return {Record<string, object[]>} iso-date → events.
		 */
		eventsByDay() {
			const buckets = {}
			for (const event of this.events) {
				const iso = this.toIsoDate(this.parseDate(event.start))
				if (!buckets[iso]) {
					buckets[iso] = []
				}
				buckets[iso].push(event)
			}
			return buckets
		},

		/**
		 * The 7-column month grid (leading/trailing days padded to whole weeks).
		 *
		 * @return {Array<object>} grid cells with day metadata + events.
		 */
		monthGrid() {
			const { from, to } = this.monthRange
			const cells = []
			const gridStart = new Date(from)
			gridStart.setDate(from.getDate() - from.getDay())
			const totalDays = Math.ceil((to.getDate() + from.getDay()) / 7) * 7
			for (let i = 0; i < totalDays; i++) {
				const cellDate = new Date(gridStart)
				cellDate.setDate(gridStart.getDate() + i)
				const iso = this.toIsoDate(cellDate)
				cells.push({
					iso,
					dayNum: cellDate.getDate(),
					isToday: this.toIsoDate(this.today) === iso,
					isOtherMonth: cellDate.getMonth() !== from.getMonth(),
					events: this.eventsByDay[iso] || [],
				})
			}
			return cells
		},

		/**
		 * The 7 day-columns for the week view.
		 *
		 * @return {Array<object>} day columns with metadata + events.
		 */
		weekDays() {
			const { from } = this.weekRange
			const out = []
			for (let i = 0; i < 7; i++) {
				const day = new Date(from)
				day.setDate(from.getDate() + i)
				const iso = this.toIsoDate(day)
				out.push({
					iso,
					weekday: this.weekdayHeaders[day.getDay()],
					dayNum: day.getDate(),
					isToday: this.toIsoDate(this.today) === iso,
					events: this.eventsByDay[iso] || [],
				})
			}
			return out
		},

		/**
		 * Events grouped into per-day buckets in chronological order.
		 *
		 * @return {Array<{iso: string, label: string, events: object[]}>} the groups.
		 */
		agendaGroups() {
			const groups = []
			const seen = {}
			for (const event of this.events) {
				const date = this.parseDate(event.start)
				const iso = this.toIsoDate(date)
				if (!seen[iso]) {
					seen[iso] = { iso, label: this.formatDayHeader(date), events: [] }
					groups.push(seen[iso])
				}
				seen[iso].events.push(event)
			}
			return groups
		},
	},

	watch: {
		content: {
			deep: true,
			handler() {
				this.fetchEvents()
			},
		},

		// Month/week/agenda use different fetch windows — refetch on switch.
		activeMode() {
			this.fetchEvents()
		},
	},

	mounted() {
		this.fetchEvents()
		this.onHostToday = (event) => {
			const id = event?.detail?.placementId
			if (id !== undefined && id !== null && this.placement && String(id) === String(this.placement.id)) {
				this.goToToday()
			}
		}
		window.addEventListener('cn-calendar-widget:today', this.onHostToday)
	},

	beforeUnmount() {
		clearTimeout(this.slowTimer)
		window.removeEventListener('cn-calendar-widget:today', this.onHostToday)
	},

	methods: {
		t,

		/**
		 * Back to today: the window and the highlighted day follow the
		 * current date again (a board left open overnight) and the events
		 * are fetched for it.
		 *
		 * @return {void}
		 */
		goToToday() {
			this.today = new Date()
			this.fetchEvents()
		},

		/**
		 * Switch the active view mode.
		 *
		 * @param {string} mode the mode to activate.
		 * @return {void}
		 */
		setMode(mode) {
			if (VIEW_MODES.includes(mode)) {
				this.activeMode = mode
			}
		},

		/**
		 * The label for a view mode.
		 *
		 * @param {string} mode the mode key.
		 * @return {string} the localised label.
		 */
		modeLabel(mode) {
			if (mode === 'month') {
				return t('nextcloud-vue', 'Month')
			}
			if (mode === 'week') {
				return t('nextcloud-vue', 'Week')
			}
			return t('nextcloud-vue', 'Agenda')
		},

		/**
		 * Compute the fetch window for the active view: the whole month in
		 * month view, the Sun–Sat week in week view, else the daysAhead
		 * look-ahead (agenda).
		 *
		 * @return {{from: Date, to: Date}} the window.
		 */
		computeRange() {
			if (this.activeMode === 'month') {
				const { from, to } = this.monthRange
				const start = new Date(from)
				start.setHours(0, 0, 0, 0)
				const end = new Date(to)
				end.setHours(23, 59, 59, 999)
				return { from: start, to: end }
			}
			if (this.activeMode === 'week') {
				return this.weekRange
			}
			const from = new Date(this.today)
			from.setHours(0, 0, 0, 0)
			const to = new Date(from)
			to.setDate(from.getDate() + this.daysAhead)
			to.setHours(23, 59, 59, 999)
			return { from, to }
		},

		/**
		 * Load events from the configured source. A missing source or a fetch
		 * failure degrades to the empty / error state without throwing.
		 *
		 * @return {Promise<void>}
		 */
		async fetchEvents() {
			if (!this.source) {
				this.events = []
				this.failures = []
				return
			}
			const { from, to } = this.computeRange()
			// Only the latest request may settle the widget: a Retry after a
			// slow load must not be overwritten by the request it replaced.
			const request = (this.requestId || 0) + 1
			this.requestId = request
			this.loading = true
			this.slow = false
			this.error = null
			clearTimeout(this.slowTimer)
			this.slowTimer = setTimeout(() => {
				if (this.requestId === request && this.loading) {
					this.slow = true
					// The slow notice and its Retry are what the viewer must
					// see now, so the first load counts as settled: the host
					// swaps its placeholder for this content instead of
					// covering the notice (widget-placeholder-shape D7).
					this.cnMarkLoaded()
				}
			}, SLOW_AFTER_MS)
			try {
				const payload = await this.source.fetchEvents({
					from: from.toISOString(),
					to: to.toISOString(),
				}) || {}
				if (this.requestId !== request) {
					return
				}
				this.events = Array.isArray(payload.events) ? payload.events : []
				this.failures = Array.isArray(payload.failures) ? payload.failures : []
			} catch (err) {
				if (this.requestId !== request) {
					return
				}
				this.error = err
				this.events = []
				this.failures = []
			} finally {
				if (this.requestId === request) {
					clearTimeout(this.slowTimer)
					this.loading = false
					this.slow = false
				}
			}
		},

		/**
		 * Parse a date value, falling back to now on invalid input.
		 *
		 * @param {string|number|Date} value the value to parse.
		 * @return {Date} the parsed date.
		 */
		parseDate(value) {
			if (!value) {
				return new Date()
			}
			const d = new Date(value)
			return Number.isNaN(d.getTime()) ? new Date() : d
		},

		/**
		 * Format a date as `YYYY-MM-DD`.
		 *
		 * @param {Date} date the date.
		 * @return {string} the ISO date string.
		 */
		toIsoDate(date) {
			const yyyy = date.getFullYear()
			const mm = String(date.getMonth() + 1).padStart(2, '0')
			const dd = String(date.getDate()).padStart(2, '0')
			return `${yyyy}-${mm}-${dd}`
		},

		/**
		 * Whether a list row ends with Join: the event carries an http(s)
		 * address and the row is not the stacked layout, which has no column
		 * for it.
		 *
		 * @param {object} event the event.
		 * @return {boolean} true when the row draws Join.
		 */
		showsJoin(event) {
			const url = this.joinUrl(event)
			if (this.stackedLayout || typeof url !== 'string' || !/^https?:\/\//i.test(url)) {
				return false
			}
			return !this.joinAction || !this.joinHasEnded(event)
		},

		/**
		 * Join's accessible name: the pill's label and the event's title.
		 *
		 * @param {object} event the event.
		 * @return {string} the name.
		 */
		joinAriaLabel(event) {
			if (this.joinAction && this.joinAction.label) {
				return this.joinAction.label + ' ' + event.title
			}
			return translateUnescaped('nextcloud-vue', 'Join {title}', { title: event.title })
		},

		/**
		 * The address Join links to: the `content.joinAction.field` of the
		 * event, else its `url`.
		 *
		 * @param {object} event the event.
		 * @return {string|null|undefined} the address, as the event carries it.
		 */
		joinUrl(event) {
			const field = this.joinAction && this.joinAction.field
			return field ? event[field] : event.url
		},

		/**
		 * Whether a `joinAction` event has ended (its end, else its start, is past).
		 *
		 * @param {object} event the event.
		 * @return {boolean} true after the event.
		 */
		joinHasEnded(event) {
			const end = this.parseDate(event.end || event.start)
			return end.getTime() <= Date.now()
		},

		/**
		 * Whether a `joinAction` event has not started yet: its Join is outlined.
		 *
		 * @param {object} event the event.
		 * @return {boolean} true before the start.
		 */
		joinIsUpcoming(event) {
			return Boolean(this.joinAction) && this.parseDate(event.start).getTime() > Date.now()
		},

		/**
		 * The start-time list's time: the start today, the weekday and the
		 * start on a later day (`wo 10:00`), as the LpDemo boards draw a week
		 * without day headings.
		 *
		 * @param {object} event the event.
		 * @return {string} the time label.
		 */
		formatStart(event) {
			const date = this.parseDate(event.start)
			if (this.toIsoDate(date) === this.toIsoDate(this.today)) {
				return this.formatTime(event)
			}
			return `${this.weekdayHeaders[date.getDay()]} ${this.formatTime(event)}`
		},

		/**
		 * Format an event's start time (or "All day").
		 *
		 * @param {object} event the event.
		 * @return {string} the time label.
		 */
		formatTime(event) {
			if (event.allDay) {
				return t('nextcloud-vue', 'All day')
			}
			const start = this.parseDate(event.start)
			const hh = String(start.getHours()).padStart(2, '0')
			const mm = String(start.getMinutes()).padStart(2, '0')
			return `${hh}:${mm}`
		},

		/**
		 * Format an event's start and end time, `09:00 – 10:00` (or "All day").
		 * An event without a later end shows its start alone.
		 *
		 * @param {object} event the event.
		 * @param {string} [separator] what stands between start and end.
		 * @return {string} the time range label.
		 */
		formatTimeRange(event, separator = ' – ') {
			const start = this.formatTime(event)
			if (event.allDay || !event.end) {
				return start
			}
			const begin = this.parseDate(event.start)
			const end = new Date(event.end)
			if (Number.isNaN(end.getTime()) || end <= begin) {
				return start
			}
			const hh = String(end.getHours()).padStart(2, '0')
			const mm = String(end.getMinutes()).padStart(2, '0')
			return `${start}${separator}${hh}:${mm}`
		},

		/**
		 * The text for one failed source: the host's string, or the source and
		 * error an object names.
		 *
		 * @param {string|object} failure a failure from the source's payload.
		 * @return {string} the label.
		 */
		failureLabel(failure) {
			if (typeof failure === 'string') {
				return failure
			}
			if (!failure || typeof failure !== 'object') {
				return String(failure ?? '')
			}
			const source = failure.source || failure.url || failure.name || failure.calendar || ''
			const reason = failure.error || failure.message || ''
			return [source, reason].filter(Boolean).join(': ')
		},

		/**
		 * Format a per-day agenda group header.
		 *
		 * @param {Date} date the group date.
		 * @return {string} the header label.
		 */
		formatDayHeader(date) {
			const month = date.toLocaleString(userLocale(), { month: 'short' })
			return `${this.weekdayHeaders[date.getDay()]} ${date.getDate()} ${month}`
		},

		/**
		 * Compute the left-border colour style for an event row.
		 *
		 * @param {object} event the event.
		 * @return {object} the style object (empty when colouring is off).
		 */
		/**
		 * The bar colour of a marked-list row: the variant of the first
		 * `content.markVariantWhen` rule the event matches, else the event's
		 * calendar colour, else the row-mark colour of the theme.
		 *
		 * @param {object} event the event.
		 * @return {object} the style object.
		 */
		markStyle(event) {
			const variant = this.markVariant(event)
			if (variant) {
				return { 'background-color': `var(--cn-calendar-mark-${variant}, var(--cn-row-mark-ok, var(--color-primary-element)))` }
			}
			const color = event.color
			if (this.colorByCalendar && typeof color === 'string' && color !== '') {
				return { 'background-color': color }
			}
			return {}
		},

		/**
		 * The mark variant of an event (`content.markVariantWhen`): a list of
		 * `{ field: 'location'|'title', contains: string, variant: string }`;
		 * the first rule whose field contains the text (case-insensitive) names
		 * the variant, coloured by `--cn-calendar-mark-<variant>`.
		 *
		 * @param {object} event the event.
		 * @return {string|null} the variant, or null when no rule matches.
		 */
		markVariant(event) {
			const rules = this.content && this.content.markVariantWhen
			if (!Array.isArray(rules)) {
				return null
			}
			for (const rule of rules) {
				if (!rule || !['location', 'title'].includes(rule.field)) {
					continue
				}
				if (typeof rule.variant !== 'string' || !/^[a-z0-9-]+$/.test(rule.variant)) {
					continue
				}
				const needle = typeof rule.contains === 'string' ? rule.contains.trim().toLowerCase() : ''
				const value = typeof event[rule.field] === 'string' ? event[rule.field].toLowerCase() : ''
				if (needle !== '' && value.includes(needle)) {
					return rule.variant
				}
			}
			return null
		},

		eventStyle(event) {
			if (!this.colorByCalendar) {
				return {}
			}
			const color = event.color
			if (typeof color === 'string' && color !== '') {
				return { 'border-left': `3px solid ${color}` }
			}
			return {}
		},
	},
}
</script>

<style scoped>
.cn-calendar-widget {
	display: flex;
	flex-direction: column;
	width: 100%;
	height: 100%;
	overflow: hidden;
	background: var(--color-main-background);
	color: var(--color-main-text);
}

.cn-calendar-widget__header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 8px 12px;
	border-bottom: 1px solid var(--color-border);
}

.cn-calendar-widget__title {
	font-weight: 600;
}

.cn-calendar-widget__modes {
	display: flex;
	gap: 4px;
}

.cn-calendar-widget__mode-btn {
	border: 1px solid var(--color-border);
	background: transparent;
	color: var(--color-main-text);
	border-radius: var(--border-radius);
	padding: 2px 8px;
	font-size: 12px;
	cursor: pointer;
}

.cn-calendar-widget__mode-btn.is-active {
	background: var(--color-primary-element-light, var(--color-primary-element));
	color: var(--color-primary-element-light-text, var(--color-primary-element-text));
}

.cn-calendar-widget__body {
	flex: 1;
	overflow: auto;
	padding: 8px 12px;
}

.cn-calendar-widget__state {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 8px;
	padding: 16px;
	text-align: center;
	color: var(--color-text-maxcontrast);
}

.cn-calendar-widget__notice {
	margin-bottom: 8px;
	font-size: 12px;
	color: var(--color-text-maxcontrast);
}

.cn-calendar-widget__notice--prominent {
	padding: 8px 12px;
	border: 1px solid var(--color-warning);
	border-radius: var(--border-radius);
	text-align: center;
	color: var(--color-warning-text, var(--color-main-text));
}

.cn-calendar-widget__notice-toggle {
	padding: 0;
	border: none;
	background: transparent;
	color: inherit;
	font: inherit;
	text-decoration: underline;
	cursor: pointer;
}

.cn-calendar-widget__notice-list {
	margin: 4px 0 0;
	padding-inline-start: 16px;
	text-align: start;
	word-break: break-all;
}

.cn-calendar-widget__retry {
	padding: 4px 12px;
	border: 1px solid var(--color-border);
	background: transparent;
	color: var(--color-main-text);
	cursor: pointer;
	border-radius: var(--border-radius);
}

.cn-calendar-widget__month {
	display: grid;
	grid-template-columns: repeat(7, 1fr);
	gap: 2px;
}

.cn-calendar-widget__month-header {
	font-size: 11px;
	font-weight: 600;
	text-align: center;
	padding: 4px 0;
	color: var(--color-text-maxcontrast);
}

.cn-calendar-widget__month-cell {
	min-height: 60px;
	padding: 2px 4px;
	border: 1px solid var(--color-border);
	border-radius: 2px;
	background: var(--color-main-background);
}

.cn-calendar-widget__month-cell.is-today {
	background: var(--color-background-hover);
}

.cn-calendar-widget__month-cell.is-other-month {
	opacity: 0.45;
}

.cn-calendar-widget__month-day {
	font-size: 11px;
	font-weight: 600;
}

.cn-calendar-widget__month-events {
	list-style: none;
	margin: 2px 0 0;
	padding: 0;
}

.cn-calendar-widget__month-event {
	font-size: 10px;
	padding: 1px 3px;
	margin-bottom: 1px;
	border-radius: 2px;
	background: var(--color-background-dark);
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.cn-calendar-widget__month-overflow {
	font-size: 10px;
	color: var(--color-text-maxcontrast);
}

.cn-calendar-widget__week {
	display: grid;
	grid-template-columns: repeat(7, 1fr);
	gap: 4px;
}

.cn-calendar-widget__week-col {
	display: flex;
	flex-direction: column;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius);
	padding: 4px;
}

.cn-calendar-widget__week-col.is-today {
	background: var(--color-background-hover);
}

.cn-calendar-widget__week-day {
	display: flex;
	flex-direction: column;
	align-items: center;
	border-bottom: 1px solid var(--color-border);
	padding-bottom: 2px;
	margin-bottom: 4px;
}

.cn-calendar-widget__week-name {
	font-size: 10px;
	color: var(--color-text-maxcontrast);
}

.cn-calendar-widget__week-num {
	font-size: 14px;
	font-weight: 600;
}

.cn-calendar-widget__week-events {
	list-style: none;
	margin: 0;
	padding: 0;
}

.cn-calendar-widget__week-event {
	font-size: 11px;
	padding: 2px 4px;
	margin-bottom: 2px;
	background: var(--color-background-dark);
	border-radius: 2px;
}

.cn-calendar-widget__week-time {
	font-weight: 600;
	margin-right: 4px;
}

.cn-calendar-widget__week-empty {
	font-size: 11px;
	text-align: center;
	color: var(--color-text-maxcontrast);
}

.cn-calendar-widget__agenda {
	list-style: none;
	margin: 0;
	padding: 0;
}

.cn-calendar-widget__agenda-header {
	font-size: 12px;
	font-weight: 600;
	color: var(--color-text-maxcontrast);
	margin-top: 8px;
	margin-bottom: 4px;
}

.cn-calendar-widget__agenda-row {
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 4px 6px;
	margin-bottom: 2px;
	background: var(--color-background-hover);
	border-radius: 2px;
}

.cn-calendar-widget__agenda-time {
	font-weight: 600;
	font-variant-numeric: tabular-nums;
}

.cn-calendar-widget__agenda-title {
	flex: 1;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.cn-calendar-widget__list {
	list-style: none;
	margin: 0;
	padding: 0;
}

.cn-calendar-widget__list-row {
	display: grid;
	grid-template-columns: 96px minmax(0, 1fr);
	align-items: center;
	gap: 0;
	padding: 6px 0;
	border-top: 1px solid var(--color-border);
}

.cn-calendar-widget__list-row:first-child,
.cn-calendar-widget__agenda-header + .cn-calendar-widget__list-row {
	border-top: none;
}

.cn-calendar-widget__list--stacked .cn-calendar-widget__list-row {
	grid-template-columns: minmax(0, 1fr);
	gap: 4px;
	padding: 10px 0;
}

.cn-calendar-widget__list--stacked .cn-calendar-widget__list-time {
	color: var(--color-text-maxcontrast);
}

.cn-calendar-widget__list--stacked .cn-calendar-widget__list-title {
	font-weight: 600;
}

.cn-calendar-widget__list--stacked .cn-calendar-widget__list-place {
	font-size: 13px;
}

/* The start-time list reads --cn-calendar-start-* so a theme or a placement
   can set its row rhythm and type; each fallback is the list's own look. */
.cn-calendar-widget__list--start .cn-calendar-widget__list-row {
	grid-template-columns: var(--cn-calendar-start-time-width, 48px) minmax(0, 1fr);
	gap: var(--cn-calendar-start-gap, 12px);
	padding: var(--cn-calendar-start-row-padding, 10px 0);
	line-height: var(--cn-calendar-start-line-height, 1.2);
}

.cn-calendar-widget__list--start .cn-calendar-widget__list-row + .cn-calendar-widget__list-row {
	margin-top: var(--cn-calendar-start-row-gap, 0);
}

.cn-calendar-widget__list--start .cn-calendar-widget__list-time {
	color: var(--cn-calendar-start-time-color, inherit);
	font-size: var(--cn-calendar-start-time-size, 14px);
	font-weight: var(--cn-calendar-start-time-weight, 600);
}

.cn-calendar-widget__list--start .cn-calendar-widget__list-text {
	gap: var(--cn-calendar-start-text-gap, 0);
}

.cn-calendar-widget__list--start .cn-calendar-widget__list-title {
	font-size: var(--cn-calendar-start-title-size, 15px);
	font-weight: var(--cn-calendar-start-title-weight, 600);
}

.cn-calendar-widget__list--start .cn-calendar-widget__list-place {
	font-size: var(--cn-calendar-start-place-size, 13px);
}

.cn-calendar-widget__list-row--join {
	grid-template-columns: 96px minmax(0, 1fr) auto;
}

/* The marked list: a bar at the row's start in the event's colour, the
   title (start time first) and place after it, on the row-mark variables
   CnDataTable's `rowMark` uses, so both lists line up in one theme. */
.cn-calendar-widget__list--marked .cn-calendar-widget__list-row {
	position: relative;
	grid-template-columns: minmax(0, 1fr);
	padding: 12px 0 12px calc(var(--cn-row-mark-width, 4px) + var(--cn-row-mark-gap, 12px));
	line-height: 1.2;
}

.cn-calendar-widget__list--marked .cn-calendar-widget__list-row--join {
	grid-template-columns: minmax(0, 1fr) auto;
}

.cn-calendar-widget__list-mark {
	position: absolute;
	inset-block: var(--cn-row-mark-inset, 8px);
	inset-inline-start: 0;
	width: var(--cn-row-mark-width, 4px);
	background-color: var(--cn-row-mark-ok, var(--color-primary-element));
}

.cn-calendar-widget__list--marked .cn-calendar-widget__list-title {
	font-weight: 600;
}

.cn-calendar-widget__list--marked .cn-calendar-widget__list-place {
	font-size: 13px;
}

.cn-calendar-widget__list--start .cn-calendar-widget__list-row--join {
	grid-template-columns: var(--cn-calendar-start-time-width, 48px) minmax(0, 1fr) auto;
}

.cn-calendar-widget__list-join {
	display: inline-flex;
	align-items: center;
	height: 30px;
	margin-inline-start: 12px;
	padding: 0 10px;
	border-radius: 8px;
	background: var(--color-primary-element);
	color: var(--color-primary-element-text);
	font-size: 13px;
	font-weight: 600;
	text-decoration: none;
	white-space: nowrap;
}

.cn-calendar-widget__list--start .cn-calendar-widget__list-join {
	margin-inline-start: 0;
}

.cn-calendar-widget__list-join:hover,
.cn-calendar-widget__list-join:focus-visible {
	background: var(--color-primary-element-hover);
}

/* Before the meeting starts its Join is outlined (`content.joinAction`). */
.cn-calendar-widget__list-join--upcoming {
	background: transparent;
	box-shadow: inset 0 0 0 1px var(--color-primary-element);
	color: var(--color-primary-element);
}

.cn-calendar-widget__list-join--upcoming:hover,
.cn-calendar-widget__list-join--upcoming:focus-visible {
	background: var(--color-background-hover);
}

.cn-calendar-widget__list-time {
	font-size: 13px;
	font-weight: 600;
	font-variant-numeric: tabular-nums;
}

.cn-calendar-widget__list-text {
	display: flex;
	flex-direction: column;
	min-width: 0;
}

.cn-calendar-widget__list-title {
	overflow: hidden;
	font-size: 15px;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.cn-calendar-widget__list-place {
	overflow: hidden;
	color: var(--color-text-maxcontrast);
	font-size: 12px;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.cn-calendar-widget__agenda-cal {
	font-size: 11px;
	color: var(--color-text-maxcontrast);
}
</style>
