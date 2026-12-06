<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-people-widget" :class="layoutClass">
		<header v-if="showSearch" class="cn-people-widget__header">
			<input
				v-model="search"
				type="search"
				class="cn-people-widget__search"
				:aria-label="t('nextcloud-vue', 'Search by name or email')"
				:placeholder="searchPlaceholder">
			<button
				type="button"
				class="cn-people-widget__refresh"
				:title="t('nextcloud-vue', 'Refresh')"
				:aria-label="t('nextcloud-vue', 'Refresh')"
				@click="forceRefresh">
				&#x21bb;
			</button>
		</header>

		<p v-if="presenceLine && !presenceInHeader" class="cn-people-widget__presence" data-testid="cn-people-presence">
			{{ presenceLine }}
		</p>

		<div v-if="(loading || searchPending) && displayedUsers.length === 0" class="cn-people-widget__state">
			{{ t('nextcloud-vue', 'Loading…') }}
		</div>

		<div v-else-if="error" class="cn-people-widget__state cn-people-widget__state--error">
			<p>{{ t('nextcloud-vue', 'Failed to load users') }}</p>
			<button type="button" class="cn-people-widget__retry" @click="forceRefresh">
				{{ t('nextcloud-vue', 'Retry') }}
			</button>
		</div>

		<div v-else-if="!hasSource" class="cn-people-widget__state">
			{{ t('nextcloud-vue', 'No people directory available') }}
		</div>

		<div v-else-if="isNewMode && newConfigured === false"
			class="cn-people-widget__state"
			data-testid="cn-people-no-start-field">
			{{ t('nextcloud-vue', 'The administrator has not set a start date field.') }}
		</div>

		<div v-else-if="displayedUsers.length === 0" class="cn-people-widget__state">
			{{ search.trim() ? t('nextcloud-vue', 'No users match your search') : t('nextcloud-vue', 'No matching users.') }}
		</div>

		<div
			v-else-if="layout === 'avatars'"
			class="cn-people-widget__avatars"
			data-testid="cn-people-avatars"
			role="list">
			<a
				v-for="user in displayedUsers"
				:key="user.uid"
				:href="profileUrl(user.uid)"
				class="cn-people-widget__initials"
				:class="avatarMarkClass(user)"
				:title="user.displayName || user.uid"
				:aria-label="user.displayName || user.uid"
				role="listitem">{{ initialsOf(user) }}</a>
		</div>

		<div
			v-else
			class="cn-people-widget__items"
			:class="{ 'cn-board-ruled-rows': layout === 'list' }"
			:style="gridStyle"
			role="list">
			<div
				v-for="user in displayedUsers"
				:key="user.uid"
				class="cn-people-widget__item"
				role="listitem">
				<component
					:is="profileLinks ? 'a' : 'div'"
					:href="profileLinks ? profileUrl(user.uid) : null"
					class="cn-people-widget__link"
					:class="{ 'cn-people-widget__link--plain': !profileLinks }">
					<span
						v-if="showAvatar && listInitials"
						class="cn-people-widget__list-initials"
						:class="{ 'cn-people-widget__list-initials--picture': listPicture }"
						data-testid="cn-people-list-initials"
						:role="listPicture ? 'img' : null"
						:aria-label="listPicture ? t('nextcloud-vue', 'Picture of {name}', { name: user.displayName || user.uid }) : null"
						:aria-hidden="listPicture ? null : 'true'">{{ initialsOf(user) }}</span>
					<img
						v-else-if="showAvatar && user.avatarUrl"
						:src="user.avatarUrl"
						:width="avatarSize"
						:height="avatarSize"
						alt=""
						class="cn-people-widget__avatar">
					<div class="cn-people-widget__meta">
						<strong class="cn-people-widget__name">{{ user.displayName || user.uid }}</strong>
						<span
							v-if="fieldsOnOneLine && oneLineOf(user)"
							class="cn-people-widget__sub cn-people-widget__sub--one-line"
							data-testid="cn-people-one-line">{{ oneLineOf(user) }}</span>
						<template v-else-if="layout !== 'grid'">
							<span v-if="shows('role') && user.role" class="cn-people-widget__sub">{{ user.role }}</span>
							<span v-if="startsLabel(user)" class="cn-people-widget__sub cn-people-widget__starts" data-testid="cn-people-starts">
								{{ startsLabel(user) }}
							</span>
							<span v-if="shows('organisation') && (user.organisation || user.department)" class="cn-people-widget__sub">
								{{ user.organisation || user.department }}
							</span>
							<span v-if="shows('email') && user.email" class="cn-people-widget__sub">{{ user.email }}</span>
							<span v-if="shows('phone') && user.phone" class="cn-people-widget__sub">{{ user.phone }}</span>
						</template>
					</div>
					<span
						v-if="showStatus && layout !== 'grid'"
						class="cn-people-widget__status"
						:class="[`cn-people-widget__status--${statusOf(user).tone}`, { 'cn-people-widget__status--dot': statusMarker === 'dot' }]"
						data-testid="cn-people-status">
						{{ statusOf(user).label }}
					</span>
					<span
						v-if="showBirthdayDay && birthdayDayOf(user)"
						class="cn-people-widget__day"
						:class="{ 'cn-people-widget__day--today': birthdayDayOf(user).days === 0 }"
						data-testid="cn-people-birthday-day">
						{{ birthdayDayOf(user).label }}
					</span>
				</component>
				<div v-if="layout !== 'grid' && customFieldsOf(user).length > 0" class="cn-people-widget__fields">
					<template v-for="field in customFieldsOf(user)" :key="field.key">
						<ul
							v-if="field.type === 'tags'"
							class="cn-people-widget__tags"
							:aria-label="field.label">
							<li v-for="tag in field.values" :key="tag">
								<button
									type="button"
									class="cn-people-widget__tag"
									:class="{ 'cn-people-widget__tag--match': tagMatches(tag) }"
									:aria-label="t('nextcloud-vue', 'Find everyone tagged {tag}', { tag })"
									@click="searchTag(tag)">
									{{ tag }}
								</button>
							</li>
						</ul>
						<span v-else class="cn-people-widget__sub cn-people-widget__field">
							{{ field.label }}: {{ field.values.join(', ') }}
						</span>
					</template>
				</div>
			</div>
		</div>

		<footer v-if="canLoadMore && !error" class="cn-people-widget__footer">
			<button
				type="button"
				class="cn-people-widget__load-more"
				:disabled="loading"
				@click="loadMore">
				{{ loading ? t('nextcloud-vue', 'Loading…') : t('nextcloud-vue', 'Load more') }}
			</button>
		</footer>
	</div>
