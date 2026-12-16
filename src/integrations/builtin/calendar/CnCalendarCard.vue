<!--
  CnCalendarCard — bespoke widget for the `calendar` integration.

  Surface-aware (AD-19) widget that renders linked VEVENTs across the
  four pluggable-integration-registry surfaces with one component:

    - `user-dashboard`  : compact list, "next 5 upcoming meetings" across
                          the user's objects (one row per VEVENT). Falls
                          back to a list scoped by the optional
                          register/schema/objectId when given (registry
                          dashboards pass the full triple) so it still
                          works without a global "across all my objects"
                          query — see AD-22.
    - `app-dashboard`   : same compact list scoped to the current app's
                          register/schema/objectId, when given.
    - `detail-page`     : full per-object meeting list with a quick
                          "Open in Calendar" CTA — the inline create
                          form lives in CnCalendarTab, not here, to keep
                          the detail card compact (design.md AD-3).
    - `single-entity`   : a single VEVENT rendered as a chip with date +
                          summary + status icon. Accepts `entityId`
                          (composite "calendarId/eventUri") for the
                          referenceType auto-rendering path.

  Loading / empty / error states follow ADR-017 component composition.
  All strings pass through t('nextcloud-vue', ...) for nl + en
  translation (ADR-007). Theming uses Nextcloud CSS variables only so
  the nldesign app's overrides apply transparently (ADR-010).
-->
<template>
	<CnDetailCard :title="resolvedTitle" :icon="Calendar" :collapsible="collapsible">
		<!-- `headerActions`: the calendar tab's create and link-existing flows in the title row (detail page). -->
		<template v-if="shownHeaderActions.length > 0" #actions>
			<NcButton
				v-for="action in shownHeaderActions"
				:key="action"
				:variant="action === 'create' && createVariant !== 'secondary' ? 'primary' : 'secondary'"
				:data-testid="`cn-calendar-card-${action}`"
				@click="action === 'create' ? (showCreate = true) : (showPicker = true)">
				<template #icon>
					<CnIcon v-if="action === 'create' && createIcon"
						:name="createIcon"
						:size="20"
						data-testid="cn-calendar-card-create-icon" />
					<Plus v-else-if="action === 'create'" :size="20" />
					<LinkVariant v-else :size="20" />
				</template>
				{{ action === 'create' ? createLabel : linkLabel }}
			</NcButton>
		</template>

		<!-- Loading -->
		<NcLoadingIcon v-if="loading" />

		<!-- Error -->
		<div v-else-if="error" class="cn-calendar-card__error" role="alert">
			{{ error }}
		</div>

		<!-- Empty -->
		<div v-else-if="displayedEvents.length === 0" class="cn-calendar-card__empty">
			{{ noEventsLabel }}
		</div>

		<!-- single-entity surface: one compact chip -->
		<div v-else-if="surface === 'single-entity'" class="cn-calendar-card__chip">
			<CalendarClock :size="18" class="cn-calendar-card__chip-icon" />
			<span class="cn-calendar-card__chip-title">{{ displayedEvents[0].summary || untitledLabel }}</span>
			<span v-if="displayedEvents[0].dtstart" class="cn-calendar-card__chip-when">
				{{ formatShort(displayedEvents[0].dtstart) }}
			</span>
			<span
				v-if="displayedEvents[0].status"
				class="cn-calendar-card__chip-status"
				:class="`cn-calendar-card__chip-status--${displayedEvents[0].status}`">
				{{ displayedEvents[0].status }}
			</span>
		</div>

		<!-- list surfaces: user/app/detail share the row template -->
		<div v-else class="cn-calendar-card__list">
			<div
				v-for="ev in displayedEvents"
				:key="rowKey(ev)"
				class="cn-calendar-card__row">
				<!-- The board look draws a meeting as a ruled row: its title, one
				     meta line (when, where, who) and its status at the end. -->
				<template v-if="boardRows">
					<div class="cn-calendar-card__row-main">
						<span class="cn-calendar-card__title">{{ ev.summary || untitledLabel }}</span>
						<span class="cn-calendar-card__meta" data-testid="cn-calendar-card-meta">{{ boardMetaOf(ev) }}</span>
					</div>
					<span v-if="statusOf(ev)"
						class="cn-status-badge"
						:class="`cn-status-badge--${statusVariantOf(ev)}`"
						data-testid="cn-calendar-card-status">{{ statusOf(ev) }}</span>
				</template>
				<template v-else>
					<div class="cn-calendar-card__row-icon">
						<CalendarClock v-if="isUpcoming(ev)" :size="20" class="cn-calendar-card__icon--upcoming" />
						<CalendarCheck v-else :size="20" class="cn-calendar-card__icon--past" />
					</div>
					<div class="cn-calendar-card__row-main">
						<span class="cn-calendar-card__title">{{ ev.summary || untitledLabel }}</span>
						<div class="cn-calendar-card__meta">
							<span v-if="ev.dtstart" class="cn-calendar-card__when">{{ formatShort(ev.dtstart) }}</span>
							<span v-if="ev.location" class="cn-calendar-card__location">· {{ ev.location }}</span>
						</div>
					</div>
				</template>
			</div>
			<a v-if="boardRows"
				class="cn-calendar-card__open"
				:href="calendarAppUrl"
				target="_blank"
				rel="noopener"
				data-testid="cn-calendar-card-open">{{ openInCalendarLabel }}</a>
		</div>

		<!-- Footer: detail surface gets "Open in NC Calendar" CTA -->
		<template v-if="surface === 'detail-page' && !isBoard" #footer>
			<a
				class="cn-calendar-card__cta"
				:href="calendarAppUrl"
				target="_blank"
				rel="noopener">
				{{ openInCalendarLabel }}
			</a>
		</template>

		<!-- Footer: dashboard surfaces get "Show all" when truncated -->
		<template v-else-if="allEvents.length > maxDisplay && surface !== 'single-entity'" #footer>
			<button class="cn-calendar-card__show-all" @click="$emit('show-all')">
				{{ showAllLabel }} ({{ allEvents.length }})
			</button>
		</template>
		<CnCalendarEventPicker
			v-if="showPicker"
			:apiBase="apiBase"
			@link="onPickerLink"
			@close="showPicker = false" />
		<CnCalendarEventCreate
			v-if="showCreate"
			:register="register"
			:schema="schema"
			:objectId="objectId"
			:apiBase="apiBase"
			@created="onEventCreated"
			@close="showCreate = false" />
	</CnDetailCard>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { NcButton, NcLoadingIcon } from '@nextcloud/vue'
