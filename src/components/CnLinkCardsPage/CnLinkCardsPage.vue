<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-link-cards-page" :class="{ 'cn-link-cards-page--board': isBoardLook }" data-testid="cn-link-cards-page">
		<!-- The board look draws the page's own header: the title as the page's
		     h1 with the buildiq square on its row, the line under it (PqModules,
		     PqReports). The plain look draws the same h1 without the row, above
		     the categories' h2. -->
		<div class="cn-link-cards-page__header">
			<div v-if="isBoardLook" class="cn-link-cards-page__title-row">
				<h1 v-if="resolvedTitle" class="cn-link-cards-page__title">
					{{ resolvedTitle }}
				</h1>
				<div class="cn-link-cards-page__header-actions">
					<CnBuildiqEditButton />
				</div>
			</div>
			<h1 v-else-if="resolvedTitle" class="cn-link-cards-page__title">
				{{ resolvedTitle }}
			</h1>
			<p v-if="resolvedDescription" class="cn-link-cards-page__description">
				{{ resolvedDescription }}
			</p>
		</div>

		<p
			v-if="noticeText"
			class="cn-link-cards-page__notice"
			role="status"
			data-testid="cn-link-cards-notice">
			{{ noticeText }}
		</p>

		<section
			v-if="visibleModules.length > 0"
			class="cn-link-cards-page__modules"
			:aria-labelledby="`cn-link-cards-modules-${uid}`"
			data-testid="cn-link-cards-modules">
			<div class="cn-link-cards-page__modules-head">
				<h3 :id="`cn-link-cards-modules-${uid}`" class="cn-link-cards-page__modules-title">
					{{ resolvedModulesTitle }}
				</h3>
				<span class="cn-link-cards-page__modules-count" data-testid="cn-link-cards-modules-count">
					{{ modulesCount }}
				</span>
			</div>
			<div class="cn-link-cards-page__modules-grid">
				<CnModuleCard
					v-for="module in visibleModules"
					:key="module.id"
					:module="module"
					:headingId="`cn-link-cards-module-${uid}-${module.key}`" />
			</div>
			<p v-if="resolvedFootnote" class="cn-link-cards-page__modules-note" data-testid="cn-link-cards-modules-note">
				<InformationOutline :size="18" class="cn-link-cards-page__modules-note-icon" />
				<span>{{ resolvedFootnote }}</span>
			</p>
		</section>

		<p
			v-if="!groups.some((group) => group.cards.length > 0 || group.stats.length > 0) && visibleModules.length === 0"
			class="cn-link-cards-page__empty"
			data-testid="cn-link-cards-empty">
			{{ resolvedEmptyLabel }}
		</p>

		<section
			v-for="group in groups"
			:key="group.key"
			class="cn-link-cards-page__group"
			:class="{ 'cn-link-cards-page__group--list': isListStyle }"
			:aria-labelledby="group.label ? group.headingId : null"
			:aria-label="group.label ? null : resolvedTitle || null"
			data-testid="cn-link-cards-group"
			:data-group="group.key">
			<h2
				v-if="group.label"
				:id="group.headingId"
				class="cn-link-cards-page__caption">
				{{ group.label }}
			</h2>
			<dl v-if="group.stats && group.stats.length > 0"
				class="cn-link-cards-page__stats"
				data-testid="cn-link-cards-stats">
				<div v-for="stat in group.stats"
					:key="stat.id"
					class="cn-link-cards-page__stat">
					<dt class="cn-link-cards-page__stat-label">
						{{ stat.label }}
					</dt>
					<dd class="cn-link-cards-page__stat-value">
						{{ stat.value }}
					</dd>
				</div>
			</dl>
			<p v-if="group.emptyText"
				class="cn-link-cards-page__section-empty"
				data-testid="cn-link-cards-section-empty">
				{{ group.emptyText }}
			</p>
			<!-- groupStyle "list": the group is one card of rows, each an icon
			     chip, the label over its description, and a trailing chevron
			     (an external-link icon for a URL). -->
			<ul v-if="isListStyle" class="cn-link-cards-page__list">
				<li v-for="card in group.cards" :key="card.id">
					<a
						class="cn-link-cards-page__row"
						data-testid="cn-link-card"
						:data-card-id="card.id"
						:href="card.url"
						:target="card.external ? '_blank' : null"
						:rel="card.external ? 'noopener noreferrer' : null"
						:role="card.action ? 'button' : null"
						:aria-describedby="card.description ? card.descriptionId : null"
						@click="open(card, $event)"
						@keydown.space="open(card, $event)">
						<span v-if="card.icon" class="cn-link-cards-page__row-icon" aria-hidden="true">
							<CnIcon :name="card.icon" :size="20" />
						</span>
						<span class="cn-link-cards-page__row-body">
							<span class="cn-link-cards-page__row-label">{{ card.label }}</span>
							<span
								v-if="card.description"
								:id="card.descriptionId"
								class="cn-link-cards-page__row-description">
								{{ card.description }}
							</span>
						</span>
						<OpenInNew v-if="trailingOf(card) === 'external'" :size="18" class="cn-link-cards-page__row-trailing" />
						<ChevronRight v-else :size="20" class="cn-link-cards-page__row-trailing" />
					</a>
				</li>
			</ul>
			<ul v-else class="cn-link-cards-page__grid">
				<li v-for="card in group.cards" :key="card.id" class="cn-link-cards-page__cell">
					<!-- A real <a href>, so the card can be middle-clicked, copied
					     and announced as a link. A plain click on an in-app card
					     is routed, which keeps the page from reloading. -->
					<a
						class="cn-link-cards-page__card"
						data-testid="cn-link-card"
						:data-card-id="card.id"
						:href="card.url"
						:target="card.external ? '_blank' : null"
						:rel="card.external ? 'noopener noreferrer' : null"
						:role="card.action ? 'button' : null"
						:aria-describedby="card.description ? card.descriptionId : null"
						@click="open(card, $event)"
						@keydown.space="open(card, $event)">
						<CnIcon
							v-if="card.icon"
							:name="card.icon"
							:size="24"
							class="cn-link-cards-page__icon"
							aria-hidden="true" />
						<span class="cn-link-cards-page__body">
							<span class="cn-link-cards-page__label">{{ card.label }}</span>
							<span
								v-if="card.description"
								:id="card.descriptionId"
								class="cn-link-cards-page__card-description">
								{{ card.description }}
							</span>
							<span
								v-if="statusOf(card)"
								class="cn-link-cards-page__status"
								:class="`cn-link-cards-page__status--${statusVariant(card).tone}`"
								data-testid="cn-link-card-status">
								{{ statusOf(card) }}
							</span>
						</span>
						<OpenInNew
							v-if="trailingOf(card) === 'external'"
							:size="18"
							class="cn-link-cards-page__trailing" />
						<ChevronRight v-else :size="20" class="cn-link-cards-page__trailing" />
					</a>
				</li>
			</ul>
		</section>
		<!-- `panel`: a closing card beside the groups, such as the menu
		     structure an administrator set: a badge, a paragraph with a link,
		     and a titled list of facts. -->
		<section
			v-if="resolvedPanel"
			class="cn-link-cards-page__panel"
			:aria-label="resolvedPanel.label || null"
			data-testid="cn-link-cards-panel">
			<div class="cn-link-cards-page__panel-lead">
				<span
					v-if="resolvedPanel.badge"
					class="cn-link-cards-page__panel-badge"
					:class="`cn-link-cards-page__panel-badge--${resolvedPanel.badgeTone}`"
					data-testid="cn-link-cards-panel-badge">
					<CnIcon
						v-if="resolvedPanel.badgeIcon"
						:name="resolvedPanel.badgeIcon"
						:size="14"
						aria-hidden="true" />
					{{ resolvedPanel.badge }}
				</span>
				<p v-if="resolvedPanel.text" class="cn-link-cards-page__panel-text">
					{{ resolvedPanel.text }}
				</p>
				<a
					v-if="resolvedPanel.link"
					class="cn-link-cards-page__panel-link"
					data-testid="cn-link-cards-panel-link"
					:href="resolvedPanel.link.url"
					:target="resolvedPanel.link.external ? '_blank' : null"
					:rel="resolvedPanel.link.external ? 'noopener noreferrer' : null"
					@click="open(resolvedPanel.link, $event)">
					{{ resolvedPanel.link.label }}
				</a>
			</div>
			<div v-if="resolvedPanel.title || resolvedPanel.facts.length > 0" class="cn-link-cards-page__panel-facts">
				<h2 v-if="resolvedPanel.title" class="cn-link-cards-page__panel-title">
					{{ resolvedPanel.title }}
				</h2>
				<span v-if="resolvedPanel.subtitle" class="cn-link-cards-page__panel-subtitle">
					{{ resolvedPanel.subtitle }}
				</span>
				<dl v-if="resolvedPanel.facts.length > 0" class="cn-link-cards-page__panel-list">
					<template v-for="fact in resolvedPanel.facts" :key="fact.key">
						<dt>{{ fact.label }}</dt>
						<dd data-testid="cn-link-cards-panel-fact">
							{{ fact.value }}
							<span v-if="fact.note" class="cn-link-cards-page__panel-note">{{ fact.note }}</span>
						</dd>
					</template>
				</dl>
			</div>
		</section>
	</div>