</template>

<script>
import { getCurrentUser } from '@nextcloud/auth'
import { getLanguage, translate as t } from '@nextcloud/l10n'
import { widgetLoaded } from '../../mixins/widgetLoaded.js'
import { clearPeoplePages, readPeoplePage, storePeoplePage } from './peopleCache.js'
import { clearUserStatuses, fetchUserStatuses, fetchUserStatusesOf } from './peopleStatus.js'

const ALLOWED_LAYOUTS = ['card', 'grid', 'list', 'avatars']
const DEFAULT_LAYOUT = 'grid'
const PAGE_SIZE = 50
const MIN_SERVER_QUERY = 2
const SEARCH_DEBOUNCE_MS = 300
const NEW_SINCE_DEFAULT = 30
const NEW_UNTIL_DEFAULT = 14
// A status that counts as present; offline and invisible do not.
const PRESENT_STATUSES = ['online', 'away', 'dnd', 'busy']
const STATUS_TONES = { online: 'success', away: 'warning', dnd: 'error', busy: 'error' }
// Tones a placement may give a status or message (`content.statusTones`).
const ALLOWED_TONES = ['success', 'warning', 'error', 'muted', 'info']

/**
 * A whole number of days inside [min, max], or the default when unset.
 *
 * @spec openspec/specs/people-widget/spec.md#requirement-the-people-widget-lists-new-colleagues
 * @param {number|string|undefined} value The stored value.
 * @param {number} fallback The default.
 * @param {number} min The lowest allowed.
 * @param {number} max The highest allowed.
 * @return {number}
 */
function clampDays(value, fallback, min, max) {
	const number = Number(value)
	if (value === undefined || value === null || value === '' || !Number.isFinite(number)) {
		return fallback
	}
	return Math.min(max, Math.max(min, Math.round(number)))
}

/**
 * CnPeopleWidget — renders a paginated, group-filterable user directory in one
 * of four layout modes (`card`, `grid`, `list`, `avatars`).
 *
 * Avatars: `layout: 'avatars'` draws everyone as one row of overlapping round
 * initials badges (name on hover, a link to the profile), with the presence
 * line, when asked for, left of the row. The signed-in user is marked
 * `--me`, and the uids in `content.highlightUsers` are marked `--highlight`
 * (e.g. the team lead). Size, overlap and colours are CSS variables:
 * `--cn-people-avatars-size` (34px), `--cn-people-avatars-overlap` (6px),
 * `--cn-people-avatars-ring` (the white ring), `--cn-people-avatars-bg` /
 * `-fg`, `--cn-people-avatars-me-bg` / `-fg` and
 * `--cn-people-avatars-highlight-bg` / `-fg`.
 *
 * List initials: with `layout: 'list'` and `content.listAvatar: 'initials'`
 * each row starts with a filled initials badge instead of the profile
 * picture (default `'image'`). Size and colours are CSS variables:
 * `--cn-people-list-initials-size` (32px), `--cn-people-list-initials-bg`,
 * `--cn-people-list-initials-fg` and `--cn-people-list-initials-font-size`
 * (12px). The list row reads `--cn-people-list-gap` (8px) between badge,
 * name and status, and in the board look `--cn-people-list-row-padding`
 * (10px 0), `--cn-people-list-name-size` (15px), `--cn-people-list-name-weight`
 * (700) and `--cn-people-list-sub-size` (13px); the defaults are the
 * current look.
 *
 * List picture: `content.listAvatar: 'picture'` draws the same initials as a
 * stand-in for the person's picture: the badge is an image named "Picture of
 * <name>" (role img) instead of hidden decoration, and it reads a frame from
 * `--cn-people-list-picture-border` (none), `--cn-people-list-picture-ring`
 * (a box shadow, none) and `--cn-people-list-picture-radius` (50%); the frame
 * sits outside the badge size. Without these variables it looks like
 * `'initials'`.
 *
 * Status look: `content.statusMarker: 'dot'` draws a dot in the status
 * colour before each status (`--cn-people-status-dot-size`, 8px);
 * `content.statusTones` maps a status message or status to a tone
 * (success, warning, error, muted, info) and `content.statusIcons: false`
 * leaves out a status message's emoji. Tone colours:
 * `--cn-people-status-<tone>-color`. Defaults are the current look.
 *
 * `content.profileLinks: false` draws each row as plain text instead of a
 * link to the person's profile (default true), and `content.limit` caps the
 * rows shown without a search (no Load more then; default: no cap).
 * `content.order` (a list of uids) puts those people first, in that order,
 * and everyone else after them in the source's order; with a `limit` it
 * chooses who shows (default: the source's order).
 *
 * Data origin (decoupling seam): the people directory is read through a
 * consumer-supplied `dataSource` prop OR the `cnPeopleSource` injection — an
 * object exposing `fetchPeople({ offset, limit, filters, excludeDisabled,
 * sortBy, showBirthdays }) => Promise<{ users, total, hasMore }>` and,
 * optionally, `searchPeople({ q, ...same }) => Promise<{ users, total,
 * hasMore }>` for a directory-wide search. When neither prop nor injection is
 * supplied the widget degrades to an empty state ("No people directory
 * available") and performs no request.
 *
 * Search: with a `searchPeople` source, a query of {@link MIN_SERVER_QUERY} or
 * more characters is asked of the source (debounced, never cached, a late
 * answer to an older query is dropped); shorter queries, and sources without
 * `searchPeople`, filter the loaded page on name and email. A tag on a card is
 * a button that searches for it; tags matching the query are highlighted.
 *
 * Fields: `content.showFields` picks the role, organisation, email and phone
 * lines on card and list layouts. When it is an object, only the keys set to
 * `true` show; the avatar and each custom profile field (`user.customFields`,
 * `[{key, label, type: 'text'|'tags', values}]`) show unless their key is
 * explicitly `false`. The grid layout shows avatar and name only. In the list
 * layout `content.fieldsOnOneLine: true` puts the role, organisation and start
 * label on one line joined by " · " ("Permits adviser · Permits team") instead
 * of one line each; email and phone lines are then left out.
 * `showFields.starts: false` leaves out a new colleague's start label
 * ("Starts Monday"), which otherwise shows, also when `showFields` lists
 * other keys.
 * `content.birthdayDay: true` (list layout) ends each row with the day of
 * the person's next birthday from their `birthdate`: "Today" (drawn in
 * `--cn-people-day-today-bg` / `-fg`), "Tomorrow", the weekday within a week,
 * else day and month (`--cn-people-day-bg` / `-fg`, `--cn-people-day-padding`,
 * `--cn-people-day-radius`). Pair it with a source sorted by birthday.
 *
 * Presence: `showFields.status: true` shows each person's Nextcloud user
 * status (their own status message, else Present, Away, Do not disturb or
 * Offline) at the end of the row, in a colour per status.
 * `content.presenceSummary: true` puts "9 of 11 present" over the list
 * (`content.presenceSummaryText` words it otherwise, with `{present}` and
 * `{total}`: "{total} collega's, {present} aanwezig");
 * with `content.presenceSummaryPlacement: 'header'` the widget does not draw
 * it but emits it as the card header's note (`header` event, `{ note }`),
 * for a host that shows it right of the title:
 * present is online, away or do not disturb, out of everyone loaded (a
 * `limit` shortens the list, not the count; a search counts its matches). A
 * source may answer `fetchStatuses()` itself; otherwise the widget reads the
 * user_status app, once a minute at most.
 *
 * Pages are cached in memory for 60 seconds per argument set, across
 * remounts; Refresh drops the cache and fetches again. Pagination is
 * offset-based: each "Load more" appends one {@link PAGE_SIZE} page. A failed
 * fetch surfaces a retryable error state rather than throwing.
 *
 * @spec openspec/specs/cn-widget-library/spec.md
 */
