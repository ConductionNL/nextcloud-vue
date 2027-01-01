<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div
		class="cn-grouped-cards"
		:class="{ 'cn-grouped-cards--item-rows': content.itemLook === 'rows' }"
		data-testid="cn-grouped-cards">
		<h2 v-if="heading" class="cn-grouped-cards__heading" data-testid="cn-grouped-cards-heading">
			{{ heading }}
		</h2>
		<!-- `actions`: a row of buttons above the groups ("Bekijken als flow",
		     "Taak toevoegen" on DqZaaktype). -->
		<CnActionButtons
			v-if="topActions.length > 0"
			class="cn-grouped-cards__actions"
			:actions="topActions"
			data-testid="cn-grouped-cards-actions" />
		<div v-if="downloadSpec && groups.length > 0 && !error" class="cn-grouped-cards__download">
			<NcButton variant="tertiary" data-testid="cn-grouped-cards-download" @click="download">
				{{ downloadLabel }}
			</NcButton>
		</div>
		<p v-if="truncated && !error"
			class="cn-grouped-cards__state cn-grouped-cards__truncated"
			role="status"
			data-testid="cn-grouped-cards-truncated">
			{{ truncatedLabel }}
		</p>
		<p v-if="error"
			class="cn-grouped-cards__state"
			role="alert"
			data-testid="cn-grouped-cards-error">
			{{ errorLabel }}
			<NcButton variant="tertiary" data-testid="cn-grouped-cards-retry" @click="retry">
				{{ retryLabel }}
			</NcButton>
		</p>
		<div v-else-if="loading && groups.length === 0" class="cn-grouped-cards__loading">
			<CnWidgetPlaceholder shape="tiles" />
			<span class="hidden-visually">{{ loadingLabel }}</span>
		</div>
		<p v-else-if="groups.length === 0 && !extra" class="cn-grouped-cards__state" data-testid="cn-grouped-cards-empty">
			{{ emptyLabel }}
		</p>
		<div
			v-else
			class="cn-grouped-cards__grid"
			:style="{ '--cn-grouped-cards-columns': columns }">
			<section
				v-for="group in groups"
				:key="group.key"
				class="cn-grouped-cards__group"
				:aria-labelledby="group.headingId"
				data-testid="cn-grouped-cards-group">
				<header class="cn-grouped-cards__group-header">
					<component :is="innerHeadingTag" :id="group.headingId" class="cn-grouped-cards__group-title cn-inner-heading">
						{{ group.title }}
					</component>
					<span v-if="group.count" class="cn-grouped-cards__count" data-testid="cn-grouped-cards-count">{{ group.count }}</span>
					<CnStatusBadge
						v-if="group.pill"
						:label="group.pill.label"
						:variant="group.pill.variant"
						size="small"
						data-testid="cn-grouped-cards-group-pill" />
				</header>
				<p
					v-for="(line, lineIndex) in group.lines"
					:key="`line-${lineIndex}`"
					class="cn-grouped-cards__group-line"
					data-testid="cn-grouped-cards-group-line">
					{{ line }}
				</p>
				<div v-if="group.progress" class="cn-grouped-cards__progress" data-testid="cn-grouped-cards-progress">
					<NcProgressBar :value="group.progress.value" :aria-label="group.progress.label || group.title" />
					<span v-if="group.progress.label" class="cn-grouped-cards__progress-label">{{ group.progress.label }}</span>
				</div>
				<ul v-if="group.items.length > 0" class="cn-grouped-cards__items">
					<li
						v-for="item in group.items"
						:key="item.key"
						class="cn-grouped-cards__item"
						data-testid="cn-grouped-cards-item">
						<button
							v-if="detailSpec"
							type="button"
							class="cn-grouped-cards__item-title cn-grouped-cards__item-open"
							:aria-expanded="detailItem && detailItem.key === item.key ? 'true' : 'false'"
							data-testid="cn-grouped-cards-item-open"
							@click="openDetail(item, $event)">
							{{ item.title }}
						</button>
						<span v-else class="cn-grouped-cards__item-title">{{ item.title }}</span>
						<span v-if="item.meta" class="cn-grouped-cards__item-meta">{{ item.meta }}</span>
						<span v-if="item.flag" class="cn-grouped-cards__item-flag" data-testid="cn-grouped-cards-flag">{{ item.flag }}</span>
						<span v-if="item.date || item.pill" class="cn-grouped-cards__item-end">
							<span v-if="item.date" class="cn-grouped-cards__item-date" data-testid="cn-grouped-cards-item-date">{{ item.date }}</span>
							<CnStatusBadge
								v-if="item.pill"
								:label="item.pill.label"
								:variant="item.pill.variant"
								size="small"
								data-testid="cn-grouped-cards-item-pill" />
						</span>
						<CnActionButtons
							v-if="item.actions.length > 0"
							class="cn-grouped-cards__item-actions"
							:class="{ 'cn-row-actions--board': itemActionsMenu }"
							:actions="item.actions"
							:overflowOnly="itemActionsMenu"
							:overflowAriaLabel="itemActionsMenu ? itemMenuLabel(item) : ''"
							data-testid="cn-grouped-cards-item-actions" />
					</li>
				</ul>
				<p v-else class="cn-grouped-cards__group-empty">
					{{ groupEmptyLabel }}
				</p>
				<template v-if="group.extraItems">
					<h5 class="cn-grouped-cards__extra-heading" data-testid="cn-grouped-cards-extra-heading">
						{{ group.extraHeading }}
					</h5>
					<ul v-if="group.extraItems.length > 0" class="cn-grouped-cards__items">
						<li
							v-for="item in group.extraItems"
							:key="item.key"
							class="cn-grouped-cards__item"
							data-testid="cn-grouped-cards-extra-item">
							<span class="cn-grouped-cards__item-title">{{ item.title }}</span>
							<span v-if="item.meta" class="cn-grouped-cards__item-meta">{{ item.meta }}</span>
							<CnActionButtons
								v-if="item.actions.length > 0"
								class="cn-grouped-cards__item-actions"
								:actions="item.actions"
								data-testid="cn-grouped-cards-item-actions" />
						</li>
					</ul>
					<p v-else class="cn-grouped-cards__group-empty">
						{{ groupEmptyLabel }}
					</p>
				</template>
				<!-- `groupAction`: one action per group ("Add a task" on a phase),
				     its `@group.<path>` tokens filled from the group. -->
				<CnActionButtons
					v-if="group.action"
					class="cn-grouped-cards__group-action"
					:actions="[group.action]"
					data-testid="cn-grouped-cards-group-action" />
			</section>
			<section
				v-if="extra"
				class="cn-grouped-cards__group cn-grouped-cards__group--extra"
				:aria-labelledby="extra.headingId"
				data-testid="cn-grouped-cards-extra">
				<header class="cn-grouped-cards__group-header">
					<component :is="innerHeadingTag" :id="extra.headingId" class="cn-grouped-cards__group-title cn-inner-heading">
						{{ extra.title }}
					</component>
				</header>
				<p class="cn-grouped-cards__extra-text">
					{{ extra.text }}
				</p>
			</section>
		</div>
		<!-- `detail`: the panel of the opened card, read from the item's own endpoint. -->
		<aside
			v-if="detailItem"
			class="cn-grouped-cards__detail"
			role="region"
			:aria-label="detailItem.title"
			data-testid="cn-grouped-cards-detail">
			<header class="cn-grouped-cards__detail-header">
				<h3 class="cn-grouped-cards__detail-title">
					{{ detailTitle }}
				</h3>
				<NcButton
					ref="detailClose"
					variant="tertiary"
					:aria-label="detailCloseLabel"
					data-testid="cn-grouped-cards-detail-close"
					@click="closeDetail">
					{{ detailCloseLabel }}
				</NcButton>
			</header>
			<p v-if="detailError" role="alert" data-testid="cn-grouped-cards-detail-error">
				{{ errorLabel }}
			</p>
			<p v-else-if="detailLoading" class="cn-grouped-cards__state">
				{{ loadingLabel }}
			</p>
			<dl v-else class="cn-grouped-cards__detail-fields">
				<template v-for="(field, index) in detailFields" :key="index">
					<dt>
						{{ field.label }}
					</dt>
					<dd data-testid="cn-grouped-cards-detail-field">
						{{ field.value }}
					</dd>
				</template>
			</dl>
		</aside>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcProgressBar } from '@nextcloud/vue'