</template>

<script>
import { translatePlural as n, translate as t } from '@nextcloud/l10n'
import ChevronRight from 'vue-material-design-icons/ChevronRight.vue'
import InformationOutline from 'vue-material-design-icons/InformationOutline.vue'
import OpenInNew from 'vue-material-design-icons/OpenInNew.vue'
import CnBuildiqEditButton from '../CnBuildiqEditButton/CnBuildiqEditButton.vue'
import CnModuleCard from '../CnModuleCard/CnModuleCard.vue'
import { normalizeLook } from '../../composables/useLook.js'
import { isAppInstalled } from '../../utils/appInstalled.js'
import { fetchAggregateValue } from '../../utils/fetchAggregate.js'
import { prefixUrl } from '../../utils/headers.js'
import { followLinkClick, resolveHref } from '../../utils/linkNavigation.js'
import { passesContextPredicates } from '../../utils/visibleIfContext.js'
import { CnIcon } from '../CnIcon/index.js'

let linkCardsPageUid = 0

const STATUS_TONES = ['neutral', 'error', 'warning', 'success']

const BADGE_TONES = ['primary', 'purple']

/**
 * The tone of a card's status pill: `status.tone` when it is one of the known
 * tones, else neutral.
 *
 * @param {unknown} status The declared status.
 * @return {string} The tone.
 */
function statusToneOf(status) {
	const tone = status && typeof status === 'object' ? status.tone : null
	return STATUS_TONES.includes(tone) ? tone : 'neutral'
}

/**
 * Read a dotted path from an object.
 *
 * @param {unknown} root The object.
 * @param {string} path The path.
 * @return {unknown} The value, or undefined.
 */
function readPath(root, path) {
	return String(path).split('.').reduce((node, key) => (node && typeof node === 'object' && Object.hasOwn(node, key) ? node[key] : undefined), root)
}

/**
 * Fill `{runtime.<path>}` tokens from the manifest's runtime. A token with
 * no value becomes ''.
 *
 * @param {string} text The text.
 * @param {object|null} runtime The runtime.
 * @return {string} The filled text.
 */
function fillRuntime(text, runtime) {
	if (typeof text !== 'string' || !text.includes('{runtime.')) {
		return text
	}
	return text.replace(/\{runtime\.([A-Za-z0-9_.]+)\}/g, (match, path) => {
		const value = readPath(runtime, path)
		return value === undefined || value === null ? '' : String(value)
	})
}

/**
 * One number for a card's status line.
 *
 * @param {object} source An aggregate descriptor or `{ url, path?, params?, where?, sumOf? }`; `where` keeps only the list items whose fields equal its values, `sumOf` adds up a field of each (an array field by its length) instead of counting them.
 * @return {Promise<number|null>} The number, or null.
 */
async function fetchStatusValue(source) {
	if (!source || typeof source !== 'object') {
		return null
	}
	if (typeof source.url === 'string' && source.url !== '') {
		const [{ default: axios }, { generateUrl }] = await Promise.all([
			import('@nextcloud/axios'),
			import('@nextcloud/router'),
		])
		const url = source.url.startsWith('/apps/') ? generateUrl(source.url) : source.url
		const { data } = await axios.get(url, { params: source.params || {} })
		const picked = readPath(data, source.path || 'total')
		const list = Array.isArray(picked) ? picked : (picked === undefined && Array.isArray(data) ? data : null)
		if (list !== null) {
			const where = source.where && typeof source.where === 'object' ? Object.entries(source.where) : []
			const matching = list.filter((item) => where.every(([key, wanted]) => readPath(item, key) === wanted))
			if (typeof source.sumOf === 'string' && source.sumOf !== '') {
				return matching.reduce((sum, item) => {
					const value = readPath(item, source.sumOf)
					return sum + (Array.isArray(value) ? value.length : (typeof value === 'number' ? value : 0))
				}, 0)
			}
			return matching.length
		}
		return typeof picked === 'number' ? picked : null
	}
	return fetchAggregateValue(source)
}