import { markRaw } from 'vue'
import Calendar from 'vue-material-design-icons/Calendar.vue'
import CalendarCheck from 'vue-material-design-icons/CalendarCheck.vue'
import CalendarClock from 'vue-material-design-icons/CalendarClock.vue'
import LinkVariant from 'vue-material-design-icons/LinkVariant.vue'
import Plus from 'vue-material-design-icons/Plus.vue'
import CnCalendarEventCreate from '../../../components/CnCalendarEventCreate/CnCalendarEventCreate.vue'
import CnCalendarEventPicker from '../../../components/CnCalendarEventPicker/CnCalendarEventPicker.vue'
import CnDetailCard from '../../../components/CnDetailCard/CnDetailCard.vue'
import CnIcon from '../../../components/CnIcon/CnIcon.vue'
import { normalizeLook } from '../../../composables/useLook.js'
import { formatBoardDate, formatTimeOfDay } from '../../../utils/boardDate.js'
import { buildHeaders, prefixUrl } from '../../../utils/index.js'
import { userLocale } from '../../../utils/userLocale.js'
import { linkCalendarEvent } from './calendarEventLink.js'
import { eventAttendeeNames, eventStatusLabel, eventStatusVariant } from './eventStatus.js'

/**
 * CnCalendarCard — surface-aware compact widget for the calendar
 * integration. Renders linked VEVENTs across all four widget surfaces
 * (AD-19) with the same component.
 */