import { computed, inject, ref } from 'vue'
import CnStatusBadge from '../CnStatusBadge/CnStatusBadge.vue'
import CnWidgetPlaceholder from '../CnWidgetPlaceholder/CnWidgetPlaceholder.vue'
import { fetchEndpointSource, useEndpointSource } from '../../composables/useEndpointSource.js'
import innerHeading from '../../mixins/innerHeading.js'
import { fieldPill } from '../../utils/fieldPill.js'
import { fillTemplate, firstFilled } from '../../utils/fillTemplate.js'
import { unwrapAppConfig } from '../../utils/formatMetric.js'
import { interpolateUrlTokens } from '../../utils/interpolateUrlTokens.js'
import { languageMapText } from '../../utils/languageMapText.js'
import { readPath } from '../../utils/readPath.js'
import { evaluateVisibleWhenLocal } from '../../utils/visibleWhen.js'
import { CnActionButtons } from '../CnActionButtons/index.js'

let uid = 0

/**
 * Unwrap a value that may be a ref.
 *
 * @param {unknown} value The value.
 * @return {unknown} The plain value.
 */
function unwrap(value) {
	return value && typeof value === 'object' && 'value' in value ? value.value : value
}

/**
 * Whether a value is a language map (`{ nl: "…", en: "…" }`): an object whose
 * keys are all language codes and whose values are all strings. A nested
 * record such as `{ displayName, telephone }` is not one.
 *
 * @param {unknown} value The value.
 * @return {boolean}
 */
function isLanguageMap(value) {
	if (!value || typeof value !== 'object' || Array.isArray(value)) {
		return false
	}
	const entries = Object.entries(value)
	return entries.length > 0 && entries.every(([key, entry]) => /^[a-z]{2}([_-][A-Za-z]{2})?$/.test(key) && typeof entry === 'string')
}

/**
 * A row as the templates read it: a language map (`{ nl, en }`) becomes its
 * text in the user's language, and a list of plain values is joined with ", ".
 * Nested objects stay as they are, for a template that reads a deeper path.
 *
 * @param {object} row The row.
 * @return {object} A shallow copy with readable values.
 */
function readable(row) {
	if (!row || typeof row !== 'object') {
		return {}
	}
	const out = {}
	for (const [key, value] of Object.entries(row)) {
		if (Array.isArray(value)) {
			const plain = value.filter((entry) => typeof entry === 'string' || typeof entry === 'number')
			out[key] = plain.length === value.length ? plain.join(', ') : value
		} else if (isLanguageMap(value)) {
			out[key] = languageMapText(value)
		} else {
			out[key] = value
		}
	}
	return out
}

/**
 * CnGroupedCardsWidget — groups of cards side by side, read from an app
 * endpoint: a case type's phases, each with the tasks it runs, and a dashed
 * box of what is available in every phase (board DqZaaktype, Fasen en taken).
 *
 * Content-only on a card surface: the detail host or the dashboard draws the
 * titled card around it.
 */