/**
 * The route of one `cardsFrom` card. A route name takes the record id as its
 * param. A path has no named params to fill, so the id replaces `:<param>` in
 * it, or travels as the `<param>` query when the path names none.
 *
 * @param {object} from The section's `cardsFrom`.
 * @param {string} id The record id.
 * @return {{route: string, params?: object, query?: object}} The card's target.
 */
function sectionCardTarget(from, id) {
	const param = from.param || 'id'
	if (!from.route.startsWith('/')) {
		return { route: from.route, params: { [param]: id } }
	}
	const token = `:${param}`
	if (from.route.split('/').includes(token)) {
		return { route: from.route.split('/').map((part) => (part === token ? encodeURIComponent(id) : part)).join('/') }
	}
	return { route: from.route, query: { [param]: id } }
}

/**
 * CnLinkCardsPage: the `type: "links"` page. Link cards, grouped under captions.
 *
 * One page that opens every page a short menu leaves out. A card has a
 * label, a one-line description, an optional icon and a target. Groups come
 * from `categories`, in the order they are declared; a card names its group
 * with `category`.
 *
 * ```json
 * { "id": "Modules", "route": "/modules", "type": "links", "title": "Modules and more",
 *   "config": {
 *     "description": "Every page that is not in the daily menu.",
 *     "categories": { "sales": "Sales", "marketing": "Marketing" },
 *     "cards": [
 *       { "id": "Leads", "label": "Leads", "description": "Every deal you are working on.",
 *         "icon": "CashMultiple", "category": "sales", "route": "Leads" }
 *     ]
 *   } }
 * ```
 *
 * Every string goes through the app's translate function. A card is hidden
 * by the same `visibleIf` and `permission` a menu entry takes, and a group
 * with no visible card is not drawn.
 */
