<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-nc-widget-widget" :class="{ 'cn-nc-widget-widget--horizontal': displayMode === 'horizontal' }">
		<header v-if="showsHeader" class="cn-nc-widget-widget__header" data-testid="cn-nc-widget-header">
			<img
				v-if="widgetIconUrl"
				class="cn-nc-widget-widget__header-icon"
				:src="widgetIconUrl"
				alt="">
			<span class="cn-nc-widget-widget__header-title">{{ widgetTitle }}</span>
		</header>

		<!--
			Native callback container — always present but hidden until the
			OCA.Dashboard callback mounts into it. Keeping it mounted avoids a
			flicker when the native path wins after the API list has painted.

			The `--horizontal` reskin class lives on the ROOT element, not here:
			native widget callbacks mount via `new Vue(...).$mount(el)`, which
			REPLACES this element in the live DOM with the callback's own root
			node — any class we put directly on it is discarded along with the
			element itself, so it can never appear in the rendered page.
		-->
		<div
			v-show="mode === 'native'"
			ref="nativeContainer"
			class="cn-nc-widget-widget__native" />

		<div
			v-if="mode !== 'native'"
			class="cn-nc-widget-widget__body"
			:class="bodyClass">
			<div v-if="loading" class="cn-nc-widget-widget__state">
				{{ t('nextcloud-vue', 'Loading…') }}
			</div>

			<div v-else-if="!widgetId && !preview" class="cn-nc-widget-widget__state">
				{{ t('nextcloud-vue', 'No widget selected') }}
			</div>

			<div v-else-if="notRegistered" class="cn-nc-widget-widget__state" data-testid="nc-widget-not-registered">
				{{ t('nextcloud-vue', 'This widget is not available: the app that provides it is not installed or not enabled.') }}
			</div>

			<div v-else-if="unsupported" class="cn-nc-widget-widget__state" data-testid="nc-widget-unsupported">
				{{ t('nextcloud-vue', 'This widget can only be shown on the Nextcloud dashboard itself.') }}
			</div>

			<div
				v-else-if="shownItems.length === 0"
				class="cn-nc-widget-widget__state cn-nc-widget-widget__state--empty"
				data-testid="nc-widget-empty">
				<span>{{ emptyText }}</span>
				<!-- The widget's own "more" button (Nextcloud's widget list), as its dashboard shows it. -->
				<a
					v-if="moreButton"
					class="cn-nc-widget-widget__more"
					data-testid="nc-widget-more"
					:href="moreButton.link">
					{{ moreButton.text }}
				</a>
			</div>

			<template v-else>
				<a
					v-for="(item, idx) in shownItems"
					:key="item.sinceId || item.id || idx"
					class="cn-nc-widget-widget__item"
					:class="[itemClass, toneClass(item), { 'cn-nc-widget-widget__item--marked': isMarked }]"
					:href="item.link || '#'"
					:title="itemTitleOf(item)">
					<span v-if="isMarked" class="cn-nc-widget-widget__item-mark" data-testid="nc-widget-item-mark" />
					<span v-else class="cn-nc-widget-widget__item-icon-wrap">
						<span
							v-if="showsInitials"
							class="cn-nc-widget-widget__item-initials"
							data-testid="nc-widget-item-initials"
							aria-hidden="true">{{ initialsOfItem(item) }}</span>
						<img
							v-else-if="item.iconUrl"
							class="cn-nc-widget-widget__item-icon"
							:src="item.iconUrl"
							alt="">
						<img
							v-if="item.overlayIconUrl"
							class="cn-nc-widget-widget__item-overlay"
							:src="item.overlayIconUrl"
							alt="">
					</span>
					<span class="cn-nc-widget-widget__item-text">
						<span class="cn-nc-widget-widget__item-title">{{ itemTitleOf(item) }}</span>
						<span v-if="itemMetaOf(item)" class="cn-nc-widget-widget__item-subtitle">{{ itemMetaOf(item) }}</span>
					</span>
				</a>
				<!-- With a `limit`, the rest is one link away (`showAllUrl`, else the widget's own page). -->
				<a
					v-if="showAllHref"
					class="cn-nc-widget-widget__show-all"
					data-testid="nc-widget-show-all"
					:href="showAllHref">
					{{ showAllLabel }}
				</a>
			</template>
		</div>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { widgetLoaded } from '../../mixins/widgetLoaded.js'
import { firstFilled } from '../../utils/fillTemplate.js'
import { initialsOf } from '../../utils/initials.js'
import { fetchNcDashboardWidgetList } from '../../utils/ncDashboardWidgetList.js'
import { loadNcWidgetItems } from '../../utils/ncWidgetSource.js'

/** The tones `content.itemTones` may give an item. */
const ITEM_TONES = ['success', 'info', 'neutral', 'warning', 'error']

const API_ITEM_LIMIT = 7

/** How often, and how many times, a late native callback is looked for (REQ-WDG-019: 200 ms x 15, ~3 s). */
const CALLBACK_POLL_MS = 200
const CALLBACK_POLL_TRIES = 15

/**
 * Read the global `OCA.Dashboard` registry without assuming it exists.
 *
 * @return {object|null} the `OCA.Dashboard` object, or `null` when absent.
 */
function getDashboardGlobal() {
	if (typeof window === 'undefined') {
		return null
	}
	const oca = window.OCA
	return oca && oca.Dashboard ? oca.Dashboard : null
}

/**
 * CnNcWidgetWidget — proxies any native Nextcloud Dashboard widget into a
 * dashboard grid cell.
 *
 * Two-mode rendering (decoupling seam — reads NC directly, no app bridge):
 *  - **native** — when the widget bundle has registered a callback on the
 *    global `OCA.Dashboard` (`getWidget(id)` / `widgets[id]`), the callback is
 *    handed the render container and paints itself (native fast-path).
 *  - **api** — otherwise the OCS Dashboard endpoint
 *    `/apps/dashboard/api/v{1,2}/widget-items` is fetched directly via
 *    the widget source (`ncWidgetSource`) and a flat item list is rendered.
 *
 * The header title + icon come from the dashboard widget metadata
 * (`OCA.Dashboard` registry, falling back to the configured `widgetId`). When
 * no `widgetId` is configured the widget renders an empty state and never hits
 * the network.
 *
 * @spec openspec/specs/cn-widget-library/spec.md
 */
export default {
	name: 'CnNcWidgetWidget',

	mixins: [widgetLoaded],

	inject: {
		/** Whether the hosting card draws a title row (CnWidgetWrapper). */
		cnWidgetTitled: { default: null },
	},

	props: {
		/**
		 * Persisted widget content `{widgetId, displayMode, limit?, showAll?, showAllUrl?, showAllLabel?, showHeader?, excludeApps?, excludeTypes?, itemTones?, itemLayout?}`.
		 * `excludeApps` (`["systemtags"]`) and `excludeTypes` leave out the
		 * items of those apps or types (an item's own `app` / `type`, else the
		 * app in its link or icon URL); the list then comes from the items API.
		 * `showHeader: false` drops the widget's own header (icon and title);
		 * it is dropped too when the hosting card draws a title row.
		 * `limit` is the most items shown (the list then comes from the items
		 * API, so it fits its cell); `showAllUrl` / `showAllLabel` the link to
		 * the rest (default the widget's own page and "Show all"); `showAll: false`
		 * keeps the limit but draws no such link.
		 * `itemTitle` / `itemMeta` (a template or a list of fallbacks, e.g.
		 * `"{title}: {subtitle}"` and `"{since|relative:time-today}"`) write an
		 * item's title and grey line from its fields; `{since}` is the moment in
		 * its numeric `sinceId` (seconds). Default: the item's title and subtitle.
		 * `itemSort: 'newest'` lists the items newest `since` first.
		 * `attentionWhen: true` reports `header` `{ attention }` while any item
		 * shows (an unread mail), for the hosting card's attention mark.
		 *
		 * @type {object}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * The widget is a miniature in a widget picker: it lists
		 * `content.sampleItems` under `content.sampleTitle` and reads nothing
		 * (no items API, no native callback).
		 */
		preview: {
			type: Boolean,
			default: false,
		},
	},

	emits: ['header'],

	data() {
		return {
			/** @type {'pending'|'native'|'api'} the resolved mounting mode. */
			mode: 'pending',
			/**
			 * Whether the items API has no entry for this widget at all.
			 *
			 * Not the same as an empty list. A widget whose provider implements
			 * only `IWidget` (no `IAPIWidget`/`IAPIWidgetV2`) declares
			 * `itemApiVersions: []` and is simply ABSENT from the widget-items
			 * response, while a widget with nothing to show right now comes
			 * back as its own key holding an empty list. The Tasks app's widget
			 * is the first kind: with no native callback registered on the page
			 * it can never render a single item here, and saying "No items
			 * available" under it told the reader their task list was empty.
			 *
			 * @type {boolean}
			 */
			unsupported: false,
			/**
			 * Whether Nextcloud's widget list has no such widget: its app is
			 * not installed or not enabled (only set from a list that answered).
			 *
			 * @type {boolean}
			 */
			notRegistered: false,
			/** @type {string} The widget's own text for an empty list (`emptyContentMessage`). */
			emptyContentMessage: '',
			/** @type {Array<{type: string, text: string, link: string}>} The widget's buttons from Nextcloud's widget list. */
			listedButtons: [],
			loading: false,
			items: [],
		}
	},

	computed: {
		/**
		 * The configured native widget id.
		 *
		 * @return {string} the widget id (empty when unset).
		 */
		widgetId() {
			return typeof (this.content && this.content.widgetId) === 'string' ? this.content.widgetId : ''
		},

		/**
		 * The item list orientation.
		 *
		 * @return {string} `horizontal` or `vertical`.
		 */
		displayMode() {
			return (this.content && this.content.displayMode) === 'horizontal' ? 'horizontal' : 'vertical'
		},

		/**
		 * The native widget metadata from the `OCA.Dashboard` global.
		 *
		 * @return {object|null} the widget metadata, or `null`.
		 */
		widgetMeta() {
			const dashboard = getDashboardGlobal()
			if (!dashboard || !this.widgetId) {
				return null
			}
			if (typeof dashboard.getWidget === 'function') {
				return dashboard.getWidget(this.widgetId) || null
			}
			if (dashboard.widgets && typeof dashboard.widgets === 'object') {
				return dashboard.widgets[this.widgetId] || null
			}
			return null
		},

		/**
		 * The items API versions the widget declares (`itemApiVersions` in
		 * Nextcloud's widget list, when the host put it on `OCA.Dashboard`),
		 * or null when unknown.
		 *
		 * @spec openspec/specs/nc-widget-v1-items/spec.md
		 * @return {number[]|null}
		 */
		declaredItemApiVersions() {
			const versions = this.widgetMeta && this.widgetMeta.itemApiVersions
			return Array.isArray(versions) ? versions.map(Number) : null
		},

		/**
		 * Whether the widget draws its own header: not with
		 * `content.showHeader: false`, nor inside a card that draws a title.
		 *
		 * @spec openspec/specs/nc-widget-header/spec.md#requirement-a-nextcloud-widget-draws-no-second-heading
		 * @return {boolean}
		 */
		showsHeader() {
			if (this.content && this.content.showHeader === false) {
				return false
			}
			return !(typeof this.cnWidgetTitled === 'function' && this.cnWidgetTitled())
		},

		/**
		 * The header title.
		 *
		 * @return {string} the title.
		 */
		widgetTitle() {
			if (this.preview && typeof this.content?.sampleTitle === 'string' && this.content.sampleTitle !== '') {
				return this.content.sampleTitle
			}
			return (this.widgetMeta && this.widgetMeta.title) || this.widgetId || t('nextcloud-vue', 'Widget')
		},

		/**
		 * The header icon URL.
		 *
		 * @return {string} the icon URL (empty when none).
		 */
		widgetIconUrl() {
			return (this.widgetMeta && this.widgetMeta.iconUrl) || ''
		},

		/**
		 * The most items the list shows (`content.limit`), or 0 for no limit.
		 * A limit lets the widget fit a dashboard cell instead of scrolling
		 * inside it.
		 *
		 * @spec openspec/specs/nc-widget/spec.md#requirement-a-nextcloud-widget-shows-at-most-its-limit
		 * @return {number} the limit.
		 */
		itemLimit() {
			const limit = Number(this.content && this.content.limit)
			return Number.isInteger(limit) && limit > 0 ? limit : 0
		},

		/**
		 * The items drawn: at most `itemLimit`.
		 *
		 * @return {object[]} the items.
		 */
		shownItems() {
			let kept = this.hasExclusions ? this.items.filter((item) => !this.isExcluded(item)) : this.items
			// `content.itemSort: 'newest'`: newest `since` first, items without one last.
			if (this.sortsNewest) {
				kept = kept
					.map((item, index) => ({ item, index, since: this.itemFields(item).since }))
					.sort((a, b) => ((b.since ?? -Infinity) - (a.since ?? -Infinity)) || (a.index - b.index))
					.map((entry) => entry.item)
			}
			return this.itemLimit > 0 ? kept.slice(0, this.itemLimit) : kept
		},

		/**
		 * The apps and item types `content.excludeApps` / `content.excludeTypes`
		 * leave out, lower-cased.
		 *
		 * @spec openspec/specs/nc-widget/spec.md#requirement-a-nextcloud-widget-can-leave-out-items-of-an-app-or-type
		 * @return {{apps: string[], types: string[]}}
		 */
		exclusions() {
			const list = (value) => (Array.isArray(value) ? value : (typeof value === 'string' && value !== '' ? [value] : []))
				.filter((entry) => typeof entry === 'string' && entry !== '')
				.map((entry) => entry.toLowerCase())
			return { apps: list(this.content && this.content.excludeApps), types: list(this.content && this.content.excludeTypes) }
		},

		/**
		 * How many items to ask the API for: the limit (or the default), and
		 * more while items are left out, so a filtered list still fills it.
		 *
		 * @return {number}
		 */
		requestLimit() {
			const base = this.itemLimit > 0 ? this.itemLimit : API_ITEM_LIMIT
			return this.hasExclusions ? Math.max(base * 3, 20) : base
		},

		/** @return {boolean} Whether any app or type is left out. */
		hasExclusions() {
			return this.exclusions.apps.length > 0 || this.exclusions.types.length > 0
		},

		/**
		 * `content.itemLayout: 'marked'`: each row is a coloured bar, a title and
		 * a grey meta line, without the item's icon or thumbnail.
		 *
		 * @spec openspec/specs/nc-widget-marked-rows/spec.md#requirement-a-nextcloud-widget-can-draw-its-items-as-marked-rows
		 * @return {boolean}
		 */
		isMarked() {
			return Boolean(this.content && this.content.itemLayout === 'marked')
		},

		/**
		 * `content.itemIcon: 'initials'`: each row shows a tile with the initials
		 * of its title instead of the item's icon or avatar image.
		 *
		 * @spec openspec/changes/nc-widget-initials-icons/specs/nc-widget-initials-icons/spec.md#requirement-a-nextcloud-widget-can-draw-initials-instead-of-item-icons
		 * @return {boolean}
		 */
		showsInitials() {
			return Boolean(this.content && this.content.itemIcon === 'initials')
		},

		/**
		 * `content.itemSort: 'newest'`: the items newest first by the moment of
		 * their numeric `sinceId`, whatever order the providing app sent.
		 *
		 * @spec openspec/specs/nc-widget-item-sort/spec.md#requirement-a-nextcloud-widget-can-list-its-items-newest-first
		 * @return {boolean}
		 */
		sortsNewest() {
			return Boolean(this.content && this.content.itemSort === 'newest')
		},

		/**
		 * Whether `content.itemTitle` or `content.itemMeta` is set.
		 *
		 * @return {boolean}
		 */
		hasItemTemplates() {
			const set = (value) => (typeof value === 'string' && value !== '') || (Array.isArray(value) && value.length > 0)
			return Boolean(this.content && (set(this.content.itemTitle) || set(this.content.itemMeta)))
		},

		/**
		 * Where "Show all" goes: `content.showAllUrl`, else the page the widget
		 * names itself (its `url`). Only with a limit and without
		 * `content.showAll: false`; '' for no link.
		 *
		 * @spec openspec/specs/nc-widget/spec.md#requirement-a-nextcloud-widget-shows-at-most-its-limit
		 * @spec openspec/specs/nc-widget/spec.md#requirement-a-limited-nextcloud-widget-can-leave-out-its-show-all-link
		 * @return {string} the URL.
		 */
		showAllHref() {
			// `content.showAll: false` keeps the list to its limit without the link,
			// for a card whose header already links to the rest.
			if (this.itemLimit === 0 || (this.content && this.content.showAll === false)) {
				return ''
			}
			const own = this.content && typeof this.content.showAllUrl === 'string' ? this.content.showAllUrl : ''
			return own || (this.widgetMeta && typeof this.widgetMeta.url === 'string' ? this.widgetMeta.url : '')
		},

		/**
		 * The "Show all" text (`content.showAllLabel`, else the library's).
		 *
		 * @return {string} the label.
		 */
		showAllLabel() {
			const label = this.content && this.content.showAllLabel
			return typeof label === 'string' && label !== '' ? label : t('nextcloud-vue', 'Show all')
		},

		/**
		 * The empty-list text: the widget's own `emptyContentMessage`, else the library's.
		 *
		 * @spec openspec/specs/nc-widget/spec.md#requirement-an-empty-nextcloud-widget-says-it-in-its-own-words
		 * @return {string}
		 */
		emptyText() {
			return this.emptyContentMessage || t('nextcloud-vue', 'No items available')
		},

		/**
		 * The widget's "more" button (`type: 'more'`) with a text and a link,
		 * from its metadata on `OCA.Dashboard` or Nextcloud's widget list; null without one.
		 *
		 * @spec openspec/specs/nc-widget/spec.md#requirement-an-empty-nextcloud-widget-says-it-in-its-own-words
		 * @return {{text: string, link: string}|null}
		 */
		moreButton() {
			const own = this.widgetMeta && Array.isArray(this.widgetMeta.buttons) ? this.widgetMeta.buttons : []
			const button = [...own, ...this.listedButtons].find((entry) => entry && entry.type === 'more'
				&& typeof entry.link === 'string' && entry.link !== '' && typeof entry.text === 'string' && entry.text !== '')
			return button ? { text: button.text, link: button.link } : null
		},

		/**
		 * The body orientation CSS modifier class.
		 *
		 * @return {string} the body class.
		 */
		bodyClass() {
			return `cn-nc-widget-widget__body--${this.displayMode}`
		},

		/**
		 * The item orientation CSS modifier class.
		 *
		 * @return {string} the item class.
		 */
		itemClass() {
			return `cn-nc-widget-widget__item--${this.displayMode}`
		},

		/**
		 * Whether the card needs the reader's action (`content.attentionWhen:
		 * true`): any item shown, such as an unread mail. Null when the
		 * content does not ask, so a card that never asks says nothing.
		 *
		 * @return {boolean|null}
		 * @spec openspec/specs/nc-widget/spec.md#requirement-a-nextcloud-widget-can-say-it-needs-action
		 */
		attentionValue() {
			if (this.content?.attentionWhen !== true) {
				return null
			}
			return !this.preview && this.mode === 'api' && this.shownItems.length > 0
		},
	},

	watch: {
		/** The card's attention mark follows the items shown. */
		attentionValue: {
			immediate: true,
			handler(value) {
				if (value === null) {
					return
				}
				/**
				 * @event header Whether the card needs the reader's action, for
				 * the hosting card's attention mark (`content.attentionWhen: true`).
				 * @type {{attention: boolean}}
				 */
				this.$emit('header', { attention: value })
			},
		},
	},

	mounted() {
		this.tryMount()
	},

	beforeUnmount() {
		this.stopCallbackPoll()
	},

	methods: {
		/**
		 * Whether an item belongs to an app or type the content leaves out: its
		 * own `app` / `type` / `objectType`, else the app in an `/apps/<app>/`
		 * part of its link or icons.
		 *
		 * @spec openspec/specs/nc-widget/spec.md#requirement-a-nextcloud-widget-can-leave-out-items-of-an-app-or-type
		 * @param {object} item A widget item.
		 * @return {boolean}
		 */
		isExcluded(item) {
			if (!item || typeof item !== 'object') {
				return false
			}
			const { apps, types } = this.exclusions
			const kinds = this.kindsOf(item)
			if (apps.length > 0 && kinds.apps.some((app) => apps.includes(app))) {
				return true
			}
			return types.length > 0 && kinds.types.some((type) => types.includes(type))
		},

		/**
		 * What an item is, lower case: its own `type` / `objectType`, and its
		 * own `app` or the app in an `/apps/<app>/` part of its icons or link.
		 *
		 * @param {object} item A widget item.
		 * @return {{apps: string[], types: string[]}}
		 */
		kindsOf(item) {
			const own = (value) => (typeof value === 'string' ? value.toLowerCase() : '')
			// The icons first: the activity app sets them from the activity's own app.
			const apps = [own(item.app)]
			for (const url of [item.iconUrl, item.overlayIconUrl, item.link]) {
				const match = typeof url === 'string' ? url.match(/\/apps\/([a-z0-9_-]+)\//i) : null
				if (match) {
					apps.push(match[1].toLowerCase())
				}
			}
			return { apps: apps.filter((app) => app !== ''), types: [own(item.type), own(item.objectType)].filter((type) => type !== '') }
		},

		/**
		 * The item's class for its tone (`content.itemTones`), keyed by its
		 * type first, then its app; '' without a match.
		 *
		 * @spec openspec/specs/nc-widget-item-tones/spec.md#requirement-a-nextcloud-widget-item-can-take-a-tone-from-its-app-or-type
		 * @param {object} item A widget item.
		 * @return {string}
		 */
		toneClass(item) {
			const map = this.content && this.content.itemTones
			if (!map || typeof map !== 'object' || !item || typeof item !== 'object') {
				return ''
			}
			const kinds = this.kindsOf(item)
			for (const key of [...kinds.types, ...kinds.apps]) {
				const tone = Object.keys(map).find((name) => name.toLowerCase() === key)
				if (tone && ITEM_TONES.includes(map[tone])) {
					return `cn-nc-widget-widget__item--tone-${map[tone]}`
				}
			}
			return ''
		},

		t,

		/**
		 * The fields an item template reads: the item's own, plus `since`, the
		 * moment (milliseconds) its numeric `sinceId` (Unix seconds) names, when it is one.
		 *
		 * @spec openspec/specs/nc-widget-item-templates/spec.md#requirement-a-nextcloud-widget-can-write-its-item-lines-from-templates
		 * @param {object} item A widget item.
		 * @return {object} The template fields.
		 */
		itemFields(item) {
			const raw = item && item.sinceId
			const seconds = (typeof raw === 'number' || (typeof raw === 'string' && /^\d{9,11}$/.test(raw))) ? Number(raw) : NaN
			const since = Number.isFinite(seconds) && seconds >= 1e8 && seconds < 1e11 ? seconds * 1000 : null
			return { ...item, since }
		},

		/**
		 * Fill `content[key]` (a template or a list of fallbacks) for an item;
		 * `null` when the option is not set.
		 *
		 * @param {object} item A widget item.
		 * @param {string} key `itemTitle` or `itemMeta`.
		 * @return {string|null} The text, or null without the option.
		 */
		fillItemTemplate(item, key) {
			const templates = this.content && this.content[key]
			const usable = typeof templates === 'string' ? templates !== '' : Array.isArray(templates) && templates.length > 0
			return usable ? firstFilled(templates, this.itemFields(item)) : null
		},

		/**
		 * The item's title line: `content.itemTitle` filled, falling back to the
		 * item's own title when the template does not fill.
		 *
		 * @spec openspec/specs/nc-widget-item-templates/spec.md#requirement-a-nextcloud-widget-can-write-its-item-lines-from-templates
		 * @param {object} item A widget item.
		 * @return {string} The title.
		 */
		itemTitleOf(item) {
			const filled = this.fillItemTemplate(item, 'itemTitle')
			return filled || (item && item.title) || ''
		},

		/**
		 * The initials an item's tile shows with `content.itemIcon: 'initials'`:
		 * the first letters of the first and last word of its title, or two
		 * letters of a one-word title.
		 *
		 * @param {object} item A widget item.
		 * @return {string} The initials.
		 */
		initialsOfItem(item) {
			return initialsOf(this.itemTitleOf(item), 2)
		},

		/**
		 * The item's grey line: `content.itemMeta` filled ('' when it does not
		 * fill), else the item's subtitle.
		 *
		 * @spec openspec/specs/nc-widget-item-templates/spec.md#requirement-a-nextcloud-widget-can-write-its-item-lines-from-templates
		 * @param {object} item A widget item.
		 * @return {string} The meta line.
		 */
		itemMetaOf(item) {
			const filled = this.fillItemTemplate(item, 'itemMeta')
			return filled === null ? ((item && item.subtitle) || '') : filled
		},

		/**
		 * Resolve the mounting mode. Prefers the native `OCA.Dashboard`
		 * callback fast-path; otherwise falls back to the OCS item list.
		 *
		 * @return {void}
		 */
		tryMount() {
			if (this.preview) {
				this.mode = 'api'
				this.items = Array.isArray(this.content?.sampleItems) ? this.content.sampleItems : []
				return
			}
			if (!this.widgetId) {
				this.mode = 'api'
				this.items = []
				return
			}
			// The native callback paints its own opaque markup, so `displayMode`
			// (bodyClass/itemClass below) has no effect on it — only the API
			// item list honours the vertical/horizontal setting. Horizontal mode
			// must therefore skip the native fast-path, or the "Horizontal
			// (cards)" option would silently do nothing for the (common) case
			// where the widget has a registered native callback.
			// A `limit` also takes the API list first: the native callback paints
			// as many items as it likes. Its fallback to native stays.
			// Leaving items out works on the API list only, so it skips native too.
			// So does the marked row layout: the native markup cannot take it.
			// Nor can it take initials tiles instead of the item icons.
			// Item templates write the API list's rows, so they skip native too.
			if (this.displayMode !== 'horizontal' && this.itemLimit === 0 && !this.hasExclusions && !this.isMarked && !this.showsInitials && !this.hasItemTemplates && !this.sortsNewest) {
				const callback = this.resolveNativeCallback()
				if (typeof callback === 'function') {
					this.mountNative(callback)
					return
				}
			}
			this.mode = 'api'
			this.loadApiItems()
			if (this.displayMode !== 'horizontal' && this.itemLimit === 0 && !this.hasExclusions && !this.isMarked && !this.showsInitials) {
				this.startCallbackPoll()
			}
		},

		/**
		 * Watch for a native callback that registers after mount: every 200 ms,
		 * at most 15 times. When it appears the widget switches to native mode
		 * and the API list is hidden; after the last try the API list stays and
		 * no further checks happen.
		 *
		 * @spec openspec/specs/widgets/spec.md#REQ-WDG-019
		 * @return {void}
		 */
		startCallbackPoll() {
			this.stopCallbackPoll()
			let tries = 0
			this.callbackPoll = setInterval(() => {
				tries++
				if (this.mode === 'native') {
					this.stopCallbackPoll()
					return
				}
				const callback = this.resolveNativeCallback()
				if (typeof callback === 'function') {
					this.stopCallbackPoll()
					this.mountNative(callback)
					return
				}
				if (tries >= CALLBACK_POLL_TRIES) {
					this.stopCallbackPoll()
				}
			}, CALLBACK_POLL_MS)
		},

		/**
		 * Stop the late-callback watch, if it runs.
		 *
		 * @spec openspec/specs/widgets/spec.md#REQ-WDG-019
		 * @return {void}
		 */
		stopCallbackPoll() {
			if (this.callbackPoll) {
				clearInterval(this.callbackPoll)
				this.callbackPoll = null
			}
		},

		/**
		 * Look up a native render callback on the `OCA.Dashboard` global.
		 *
		 * @return {((el: HTMLElement, ctx: {widget: object}) => unknown)|null} the callback, or `null` when none is registered.
		 */
		resolveNativeCallback() {
			const dashboard = getDashboardGlobal()
			if (!dashboard) {
				return null
			}
			if (this.widgetMeta && typeof this.widgetMeta.callback === 'function') {
				return this.widgetMeta.callback
			}
			if (dashboard.callbacks && typeof dashboard.callbacks[this.widgetId] === 'function') {
				return dashboard.callbacks[this.widgetId]
			}
			return null
		},

		/**
		 * Mount the widget natively by invoking its registered callback with
		 * our render container.
		 *
		 * @param {(el: HTMLElement, ctx: {widget: object}) => unknown} callback the native render callback.
		 * @return {void}
		 */
		mountNative(callback) {
			this.stopCallbackPoll()
			this.mode = 'native'
			this.$nextTick(() => {
				const container = this.$refs.nativeContainer
				if (!container) {
					return
				}
				// Native callback failed — fall back to the API list.
				const fallback = () => {
					this.mode = 'api'
					this.loadApiItems()
				}
				try {
					// NC dashboard widgets are registered as
					// `register(id, (el, { widget }) => …)` — the second argument
					// MUST be the `{ widget }` envelope, not the bare metadata, or
					// the widget destructures `widget` as undefined and throws on
					// first use (e.g. `widget.title`).
					const result = callback(container, { widget: this.widgetMeta || {} })
					// Most widget callbacks are async; a synchronous try/catch
					// can't see a rejected promise, so wire the fallback to it too.
					if (result && typeof result.then === 'function') {
						result.catch(fallback)
					}
				} catch {
					fallback()
				}
			})
		},

		/**
		 * Fetch the API fallback list directly from the OCS Dashboard
		 * endpoint. Malformed or failed responses collapse to an empty list
		 * (the empty state) instead of throwing. A widget that declares its
		 * items API versions is asked on the one it serves (v2, else v1), and
		 * one that declares none is not asked; otherwise v2 first, then v1 for
		 * a widget that only v1 serves.
		 *
		 * @spec openspec/specs/nc-widget-v1-items/spec.md
		 * @spec openspec/specs/nc-widget-v1-items/spec.md
		 * @return {Promise<void>}
		 */
		async loadApiItems() {
			this.loading = true
			const declared = this.declaredItemApiVersions
			if (declared !== null && !declared.includes(2)) {
				await this.loadDeclaredItems(declared.includes(1))
				return
			}
			try {
				// The v2 widget-items API only returns an entry for widgets
				// whose server-side provider implements `IAPIWidgetV2` — plenty
				// of native dashboard widgets are JS-callback-only (`IWidget`)
				// and never appear in this response at all, which looks
				// identical to "0 items" from here. extractItems() tolerates
				// both the flat-array (older providers) and `{items}` (v2) shapes.
				const data = await this.fetchWidgetItems(2)
				let widgetData = data ? data[this.widgetId] : null
				// A widget whose provider implements only `IAPIWidget` (v1),
				// such as the Recommendations app's "Recommended files", is
				// absent from the v2 response but answers on v1. Ask v1 before
				// saying the widget cannot be shown here.
				if (data !== null && (widgetData === null || widgetData === undefined)) {
					const legacy = await this.fetchWidgetItems(1).catch(() => null)
					const legacyData = legacy ? legacy[this.widgetId] : null
					if (legacyData !== null && legacyData !== undefined) {
						widgetData = legacyData
					}
				}
				this.items = this.extractItems(widgetData)
				this.emptyContentMessage = this.emptyMessageOf(widgetData)
				// Only a SUCCESSFUL response can say the widget is absent. A
				// failed request says nothing about the widget, so it keeps
				// the ordinary empty state rather than a claim about the app.
				this.unsupported = data !== null && (widgetData === null || widgetData === undefined)
				await this.checkWidgetList()
			} catch {
				this.items = []
				this.unsupported = false
			} finally {
				this.loading = false
			}

			// Horizontal mode deliberately skips the native fast-path (see
			// tryMount()) to get the styled card layout. But when the API has
			// no entry for this widget at all — no `IAPIWidgetV2` support, not
			// "no items right now" — that would render a false empty state for
			// a widget that actually has content. Fall back to native
			// rendering rather than lying about there being nothing to show.
			// The late-callback poll may already have switched to native.
			if (this.items.length === 0 && this.mode !== 'native') {
				const callback = this.resolveNativeCallback()
				if (typeof callback === 'function') {
					this.mountNative(callback)
				}
			}
		},

		/**
		 * The API list of a widget that declares no v2 items API: v1 when it
		 * declares that, else no request (it serves no items API at all).
		 *
		 * @spec openspec/specs/nc-widget-v1-items/spec.md
		 * @param {boolean} servesV1 Whether the widget declares the v1 items API.
		 * @return {Promise<void>}
		 */
		async loadDeclaredItems(servesV1) {
			let widgetData = null
			let answered = !servesV1
			try {
				if (servesV1) {
					const data = await this.fetchWidgetItems(1)
					answered = data !== null
					widgetData = data ? data[this.widgetId] : null
				}
				this.items = this.extractItems(widgetData)
				this.emptyContentMessage = this.emptyMessageOf(widgetData)
				this.unsupported = answered && (widgetData === null || widgetData === undefined)
				await this.checkWidgetList()
			} catch {
				this.items = []
				this.unsupported = false
			} finally {
				this.loading = false
			}
			if (this.items.length === 0 && this.mode !== 'native') {
				const callback = this.resolveNativeCallback()
				if (typeof callback === 'function') {
					this.mountNative(callback)
				}
			}
		},

		/**
		 * Fetch one version of the OCS Dashboard widget-items endpoint for
		 * this widget.
		 *
		 * @spec openspec/specs/nc-widget-v1-items/spec.md
		 * @param {1|2} version the widget-items API version.
		 * @return {Promise<object|Array|null>} the OCS `data` payload, or null when the response is malformed.
		 */
		async fetchWidgetItems(version) {
			return loadNcWidgetItems({ ids: [this.widgetId], limit: this.requestLimit, version })
		},

		/**
		 * With nothing to list and no metadata on `OCA.Dashboard`, ask Nextcloud's
		 * widget list (once per page) whether the widget is registered at all,
		 * and for its buttons. A widget absent from a list that answered belongs
		 * to an app that is not installed or not enabled; an unknown list
		 * claims nothing.
		 *
		 * @spec openspec/specs/nc-widget/spec.md#requirement-a-nextcloud-widget-of-a-missing-app-says-so
		 * @return {Promise<void>}
		 */
		async checkWidgetList() {
			if (this.items.length > 0) {
				return
			}
			// A host registry that knows the whole catalogue can mark a widget
			// it doesn't hold (`registered: false`), so it says so without a request.
			if (this.widgetMeta && this.widgetMeta.registered === false) {
				this.notRegistered = true
				return
			}
			if (this.widgetMeta) {
				return
			}
			const list = await fetchNcDashboardWidgetList()
			if (list === null) {
				return
			}
			const entry = list[this.widgetId]
			this.notRegistered = !entry
			this.listedButtons = entry && Array.isArray(entry.buttons) ? entry.buttons : []
		},

		/**
		 * The widget's own empty-list text from a v2 items payload, '' without one.
		 *
		 * @param {unknown} widgetData the per-widget payload.
		 * @return {string}
		 */
		emptyMessageOf(widgetData) {
			const message = widgetData && !Array.isArray(widgetData) ? widgetData.emptyContentMessage : ''
			return typeof message === 'string' ? message.trim() : ''
		},

		/**
		 * Normalise a per-widget OCS payload to an items array, tolerating both
		 * the flat array and the `{items}` envelope shapes.
		 *
		 * @param {unknown} widgetData the per-widget payload.
		 * @return {object[]} the items array (possibly empty).
		 */
		extractItems(widgetData) {
			if (!widgetData) {
				return []
			}
			if (Array.isArray(widgetData)) {
				return widgetData
			}
			if (Array.isArray(widgetData.items)) {
				return widgetData.items
			}
			if (widgetData.items && typeof widgetData.items === 'object') {
				return Object.values(widgetData.items)
			}
			return []
		},
	},
}
</script>

<style scoped>
.cn-nc-widget-widget {
	display: flex;
	flex-direction: column;
	width: 100%;
	height: 100%;
	overflow: hidden;
}

/*
 * Header + content match the native Nextcloud Dashboard panel (apps/dashboard)
 * exactly — this component's whole job is rendering NC dashboard widgets, so it
 * should look native by default: 16px header, 32px leading icon with a 16px
 * gap, a 20px/700 title, and the native panel content inset (16px sides +
 * bottom, flush to the header on top). Same design tokens as core; overridable
 * via the host's CnWidgetWrapper styleConfig / nldesign.
 */
.cn-nc-widget-widget__header {
	display: flex;
	align-items: center;
	gap: 16px;
	padding: 16px;
	font-weight: 700;
}

.cn-nc-widget-widget__header-icon {
	width: 32px;
	height: 32px;
	flex: 0 0 auto;
	/* Nextcloud hands out the dark variant of a widget icon; light it up on the dark theme. */
	filter: var(--background-invert-if-dark);
}

.cn-nc-widget-widget__header-title {
	flex: 1;
	font-size: 20px;
	font-weight: 700;
	line-height: 24px;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.cn-nc-widget-widget__show-all {
	align-self: flex-start;
	padding: 8px 0 0;
	color: var(--color-primary-element);
	font-weight: 600;
	text-decoration: none;
}

.cn-nc-widget-widget__show-all:hover,
.cn-nc-widget-widget__show-all:focus-visible {
	text-decoration: underline;
}

.cn-nc-widget-widget__native {
	flex: 1;
	overflow: auto;
	padding: 0 16px 16px;
}

/*
 * The native `OCA.Dashboard` callback paints its own markup we don't control
 * — for first-party widgets that's almost always `@nextcloud/vue`'s
 * `NcDashboardWidget` / `NcDashboardWidgetItem` (`.dashboard-widget` wrapping
 * a bare `<ul>`/`<li>` list, each item a `.item-list__entry`).
 *
 * Only the LIST CONTAINER is retiled into a grid here — `.item-list__entry`'s
 * own internal layout is left untouched. An earlier version of this override
 * also forced `.item-list__entry` from row to column, but its icon-overlay
 * badge (`.item-icon`, see @nextcloud/vue's NcDashboardWidgetItem CSS) is
 * positioned with negative margins calibrated for the row layout, so
 * flipping to column made items visually overlap. Tiling the `<li>`s into a
 * grid while each entry keeps its normal icon+text row reads as a grid of
 * card tiles without touching that internal math.
 *
 * Scoped from `.cn-nc-widget-widget--horizontal` on the ROOT element, not
 * `.cn-nc-widget-widget__native`: the callback mounts via `.$mount(el)`,
 * which replaces `nativeContainer` in the live DOM outright, so any class
 * placed directly on it never survives to be selectable.
 *
 * The 250px column floor matches `.item-list__entry`'s own natural minimum
 * width (avatar + padding + its un-truncatable-below-this content) — a grid
 * track narrower than that squeezes the entry below its real minimum and it
 * overflows into the neighbouring cell. `min-width: 0` on the `<li>` alone
 * isn't enough to shrink it further: the item's own internal flex layout
 * still claims that much room regardless of the grid track size, so the
 * track itself must not go below it.
 */
.cn-nc-widget-widget--horizontal :deep(.dashboard-widget > ul) {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
	gap: 8px;
	list-style: none;
	margin: 0;
	padding: 0;
}

.cn-nc-widget-widget--horizontal :deep(.dashboard-widget > ul > li) {
	width: auto;
	min-width: 0;
}

.cn-nc-widget-widget--horizontal :deep(.item-list__entry) {
	height: 100%;
	margin: 0;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large);
}

.cn-nc-widget-widget__body {
	flex: 1;
	overflow: auto;
	padding: 0 16px 16px;
}

.cn-nc-widget-widget__body--vertical {
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.cn-nc-widget-widget__body--horizontal {
	display: flex;
	flex-direction: row;
	flex-wrap: wrap;
	gap: 12px;
}

.cn-nc-widget-widget__state {
	display: flex;
	align-items: center;
	justify-content: center;
	flex: 1;
	min-height: 64px;
	color: var(--color-text-maxcontrast);
	font-style: italic;
}

.cn-nc-widget-widget__state--empty {
	flex-direction: column;
	gap: 8px;
	text-align: center;
}

.cn-nc-widget-widget__more {
	color: var(--color-primary-element);
	font-style: normal;
	font-weight: 600;
	text-decoration: none;
}

.cn-nc-widget-widget__more:hover,
.cn-nc-widget-widget__more:focus-visible {
	text-decoration: underline;
}

/* A row is a link, but it reads as a list row: a theme that underlines and
   colours every link with !important (NL Design) otherwise underlines the
   title and the time and paints them link blue. */
.cn-nc-widget-widget__item {
	display: flex;
	text-decoration: none !important;
	color: var(--color-main-text) !important;
	border-radius: var(--border-radius);
	padding: 4px;
}

.cn-nc-widget-widget__item:hover {
	background-color: var(--color-background-hover);
}

.cn-nc-widget-widget__item--vertical {
	flex-direction: row;
	align-items: center;
	gap: 8px;
}

.cn-nc-widget-widget__item--horizontal {
	flex-direction: column;
	align-items: center;
	width: 120px;
	text-align: center;
}

.cn-nc-widget-widget__item-icon-wrap {
	width: 32px;
	height: 32px;
	flex: 0 0 32px;
	position: relative;
}

.cn-nc-widget-widget__item-icon {
	width: 32px;
	height: 32px;
	object-fit: cover;
	border-radius: 50%;
}

/* Horizontal cards carry a 44px icon on top (REQ-WDG-020); rows keep 32px. */
.cn-nc-widget-widget__item--horizontal .cn-nc-widget-widget__item-icon-wrap {
	width: 44px;
	height: 44px;
	flex: 0 0 44px;
}

.cn-nc-widget-widget__item--horizontal .cn-nc-widget-widget__item-icon {
	width: 44px;
	height: 44px;
}

/* `content.itemIcon: 'initials'`: a tile with the title's initials in the
   icon's place. Square by default; a theme sets its look with the variables. */
.cn-nc-widget-widget__item-initials {
	display: flex;
	align-items: center;
	justify-content: center;
	box-sizing: border-box;
	width: 100%;
	height: 100%;
	border-radius: var(--cn-nc-widget-initials-radius, 0);
	background: var(--cn-nc-widget-initials-bg, var(--color-background-dark));
	color: var(--cn-nc-widget-initials-color, var(--color-main-text));
	font-size: var(--cn-nc-widget-initials-font-size, 11px);
	font-weight: var(--cn-nc-widget-initials-font-weight, 700);
	line-height: 1;
}

.cn-nc-widget-widget__item-overlay {
	position: absolute;
	right: -2px;
	bottom: -2px;
	width: 14px;
	height: 14px;
}

.cn-nc-widget-widget__item-text {
	display: flex;
	flex-direction: column;
	min-width: 0;
	flex: 1;
}

.cn-nc-widget-widget__item-title {
	color: var(--color-main-text);
	font-weight: 600;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.cn-nc-widget-widget__item-subtitle {
	font-size: 0.85em;
	color: var(--color-text-maxcontrast);
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

/* Board look: the rows of a vertical list are ruled apart and the title is
   15px, as the Launchpad boards draw recent work and mail (LpVandaag
   "Verder waar u was", LpWerkplek "Mail"). */
.cn-look-board .cn-nc-widget-widget__item--vertical:not(.cn-look-nextcloud *) {
	padding: 8px 0;
	border-radius: 0;
	border-top: 1px solid var(--color-border);
}

.cn-look-board .cn-nc-widget-widget__item--vertical:first-child:not(.cn-look-nextcloud *) {
	border-top: none;
}

.cn-look-board .cn-nc-widget-widget__item--vertical:not(.cn-look-nextcloud *) .cn-nc-widget-widget__item-title {
	font-size: 15px;
}

.cn-look-board .cn-nc-widget-widget__item--vertical:not(.cn-look-nextcloud *) .cn-nc-widget-widget__item-subtitle {
	font-size: 13px;
}
/* Marked rows (`itemLayout: 'marked'`): a straight 4px bar, a title and a
   grey meta line, ruled apart; no icon or thumbnail. The bar takes
   --cn-nc-widget-item-mark-color, else the primary colour. */
.cn-nc-widget-widget .cn-nc-widget-widget__item--marked.cn-nc-widget-widget__item--vertical {
	gap: 12px;
	padding: 12px 0;
	border-radius: 0;
	border-top: 1px solid var(--color-border);
}

.cn-nc-widget-widget .cn-nc-widget-widget__item--marked.cn-nc-widget-widget__item--vertical:first-child {
	border-top: none;
}

.cn-nc-widget-widget__item-mark {
	flex: none;
	width: 4px;
	align-self: stretch;
	min-height: 36px;
	border-radius: 0;
	background: var(--cn-nc-widget-item-mark-color, var(--color-primary-element));
}

.cn-nc-widget-widget .cn-nc-widget-widget__item--marked .cn-nc-widget-widget__item-text {
	gap: 2px;
}

.cn-nc-widget-widget .cn-nc-widget-widget__item--marked .cn-nc-widget-widget__item-title {
	font-size: 15px;
	font-weight: 500;
}

.cn-nc-widget-widget .cn-nc-widget-widget__item--marked .cn-nc-widget-widget__item-subtitle {
	font-size: 13px;
}
</style>