export default {
	name: 'CnGroupedCardsWidget',

	components: { CnWidgetPlaceholder, CnActionButtons, CnStatusBadge, NcButton, NcProgressBar },

	mixins: [innerHeading],

	inject: {
		/** The host app's translate function. */
		cnTranslate: { default: () => (key) => key },
		/** The page's app config map, for money tokens in a template. */
		cnAppConfig: { default: () => ({}) },
	},

	props: {
		/**
		 * The widget config: `{ endpointSource, groupsPath?, itemsKey?,
		 * groupTitle?, groupCount?, itemTitle?, itemMeta?, columns?,
		 * extraGroup?, emptyText?, groupEmptyText?, errorText? }`.
		 *
		 * - `endpointSource` (`{ url, params?, responsePath? }`) reads the payload; tokens
		 *   such as `@objectId` resolve as on every widget.
		 * - `groupsPath` (default `groups`) is the list of groups in the payload, and
		 *   `itemsKey` (default `items`) the list of cards in each group.
		 * - `groupTitle` and `itemTitle` are templates (`"Phase {order}: {name}"`,
		 *   `"{title}"`); `itemMeta` is a template or a list of templates joined
		 *   with " · ", a part whose token is empty being left out.
		 * - `groupCount` (`{ one, other }`, `{count}` filled in) draws a count pill.
		 * - `extraGroup` (`{ title, path, itemText, join? }`) closes the grid with a
		 *   dashed box whose entries, read at `path` of the payload, are one line.
		 * - `columns` (default 2) is the number of groups side by side.
		 * - `groupAction` is an action drawn at the foot of every group (as
		 *   CnActionButtons draws it), with `@group.<path>` in its strings read
		 *   from that group: `{ type: "open-form", endpoint: { url:
		 *   "/apps/x/api/phases/@group.id/steps", method: "POST" }, ... }`
		 *   adds a card to the group.
		 * - `actions` is a row of actions (as CnActionButtons draws them) above the
		 *   groups, drawn also while there are none ("View as flow", "Add a task").
		 * - `groupLines` lists templates drawn under a group's title, each left out when it does not fill
		 *   (a list in place of a template is candidates, the first that fills).
		 * - `itemFlag` (`{ field, label }`) marks a card whose `field` is true with `label` ("Overdue").
		 * - `itemActions` are actions on every card (as CnActionButtons draws them). `@item.<path>` and
		 *   `@group.<path>` in their strings read the card and its group (URL-encoded in `url`,
		 *   `target` and `href`; a value that is exactly one token keeps its type); `visibleWhen` (the
		 *   local form, `all` / `any` included) reads `item.<path>` and `group.<path>`.
		 * - `itemMeta` parts may be `{ count, one, other }`: the number at the card's `count` path in
		 *   the singular or plural text, `{count}` filled in; or `{ text, when }`: the text only when the
		 *   local condition `when` holds on the card.
		 * - `groupLines` entries may be `{ text, when }`: the line only when the local condition
		 *   `when` holds on the group; or `{ count, one, other }` (and `when`) as for `itemMeta`.
		 * - `groupProgress` (`{ valuePath, label? }`) draws a progress bar of the group's value (0 to
		 *   100) at `valuePath`, with `label` filled from the group.
		 * - `itemFilter` (`{ value, path, all? }`) shows only the cards whose field at `path` equals the
		 *   page choice in `value` (`"@workspace.state"`, several choices joined with a comma, a list
		 *   field matching when it holds one of them), without a new request. An empty choice or the
		 *   `all` value (default `all`) shows every card.
		 * - `detail` (`{ url, params?, responsePath?, title?, fields: [{ label, value }] }`) makes each
		 *   card open a side panel: `url` is read for the card (`@item.<path>` is the card's value,
		 *   URL-encoded) and `fields` are templates filled from the answer, left out when empty.
		 *   Closing the panel returns the focus to the card.
		 * - `download` (`{ label?, fileName?, columns: [{ header, value }] }`) draws a button above the groups
		 *   that downloads a CSV of the shown cards: one line per card, each `value` a template filled from
		 *   the card (`{group}` is its group's title). `fileName` defaults to `export.csv`.
		 * - `truncatedPath` (default `truncated`) is the payload path that is `true` when the endpoint cut
		 *   its answer short; the widget then warns that not every item is shown, in `truncatedText`
		 *   (a default sentence without it).
		 * - `heading` is a template filled from the payload, drawn as the heading above the groups (on a
		 *   page of its own); without a value it is left out.
		 * - `extraItemsKey` with `extraItemsHeading` draws a second list of each group under that
		 *   heading (`extraItemTitle`, `extraItemMeta`, `extraItemActions` as for the cards); a plain
		 *   string entry reads as `{ value }`.
		 * - `itemsPath` with `itemGroupField` reads the cards from one flat list of the payload instead of
		 *   from each group: a card belongs to the group whose `id` its `itemGroupField` names. Cards
		 *   naming no group gather under `ungroupedTitle`; without that title they are left out.
		 * - `groupPill` (a pill config as record-list's `pill`: `{ field, labels?, colorMap?, ... }`)
		 *   draws a status pill beside the group's title, read from the group.
		 * - `itemPill` (the same shape, plus `overdueWhen` and `overdueLabel`) draws a pill at the
		 *   card's end; while the local condition `overdueWhen` holds on the card, the pill reads
		 *   `overdueLabel` in the error tone. `itemDate` is a template drawn before that pill
		 *   (`"{targetDate|date}"`).
		 * - `headerSubtitle` is the line under the card title, reported to the host as `header`
		 *   `{ subtitle }`: a template with `{groups}` and `{items}` (the numbers drawn), or
		 *   `{ parts, separator?, suffix? }` where a part is such a template or `{ count: "groups" |
		 *   "items", one, other }`; the parts join with `separator` (default ", "), and `suffix`
		 *   follows after " · ".
		 *
		 * A language map (`{ nl, en }`) reads in the user's language, and a list
		 * of plain values reads joined with ", ". Texts go through the app's
		 * translate.
		 *
		 * @type {object}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},

		/** The current record's id, for the `@objectId` token. */
		objectId: {
			type: [String, Number],
			default: null,
		},

		/** The current record, for `@object.<field>` tokens. */
		objectData: {
			type: Object,
			default: null,
		},
	},

	emits: ['header'],

	setup(props) {
		const objectCtxRaw = inject('cnObjectContext', null)
		const workspaceRaw = inject('cnWorkspaceContext', null)
		const appConfigRaw = inject('cnAppConfig', ref({}))
		const { data, loading, error, refetch } = useEndpointSource(
			() => props.content?.endpointSource || null,
			{
				ctx: () => {
					const injected = unwrap(objectCtxRaw) || {}
					return {
						...injected,
						objectId: props.objectId ?? injected.objectId ?? props.objectData?.id ?? null,
						object: props.objectData || injected.object || null,
						workspace: unwrap(workspaceRaw) || {},
						config: unwrapAppConfig(appConfigRaw) || {},
					}
				},
			},
		)
		uid += 1
		// The page's workspace values, read reactively for the client-side `itemFilter`.
		const workspaceState = computed(() => unwrap(workspaceRaw) || {})
		return { payload: data, loading, error, refetch, workspaceState, idPrefix: `cn-grouped-cards-${uid}` }
	},

	data() {
		return { detailItem: null, detailAnswer: null, detailLoading: false, detailError: false, detailOpener: null }
	},

	computed: {
		/**
		 * The row of actions above the groups (`content.actions`).
		 *
		 * @return {Array<object>} The actions.
		 * @spec openspec/specs/grouped-cards-widget/spec.md#requirement-a-grouped-cards-widget-can-carry-a-row-of-actions-above-its-groups
		 */
		/**
		 * Whether each card's actions sit in one "···" menu (`content.itemActionsMenu`).
		 *
		 * @return {boolean}
		 * @spec openspec/specs/grouped-cards-item-menu/spec.md#requirement-a-cards-actions-can-sit-in-one-menu
		 */
		itemActionsMenu() {
			return this.content?.itemActionsMenu === true
		},

		topActions() {
			const actions = this.content?.actions
			return Array.isArray(actions) ? actions.filter((action) => action && typeof action === 'object') : []
		},

		/** @return {number} The groups side by side. */
		columns() {
			const value = Number(this.content?.columns)
			return Number.isFinite(value) && value >= 1 ? Math.min(4, Math.floor(value)) : 2
		},

		/**
		 * The groups ready to draw.
		 *
		 * @return {Array<{key: string, headingId: string, title: string, count: string, items: Array<object>}>} The groups.
		 * @spec openspec/specs/grouped-cards-widget/spec.md#requirement-a-widget-draws-groups-of-cards-from-an-endpoint
		 */
		groups() {
			const c = this.content || {}
			const listed = readPath(this.payload, c.groupsPath || 'groups')
			const list = Array.isArray(listed) ? listed.filter((group) => group && typeof group === 'object') : []
			const flat = typeof c.itemsPath === 'string' && c.itemsPath !== '' ? readPath(this.payload, c.itemsPath) : null
			const groupField = typeof c.itemGroupField === 'string' && c.itemGroupField !== '' ? c.itemGroupField : ''
			const flatItems = Array.isArray(flat) && groupField ? flat.filter((item) => item && typeof item === 'object') : null
			const groupIds = new Set(list.map((group) => String(group.id ?? '')).filter((id) => id !== ''))
			const out = list.map((raw, index) => {
				const group = readable(raw)
				const itemList = flatItems
					? flatItems.filter((item) => String(item[groupField] ?? '') !== '' && String(item[groupField]) === String(raw.id ?? ''))
					: (Array.isArray(raw[c.itemsKey || 'items']) ? raw[c.itemsKey || 'items'] : [])
				const items = this.itemsOf(this.filterItems(itemList), raw)
				return {
					key: String(raw.id ?? `group-${index}`),
					headingId: `${this.idPrefix}-group-${index}`,
					title: this.fill(c.groupTitle || '{name}', group),
					lines: this.linesOf(group, raw),
					count: this.countOf(items.length),
					items,
					pill: this.groupPillOf(raw),
					action: this.groupActionFor(raw, index),
					progress: this.progressOf(raw, group),
					...this.extraOf(raw),
				}
			})
			if (flatItems && typeof c.ungroupedTitle === 'string' && c.ungroupedTitle !== '') {
				const loose = flatItems.filter((item) => !groupIds.has(String(item[groupField] ?? '')))
				if (loose.length > 0) {
					const items = this.itemsOf(this.filterItems(loose), {})
					out.push({
						key: 'ungrouped',
						headingId: `${this.idPrefix}-ungrouped`,
						title: this.translate(c.ungroupedTitle),
						lines: [],
						count: this.countOf(items.length),
						items,
					})
				}
			}
			return out
		},

		/**
		 * The closing box of entries available everywhere, or null.
		 *
		 * @return {{headingId: string, title: string, text: string}|null} The box.
		 * @spec openspec/specs/grouped-cards-widget/spec.md#requirement-a-widget-draws-groups-of-cards-from-an-endpoint
		 */
		extra() {
			const spec = this.content?.extraGroup
			if (!spec || typeof spec !== 'object' || !spec.path) {
				return null
			}
			const list = readPath(this.payload, spec.path)
			if (!Array.isArray(list) || list.length === 0) {
				return null
			}
			const parts = list
				.map((entry) => (entry && typeof entry === 'object' ? this.fill(spec.itemText || '{label}', readable(entry)) : languageMapText(entry)))
				.filter((text) => text !== '')
			if (parts.length === 0) {
				return null
			}
			return {
				headingId: `${this.idPrefix}-extra`,
				title: this.translate(spec.title || 'Always available'),
				text: parts.join(typeof spec.join === 'string' ? spec.join : ' · '),
			}
		},

		/**
		 * The line under the card title (`content.headerSubtitle`), once the
		 * payload is read.
		 *
		 * @return {string} The line, '' without a declaration or a payload.
		 * @spec openspec/changes/archive/2026-12-05-grouped-cards-pills-and-counts/specs/grouped-cards-widget/spec.md#requirement-a-grouped-cards-card-can-say-its-counts-under-its-title
		 */
		headerSubtitleText() {
			const spec = this.content?.headerSubtitle
			if (!spec || this.payload === null || this.payload === undefined || this.error) {
				return ''
			}
			const counts = {
				groups: this.groups.length,
				items: this.groups.reduce((sum, group) => sum + group.items.length, 0),
			}
			const fillCounts = (text) => this.translate(text).replace(/\{groups\}/g, String(counts.groups)).replace(/\{items\}/g, String(counts.items))
			if (typeof spec === 'string') {
				return fillCounts(spec)
			}
			if (typeof spec !== 'object' || !Array.isArray(spec.parts)) {
				return ''
			}
			const line = spec.parts
				.map((part) => {
					if (typeof part === 'string') {
						return fillCounts(part)
					}
					if (part && typeof part === 'object' && (part.count === 'groups' || part.count === 'items')) {
						const count = counts[part.count]
						const template = count === 1 ? part.one : part.other
						return typeof template === 'string' && template !== '' ? this.translate(template).replace(/\{count\}/g, String(count)) : ''
					}
					return ''
				})
				.filter((text) => text !== '')
				.join(typeof spec.separator === 'string' ? spec.separator : ', ')
			const suffix = typeof spec.suffix === 'string' && spec.suffix !== '' ? this.translate(spec.suffix) : ''
			return [line, suffix].filter((text) => text !== '').join(' · ')
		},

		/** @return {string} The heading above the groups, filled from the payload. */
		heading() {
			const template = this.content?.heading
			const row = this.payload && typeof this.payload === 'object' && !Array.isArray(this.payload) ? readable(this.payload) : {}
			return template ? this.fill(template, row) : ''
		},

		/** @return {string} The empty text. */
		emptyLabel() {
			return this.content?.emptyText ? this.translate(this.content.emptyText) : t('nextcloud-vue', 'Nothing to show yet')
		},

		/** @return {string} The text of a group without cards. */
		groupEmptyLabel() {
			return this.content?.groupEmptyText ? this.translate(this.content.groupEmptyText) : t('nextcloud-vue', 'Nothing here yet')
		},

		/**
		 * Whether the answer says it was cut short: `true` at `truncatedPath` of the payload
		 * (default `truncated`).
		 *
		 * @return {boolean} True when not every item is shown.
		 */
		truncated() {
			if (this.payload === null || this.payload === undefined || typeof this.payload !== 'object') {
				return false
			}
			return readPath(this.payload, this.content?.truncatedPath || 'truncated') === true
		},

		/** @return {object|null} The `detail` block when it names an endpoint and fields, else null. */
		detailSpec() {
			const spec = this.content?.detail
			return spec && typeof spec === 'object' && typeof spec.url === 'string' && spec.url !== '' && Array.isArray(spec.fields) ? spec : null
		},

		/** @return {string} The opened card's panel heading: the declared title filled from the answer, else the card's title. */
		detailTitle() {
			const template = this.detailSpec?.title
			const row = this.detailAnswer && typeof this.detailAnswer === 'object' ? readable(this.detailAnswer) : null
			return template && row ? this.fill(template, row) : (this.detailItem?.title || '')
		},

		/** @return {Array<{label: string, value: string}>} The declared fields filled from the answer, those that do not fill left out. */
		detailFields() {
			const row = this.detailAnswer && typeof this.detailAnswer === 'object' ? readable(this.detailAnswer) : null
			if (!row || !this.detailSpec) {
				return []
			}
			return this.detailSpec.fields
				.map((field) => ({ label: this.translate(field.label || ''), value: this.fill(field.value || '', row) }))
				.filter((field) => field.value !== '')
		},

		/** @return {object|null} The `download` block when it declares columns, else null. */
		downloadSpec() {
			const spec = this.content?.download
			return spec && typeof spec === 'object' && Array.isArray(spec.columns) && spec.columns.length > 0 ? spec : null
		},

		/** @return {string} The download button's text. */
		downloadLabel() {
			return this.downloadSpec?.label ? this.translate(this.downloadSpec.label) : t('nextcloud-vue', 'Download as CSV')
		},

		/** @return {string} The panel's close button text. */
		detailCloseLabel() {
			return t('nextcloud-vue', 'Close')
		},

		/** @return {string} The truncation warning's text. */
		truncatedLabel() {
			return this.content?.truncatedText
				? this.translate(this.content.truncatedText)
				: t('nextcloud-vue', 'Not every item is shown: the list was cut short.')
		},

		/** @return {string} The error text. */
		errorLabel() {
			return this.content?.errorText ? this.translate(this.content.errorText) : t('nextcloud-vue', 'This list could not be loaded.')
		},

		/** @return {string} The retry button's text. */
		retryLabel() {
			return t('nextcloud-vue', 'Try again')
		},

		/** @return {string} The loading label. */
		loadingLabel() {
			return t('nextcloud-vue', 'Loading')
		},
	},

	watch: {
		/**
		 * Report the counts line to the card around the widget.
		 *
		 * @param {string} subtitle The line, or ''.
		 */
		headerSubtitleText: {
			immediate: true,
			/**
			 * @param {string} subtitle The line, or ''.
			 * @spec openspec/changes/archive/2026-12-05-grouped-cards-pills-and-counts/specs/grouped-cards-widget/spec.md#requirement-a-grouped-cards-card-can-say-its-counts-under-its-title
			 */
			handler(subtitle) {
				if (this.content?.headerSubtitle) {
					/**
					 * @event header The card header's line under the title.
					 * @type {{subtitle: string}}
					 */
					this.$emit('header', { subtitle })
				}
			},
		},
	},

	methods: {
		/**
		 * Keep the cards that match the page's choice (`content.itemFilter`), without a new request.
		 *
		 * @param {Array<object>} list The cards of a group as read.
		 * @return {Array<object>} The cards to draw; all of them when no filter is declared or the choice is empty or `all`.
		 */
		filterItems(list) {
			const spec = this.content?.itemFilter
			if (!spec || typeof spec !== 'object' || typeof spec.path !== 'string' || typeof spec.value !== 'string') {
				return list
			}
			const chosen = interpolateUrlTokens(spec.value, { workspace: this.workspaceState }).trim()
			const all = spec.all === undefined ? 'all' : String(spec.all)
			if (chosen === '' || chosen === all) {
				return list
			}
			const wanted = chosen.split(',').map((part) => part.trim()).filter((part) => part !== '')
			return list.filter((item) => {
				const found = item && typeof item === 'object' ? readPath(item, spec.path) : undefined
				const values = Array.isArray(found) ? found : [found]
				return values.some((value) => value !== undefined && value !== null && wanted.includes(String(value)))
			})
		},

		/**
		 * Open the detail panel of a card: read its endpoint and show the declared fields.
		 *
		 * @param {object} item The drawn card.
		 * @param {Event} event The click, whose button takes the focus back on close.
		 * @return {Promise<void>}
		 */
		async openDetail(item, event) {
			const spec = this.detailSpec
			if (!spec) {
				return
			}
			this.detailOpener = event?.currentTarget || null
			this.detailItem = item
			this.detailAnswer = null
			this.detailError = false
			this.detailLoading = true
			const asked = item.key
			const url = String(spec.url).replace(/@item\.([\w.]+)/g, (match, path) => encodeURIComponent(String(readPath(item.raw, path) ?? '')))
			try {
				const answer = await fetchEndpointSource({ url, params: spec.params, responsePath: spec.responsePath }, {})
				if (this.detailItem && this.detailItem.key === asked) {
					this.detailAnswer = answer
					this.detailError = answer === null
				}
			} catch {
				if (this.detailItem && this.detailItem.key === asked) {
					this.detailError = true
				}
			} finally {
				if (this.detailItem && this.detailItem.key === asked) {
					this.detailLoading = false
					this.$nextTick(() => this.$refs.detailClose?.$el?.focus?.())
				}
			}
		},

		/**
		 * The CSV of the shown items: the declared columns filled per card (the card's own fields,
		 * plus `{group}` for its group's title), each cell quoted and a formula-leading one written as text.
		 *
		 * @return {string} The CSV text, one header line and one line per card.
		 */
		csvOfShownItems() {
			const columns = this.downloadSpec.columns
			const cell = (value) => {
				const text = String(value ?? '')
				const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
				return /[",\r\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
			}
			const lines = [columns.map((column) => cell(this.translate(column.header || ''))).join(',')]
			for (const group of this.groups) {
				for (const item of group.items) {
					const row = { ...readable(item.raw || {}), group: group.title }
					lines.push(columns.map((column) => cell(this.fill(column.value || '', row))).join(','))
				}
			}
			return lines.join('\n') + '\n'
		},

		/**
		 * Download the shown items as a CSV file under the declared file name.
		 *
		 * @return {void}
		 */
		download() {
			if (!this.downloadSpec) {
				return
			}
			const declared = this.downloadSpec.fileName ? this.translate(this.downloadSpec.fileName) : 'export'
			const fileName = /\.csv$/i.test(declared) ? declared : `${declared}.csv`
			const url = URL.createObjectURL(new Blob([this.csvOfShownItems()], { type: 'text/csv;charset=utf-8' }))
			const link = document.createElement('a')
			link.href = url
			link.download = fileName
			document.body.appendChild(link)
			link.click()
			document.body.removeChild(link)
			URL.revokeObjectURL(url)
		},

		/**
		 * Close the detail panel and return the focus to the card that opened it.
		 *
		 * @return {void}
		 */
		closeDetail() {
			const opener = this.detailOpener
			this.detailItem = null
			this.detailAnswer = null
			this.detailOpener = null
			this.$nextTick(() => opener?.focus?.())
		},

		/**
		 * The status pill of a group (`content.groupPill`).
		 *
		 * @param {object} raw The group as read.
		 * @return {{label: string, variant: string}|null} The pill, or null.
		 * @spec openspec/changes/archive/2026-12-05-grouped-cards-pills-and-counts/specs/grouped-cards-widget/spec.md#requirement-groups-and-cards-can-carry-a-status-pill
		 */
		groupPillOf(raw) {
			const spec = this.content?.groupPill
			return spec ? fieldPill(raw, spec, { translate: (text) => this.translate(text), fill: (template, row) => this.fill(template, readable(row)) }) : null
		},

		/**
		 * The status pill at a card's end (`content.itemPill`): `overdueLabel`
		 * in the error tone while `overdueWhen` holds on the card.
		 *
		 * @param {object} rawItem The card as read.
		 * @return {{label: string, variant: string}|null} The pill, or null.
		 * @spec openspec/changes/archive/2026-12-05-grouped-cards-pills-and-counts/specs/grouped-cards-widget/spec.md#requirement-groups-and-cards-can-carry-a-status-pill
		 */
		itemPillOf(rawItem) {
			const spec = this.content?.itemPill
			if (!spec || typeof spec !== 'object') {
				return null
			}
			if (spec.overdueWhen && typeof spec.overdueLabel === 'string' && spec.overdueLabel !== '' && evaluateVisibleWhenLocal(spec.overdueWhen, rawItem)) {
				return { label: this.translate(spec.overdueLabel), variant: 'error' }
			}
			return fieldPill(rawItem, spec, { translate: (text) => this.translate(text), fill: (template, row) => this.fill(template, readable(row)) })
		},

		/**
		 * The `groupAction` for one group, with every `@group.<path>` token in
		 * its strings read from that group, and its id made unique per group.
		 * Null without a `groupAction`, or for a group missing a value a token
		 * names (the action would address no group).
		 *
		 * @param {object} raw The group as read.
		 * @param {number} index The group's position.
		 * @return {object|null} The action.
		 * @spec openspec/specs/grouped-cards-group-action/spec.md#requirement-every-group-can-carry-an-action
		 */
		groupActionFor(raw, index) {
			const action = this.content?.groupAction
			if (!action || typeof action !== 'object') {
				return null
			}
			let missing = false
			const fill = (value) => {
				if (typeof value === 'string') {
					return value.replace(/@group\.([\w.]+)/g, (token, path) => {
						const found = readPath(raw, path)
						if (found === undefined || found === null || found === '') {
							missing = true
							return ''
						}
						return encodeURIComponent(String(found))
					})
				}
				if (Array.isArray(value)) {
					return value.map(fill)
				}
				if (value && typeof value === 'object') {
					return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, fill(inner)]))
				}
				return value
			}
			const filled = fill(action)
			return missing ? null : { ...filled, id: `${action.id || 'group-action'}-${index}` }
		},

		/**
		 * Translate a text through the host app's catalogue.
		 *
		 * @param {string} text The text.
		 * @return {string} The translated text.
		 */
		translate(text) {
			const fn = typeof this.cnTranslate === 'function' ? this.cnTranslate : (key) => key
			return fn(text)
		},

		/**
		 * Fill a template from a row, after translating it.
		 *
		 * @param {string} template The template.
		 * @param {object} row The row.
		 * @return {string} The text, '' when a token is empty.
		 */
		fill(template, row) {
			if (Array.isArray(template)) {
				return firstFilled(template, row, (text) => this.translate(text), new Date(), { config: unwrapAppConfig(this.cnAppConfig) })
			}
			if (typeof template !== 'string' || template === '') {
				return ''
			}
			return fillTemplate(this.translate(template), row, new Date(), { config: unwrapAppConfig(this.cnAppConfig) })
		},

		/**
		 * The cards ready to draw.
		 *
		 * @param {Array<object>} list The raw cards.
		 * @param {object} [rawGroup] Their group as read, for `@group` tokens.
		 * @param {object} [spec] `{ title, meta, actions }` for a second list, in place of the card settings.
		 * @return {Array<{key: string, title: string, meta: string, flag: string}>}
		 * @spec openspec/specs/record-widgets/spec.md#requirement-grouped-cards-can-join-a-flat-list-and-flag-a-card
		 */
		itemsOf(list, rawGroup = {}, spec = {}) {
			const c = this.content || {}
			const titleTemplate = spec.title || c.itemTitle || '{title}'
			const metaSpec = spec.meta !== undefined ? spec.meta : c.itemMeta
			const actions = spec.actions !== undefined ? spec.actions : c.itemActions
			return list
				.map((entry) => (typeof entry === 'string' || typeof entry === 'number' ? { value: entry } : entry))
				.filter((item) => item && typeof item === 'object')
				.map((rawItem, itemIndex) => {
					const item = readable(rawItem)
					const flag = !spec.title && c.itemFlag && typeof c.itemFlag === 'object' && c.itemFlag.field && rawItem[c.itemFlag.field] === true
						? this.translate(c.itemFlag.label || '')
						: ''
					const key = String(rawItem.id ?? rawItem.value ?? `item-${itemIndex}`)
					return {
						key,
						raw: rawItem,
						title: this.fill(titleTemplate, item),
						meta: this.metaOf(item, rawItem, metaSpec),
						flag,
						pill: spec.title ? null : this.itemPillOf(rawItem),
						date: spec.title || !c.itemDate ? '' : this.fill(c.itemDate, item),
						actions: this.itemActionsFor(actions, rawItem, rawGroup, key),
					}
				})
		},

		/**
		 * The actions of one card, tokens filled from the card and its group,
		 * those whose `visibleWhen` does not hold left out.
		 *
		 * @param {Array<object>|undefined} actions The configured actions.
		 * @param {object} rawItem The card as read.
		 * @param {object} rawGroup Its group as read.
		 * @param {string} key The card's key, made part of each action id.
		 * @return {Array<object>}
		 * @spec openspec/changes/grouped-cards-item-actions/specs/grouped-cards-item-actions/spec.md#requirement-every-card-can-carry-actions
		 */
		/**
		 * The name of a card's actions menu: "Actions for {row}", the card's title filled in.
		 *
		 * @param {object} item The drawn card.
		 * @return {string}
		 * @spec openspec/specs/grouped-cards-item-menu/spec.md#requirement-a-cards-actions-can-sit-in-one-menu
		 */
		itemMenuLabel(item) {
			return t('nextcloud-vue', 'Actions for {row}', { row: item.title || '' })
		},

		itemActionsFor(actions, rawItem, rawGroup, key) {
			if (!Array.isArray(actions)) {
				return []
			}
			const scope = { item: rawItem, group: rawGroup }
			return actions
				.filter((action) => action && typeof action === 'object')
				.filter((action) => !action.visibleWhen || evaluateVisibleWhenLocal(action.visibleWhen, scope))
				.map((action, index) => {
					const { visibleWhen, ...rest } = action
					return { ...this.fillTokens(rest, scope), id: `${action.id || 'item-action'}-${key}-${index}` }
				})
		},

		/**
		 * Fill `@item.<path>` and `@group.<path>` in every string of an action.
		 * In `url`, `target` and `href` a value is URL-encoded; a string that is
		 * exactly one token takes the value as it is.
		 *
		 * @param {unknown} value The action, or a part of it.
		 * @param {object} scope `{ item, group }`.
		 * @param {string} [key] The key the value sits under.
		 * @return {unknown}
		 */
		fillTokens(value, scope, key = '') {
			const token = /@(item|group)\.([\w.]+)/g
			if (typeof value === 'string') {
				const whole = value.match(/^@(item|group)\.([\w.]+)$/)
				if (whole && !['url', 'target', 'href'].includes(key)) {
					return readPath(scope[whole[1]], whole[2]) ?? null
				}
				const encode = ['url', 'target', 'href'].includes(key)
				return value.replace(token, (match, root, path) => {
					const found = readPath(scope[root], path)
					const text = found === undefined || found === null ? '' : String(found)
					return encode ? encodeURIComponent(text) : text
				})
			}
			if (Array.isArray(value)) {
				return value.map((entry) => this.fillTokens(entry, scope))
			}
			if (value && typeof value === 'object') {
				return Object.fromEntries(Object.entries(value).map(([inner, entry]) => [inner, this.fillTokens(entry, scope, inner)]))
			}
			return value
		},

		/**
		 * A group's progress bar, or null without `groupProgress`.
		 *
		 * @param {object} raw The group as read.
		 * @param {object} group The group's readable row.
		 * @return {{value: number, label: string}|null}
		 */
		progressOf(raw, group) {
			const spec = this.content?.groupProgress
			if (!spec || typeof spec !== 'object' || !spec.valuePath) {
				return null
			}
			const value = Number(readPath(raw, spec.valuePath))
			if (!Number.isFinite(value)) {
				return null
			}
			return { value: Math.max(0, Math.min(100, value)), label: spec.label ? this.fill(spec.label, group) : '' }
		},

		/**
		 * A group's second list (`extraItemsKey`), or nothing.
		 *
		 * @param {object} raw The group as read.
		 * @return {{extraItems?: Array<object>, extraHeading?: string}}
		 */
		extraOf(raw) {
			const c = this.content || {}
			if (typeof c.extraItemsKey !== 'string' || c.extraItemsKey === '') {
				return {}
			}
			const list = Array.isArray(raw[c.extraItemsKey]) ? raw[c.extraItemsKey] : []
			return {
				extraHeading: this.translate(c.extraItemsHeading || ''),
				extraItems: this.itemsOf(list, raw, { title: c.extraItemTitle || '{value}', meta: c.extraItemMeta || [], actions: c.extraItemActions || [] }),
			}
		},

		/**
		 * The lines under a group's title (`groupLines`), the empty ones left out.
		 *
		 * @param {object} group The group's row.
		 * @param {object} [raw] The group as read, for a line's `when`.
		 * @return {Array<string>}
		 * @spec openspec/specs/record-widgets/spec.md#requirement-grouped-cards-can-join-a-flat-list-and-flag-a-card
		 */
		linesOf(group, raw = {}) {
			const spec = this.content?.groupLines
			return (Array.isArray(spec) ? spec : [])
				.filter((line) => !line || typeof line !== 'object' || Array.isArray(line) || !line.when || evaluateVisibleWhenLocal(line.when, raw))
				.map((line) => {
					if (line && typeof line === 'object' && !Array.isArray(line)) {
						return line.count ? this.countText(line, raw) : this.fill(line.text, group)
					}
					return this.fill(line, group)
				})
				.filter((text) => text !== '')
		},

		/**
		 * Read the endpoint again after a failed read.
		 *
		 * @return {void}
		 */
		retry() {
			if (typeof this.refetch === 'function') {
				this.refetch(true)
			}
		},

		/**
		 * A card's meta line: one template, or several joined with " · ", a
		 * part whose token is empty being left out with its separator.
		 *
		 * @param {object} item The card's row.
		 * @param {object} [rawItem] The card as read, for a count part.
		 * @param {Array|string} [spec] The parts, by default `itemMeta`.
		 * @return {string} The line.
		 */
		metaOf(item, rawItem = item, spec = this.content?.itemMeta) {
			const parts = Array.isArray(spec) ? spec : (typeof spec === 'string' ? [spec] : [])
			return parts
				.filter((part) => !part || typeof part !== 'object' || Array.isArray(part) || !part.when || evaluateVisibleWhenLocal(part.when, rawItem))
				.map((part) => {
					if (part && typeof part === 'object' && !Array.isArray(part)) {
						return part.count ? this.countText(part, rawItem) : this.fill(part.text, item)
					}
					return this.fill(part, item)
				})
				.filter((text) => text !== '')
				.join(' · ')
		},

		/**
		 * A number in its singular or plural text (`{ count, one, other }`).
		 *
		 * @param {object} part The meta part.
		 * @param {object} rawItem The card as read.
		 * @return {string} The text, '' when the number is missing.
		 */
		countText(part, rawItem) {
			const count = Number(readPath(rawItem, part.count))
			if (!Number.isFinite(count)) {
				return ''
			}
			const template = count === 1 ? part.one : part.other
			return typeof template === 'string' && template !== '' ? this.translate(template).replace(/\{count\}/g, String(count)) : ''
		},

		/**
		 * The count pill of a group (`groupCount: { one, other }`).
		 *
		 * @param {number} count The number of cards.
		 * @return {string} The text, '' without `groupCount`.
		 */
		countOf(count) {
			const spec = this.content?.groupCount
			if (!spec || typeof spec !== 'object') {
				return ''
			}
			const template = count === 1 ? spec.one : spec.other
			return typeof template === 'string' && template !== '' ? this.translate(template).replace(/\{count\}/g, String(count)) : ''
		},
	},
}
</script>