export default {
	name: 'CnLinkCardsPage',

	components: { ChevronRight, CnBuildiqEditButton, CnIcon, CnModuleCard, InformationOutline, OpenInNew },

	inject: {
		/** The app's translate function, provided by CnAppRoot. Identity outside one. */
		cnTranslate: { default: () => (key) => key },
		/** The effective manifest, for `visibleIf` predicates against `runtime`. */
		cnManifest: { default: null },
		/** The permissions the user holds. Empty means the app did not say, and allows. */
		cnPermissions: { default: () => [] },
		/** The look the app takes: `board` draws the page's own header. */
		cnLook: { default: 'nextcloud' },
		/** Opens the user settings dialog, provided by CnAppRoot. Null outside one. */
		cnOpenUserSettings: { default: null },
	},

	props: {
		/** The whole manifest page, for a host that mounts this component itself. CnPageRenderer passes the flattened props below instead. */
		page: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Titled sections of cards: `{ id?, title, cards?, cardsFrom?, emptyText?, stats? }`.
		 * `cardsFrom` `{ register, schema, filter?, route, param?, idField?, labelField?, descriptionField?, icon? }`
		 * draws one card per record, linked to `route` with the record id as `param`;
		 * `{ url, params?, responsePath?, route, ... }` reads the records from an app endpoint instead;
		 * `emptyText` shows when that read gives no cards;
		 * `stats` `[{ label, value }]` sit above the section's cards.
		 *
		 * @type {Array<object>|null}
		 */
		sections: {
			type: Array,
			default: null,
		},

		/**
		 * A line shown above the sections while the page address carries a query
		 * parameter: `{ fromQuery, text }`, with `{value}` in `text` filled from it.
		 *
		 * @type {object|null}
		 */
		notice: {
			type: Object,
			default: null,
		},

		/**
		 * The cards: `{ id, label, description?, icon?, category?, route?, params?, query?, href?, visibleIf?, permission? }`.
		 * `route` is a route name, or a path when it starts with `/`.
		 *
		 * @type {Array<object>|null}
		 */
		cards: {
			type: Array,
			default: null,
		},

		/**
		 * Group key to caption. Sets the order of the groups.
		 *
		 * @type {Record<string, string>|null}
		 */
		categories: {
			type: Object,
			default: null,
		},

		/** The heading. */
		title: {
			type: String,
			default: null,
		},

		/** The lead paragraph under the heading. */
		description: {
			type: String,
			default: null,
		},

		/**
		 * The modules: `{ id, label, description?, icon?, enabled?, enabledIf?,
		 * route?, pages: [{ label, route, highlight? }], settings?: { label?, prefix?,
		 * route?, href?, permission?, visibleIf? }, permission?, visibleIf? }`.
		 * Drawn as module cards above the link cards.
		 *
		 * @type {Array<object>|null}
		 */
		modules: {
			type: Array,
			default: null,
		},

		/** `cards` (default): a grid of link cards per group. `list`: one card per group with a row per link. */
		groupStyle: {
			type: String,
			default: null,
		},

		/** Heading of the modules section. Defaults to "Modules". */
		modulesTitle: {
			type: String,
			default: null,
		},

		/** A note under the module cards. */
		footnote: {
			type: String,
			default: null,
		},

		/**
		 * A closing card: `{ label?, badge?: { label, icon? }, text?, link?: { label,
		 * route?, href? }, title?, subtitle?, facts?: [{ label, value, note?, visibleIf? }],
		 * permission?, visibleIf? }`. Every string is translated, then
		 * `{runtime.<path>}` is filled from the manifest's `runtime`.
		 *
		 * @type {object|null}
		 */
		panel: {
			type: Object,
			default: null,
		},

		/** Text shown when no card is visible. */
		emptyLabel: {
			type: String,
			default: null,
		},

		/**
		 * Translate function. Falls back to the injected `cnTranslate`.
		 *
		 * @type {((key: string) => string)|null}
		 */
		translate: {
			type: Function,
			default: null,
		},
	},

	data() {
		linkCardsPageUid += 1
		return {
			uid: linkCardsPageUid,
			statusData: {},
			/** Cards read for a section's `cardsFrom`, by section id. */
			sourcedSectionCards: {},
		}
	},

	computed: {
		/**
		 * Whether the app takes the board look (`cnLook` is `board`).
		 *
		 * @spec openspec/specs/links-page-board-header/spec.md#requirement-a-board-links-page-draws-the-page-header
		 * @return {boolean}
		 */
		isBoardLook() {
			return normalizeLook(this.cnLook) === 'board'
		},

		/**
		 * The config, from the flattened props or from `page.config`. Props win.
		 *
		 * @return {object} The config.
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-a-links-page-renders-grouped-link-cards
		 */
		config() {
			const fromPage = (this.page && this.page.config) || {}
			const fromProps = {}
			for (const key of ['cards', 'categories', 'sections', 'description', 'title', 'emptyLabel', 'modules', 'modulesTitle', 'footnote', 'groupStyle', 'panel', 'notice']) {
				if (this[key] !== null && this[key] !== undefined) {
					fromProps[key] = this[key]
				}
			}
			return { ...fromPage, ...fromProps }
		},

		/**
		 * The heading, translated.
		 *
		 * @return {string} The title, or '' when the page declares none.
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-a-links-page-renders-grouped-link-cards
		 */
		resolvedTitle() {
			return this.tr(this.config.title || (this.page && this.page.title) || '')
		},

		/**
		 * The lead paragraph, translated.
		 *
		 * @return {string} The description.
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-a-links-page-renders-grouped-link-cards
		 */
		resolvedDescription() {
			return this.tr(this.config.description || '')
		},

		/**
		 * The empty-state text.
		 *
		 * @return {string} The text.
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-a-links-page-renders-grouped-link-cards
		 */
		resolvedEmptyLabel() {
			return this.config.emptyLabel ? this.tr(this.config.emptyLabel) : t('nextcloud-vue', 'Nothing to open here.')
		},

		/**
		 * The declared sections, each with an id, a title, its stats and the
		 * category key its cards are grouped under.
		 *
		 * @return {Array<object>} The sections.
		 * @spec openspec/changes/links-page-sections/specs/link-cards-page/spec.md#requirement-a-links-page-can-group-its-cards-in-sections
		 */
		resolvedSections() {
			return (Array.isArray(this.config.sections) ? this.config.sections : [])
				.filter((section) => section && typeof section === 'object')
				.map((section, index) => {
					const id = String(section.id || index)
					return {
						id,
						key: `section:${id}`,
						title: this.tr(section.title || ''),
						cards: Array.isArray(section.cards) ? section.cards : [],
						cardsFrom: section.cardsFrom && typeof section.cardsFrom === 'object' ? section.cardsFrom : null,
						emptyText: section.emptyText ? this.tr(section.emptyText) : '',
						stats: (Array.isArray(section.stats) ? section.stats : [])
							.filter((stat) => stat && stat.label)
							.map((stat, statIndex) => ({ id: String(stat.id || statIndex), label: this.tr(stat.label), value: stat.value ?? '' })),
					}
				})
		},

		/**
		 * The notice line with `{value}` filled from its query parameter, or '' without that parameter.
		 *
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-a-links-page-renders-grouped-link-cards
		 * @return {string} The notice.
		 */
		noticeText() {
			const notice = this.config.notice
			if (!notice || !notice.fromQuery || !notice.text) {
				return ''
			}
			const raw = ((this.$route && this.$route.query) || {})[notice.fromQuery]
			const value = Array.isArray(raw) ? raw[0] : raw
			if (value === undefined || value === null || value === '') {
				return ''
			}
			return this.tr(notice.text).replace(/\{value\}/g, String(value))
		},

		/** Every declared card: the flat `cards`, then each section's own and sourced cards. */
		declaredCards() {
			const flat = Array.isArray(this.config.cards) ? this.config.cards : []
			const fromSections = this.resolvedSections.flatMap((section) => [
				...section.cards.map((card) => ({ ...card, category: section.key })),
				...(this.sourcedSectionCards[section.id] || []),
			])
			return [...flat, ...fromSections]
		},

		/**
		 * The cards a reader may see and can open, with text translated and
		 * the link resolved. A card that is gated away, or has no target that
		 * resolves, is left out: a card that does nothing is worse than none.
		 *
		 * @return {Array<object>} The cards.
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-a-card-is-a-real-link
		 */
		visibleCards() {
			const declared = this.declaredCards
			const runtime = this.cnManifest?.runtime ?? null
			return declared
				.filter((card) => card && card.id && card.label)
				.filter((card) => this.passesPermission(card) && this.passesVisibleIf(card, runtime))
				.map((card) => {
					const target = this.targetOf(card)
					return {
						id: String(card.id),
						label: this.tr(card.label),
						description: this.tr(card.description || ''),
						descriptionId: `cn-link-card-desc-${this.uid}-${String(card.id).replace(/[^A-Za-z0-9_-]/g, '-')}`,
						icon: card.icon || '',
						category: card.category || '',
						status: card.status ?? null,
						statusValues: card.statusValues && typeof card.statusValues === 'object' ? card.statusValues : null,
						external: target.external,
						location: target.location,
						url: target.url,
						action: target.action || '',
					}
				})
				.filter((card) => card.url !== '')
		},

		/**
		 * The modules a reader may see, with text translated and links
		 * resolved. `enabled` is the declared boolean, or the result of
		 * `enabledIf` (a visibleIf condition against `runtime`). A page that
		 * resolves to nothing is dropped; the admin-settings link only shows when
		 * its own `permission` and `visibleIf` pass.
		 *
		 * @return {Array<object>} The modules.
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-a-links-page-can-show-modules
		 */
		visibleModules() {
			const declared = Array.isArray(this.config.modules) ? this.config.modules : []
			const runtime = this.cnManifest?.runtime ?? null
			return declared
				.filter((module) => module && module.id && module.label)
				.filter((module) => this.passesPermission(module) && this.passesVisibleIf(module, runtime))
				.map((module) => {
					const pages = (Array.isArray(module.pages) ? module.pages : [])
						.filter((page) => page && page.label)
						.map((page, index) => ({ key: String(index), label: this.tr(page.label), highlight: page.highlight === true, ...this.targetOf(page) }))
						.filter((page) => page.url !== '')
					const own = this.targetOf(module)
					const open = own.url !== '' ? own : (pages[0] || null)
					const settingsDeclared = module.settings && typeof module.settings === 'object' ? module.settings : null
					const settingsTarget = settingsDeclared && this.passesPermission(settingsDeclared) && this.passesVisibleIf(settingsDeclared, runtime)
						? this.targetOf(settingsDeclared)
						: null
					return {
						id: String(module.id),
						key: String(module.id).replace(/[^A-Za-z0-9_-]/g, '-'),
						label: this.tr(module.label),
						description: this.tr(module.description || ''),
						icon: module.icon || '',
						enabled: this.moduleEnabled(module, runtime),
						pages,
						open,
						settings: settingsTarget && settingsTarget.url !== ''
							? { ...settingsTarget, label: this.tr(settingsDeclared.label || ''), prefix: this.tr(settingsDeclared.prefix || '') }
							: null,
					}
				})
		},

		/**
		 * Whether the groups are drawn as list cards (`config.groupStyle: "list"`).
		 *
		 * @return {boolean} True for list cards.
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-a-group-can-be-a-list-card
		 */
		isListStyle() {
			return this.config.groupStyle === 'list'
		},

		/**
		 * The modules heading, translated.
		 *
		 * @return {string} The heading.
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-a-links-page-can-show-modules
		 */
		resolvedModulesTitle() {
			return this.config.modulesTitle ? this.tr(this.config.modulesTitle) : t('nextcloud-vue', 'Modules')
		},

		/**
		 * "3 of 6 are in the menu".
		 *
		 * @return {string} The count.
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-a-links-page-can-show-modules
		 */
		modulesCount() {
			const on = this.visibleModules.filter((module) => module.enabled).length
			return n('nextcloud-vue', '{on} of %n is in the menu', '{on} of %n are in the menu', this.visibleModules.length, { on })
		},

		/**
		 * The note under the module cards, translated.
		 *
		 * @return {string} The note, or ''.
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-a-links-page-can-show-modules
		 */
		resolvedFootnote() {
			return this.tr(this.config.footnote || '')
		},

		/**
		 * The closing panel, translated and filled, or null when none is
		 * declared or it is gated away. A fact gated by its own `visibleIf`
		 * is left out.
		 *
		 * @return {object|null} The panel.
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-a-links-page-can-close-with-a-panel
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-the-panel-badge-takes-a-tone
		 */
		resolvedPanel() {
			const panel = this.config.panel
			if (!panel || typeof panel !== 'object') {
				return null
			}
			const runtime = this.cnManifest?.runtime ?? null
			if (!this.passesPermission(panel) || !this.passesVisibleIf(panel, runtime)) {
				return null
			}
			const fill = (value) => fillRuntime(this.tr(value || ''), runtime)
			const linkTarget = panel.link && typeof panel.link === 'object' ? this.targetOf(panel.link) : null
			const facts = (Array.isArray(panel.facts) ? panel.facts : [])
				.filter((fact) => fact && fact.label && this.passesVisibleIf(fact, runtime))
				.map((fact, index) => ({ key: String(index), label: fill(fact.label), value: fill(fact.value), note: fill(fact.note) }))
			return {
				label: fill(panel.label),
				badge: panel.badge ? fill(panel.badge.label) : '',
				badgeIcon: panel.badge?.icon || '',
				badgeTone: BADGE_TONES.includes(panel.badge?.tone) ? panel.badge.tone : 'primary',
				text: fill(panel.text),
				link: linkTarget && linkTarget.url !== '' ? { ...linkTarget, label: fill(panel.link.label) } : null,
				title: fill(panel.title),
				subtitle: fill(panel.subtitle),
				facts,
			}
		},

		/**
		 * The groups to draw: ungrouped cards first under no caption, then
		 * one group per category in declaration order. A group without a
		 * visible card is left out.
		 *
		 * @return {Array<{key: string, label: string, headingId: string, cards: Array<object>}>} The groups.
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-a-links-page-renders-grouped-link-cards
		 */
		groups() {
			const declared = { ...((this.config.categories && typeof this.config.categories === 'object') ? this.config.categories : {}) }
			const stats = {}
			for (const section of this.resolvedSections) {
				declared[section.key] = section.title
				stats[section.key] = section.stats
			}
			const keys = Object.keys(declared)
			const loose = this.visibleCards.filter((card) => !keys.includes(card.category))
			const groups = loose.length > 0 ? [{ key: '', label: '', headingId: '', cards: loose, stats: [] }] : []
			keys.forEach((key, index) => {
				const cards = this.visibleCards.filter((card) => card.category === key)
				const section = this.resolvedSections.find((candidate) => candidate.key === key)
				const emptyText = cards.length === 0 && section && section.emptyText && this.sourcedSectionCards[section.id] ? section.emptyText : ''
				if (cards.length > 0 || (stats[key] || []).length > 0 || emptyText) {
					groups.push({
						key,
						label: this.tr(declared[key]),
						headingId: `cn-link-cards-group-${this.uid}-${index}`,
						cards,
						stats: stats[key] || [],
						emptyText,
					})
				}
			})
			return groups
		},
	},

	watch: {
		resolvedSections: {
			handler() {
				this.loadSectionCards()
			},

			immediate: true,
		},

		visibleCards: {
			handler() {
				this.loadStatusValues()
			},

			immediate: true,
		},
	},

	methods: {
		/**
		 * Read the cards of every section with `cardsFrom`: one card per record,
		 * linked to the declared route with the record id as its param.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/changes/links-page-sections/specs/link-cards-page/spec.md#requirement-a-section-can-read-its-cards-from-a-schema
		 */
		async loadSectionCards() {
			for (const section of this.resolvedSections) {
				const from = section.cardsFrom
				const fromSchema = from && from.register && from.schema
				if (!from || !from.route || !(fromSchema || from.url)) {
					continue
				}
				try {
					const { default: axios } = await import('@nextcloud/axios')
					let url
					let params
					if (fromSchema) {
						url = `/apps/openregister/api/objects/${encodeURIComponent(from.register)}/${encodeURIComponent(from.schema)}`
						params = { _limit: 100, ...(from.filter || {}) }
					} else {
						url = from.url
						params = from.params || {}
					}
					const { data } = await axios.get(prefixUrl(url), { params })
					const rows = from.responsePath
						? String(from.responsePath).split('.').reduce((value, part) => (value ? value[part] : undefined), data)
						: (Array.isArray(data) ? data : (data && data.results))
					const records = Array.isArray(rows) ? rows : []
					const labelField = from.labelField || 'title'
					const idField = from.idField || 'id'
					this.sourcedSectionCards = {
						...this.sourcedSectionCards,
						[section.id]: records
							.filter((record) => record && record[idField] !== undefined && record[labelField])
							.map((record) => ({
								id: `${section.id}-${record[idField]}`,
								label: String(record[labelField]),
								description: from.descriptionField ? String(record[from.descriptionField] ?? '') : '',
								icon: from.icon || '',
								category: section.key,
								...sectionCardTarget(from, String(record[idField])),
							})),
					}
				} catch {
					this.sourcedSectionCards = { ...this.sourcedSectionCards, [section.id]: [] }
				}
			}
		},

		/**
		 * A card's status line, translated, with `{name}` filled from its
		 * `statusValues` and `{runtime.<path>}` from the manifest's `runtime`.
		 * A status that still waits on a value it names is not shown.
		 *
		 * @param {object} card The resolved card.
		 * @return {string} The status, or ''.
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-a-link-card-can-carry-a-status
		 */
		statusOf(card) {
			const { text } = this.statusVariant(card)
			if (typeof text !== 'string' || text === '') {
				return ''
			}
			const values = this.statusData[card.id] || {}
			let waiting = false
			const filled = this.tr(text).replace(/\{([A-Za-z0-9_]+)\}/g, (match, name) => {
				if (!card.statusValues || !Object.hasOwn(card.statusValues, name)) {
					return match
				}
				if (values[name] === undefined || values[name] === null) {
					waiting = true
					return match
				}
				return String(values[name])
			})
			return waiting ? '' : fillRuntime(filled, this.cnManifest?.runtime ?? null)
		},

		/**
		 * Which form of a card's status applies: `zero` when the counted value
		 * (`status.countOf`, else the first of `statusValues`) is 0, `plural`
		 * when it is not 1, else the status itself.
		 *
		 * @param {object} card The resolved card.
		 * @return {{text: string, tone: string}} The text and its tone.
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-a-link-card-can-carry-a-status
		 */
		statusVariant(card) {
			const declared = card.status
			if (typeof declared === 'string') {
				return { text: declared, tone: 'neutral' }
			}
			if (!declared || typeof declared !== 'object') {
				return { text: '', tone: 'neutral' }
			}
			const names = card.statusValues ? Object.keys(card.statusValues) : []
			const counted = (this.statusData[card.id] || {})[declared.countOf || names[0]]
			const zero = declared.zero
			if (counted === 0 && zero) {
				return typeof zero === 'string' ? { text: zero, tone: 'neutral' } : { text: zero.text, tone: statusToneOf(zero) }
			}
			const text = typeof counted === 'number' && counted !== 1 && declared.plural ? declared.plural : declared.text
			return { text, tone: statusToneOf(declared) }
		},

		/**
		 * Fetch the numbers the cards' status lines name. A source is an
		 * aggregate descriptor (`{ register, schema, metric?, field?, filter? }`)
		 * or `{ url, path? }`, a GET whose JSON holds the number at `path`
		 * (default `total`; a list counts its items, those matching `where`
		 * when given). A failed
		 * fetch leaves that status out.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-a-link-card-can-carry-a-status
		 */
		async loadStatusValues() {
			for (const card of this.visibleCards) {
				if (!card.statusValues || this.statusData[card.id]) {
					continue
				}
				this.statusData = { ...this.statusData, [card.id]: {} }
				for (const [name, source] of Object.entries(card.statusValues)) {
					let value
					try {
						value = await fetchStatusValue(source)
					} catch {
						value = null
					}
					this.statusData = { ...this.statusData, [card.id]: { ...this.statusData[card.id], [name]: value } }
				}
			}
		},

		/**
		 * Whether a module is in the menu: its `enabled` boolean, else its
		 * `enabledIf` condition evaluated as a `visibleIf`, else false.
		 *
		 * @param {object} module The declared module.
		 * @param {object|null} runtime `manifest.runtime`, or null.
		 * @return {boolean} True when the module is in the menu.
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-a-links-page-can-show-modules
		 */
		/**
		 * The icon at the end of a list row: an external-link icon for a URL,
		 * a chevron for a page in the app. A resolved `trailing` wins.
		 *
		 * @param {object} card The resolved card.
		 * @return {string} `external` or `chevron`.
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-a-group-can-be-a-list-card
		 */
		trailingOf(card) {
			if (card.trailing === 'external' || card.trailing === 'chevron') {
				return card.trailing
			}
			return card.external ? 'external' : 'chevron'
		},

		moduleEnabled(module, runtime) {
			if (typeof module.enabled === 'boolean') {
				return module.enabled
			}
			if (module.enabledIf && typeof module.enabledIf === 'object') {
				return this.passesVisibleIf({ visibleIf: module.enabledIf }, runtime)
			}
			return false
		},

		/**
		 * Translate a manifest string through the app's translate function.
		 *
		 * @param {string} value The declared string.
		 * @return {string} The translation, or the input unchanged.
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-a-links-page-renders-grouped-link-cards
		 */
		tr(value) {
			if (typeof value !== 'string' || value === '') {
				return value
			}
			return (this.translate ?? this.cnTranslate)(value)
		},

		/**
		 * Whether the user holds the card's `permission`. Same rule as the
		 * menu: no permission declared, or no permissions known, allows.
		 *
		 * @param {object} card The card.
		 * @return {boolean} True when the card may render.
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-cards-honour-menu-visibility-conditions
		 */
		passesPermission(card) {
			const held = Array.isArray(this.cnPermissions) ? this.cnPermissions : []
			if (!card.permission || held.length === 0) {
				return true
			}
			return held.includes(card.permission)
		},

		/**
		 * Evaluate a card's `visibleIf` the way CnAppNav evaluates a menu
		 * entry's: `appInstalled` first, then dot-path predicates against
		 * the manifest's `runtime`.
		 *
		 * @param {object} card The card.
		 * @param {object|null} runtime `manifest.runtime`, or null.
		 * @return {boolean} True when the card may render.
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-cards-honour-menu-visibility-conditions
		 */
		passesVisibleIf(card, runtime) {
			const condition = card.visibleIf
			if (!condition || typeof condition !== 'object') {
				return true
			}
			if (condition.appInstalled && !isAppInstalled(condition.appInstalled)) {
				return false
			}
			return passesContextPredicates(condition, runtime)
		},

		/**
		 * Where a card goes. An `href` is an external URL. A `route` is a
		 * route name, or a path when it starts with `/`, resolved by the
		 * router so the link carries the app's base with or without
		 * `/index.php`. `action: "user-settings"` opens the user settings
		 * dialog, and resolves only inside a host that offers it.
		 *
		 * @param {object} card The card.
		 * @return {{external: boolean, location: object|null, url: string, action?: string}} The target; `url` is '' when it cannot be resolved.
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-a-card-is-a-real-link
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-a-link-card-can-open-the-user-settings
		 */
		targetOf(card) {
			if (card.action === 'user-settings') {
				return typeof this.cnOpenUserSettings === 'function'
					? { external: false, location: null, url: '#', action: card.action }
					: { external: false, location: null, url: '' }
			}
			if (typeof card.route === 'string' && card.route !== '') {
				const location = card.route.startsWith('/') ? { path: card.route } : { name: card.route }
				if (card.params && typeof card.params === 'object') {
					location.params = card.params
				}
				if (card.query && typeof card.query === 'object') {
					location.query = card.query
				}
				return { external: false, location, url: resolveHref(location, this.$router) }
			}
			if (typeof card.href === 'string' && card.href !== '') {
				return { external: true, location: null, url: card.href }
			}
			return { external: false, location: null, url: '' }
		},

		/**
		 * Route a plain click on an in-app card. A modified or middle click,
		 * and every click on an external card, is left to the browser. A
		 * settings card opens the user settings dialog, on a click or on the
		 * space key, as a button does.
		 *
		 * @param {object} card The resolved card.
		 * @param {MouseEvent|KeyboardEvent} event The click or key press.
		 * @return {void}
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-a-card-is-a-real-link
		 * @spec openspec/specs/link-cards-page/spec.md#requirement-a-link-card-can-open-the-user-settings
		 */
		open(card, event) {
			if (card.action === 'user-settings') {
				event.preventDefault()
				this.cnOpenUserSettings()
				return
			}
			if (event.type === 'keydown') {
				return
			}
			if (card.external || !card.location) {
				return
			}
			followLinkClick(event, card.location, this.$router)
		},
	},
}
</script>