export default {
	name: 'CnPeopleWidget',

	mixins: [widgetLoaded],

	inject: {
		cnPeopleSource: {
			default: null,
		},
	},

	props: {
		/**
		 * Persisted widget content `{layout, filters, excludeDisabled,
		 * showBirthdays, sortBy, columns, showFields, showSearch}`.
		 *
		 * @type {object}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Consumer-supplied data source overriding the `cnPeopleSource`
		 * injection. Must expose `fetchPeople(args)` and may expose
		 * `searchPeople(args)`. When `null` the injection (then the empty
		 * state) is used.
		 *
		 * @type {object|null}
		 */
		dataSource: {
			type: Object,
			default: null,
		},
	},

	emits: ['header'],

	data() {
		return {
			users: [],
			total: 0,
			hasMore: false,
			loading: false,
			error: null,
			search: '',
			searchResults: [],
			searchHasMore: false,
			searchPending: false,
			searchTimer: null,
			searchSeq: 0,
			pageSeq: 0,
			// New colleagues mode: whether a start date field exists (null until asked).
			newConfigured: null,
			// Nextcloud user status by user id, once presence is asked for.
			statuses: null,
			statusListEmpty: false,
		}
	},

	computed: {
		/**
		 * The active data source (prop wins over injection).
		 *
		 * @return {object|null} the resolved source, or `null`.
		 */
		source() {
			const candidate = this.dataSource || this.cnPeopleSource
			return candidate && typeof candidate.fetchPeople === 'function' ? candidate : null
		},

		/**
		 * Whether a usable people source is configured.
		 *
		 * @return {boolean} true when a source exists.
		 */
		hasSource() {
			return this.source !== null
		},

		/**
		 * Whether the source can search the whole directory.
		 *
		 * @return {boolean} true when it exposes `searchPeople`.
		 */
		canSearchServer() {
			return this.source !== null && typeof this.source.searchPeople === 'function'
		},

		/**
		 * The search box placeholder.
		 *
		 * @return {string} the localised placeholder.
		 */
		searchPlaceholder() {
			return this.canSearchServer
				? t('nextcloud-vue', 'Search by name, email or expertise…')
				: t('nextcloud-vue', 'Search by name or email…')
		},

		/**
		 * Whether each row shows the person's user status (opt-in:
		 * `showFields.status: true`).
		 *
		 * @return {boolean}
		 * @spec openspec/changes/people-presence/specs/people-presence/spec.md#requirement-the-people-widget-can-show-presence
		 */
		showStatus() {
			return Boolean(this.showFields && this.showFields.status === true)
		},

		/**
		 * Whether the widget needs the user statuses at all.
		 *
		 * @return {boolean}
		 */
		wantsStatuses() {
			return this.showStatus || this.content?.presenceSummary === true
		},

		/**
		 * "9 of 11 present" over the list, or '' when not asked for or not
		 * known yet.
		 *
		 * @return {string}
		 * @spec openspec/changes/people-presence/specs/people-presence/spec.md#requirement-the-people-widget-can-count-who-is-present
		 */
		presenceLine() {
			if (this.content?.presenceSummary !== true || this.statuses === null || this.displayedUsers.length === 0) {
				return ''
			}
			const counted = this.presenceUsers
			const present = counted.filter((user) => PRESENT_STATUSES.includes(this.statuses[user.uid]?.status)).length
			const total = Math.max(counted.length, Number(this.total) || 0)
			const own = this.content?.presenceSummaryText
			if (typeof own === 'string' && own.trim() !== '') {
				return own.replace(/\{present\}/g, String(present)).replace(/\{total\}/g, String(total))
			}
			return t('nextcloud-vue', '{present} of {total} present', { present, total })
		},

		/**
		 * The people the presence line counts: while nobody searches, every
		 * loaded person, also those a `limit` keeps off the list (the line
		 * speaks of the whole team, "9 of 11 present"); during a search, the
		 * matches shown.
		 *
		 * @return {object[]}
		 * @spec openspec/specs/people-chosen-order/spec.md#requirement-the-presence-line-counts-everyone-loaded
		 */
		presenceUsers() {
			if (this.serverQuery || this.search) {
				return this.displayedUsers
			}
			return this.users
		},

		/**
		 * The loaded people in the order `content.order` chooses: the uids it
		 * names first, in its order, then everyone else in the source's order.
		 * Without `content.order` the source's order stands.
		 *
		 * @return {object[]}
		 * @spec openspec/specs/people-chosen-order/spec.md#requirement-a-people-list-can-put-chosen-people-first
		 */
		orderedUsers() {
			const order = Array.isArray(this.content?.order) ? this.content.order.filter((uid) => typeof uid === 'string' && uid !== '') : []
			if (order.length === 0) {
				return this.users
			}
			const rank = new Map(order.map((uid, index) => [uid, index]))
			const chosen = this.users.filter((user) => rank.has(user?.uid)).sort((a, b) => rank.get(a.uid) - rank.get(b.uid))
			const rest = this.users.filter((user) => !rank.has(user?.uid))
			return [...chosen, ...rest]
		},

		/**
		 * Whether the presence line goes to the card header instead of over
		 * the list (`content.presenceSummaryPlacement: 'header'`).
		 *
		 * @return {boolean}
		 */
		presenceInHeader() {
			return this.content?.presenceSummaryPlacement === 'header'
		},

		/**
		 * The validated layout mode (defaults to `grid`).
		 *
		 * @return {string} one of card/grid/list.
		 */
		layout() {
			const value = this.content && this.content.layout
			return ALLOWED_LAYOUTS.includes(value) ? value : DEFAULT_LAYOUT
		},

		/**
		 * The layout CSS modifier class.
		 *
		 * @return {string} the layout class.
		 */
		layoutClass() {
			return `cn-people-widget--${this.layout}`
		},

		/**
		 * The validated grid column count.
		 *
		 * @return {number} the column count.
		 */
		columns() {
			const raw = this.content && this.content.columns
			if (typeof raw === 'number' && [2, 3, 4].includes(raw)) {
				return raw
			}
			return this.layout === 'grid' ? 4 : 3
		},

		/**
		 * The inline grid style (no columns in list mode).
		 *
		 * @return {object} the style object.
		 */
		gridStyle() {
			if (this.layout === 'list') {
				return {}
			}
			return { 'grid-template-columns': `repeat(${this.columns}, minmax(0, 1fr))` }
		},

		/**
		 * The uids drawn highlighted in the avatars layout
		 * (`content.highlightUsers`).
		 *
		 * @return {string[]}
		 * @spec openspec/specs/people-widget/spec.md#requirement-the-people-widget-can-draw-a-row-of-initials
		 */
		highlightUsers() {
			const value = this.content && this.content.highlightUsers
			return Array.isArray(value) ? value.map(String) : []
		},

		/**
		 * Whether list rows start with an initials badge instead of the
		 * profile picture (`content.listAvatar: 'initials'`, list layout only).
		 *
		 * @return {boolean} true when the list draws initials.
		 * @spec openspec/specs/people-widget/spec.md#requirement-a-people-list-can-start-each-row-with-initials
		 */
		listInitials() {
			return this.layout === 'list' && ['initials', 'picture'].includes(this.content?.listAvatar)
		},

		/**
		 * Whether the list's initials stand in for the person's picture
		 * (`content.listAvatar: 'picture'`): an image named after the person,
		 * with a frame from CSS variables.
		 *
		 * @return {boolean} true when the initials are drawn as a picture.
		 * @spec openspec/specs/people-widget/spec.md#requirement-a-people-list-can-draw-its-initials-as-a-picture
		 */
		listPicture() {
			return this.listInitials && this.content?.listAvatar === 'picture'
		},

		/**
		 * Whether a list row ends with the day of the person's next birthday
		 * ("Today", "Tomorrow", the weekday within a week, else the date):
		 * `content.birthdayDay: true`, list layout only.
		 *
		 * @return {boolean}
		 * @spec openspec/changes/people-birthday-day/specs/people-widget/spec.md#requirement-a-people-list-can-end-each-row-with-the-day-of-the-next-birthday
		 */
		showBirthdayDay() {
			return this.layout === 'list' && this.content?.birthdayDay === true
		},

		/**
		 * Whether a list row puts its role, organisation and start label on
		 * one line, joined by " · " (`content.fieldsOnOneLine: true`); by
		 * default each shows on its own line. List layout only.
		 *
		 * @return {boolean}
		 * @spec openspec/changes/people-fields-one-line/specs/people-widget/spec.md#requirement-a-people-list-can-put-a-persons-fields-on-one-line
		 */
		fieldsOnOneLine() {
			return this.layout === 'list' && this.content?.fieldsOnOneLine === true
		},

		/**
		 * Whether each row links to the person's profile (`content.profileLinks`,
		 * default true); false draws the row as plain text.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/people-plain-rows/spec.md#requirement-a-people-list-can-draw-its-rows-without-profile-links
		 */
		profileLinks() {
			return this.content?.profileLinks !== false
		},

		/**
		 * The marker drawn before each status (`content.statusMarker`):
		 * 'dot' draws a small dot in the status colour; default none.
		 *
		 * @return {string}
		 * @spec openspec/specs/people-status-look/spec.md#requirement-a-people-list-can-mark-each-status-with-a-dot
		 */
		statusMarker() {
			return this.content?.statusMarker === 'dot' ? 'dot' : ''
		},

		/**
		 * Tone overrides by status message or status (`content.statusTones`),
		 * keeping only the known tones.
		 *
		 * @return {{[key: string]: string}}
		 * @spec openspec/specs/people-status-look/spec.md#requirement-a-people-list-can-choose-the-tone-of-a-status
		 */
		statusTones() {
			const tones = this.content?.statusTones
			if (!tones || typeof tones !== 'object') {
				return {}
			}
			return Object.fromEntries(Object.entries(tones).filter(([, tone]) => ALLOWED_TONES.includes(tone)))
		},

		/**
		 * The most rows the list shows (`content.limit`, a positive whole
		 * number), or 0 for no cap.
		 *
		 * @return {number}
		 * @spec openspec/specs/people-plain-rows/spec.md#requirement-a-people-list-can-cap-its-rows
		 */
		rowLimit() {
			const limit = Number(this.content?.limit)
			return Number.isInteger(limit) && limit > 0 ? limit : 0
		},

		/**
		 * The avatar pixel size for the current layout.
		 *
		 * @return {number} the avatar size.
		 */
		avatarSize() {
			if (this.layout === 'card') {
				return 80
			}
			if (this.layout === 'list') {
				return 44
			}
			return 64
		},

		/**
		 * The `showFields` map when one is configured, else `null` (show all).
		 *
		 * @return {object|null} the field map.
		 */
		showFields() {
			const value = this.content && this.content.showFields
			return value && typeof value === 'object' && !Array.isArray(value) ? value : null
		},

		/**
		 * Whether avatars show (unless `showFields.avatar` is `false`).
		 *
		 * @return {boolean} true when avatars show.
		 */
		showAvatar() {
			return !(this.showFields && this.showFields.avatar === false)
		},

		/**
		 * Whether the search box (and its refresh button) shows: unless
		 * `content.showSearch` is `false`. A list of new colleagues or of
		 * birthdays is read, not searched (board LpVandaag).
		 *
		 * @spec openspec/specs/people-widget/spec.md#requirement-a-people-widget-can-leave-out-its-search-box
		 * @return {boolean}
		 */
		showSearch() {
			return !(this.content && this.content.showSearch === false)
		},

		/**
		 * The trimmed query when it goes to the source, else ''.
		 *
		 * @return {string} the server query.
		 */
		serverQuery() {
			if (!this.canSearchServer) {
				return ''
			}
			const query = (this.search || '').trim()
			return query.length >= MIN_SERVER_QUERY ? query : ''
		},

		/**
		 * The users to show: server results for a server query, else the
		 * loaded pages filtered on name and email.
		 *
		 * @return {object[]} the users.
		 */
		displayedUsers() {
			if (this.serverQuery) {
				return this.searchResults
			}
			if (!this.search) {
				return this.rowLimit > 0 ? this.orderedUsers.slice(0, this.rowLimit) : this.orderedUsers
			}
			const needle = this.search.toLowerCase()
			return this.users.filter((user) => {
				const name = (user.displayName || '').toLowerCase()
				const email = (user.email || '').toLowerCase()
				return name.includes(needle) || email.includes(needle)
			})
		},

		/**
		 * Whether another page can be appended.
		 *
		 * @return {boolean} true when Load more applies.
		 */
		canLoadMore() {
			if (this.rowLimit > 0 && !this.search) {
				return false
			}
			return this.serverQuery ? this.searchHasMore : this.hasMore
		},

		/**
		 * The fetch arguments derived from content (drives the reload watch).
		 *
		 * @return {object} the fetch argument shape.
		 */
		/**
		 * Whether the placement lists new colleagues (`selectionMode: 'new'`)
		 * and the source can answer it (`fetchNewPeople`).
		 *
		 * @spec openspec/specs/people-widget/spec.md#requirement-the-people-widget-lists-new-colleagues
		 * @return {boolean}
		 */
		isNewMode() {
			return this.content?.selectionMode === 'new' && this.source !== null && typeof this.source.fetchNewPeople === 'function'
		},

		fetchArgs() {
			const filters = Array.isArray(this.content && this.content.filters) ? this.content.filters : []
			if (this.content?.selectionMode === 'new') {
				return {
					selectionMode: 'new',
					since: clampDays(this.content.newSinceDays, NEW_SINCE_DEFAULT, 1, 90),
					until: clampDays(this.content.newUntilDays, NEW_UNTIL_DEFAULT, 0, 30),
					filters,
					excludeDisabled: !(this.content && this.content.excludeDisabled === false),
				}
			}
			return {
				filters,
				excludeDisabled: !(this.content && this.content.excludeDisabled === false),
				showBirthdays: !(this.content && this.content.showBirthdays === false),
				sortBy: (this.content && this.content.sortBy) || 'displayName',
			}
		},

		/**
		 * The cache key of the current argument set.
		 *
		 * @return {string} the serialised arguments.
		 */
		cacheKey() {
			return JSON.stringify({ ...this.fetchArgs, limit: PAGE_SIZE })
		},
	},

	watch: {
		users() {
			if (this.wantsStatuses && this.statusListEmpty) {
				this.loadStatusesOneByOne(false)
			}
		},

		presenceLine: {
			immediate: true,
			handler(note) {
				if (this.presenceInHeader) {
					/**
					 * @event header The card header's note right of the title: the presence line, when
					 * `content.presenceSummaryPlacement` is `header` ('' until it is known).
					 * @type {{note: string}}
					 */
					this.$emit('header', { note })
				}
			},
		},

		fetchArgs: {
			deep: true,
			handler() {
				this.resetPages()
				this.fetchPage(0)
				if (this.serverQuery) {
					this.fetchSearch(0)
				}
			},
		},

		serverQuery(query) {
			clearTimeout(this.searchTimer)
			this.searchSeq++
			this.searchResults = []
			this.searchHasMore = false
			this.searchPending = query !== ''
			if (query) {
				this.searchTimer = setTimeout(() => this.fetchSearch(0), SEARCH_DEBOUNCE_MS)
			}
		},
	},

	mounted() {
		this.fetchPage(0)
		if (this.wantsStatuses) {
			this.loadStatuses(false)
		}
	},

	beforeUnmount() {
		clearTimeout(this.searchTimer)
	},

	methods: {
		t,

		/**
		 * Build a profile link for a uid.
		 *
		 * @param {string} uid the user id.
		 * @return {string} the profile URL.
		 */
		profileUrl(uid) {
			return `/u/${encodeURIComponent(uid)}`
		},

		/**
		 * Two initials for a person: the first letter of the first name and of
		 * the next capitalised word ("Lotte de Graaf" is LG, "Noor El
		 * Idrissi" NE); one letter for a single word.
		 *
		 * @param {object} user the user record.
		 * @return {string}
		 * @spec openspec/specs/people-widget/spec.md#requirement-the-people-widget-can-draw-a-row-of-initials
		 */
		initialsOf(user) {
			const words = String(user.displayName || user.uid || '').trim().split(/\s+/).filter(Boolean)
			if (words.length === 0) {
				return '?'
			}
			const first = words[0].charAt(0)
			const next = words.slice(1).find((word) => word.charAt(0) !== word.charAt(0).toLowerCase())
				|| (words.length > 1 ? words[words.length - 1] : '')
			return (first + next.charAt(0)).toUpperCase()
		},

		/**
		 * A person's role, organisation and start label as one line, joined
		 * by " · ", each only when it would show on its own line.
		 *
		 * @param {object} user the user record.
		 * @return {string} the line, '' when there is nothing to show.
		 * @spec openspec/changes/people-fields-one-line/specs/people-widget/spec.md#requirement-a-people-list-can-put-a-persons-fields-on-one-line
		 */
		oneLineOf(user) {
			const parts = []
			if (this.shows('role') && user.role) {
				parts.push(user.role)
			}
			if (this.shows('organisation') && (user.organisation || user.department)) {
				parts.push(user.organisation || user.department)
			}
			const starts = this.startsLabel(user)
			if (starts) {
				parts.push(starts)
			}
			return parts.join(' · ')
		},

		/**
		 * The day of a person's next birthday from their `birthdate`
		 * (YYYY-MM-DD): days from today (0 is today) and its label, in the
		 * user's language: "Today", "Tomorrow", the weekday up to six days
		 * ahead, else day and month. A 29 February birthday falls on
		 * 28 February in other years.
		 *
		 * @param {object} user the user record.
		 * @param {Date} [now] today, for tests.
		 * @return {{days: number, label: string}|null} null without a birthdate.
		 * @spec openspec/changes/people-birthday-day/specs/people-widget/spec.md#requirement-a-people-list-can-end-each-row-with-the-day-of-the-next-birthday
		 */
		birthdayDayOf(user, now = new Date()) {
			const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(user?.birthdate || ''))
			if (match === null) {
				return null
			}
			const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
			const on = (year) => {
				const month = Number(match[2]) - 1
				const day = Number(match[3])
				const date = new Date(year, month, day)
				return date.getMonth() === month ? date : new Date(year, month, day - 1)
			}
			let next = on(today.getFullYear())
			if (next < today) {
				next = on(today.getFullYear() + 1)
			}
			const days = Math.round((next - today) / 86400000)
			const language = getLanguage()
			const capitalise = (text) => text.charAt(0).toLocaleUpperCase(language) + text.slice(1)
			let label
			if (days <= 1) {
				label = capitalise(new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(days, 'day'))
			} else if (days < 7) {
				label = capitalise(next.toLocaleDateString(language, { weekday: 'long' }))
			} else {
				label = next.toLocaleDateString(language, { day: 'numeric', month: 'short' })
			}
			return { days, label }
		},

		/**
		 * The modifier classes of one initials badge: the signed-in user and
		 * the highlighted users.
		 *
		 * @param {object} user the user record.
		 * @return {object}
		 */
		avatarMarkClass(user) {
			const me = getCurrentUser()
			return {
				'cn-people-widget__initials--me': Boolean(me && me.uid === user.uid),
				'cn-people-widget__initials--highlight': this.highlightUsers.includes(String(user.uid)),
			}
		},

		/**
		 * Whether a standard field line shows under `showFields`.
		 *
		 * @param {string} field the field name.
		 * @return {boolean} true when it shows.
		 */
		/**
		 * A person's presence: their status message (with its emoji), else
		 * the status in words, and the tone it is drawn in.
		 *
		 * @param {object} user the user record.
		 * @return {{label: string, tone: string}}
		 */
		statusOf(user) {
			const entry = this.statuses ? this.statuses[user.uid] : null
			const status = entry ? entry.status : 'offline'
			const message = entry && entry.message ? entry.message : ''
			const tone = this.statusTones[message] || this.statusTones[status] || STATUS_TONES[status] || 'muted'
			if (message) {
				const icon = entry.icon && this.content?.statusIcons !== false ? entry.icon : ''
				return { tone, label: icon ? `${icon} ${message}` : message }
			}
			const labels = {
				online: t('nextcloud-vue', 'Present'),
				away: t('nextcloud-vue', 'Away'),
				dnd: t('nextcloud-vue', 'Do not disturb'),
				busy: t('nextcloud-vue', 'Busy'),
			}
			return { tone, label: labels[status] || t('nextcloud-vue', 'Offline') }
		},

		/**
		 * Read the user statuses: from the source when it answers
		 * `fetchStatuses()`, else from the user_status app. A failed read
		 * leaves everyone offline rather than failing the widget.
		 *
		 * @param {boolean} force Bypass the one-minute cache.
		 * @return {Promise<void>}
		 */
		async loadStatuses(force) {
			try {
				if (this.source && typeof this.source.fetchStatuses === 'function') {
					this.statuses = (await this.source.fetchStatuses()) || {}
				} else {
					const all = await fetchUserStatuses(force)
					this.statusListEmpty = Object.keys(all).length === 0
					this.statuses = all
					await this.loadStatusesOneByOne(force)
				}
			} catch {
				this.statuses = {}
			}
		},

		/**
		 * When the user_status list answered nothing (Nextcloud does so
		 * whenever user enumeration is limited, e.g. to the reader's
		 * groups), read the status of each listed person not known yet.
		 *
		 * @param {boolean} force Bypass the one-minute cache.
		 * @return {Promise<void>}
		 */
		async loadStatusesOneByOne(force) {
			if (!this.statusListEmpty || this.statuses === null) {
				return
			}
			const known = this.statuses
			const uids = (this.users || []).map((user) => user?.uid).filter((uid) => uid && !(uid in known))
			if (uids.length === 0) {
				return
			}
			const found = await fetchUserStatusesOf(uids, force)
			if (Object.keys(found).length > 0) {
				this.statuses = { ...(this.statuses || {}), ...found }
			}
		},

		shows(field) {
			return this.showFields === null || this.showFields[field] === true
		},

		/**
		 * The custom profile fields of a user that have values and are not
		 * switched off in `showFields`.
		 *
		 * @param {object} user the user record.
		 * @return {object[]} the fields.
		 */
		customFieldsOf(user) {
			if (!Array.isArray(user.customFields)) {
				return []
			}
			return user.customFields.filter((field) => field
				&& Array.isArray(field.values)
				&& field.values.length > 0
				&& !(this.showFields && this.showFields[field.key] === false))
		},

		/**
		 * Whether a tag holds the current query, for highlighting.
		 *
		 * @param {string} tag the tag.
		 * @return {boolean} true when it matches.
		 */
		tagMatches(tag) {
			const query = (this.search || '').trim().toLowerCase()
			return query.length >= MIN_SERVER_QUERY && String(tag).toLowerCase().includes(query)
		},

		/**
		 * Search for everyone with this tag.
		 *
		 * @param {string} tag the tag.
		 * @return {void}
		 */
		searchTag(tag) {
			this.search = String(tag)
		},

		/**
		 * Append the next page of users or search results.
		 *
		 * @return {Promise<void>}
		 */
		async loadMore() {
			if (this.loading || !this.canLoadMore) {
				return
			}
			if (this.serverQuery) {
				await this.fetchSearch(this.searchResults.length)
				return
			}
			await this.fetchPage(this.users.length)
		},

		/**
		 * Forget the loaded pages (not the cache).
		 *
		 * @return {void}
		 */
		resetPages() {
			this.users = []
			this.total = 0
			this.hasMore = false
		},

		/**
		 * Drop the cache and refetch from the first page.
		 *
		 * @return {void}
		 */
		forceRefresh() {
			clearPeoplePages(this.cacheKey)
			this.resetPages()
			this.fetchPage(0)
			if (this.serverQuery) {
				this.fetchSearch(0)
			}
			if (this.wantsStatuses) {
				clearUserStatuses()
				this.loadStatuses(true)
			}
		},

		/**
		 * Fetch one page from the configured source, or take it from the
		 * cache while fresh. A missing source or a fetch failure degrades to
		 * the empty / error state without throwing.
		 *
		 * @param {number} offset the page offset.
		 * @return {Promise<void>}
		 */
		async fetchPage(offset) {
			if (!this.source) {
				this.users = []
				return
			}
			if (this.isNewMode) {
				await this.fetchNew()
				return
			}
			const cacheKey = this.cacheKey
			const cached = readPeoplePage(cacheKey, offset)
			if (cached) {
				this.applyPage(cached, offset)
				return
			}
			const seq = ++this.pageSeq
			this.loading = true
			this.error = null
			try {
				const data = await this.source.fetchPeople({
					offset,
					limit: PAGE_SIZE,
					...this.fetchArgs,
				}) || {}
				if (seq !== this.pageSeq) {
					return
				}
				const page = {
					users: Array.isArray(data.users) ? data.users : [],
					total: data.total,
					hasMore: data.hasMore === true,
				}
				storePeoplePage(cacheKey, offset, page)
				this.applyPage(page, offset)
			} catch (err) {
				if (seq !== this.pageSeq) {
					return
				}
				this.error = err
				if (offset === 0) {
					this.users = []
				}
			} finally {
				if (seq === this.pageSeq) {
					this.loading = false
				}
			}
		},

		/**
		 * Read the new colleagues: one answer, newest start first, never paged.
		 * `configured: false` means no start date field exists.
		 *
		 * @spec openspec/specs/people-widget/spec.md#requirement-the-people-widget-lists-new-colleagues
		 * @return {Promise<void>}
		 */
		async fetchNew() {
			const seq = ++this.pageSeq
			this.loading = true
			this.error = null
			try {
				const data = await this.source.fetchNewPeople({ ...this.fetchArgs }) || {}
				if (seq !== this.pageSeq) {
					return
				}
				this.newConfigured = data.configured !== false
				const users = (Array.isArray(data.users) ? data.users : [])
					.map((user) => ({ ...user, uid: user.uid || user.id }))
					.filter((user) => typeof user.uid === 'string' && user.uid !== '')
				this.applyPage({ users, total: users.length, hasMore: false }, 0)
			} catch (err) {
				if (seq !== this.pageSeq) {
					return
				}
				this.error = err
				this.users = []
			} finally {
				if (seq === this.pageSeq) {
					this.loading = false
				}
			}
		},

		/**
		 * "Starts Monday" for a new colleague who has not started yet, else ''
		 * (also '' when `showFields.starts` is `false`).
		 *
		 * @spec openspec/specs/people-widget/spec.md#requirement-the-people-widget-lists-new-colleagues
		 * @spec openspec/changes/people-starts-label-optional/specs/people-widget/spec.md#requirement-a-people-placement-can-leave-out-the-start-label
		 * @param {object} user The person (`starts`, `startDate` YYYY-MM-DD).
		 * @return {string}
		 */
		startsLabel(user) {
			if (this.showFields && this.showFields.starts === false) {
				return ''
			}
			if (!this.isNewMode || user?.starts !== true || typeof user.startDate !== 'string') {
				return ''
			}
			const date = new Date(`${user.startDate}T12:00:00Z`)
			if (isNaN(date.getTime())) {
				return ''
			}
			const weekday = date.toLocaleDateString(getLanguage(), { weekday: 'long', timeZone: 'UTC' })
			return t('nextcloud-vue', 'Starts {weekday}', { weekday })
		},

		/**
		 * Put a fetched or cached page into the loaded set.
		 *
		 * @param {object} page the `{users, total, hasMore}` page.
		 * @param {number} offset the page offset.
		 * @return {void}
		 */
		applyPage(page, offset) {
			this.error = null
			this.users = offset === 0 ? page.users : this.users.concat(page.users)
			this.total = typeof page.total === 'number' ? page.total : this.users.length
			this.hasMore = page.hasMore
		},

		/**
		 * Fetch one page of directory-wide search results. Never cached; a late
		 * answer to an older query is dropped.
		 *
		 * @param {number} offset the index of the first match.
		 * @return {Promise<void>}
		 */
		async fetchSearch(offset) {
			const query = this.serverQuery
			if (!query) {
				return
			}
			const seq = ++this.searchSeq
			this.loading = true
			this.error = null
			try {
				const data = await this.source.searchPeople({
					q: query,
					offset,
					limit: PAGE_SIZE,
					...this.fetchArgs,
				}) || {}
				if (seq !== this.searchSeq) {
					return
				}
				const incoming = Array.isArray(data.users) ? data.users : []
				this.searchResults = offset === 0 ? incoming : this.searchResults.concat(incoming)
				this.searchHasMore = data.hasMore === true
			} catch (err) {
				if (seq === this.searchSeq) {
					this.error = err
				}
			} finally {
				if (seq === this.searchSeq) {
					this.loading = false
					this.searchPending = false
				}
			}
		},
	},
}
</script>