export default {
	name: 'CnCalendarCard',

	components: { CnCalendarEventCreate, CnCalendarEventPicker, CnDetailCard, CnIcon, LinkVariant, NcButton, NcLoadingIcon, Plus, CalendarClock, CalendarCheck },

	inject: {
		cnLook: { default: 'nextcloud' },
	},

	props: {
		/** OpenRegister register id (slug or uuid). Optional for user-dashboard. */
		register: { type: String, default: '' },
		/** OpenRegister schema id (slug or uuid). Optional for user-dashboard. */
		schema: { type: String, default: '' },
		/** Parent object id. Optional for user-dashboard. */
		objectId: { type: String, default: '' },
		/** Stable integration id (matches PHP-side provider id). */
		integrationId: { type: String, default: 'calendar' },
		/**
		 * Composite entity id "calendarId/eventUri" for the
		 * single-entity surface. Ignored on other surfaces.
		 */
		entityId: { type: String, default: '' },
		/** Rendering surface per ADR-019 AD-19. */
		surface: {
			type: String,
			default: 'detail-page',
			validator: (v) => ['user-dashboard', 'app-dashboard', 'detail-page', 'single-entity'].includes(v),
		},

		/** Base API URL for OpenRegister. */
		apiBase: { type: String, default: '/apps/openregister/api' },
		/** Maximum rows on list surfaces (ignored on single-entity). */
		maxDisplay: { type: Number, default: 5 },
		/** Whether the CnDetailCard collapses. */
		collapsible: { type: Boolean, default: false },
		/** Override the card title (defaults to the translated label). */
		title: { type: String, default: '' },

		// --- Pre-translated labels (ADR-007) ---
		/** Empty-state label. */
		noEventsLabel: { type: String, default: () => t('nextcloud-vue', 'No meetings') },
		/** Fallback when a VEVENT has no summary. */
		untitledLabel: { type: String, default: () => t('nextcloud-vue', '(no title)') },
		/** detail-page footer CTA label. */
		openInCalendarLabel: { type: String, default: () => t('nextcloud-vue', 'Open in Calendar') },
		/** dashboard "show all" footer label. */
		showAllLabel: { type: String, default: () => t('nextcloud-vue', 'Show all') },
		/**
		 * Buttons in the card's title row on a detail page: `create` makes a
		 * meeting linked to the object, `link` links an existing one from the
		 * user's calendar. In the order given; none by default.
		 */
		headerActions: { type: Array, default: () => [] },
		/** Label of the `create` button. */
		createLabel: { type: String, default: () => t('nextcloud-vue', 'Make an appointment') },
		/** `secondary` draws the `create` button outlined instead of primary. */
		createVariant: { type: String, default: 'primary' },
		/** Icon name of the `create` button; a plus without it. */
		createIcon: { type: String, default: '' },
		/** Label of the `link` button. */
		linkLabel: { type: String, default: () => t('nextcloud-vue', 'Link an existing one') },
	},

	emits: ['show-all'],

	data() {
		return {
			Calendar: markRaw(Calendar),
			allEvents: [],
			loading: false,
			error: '',
			showCreate: false,
			showPicker: false,
		}
	},

	computed: {
		/**
		 * The title-row buttons to draw: only on a detail page with an
		 * object, only the known ones, in the order given.
		 *
		 * @return {Array<string>}
		 */
		/** @return {boolean} The board look draws ruled rows. */
		isBoard() {
			return normalizeLook(this.cnLook) === 'board'
		},

		/** @return {boolean} The meetings are ruled rows: the board look on a detail page. */
		boardRows() {
			return this.isBoard && this.surface === 'detail-page'
		},

		shownHeaderActions() {
			if (this.surface !== 'detail-page' || !this.objectId || !Array.isArray(this.headerActions)) {
				return []
			}
			return this.headerActions.filter((action, index, all) => ['create', 'link'].includes(action) && all.indexOf(action) === index)
		},

		resolvedTitle() {
			return this.title || t('nextcloud-vue', 'Meetings')
		},

		calendarAppUrl() {
			try {
				return generateUrl('/apps/calendar')
			} catch {
				return '/apps/calendar'
			}
		},

		displayedEvents() {
			if (this.surface === 'single-entity') {
				return this.allEvents.slice(0, 1)
			}
			// list surfaces sort by dtstart ascending, then cap at maxDisplay.
			const sorted = [...this.allEvents].sort((a, b) => {
				const ta = a.dtstart ? new Date(a.dtstart).getTime() : Number.POSITIVE_INFINITY
				const tb = b.dtstart ? new Date(b.dtstart).getTime() : Number.POSITIVE_INFINITY
				return ta - tb
			})
			// On dashboard surfaces, surface upcoming meetings first.
			if (this.surface === 'user-dashboard' || this.surface === 'app-dashboard') {
				const now = Date.now()
				const upcoming = sorted.filter((ev) => {
					if (!ev.dtstart) {
						return true
					}
					return new Date(ev.dtstart).getTime() >= now
				})
				return upcoming.slice(0, this.maxDisplay)
			}
			return sorted.slice(0, this.maxDisplay)
		},
	},

	watch: {
		objectId: { immediate: true, handler() {
			this.refresh()
		} },

		entityId() {
			this.refresh()
		},

		surface() {
			this.refresh()
		},
	},

	methods: {
		/**
		 * A meeting's meta line in the board look: "14 okt, 10:00 tot 10:30",
		 * its place and its attendees, separated by middots.
		 *
		 * @param {object} ev The event.
		 * @return {string}
		 */
		boardMetaOf(ev) {
			const start = ev.dtstart ? new Date(ev.dtstart) : null
			const end = ev.dtend ? new Date(ev.dtend) : null
			let when = ''
			if (start && !Number.isNaN(start.getTime())) {
				when = `${formatBoardDate(start)}, ${formatTimeOfDay(start)}`
				if (end && !Number.isNaN(end.getTime())) {
					when = t('nextcloud-vue', '{start} until {end}', { start: when, end: formatTimeOfDay(end) })
				}
			}
			return [when, ev.location, ...eventAttendeeNames(ev)].filter(Boolean).join(' · ')
		},

		statusOf(ev) {
			return eventStatusLabel(ev)
		},

		statusVariantOf(ev) {
			return eventStatusVariant(ev)
		},

		/**
		 * A meeting was made on this object: close the form, read the list again.
		 *
		 * @return {void}
		 */
		onEventCreated() {
			this.showCreate = false
			this.refresh()
		},

		/**
		 * Link the picked meeting, then read the list again, or say why not.
		 *
		 * @param {{calendarUri: string, eventUid: string}} payload The picked event.
		 * @return {Promise<void>}
		 */
		async onPickerLink(payload) {
			this.showPicker = false
			const result = await linkCalendarEvent(prefixUrl(`${this.apiBase}/objects/${this.register}/${this.schema}/${this.objectId}/events`), payload)
			if (result.ok) {
				this.error = ''
				this.refresh()
			} else {
				this.error = result.error
			}
		},

		baseUrl() {
			return `${this.apiBase}/objects/${this.register}/${this.schema}/${this.objectId}/integrations/${this.integrationId}`
		},

		rowKey(ev) {
			if (ev.calendarId && ev.id) {
				return `${ev.calendarId}/${ev.id}`
			}
			return ev.id || ev.uid || ''
		},

		isUpcoming(ev) {
			if (!ev.dtstart) {
				return true
			}
			try {
				return new Date(ev.dtstart).getTime() >= Date.now()
			} catch {
				return true
			}
		},

		refresh() {
			if (this.surface === 'single-entity') {
				this.fetchSingleEntity()
			} else {
				this.fetchList()
			}
		},

		async fetchList() {
			if (!this.register || !this.schema || !this.objectId) {
				this.allEvents = []
				return
			}
			this.loading = true
			this.error = ''
			try {
				const response = await fetch(prefixUrl(this.baseUrl()), { headers: buildHeaders() })
				if (response.ok) {
					const data = await response.json()
					this.allEvents = data.results || data.items || (Array.isArray(data) ? data : []) || []
				} else if (response.status === 503) {
					this.allEvents = []
					this.error = t('nextcloud-vue', 'Calendar is currently unavailable.')
				} else {
					this.allEvents = []
					this.error = t('nextcloud-vue', 'Could not load meetings.')
				}
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('[CnCalendarCard] failed to fetch events', err)
				this.allEvents = []
				this.error = t('nextcloud-vue', 'Could not load meetings.')
			} finally {
				this.loading = false
			}
		},

		async fetchSingleEntity() {
			if (!this.entityId || !this.register || !this.schema || !this.objectId) {
				this.allEvents = []
				return
			}
			this.loading = true
			this.error = ''
			try {
				const url = `${this.baseUrl()}/${encodeURI(this.entityId)}`
				const response = await fetch(prefixUrl(url), { headers: buildHeaders() })
				if (response.ok) {
					const data = await response.json()
					this.allEvents = data && (data.id || data.uid) ? [data] : []
				} else {
					this.allEvents = []
					if (response.status !== 404) {
						this.error = t('nextcloud-vue', 'Could not load meeting.')
					}
				}
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('[CnCalendarCard] failed to fetch single entity', err)
				this.allEvents = []
				this.error = t('nextcloud-vue', 'Could not load meeting.')
			} finally {
				this.loading = false
			}
		},

		formatShort(value) {
			if (!value) {
				return ''
			}
			try {
				const d = new Date(value)
				if (Number.isNaN(d.getTime())) {
					return String(value)
				}
				const opts = this.surface === 'single-entity'
					? { dateStyle: 'medium' }
					: { dateStyle: 'medium', timeStyle: 'short' }
				return d.toLocaleString(userLocale(), opts)
			} catch {
				return String(value)
			}
		},
	},
}
</script>