<style scoped>
.cn-link-cards-page {
	display: flex;
	flex-direction: column;
	gap: calc(6 * var(--default-grid-baseline));
	padding: calc(5 * var(--default-grid-baseline));
}

/* Clear the Nextcloud navigation toggle button (44px wide, absolutely
   positioned at the left edge of .app-content) plus 12px breathing room, as
   CnPageHeader does. Only the header shifts; the cards keep the full width. */
.cn-link-cards-page__header {
	padding-inline-start: 56px;
}

.cn-link-cards-page__title {
	margin: 0 0 var(--default-grid-baseline);
}

/* Board look: the boards' page header (PqModules): the title as a 28px h1
   with the buildiq square at the end of its row, the 15px line 6px under it,
   4px above and 8px under the header; the sections 20px apart.
   @spec openspec/specs/links-page-board-header/spec.md#requirement-a-board-links-page-draws-the-page-header */
.cn-link-cards-page--board {
	gap: 20px;
}

.cn-link-cards-page--board .cn-link-cards-page__header {
	display: flex;
	flex-direction: column;
	gap: 6px;
	padding: 4px 0 8px;
}

.cn-link-cards-page--board .cn-link-cards-page__title-row {
	display: flex;
	flex-wrap: wrap;
	justify-content: space-between;
	align-items: flex-start;
	gap: 12px 24px;
}