<style scoped>
.cn-people-widget {
	display: flex;
	flex-direction: column;
	height: 100%;
	gap: 8px;
	padding: 8px;
	overflow: hidden;
}

.cn-people-widget__header {
	display: flex;
	gap: 6px;
	align-items: center;
	flex: 0 0 auto;
}

.cn-people-widget__search {
	flex: 1 1 auto;
	padding: 4px 8px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius);
	background: var(--color-main-background);
	color: var(--color-main-text);
}

.cn-people-widget__refresh,
.cn-people-widget__retry,
.cn-people-widget__load-more {
	border: 1px solid var(--color-border);
	background: var(--color-background-hover);
	border-radius: var(--border-radius);
	padding: 2px 8px;
	cursor: pointer;
	font-size: 14px;
	color: var(--color-main-text);
}

.cn-people-widget__items {
	flex: 1 1 auto;
	overflow-y: auto;
	display: grid;
	gap: 8px;
}

.cn-people-widget--list .cn-people-widget__items {
	display: flex;
	flex-direction: column;
}

.cn-people-widget__item {
	display: flex;
	flex-direction: column;
	gap: 6px;
	padding: 6px;
	border-radius: var(--border-radius);
	border: 1px solid transparent;
}

.cn-people-widget--list .cn-people-widget__item {
	flex-direction: row;
	flex-wrap: wrap;
	align-items: center;
}