<style scoped>
.cn-calendar-card__empty {
	text-align: center;
	padding: 16px 12px;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-calendar-card__error {
	color: var(--color-error-text, var(--color-error));
	padding: 8px 0;
	font-size: 13px;
}

.cn-calendar-card__list {
	display: flex;
	flex-direction: column;
}

.cn-calendar-card__row {
	display: flex;
	align-items: flex-start;
	gap: 10px;
	padding: 8px 0;
	border-bottom: 1px solid var(--color-border);
}

.cn-calendar-card__row:last-child {
	border-bottom: none;
}

.cn-calendar-card__row-icon {
	flex-shrink: 0;
	padding-top: 1px;
}

.cn-calendar-card__icon--upcoming { color: var(--color-primary-element); }

.cn-calendar-card__icon--past     { color: var(--color-text-maxcontrast); }

.cn-calendar-card__row-main {
	flex: 1;
	min-width: 0;
}

.cn-calendar-card__title {
	display: block;
	font-size: 13px;
	font-weight: 500;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.cn-calendar-card__meta {
	display: flex;
	align-items: center;
	gap: 6px;
	margin-top: 2px;
	font-size: 12px;
	color: var(--color-text-maxcontrast);
}

.cn-calendar-card__when {
	white-space: nowrap;
}

.cn-calendar-card__location {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.cn-calendar-card__chip {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 4px 10px;
	border-radius: var(--border-radius-pill, 999px);
	background: var(--color-background-hover);
	font-size: 13px;
	max-width: 100%;
}

.cn-calendar-card__chip-icon {
	color: var(--color-primary-element);
	flex-shrink: 0;
}

.cn-calendar-card__chip-title {
	font-weight: 500;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.cn-calendar-card__chip-when {
	color: var(--color-text-maxcontrast);
	white-space: nowrap;
}

.cn-calendar-card__chip-status {
	font-size: 11px;
	text-transform: uppercase;
	letter-spacing: 0.04em;
	padding: 1px 6px;
	border-radius: var(--border-radius-pill, 999px);
	background: var(--color-background-darker);
}

.cn-calendar-card__chip-status--confirmed { background: var(--color-element-success, var(--color-success)); color: var(--color-main-background); }

.cn-calendar-card__chip-status--tentative { background: var(--color-element-warning, var(--color-warning, #e9a40f)); color: var(--color-main-background); }

.cn-calendar-card__chip-status--cancelled { background: var(--color-element-error, var(--color-error)); color: var(--color-main-background); }

.cn-calendar-card__cta,
.cn-calendar-card__show-all {
	background: none;
	border: none;
	color: var(--color-primary-element);
	font-size: 13px;
	font-weight: 500;
	cursor: pointer;
	padding: 0;
	width: 100%;
	text-align: center;
	text-decoration: none;
	display: inline-block;
}

.cn-calendar-card__cta:hover,
.cn-calendar-card__show-all:hover {
	text-decoration: underline;
}
</style>