.cn-link-cards-page--board .cn-link-cards-page__title {
	flex: 1 1 320px;
	min-width: 0;
	margin: 0;
	font-size: 28px;
	font-weight: 700;
	line-height: 1.2;
}

.cn-link-cards-page--board .cn-link-cards-page__header-actions {
	flex: none;
	display: flex;
	flex-wrap: wrap;
	gap: 10px;
}

.cn-link-cards-page--board .cn-link-cards-page__description {
	max-width: none;
	font-size: 15px;
}

.cn-link-cards-page__description,
.cn-link-cards-page__notice,
.cn-link-cards-page__section-empty {
	color: var(--color-text-maxcontrast);
	margin: 0 0 12px;
}

.cn-link-cards-page__empty {
	color: var(--color-text-maxcontrast);
	margin: 0;
	max-width: 70ch;
}

.cn-link-cards-page__group {
	display: flex;
	flex-direction: column;
	gap: calc(3 * var(--default-grid-baseline));
}

.cn-link-cards-page__stats {
	display: flex;
	flex-wrap: wrap;
	gap: 12px;
	margin: 0 0 12px;
}

.cn-link-cards-page__stat {
	min-width: 120px;
	padding: 8px 12px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large);
	background: var(--color-main-background);
}

.cn-link-cards-page__stat-label {
	color: var(--color-text-maxcontrast);
	font-size: 0.9em;
}