.cn-people-widget__link {
	display: flex;
	gap: 8px;
	align-items: center;
	min-width: 0;
	color: var(--color-main-text);
	text-decoration: none;
}

.cn-people-widget--list .cn-people-widget__link {
	flex: 1 1 auto;
	gap: var(--cn-people-list-gap, 8px);
}

.cn-people-widget__list-initials {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	flex: none;
	width: var(--cn-people-list-initials-size, 32px);
	height: var(--cn-people-list-initials-size, 32px);
	border-radius: 50%;
	background: var(--cn-people-list-initials-bg, var(--color-primary-element-light));
	color: var(--cn-people-list-initials-fg, var(--color-primary-element-light-text));
	font-size: var(--cn-people-list-initials-font-size, 12px);
	font-weight: 700;
	line-height: 1;
}

.cn-people-widget__list-initials--picture {
	box-sizing: content-box;
	border: var(--cn-people-list-picture-border, 0 none);
	border-radius: var(--cn-people-list-picture-radius, 50%);
	box-shadow: var(--cn-people-list-picture-ring, none);
}

.cn-people-widget--card .cn-people-widget__link,
.cn-people-widget--grid .cn-people-widget__link {
	flex-direction: column;
	text-align: center;
}

.cn-people-widget__fields {
	display: flex;
	flex-direction: column;
	gap: 4px;
	min-width: 0;
}