<style scoped>
.cn-grouped-cards__actions {
	margin-block-end: 16px;
}

.cn-grouped-cards__heading {
	margin: 0 0 12px;
}

.cn-grouped-cards__progress {
	display: flex;
	align-items: center;
	gap: 8px;
}

.cn-grouped-cards__progress-label {
	color: var(--color-text-maxcontrast);
	white-space: nowrap;
}

.cn-grouped-cards__extra-heading {
	margin: 4px 0 0;
}

.cn-grouped-cards__item-actions {
	margin-inline-start: auto;
}

.cn-grouped-cards__grid {
	display: grid;
	grid-template-columns: repeat(var(--cn-grouped-cards-columns, 2), minmax(0, 1fr));
	gap: 16px;
}

@media (max-width: 700px) {
	.cn-grouped-cards__grid {
		grid-template-columns: minmax(0, 1fr);
	}
}

.cn-grouped-cards__group {
	display: flex;
	flex-direction: column;
	gap: 8px;
	padding: 12px 14px 14px;
	border-radius: var(--border-radius-large, 10px);
	background: var(--color-background-hover);
}

.cn-grouped-cards__group--extra {
	background: transparent;
	border: 1px dashed var(--color-border-dark);
}

.cn-grouped-cards__group-header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
}

.cn-grouped-cards__group-title {
	margin: 0;
	font-size: 15px;
	font-weight: 600;
	color: var(--color-main-text);
}