.cn-link-cards-page__stat-value {
	margin: 0;
	font-size: 1.4em;
	font-weight: bold;
}

.cn-link-cards-page__caption {
	color: var(--color-text-maxcontrast);
	font-size: 0.85em;
	font-weight: 600;
	letter-spacing: 0.06em;
	margin: 0;
	text-transform: uppercase;
}

.cn-link-cards-page__grid {
	display: grid;
	gap: calc(3 * var(--default-grid-baseline));
	grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
	list-style: none;
	margin: 0;
	padding: 0;
}

.cn-link-cards-page__cell {
	display: flex;
}

.cn-link-cards-page__card {
	align-items: flex-start;
	background: var(--color-main-background);
	border: 1px solid var(--color-border-dark);
	border-radius: var(--border-radius-large);
	color: var(--color-main-text);
	display: flex;
	flex: 1;
	gap: calc(3 * var(--default-grid-baseline));
	min-width: 0;
	padding: calc(4 * var(--default-grid-baseline));
	transition: background-color var(--animation-quick, 100ms) ease, border-color var(--animation-quick, 100ms) ease, box-shadow var(--animation-quick, 100ms) ease;
}

/* A card is a link, and it must not look like a line of prose. A theme may
   underline every link with `!important` (thematiq: `a { text-decoration:
   underline !important }`, specificity 0,0,1). Among `!important` rules the
   higher specificity wins, so this class rule has to carry it too; without it
   the label and the description both rendered underlined on a live Nextcloud. */
.cn-link-cards-page__card,
.cn-link-cards-page__card:hover,
.cn-link-cards-page__card:focus,
.cn-link-cards-page__card:active {
	text-decoration: none !important;
}

/* Hover moves the whole card: border, background and a soft lift. */
.cn-link-cards-page__card:hover {
	background: var(--color-background-hover);
	border-color: var(--color-primary-element);
	box-shadow: 0 2px 6px var(--color-box-shadow);
}

@media (prefers-reduced-motion: reduce) {
	.cn-link-cards-page__card {
		transition: none;
	}
}

.cn-link-cards-page__card:focus-visible {
	border-color: var(--color-primary-element);
	outline: 2px solid var(--color-primary-element);
	outline-offset: 2px;
}

.cn-link-cards-page__icon {
	color: var(--color-primary-element);
	flex: none;
}

.cn-link-cards-page__body {
	display: flex;
	flex: 1 1 auto;
	flex-direction: column;
	gap: var(--default-grid-baseline);
	min-width: 0;
}