.cn-people-widget--card .cn-people-widget__fields {
	align-items: center;
	text-align: center;
}

.cn-people-widget__tags {
	display: flex;
	flex-wrap: wrap;
	gap: 4px;
	margin: 0;
	padding: 0;
	list-style: none;
}

.cn-people-widget--card .cn-people-widget__tags {
	justify-content: center;
}

.cn-people-widget__tag {
	padding: 0 8px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-pill, 999px);
	background: var(--color-main-background);
	color: var(--color-main-text);
	font-size: 12px;
	line-height: 20px;
	cursor: pointer;
}

.cn-people-widget__tag:hover,
.cn-people-widget__tag:focus-visible {
	background: var(--color-background-hover);
}

.cn-people-widget__tag--match {
	border-color: var(--color-primary-element);
	background: var(--color-primary-element-light);
	color: var(--color-primary-element-light-text, var(--color-main-text));
	font-weight: 600;
}

.cn-people-widget--card .cn-people-widget__item {
	border: 1px solid var(--color-border);
	background: var(--color-main-background);
	min-height: 200px;
}

.cn-people-widget__item:hover,
.cn-people-widget__item:focus-within {
	background: var(--color-background-hover);
	border-color: var(--color-border);
}

.cn-people-widget--avatars {
	flex-direction: row;
	flex-wrap: wrap;
	align-items: center;
	gap: 16px;
}