.cn-grouped-cards__group-action {
	margin-top: 8px;
}

.cn-grouped-cards__count {
	padding: 2px 8px;
	border-radius: var(--border-radius-pill, 12px);
	background: var(--color-main-background);
	color: var(--color-text-maxcontrast);
	font-size: 12px;
	font-weight: 600;
	white-space: nowrap;
}

.cn-grouped-cards__items {
	display: flex;
	flex-direction: column;
	gap: 8px;
	margin: 0;
	padding: 0;
	list-style: none;
}

.cn-grouped-cards__item {
	display: flex;
	flex-direction: column;
	gap: 2px;
	padding: 10px 12px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large, 8px);
	background: var(--color-main-background);
}

/* `itemLook: "rows"`: the entries of a group are plain rows, not cards (DqSociaalDomein Gezinsplan). */
.cn-grouped-cards--item-rows .cn-grouped-cards__item {
	padding: 6px 0;
	border: 0;
	border-radius: 0;
	background: transparent;
}

.cn-grouped-cards__item-title {
	font-weight: 600;
	color: var(--color-main-text);
}

.cn-grouped-cards__item-end {
	display: flex;
	align-items: center;
	justify-content: flex-end;
	gap: 8px;
	align-self: flex-end;
}

.cn-grouped-cards__item-date {
	color: var(--color-text-maxcontrast);
	font-size: 13px;
	white-space: nowrap;
}

.cn-grouped-cards__item-flag {
	color: var(--color-text-error, var(--color-error-text, var(--color-error)));
	font-size: 13px;
	font-weight: 600;
}

.cn-grouped-cards__group-line {
	margin: 0;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-grouped-cards__item-meta,
.cn-grouped-cards__extra-text,
.cn-grouped-cards__group-empty,
.cn-grouped-cards__state {
	margin: 0;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-grouped-cards__loading {
	display: flex;
	justify-content: center;
	padding: 8px 0;
}
</style>