.cn-link-cards-page__trailing {
	flex: none;
	color: var(--color-text-maxcontrast);
}

/* The label is the card's title. Its colour is set here, on the span, because
   a theme may force its link colour on the `a` itself; an inherited link
   colour made the title read as a hyperlink. */
.cn-link-cards-page__label {
	color: var(--color-main-text);
	font-size: 1.05em;
	font-weight: 700;
	line-height: 1.3;
	overflow-wrap: anywhere;
}

.cn-link-cards-page__card-description {
	color: var(--color-text-maxcontrast);
	font-size: 0.9em;
	line-height: 1.4;
}

.cn-link-cards-page__group--list {
	padding: 20px 22px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-container-large, 12px);
	background: var(--color-main-background);
	gap: 6px;
}

.cn-link-cards-page__group--list .cn-link-cards-page__caption {
	margin: 0 0 8px;
	color: var(--color-main-text);
	font-size: 17px;
	font-weight: 700;
	line-height: normal;
	letter-spacing: normal;
	text-transform: none;
}

.cn-link-cards-page__list {
	margin: 0;
	padding: 0;
	list-style: none;
}

/* A list row is a link the boards draw in the main ink; the row hands the
   theme's link rule (`!important`) that ink. */
.cn-link-cards-page__row {
	--nldesign-color-on-surface: var(--color-main-text);
	--nldesign-component-link-color: var(--color-main-text);
	display: flex;
	align-items: center;
	gap: 12px;
	padding: 10px 0;
	border-top: 1px solid var(--color-background-dark);
	color: var(--color-main-text);
}

.cn-link-cards-page__row,
.cn-link-cards-page__row:hover,
.cn-link-cards-page__row:focus,
.cn-link-cards-page__row:active {
	text-decoration: none !important;
}

.cn-link-cards-page__row:focus-visible {
	outline: 2px solid var(--color-primary-element);
	outline-offset: 2px;
}

.cn-link-cards-page__row-icon {
	display: flex;
	flex: none;
	align-items: center;
	justify-content: center;
	width: 34px;
	height: 34px;
	border-radius: var(--border-radius-element, 8px);
	background: var(--color-background-dark);
}

.cn-link-cards-page__row-body {
	display: flex;
	flex: 1 1 auto;
	flex-direction: column;
	gap: 2px;
	min-width: 0;
}

.cn-link-cards-page__row-label {
	font-size: 15px;
	font-weight: 600;
}

.cn-link-cards-page__row-description {
	font-size: 13px;
	color: var(--color-text-maxcontrast);
}

.cn-link-cards-page__row-trailing {
	flex: none;
	color: var(--color-text-maxcontrast);
}

.cn-link-cards-page__modules {
	display: flex;
	flex-direction: column;
	gap: 14px;
}

.cn-link-cards-page__modules-head {
	display: flex;
	flex-wrap: wrap;
	justify-content: space-between;
	align-items: baseline;
	gap: 8px;
}

.cn-link-cards-page__modules-title {
	margin: 0;
	font-size: 20px;
	font-weight: 700;
}

.cn-link-cards-page__modules-count {
	font-size: 14px;
	color: var(--color-text-maxcontrast);
}

.cn-link-cards-page__modules-grid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
	gap: 16px;
}

.cn-link-cards-page__modules-note {
	display: flex;
	align-items: flex-start;
	gap: 8px;
	margin: 0;
	font-size: 14px;
	color: var(--color-text-maxcontrast);
}

.cn-link-cards-page__modules-note-icon {
	flex: none;
}
/* A card's status pill under its description (board PqGeavanceerdHub). */
.cn-link-cards-page__status {
	align-self: flex-start;
	background: var(--color-background-dark, #f0f1f3);
	border-radius: 12px;
	color: var(--color-main-text);
	display: inline-block;
	font-size: 13px;
	font-weight: 600;
	padding: 3px 10px;
}

.cn-link-cards-page__status--error {
	background: var(--color-error-light, #fcedec);
	color: var(--color-error-text, #a30000);
}

.cn-link-cards-page__status--warning {
	background: var(--cn-warning-ground, var(--color-warning-light, #fff4de));
	color: var(--color-warning-text, #7a4f00);
}

.cn-link-cards-page__status--success {
	background: var(--color-success-light, #e7f3ea);
	color: var(--color-success-text, #1e6b2a);
}

/* The closing panel: a lead column (badge, paragraph, link) beside a titled
   list of facts, wrapping under each other on a narrow screen. */
.cn-link-cards-page__panel {
	background: var(--color-main-background);
	border: 1px solid var(--color-border-dark);
	border-radius: var(--border-radius-large);
	display: flex;
	flex-wrap: wrap;
	gap: 24px;
	padding: 22px;
}

.cn-link-cards-page__panel-lead {
	display: flex;
	flex: 1 1 280px;
	flex-direction: column;
	gap: 10px;
}

.cn-link-cards-page__panel-badge {
	align-items: center;
	align-self: flex-start;
	background: var(--color-primary-element-light);
	border-radius: 12px;
	color: var(--color-primary-element-light-text);
	display: inline-flex;
	font-size: 13px;
	font-weight: 600;
	gap: 6px;
	line-height: normal;
	padding: 3px 10px;
}

.cn-link-cards-page__panel-badge--purple {
	background: var(--cn-status-purple-bg);
	color: var(--cn-status-purple-text);
}

.cn-link-cards-page__panel-text {
	line-height: 1.5;
	margin: 0;
}

.cn-link-cards-page__panel-link {
	font-size: 14px;
	font-weight: 600;
}

.cn-link-cards-page__panel-facts {
	display: flex;
	flex: 1 1 380px;
	flex-direction: column;
	gap: 12px;
}

.cn-link-cards-page__panel-title {
	font-size: 18px;
	font-weight: 700;
	margin: 0;
}

.cn-link-cards-page__panel-subtitle,
.cn-link-cards-page__panel-list dt,
.cn-link-cards-page__panel-note {
	color: var(--color-text-maxcontrast);
}

.cn-link-cards-page__panel-subtitle {
	font-size: 14px;
}

.cn-link-cards-page__panel-list {
	display: grid;
	gap: 8px 16px;
	grid-template-columns: max-content 1fr;
	margin: 0;
}

.cn-link-cards-page__panel-list dd {
	font-weight: 600;
	margin: 0;
}

.cn-link-cards-page__panel-note {
	display: block;
	font-size: 13px;
	font-weight: 400;
}
</style>