.cn-people-widget--avatars .cn-people-widget__presence {
	margin: 0;
	font-size: 14px;
	text-align: start;
}

.cn-people-widget__avatars {
	display: flex;
	align-items: center;
	flex: 0 1 auto;
	flex-wrap: wrap;
	/* The first badge's overlap is given back so the row starts flush. */
	padding-inline-start: var(--cn-people-avatars-overlap, 6px);
}

.cn-people-widget__initials {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	box-sizing: border-box;
	width: var(--cn-people-avatars-size, 34px);
	height: var(--cn-people-avatars-size, 34px);
	margin-inline-start: calc(-1 * var(--cn-people-avatars-overlap, 6px));
	border: 2px solid var(--cn-people-avatars-ring, var(--color-main-background));
	border-radius: 50%;
	background: var(--cn-people-avatars-bg, var(--color-primary-element-light));
	color: var(--cn-people-avatars-fg, var(--color-primary-element-light-text));
	font-size: 12px;
	font-weight: 700;
	line-height: 1;
	text-decoration: none;
}

.cn-people-widget__initials--me {
	background: var(--cn-people-avatars-me-bg, var(--color-primary-element));
	color: var(--cn-people-avatars-me-fg, var(--color-primary-element-text));
}

.cn-people-widget__initials--highlight {
	background: var(--cn-people-avatars-highlight-bg, var(--color-warning));
	color: var(--cn-people-avatars-highlight-fg, var(--color-main-text));
}

.cn-people-widget__avatar {
	border-radius: 50%;
	object-fit: cover;
	background: var(--color-background-darker);
}

.cn-people-widget__meta {
	display: flex;
	flex-direction: column;
	gap: 2px;
	min-width: 0;
}

.cn-people-widget__name {
	font-weight: 600;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	max-width: 100%;
}

.cn-people-widget__presence {
	color: var(--color-text-maxcontrast);
	flex: 0 0 auto;
	font-size: 13px;
	margin: 0 0 4px;
	text-align: end;
}

.cn-people-widget__status {
	flex: 0 0 auto;
	font-size: 13px;
	font-weight: 500;
	margin-inline-start: auto;
	white-space: nowrap;
}

.cn-people-widget__day {
	flex: 0 0 auto;
	margin-inline-start: auto;
	padding: var(--cn-people-day-padding, 2px 10px);
	border-radius: var(--cn-people-day-radius, 12px);
	background: var(--cn-people-day-bg, var(--color-background-dark));
	color: var(--cn-people-day-fg, var(--color-main-text));
	font-size: 13px;
	font-weight: 600;
	white-space: nowrap;
}

.cn-people-widget__day--today {
	background: var(--cn-people-day-today-bg, var(--color-primary-element-light));
	color: var(--cn-people-day-today-fg, var(--color-primary-element-light-text));
}

.cn-people-widget__status--success {
	color: var(--cn-people-status-success-color, var(--color-success-text, var(--color-success)));
}

.cn-people-widget__status--warning {
	color: var(--cn-people-status-warning-color, var(--color-warning-text, var(--color-warning)));
}

.cn-people-widget__status--error {
	color: var(--cn-people-status-error-color, var(--color-error-text, var(--color-error)));
}

.cn-people-widget__status--muted {
	color: var(--cn-people-status-muted-color, var(--color-text-maxcontrast));
}

.cn-people-widget__status--info {
	color: var(--cn-people-status-info-color, var(--color-primary-element));
}

.cn-people-widget__status--dot {
	display: inline-flex;
	align-items: center;
	gap: 6px;
}

.cn-people-widget__status--dot::before {
	content: '';
	flex: none;
	width: var(--cn-people-status-dot-size, 8px);
	height: var(--cn-people-status-dot-size, 8px);
	border-radius: 50%;
	background: currentColor;
}

.cn-people-widget__sub {
	font-size: 12px;
	color: var(--color-text-maxcontrast);
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.cn-people-widget__state {
	flex: 1 1 auto;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 8px;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
	padding: 16px;
	text-align: center;
}

.cn-people-widget__footer {
	flex: 0 0 auto;
	display: flex;
	justify-content: center;
	padding-top: 4px;
}
</style>
