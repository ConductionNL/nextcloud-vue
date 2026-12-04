<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  CnIndexPageWidgets — the widgets an index page draws around its list
  (screens-index-stat-row): the KPI tiles above it (`statRow`, an auto-fit row)
  and the cards beside it (`sidePanel`, a column). Each entry is a dashboard
  widget definition `{ id, type, title?, content, headerLink? }`, resolved like
  a dashboard widget: the app's registry, then the dashboard catalog, then the
  built-in widgets. Internal to CnIndexPage.
-->
<template>
	<component
		:is="variant === 'stat-row' ? 'CnKpiGrid' : (variant === 'after-list' ? 'section' : 'aside')"
		v-if="entries.length > 0"
		:columns="variant === 'stat-row' ? 'auto' : undefined"
		class="cn-index-page-widgets"
		:class="['cn-index-page-widgets--' + variant, { 'cn-index-page-widgets--columns': sectionColumns }]"
		:aria-label="sectionTitle || undefined"
		:data-testid="'cn-index-page-' + variant">
		<!-- `afterListSection`: the section's heading and the line under it (DqContracts Leveranciers). -->
		<header v-if="sectionTitle" class="cn-index-page-widgets__head" data-testid="cn-index-page-widgets-head">
			<h2 class="cn-index-page-widgets__title">
				{{ sectionTitle }}
			</h2>
			<span v-if="sectionSubtitle" class="cn-index-page-widgets__subtitle">{{ sectionSubtitle }}</span>
		</header>
		<div
			v-for="entry in shownEntries"
			:key="entry.id"
			class="cn-index-page-widgets__cell"
			:data-testid="'cn-index-page-widget-' + entry.id">
			<CnWidgetWrapper
				:widgetId="entry.id"
				:title="titleOf(entry)"
				:showTitle="variant !== 'stat-row' && titleOf(entry) !== ''"
				:showActions="false"
				:showRefresh="false"
				:headerLink="entry.headerLink"
				:flush="variant === 'stat-row'">
				<template v-if="headerNotes[entry.id]" #actions>
					<span class="cn-index-page-widgets__note" data-testid="cn-index-page-widget-note">{{ headerNotes[entry.id] }}</span>
				</template>
				<component
					:is="entry.renderer"
					:key="entry.id + ':' + chosenIdOf(entry)"
					:widgetId="entry.id"
					:content="entry.content"
					v-bind="{ ...declaredContent(entry), ...chosenBindings(entry) }"
					@header="onHeader(entry.id, $event)"
					@select="onSelect(entry.id, $event)" />
			</CnWidgetWrapper>
		</div>
	</component>
</template>

<script>
import CnKpiGrid from '../CnKpiGrid/CnKpiGrid.vue'
import CnWidgetWrapper from '../CnWidgetWrapper/CnWidgetWrapper.vue'
import { declaredPropNames, pickDeclaredProps } from '../../utils/declaredProps.js'
import { fillTemplate } from '../../utils/fillTemplate.js'
import { canonicalWidgetType } from '../../utils/widgetTypeAliases.js'
import { BUILT_IN_WIDGETS } from '../CnWidgetGrid/builtInWidgets.js'
import { getWidgetTypeEntry } from '../CnWidgetGrid/dashboardWidgetRegistry.js'

// Populate the dashboard catalog (stat, table, people, …): an index page
// may be the first surface that resolves a widget type.
import '../CnWidgetGrid/registerDashboardWidgets.js'

export default {
	name: 'CnIndexPageWidgets',

	components: {
		CnKpiGrid,
		CnWidgetWrapper,
	},

	inject: {
		/** Consumer widget registry provided by CnAppRoot (custom over built-in). */
		cnRegistry: { default: () => ({}) },
		/** Host translate function provided by CnAppRoot. */
		cnTranslate: { default: () => (key) => key },
	},

	props: {
		/**
		 * Widget definitions `{ id, type, title?, content?, headerLink? }`.
		 * An entry without an id or with a type no layer resolves is skipped.
		 */
		widgets: {
			type: Array,
			default: () => [],
		},

		/** Where the widgets sit: `stat-row` above the list, `side-panel` beside it, `after-list` under it. */
		variant: {
			type: String,
			default: 'stat-row',
			validator: (v) => ['stat-row', 'side-panel', 'after-list'].includes(v),
		},

		/**
		 * The section the widgets form (`after-list` only): `{ title?, subtitle?, columns? }`.
		 * A title draws a heading with the subtitle under it; `columns: 'auto'` sets the
		 * cards side by side (at least 300px each) instead of stacked.
		 */
		section: {
			type: Object,
			default: null,
		},
	},

	data() {
		return {
			/** The header note each widget reported (`header` event), by widget id. */
			headerNotes: {},
			/** The row each choosing list (`content.selects`) chose (`select` event), by widget id. */
			chosen: {},
		}
	},

	computed: {
		/**
		 * The renderable entries, in the listed order.
		 *
		 * @spec openspec/changes/screens-index-stat-row/specs/index-page/spec.md#requirement-an-index-page-can-draw-a-stat-row-above-the-list
		 * @return {Array<{id: string, type: string, title: string, content: object, headerLink: (object|null), renderer: object}>}
		 */
		entries() {
			const list = Array.isArray(this.widgets) ? this.widgets : []
			const out = []
			for (const def of list) {
				if (!def || typeof def.id !== 'string' || def.id === '' || typeof def.type !== 'string') {
					continue
				}
				const renderer = this.resolveRenderer(def.type)
				if (!renderer) {
					if (process.env.NODE_ENV !== 'production') {
						// eslint-disable-next-line no-console
						console.warn(`[CnIndexPage] ${this.variant} widget "${def.id}" has type "${def.type}", which no widget registry resolves; skipped.`)
					}
					continue
				}
				const translate = typeof this.cnTranslate === 'function' ? this.cnTranslate : (key) => key
				out.push({
					id: def.id,
					type: def.type,
					selectionFrom: typeof def.selectionFrom === 'string' ? def.selectionFrom : '',
					title: typeof def.title === 'string' && def.title !== '' ? translate(def.title) : '',
					content: (def.content && typeof def.content === 'object') ? def.content : {},
					headerLink: (def.headerLink && typeof def.headerLink === 'object') ? def.headerLink : null,
					renderer,
				})
			}
			return out
		},

		/**
		 * The entries to draw: a card that shows the record a list chose
		 * (`selectionFrom`) waits until that list has chosen one.
		 *
		 * @return {Array<object>}
		 * @spec openspec/changes/list-chooses-the-record-beside-it/specs/index-page/spec.md#requirement-a-card-after-the-list-can-show-the-record-a-list-beside-it-chose
		 */
		shownEntries() {
			return this.entries.filter((entry) => entry.selectionFrom === '' || Boolean(this.chosen[entry.selectionFrom]))
		},

		/** @return {string} The section heading (`section.title`), translated. */
		sectionTitle() {
			return this.sectionText('title')
		},

		/** @return {string} The line under the section heading (`section.subtitle`), translated. */
		sectionSubtitle() {
			return this.sectionText('subtitle')
		},

		/** @return {boolean} Whether the cards stand side by side (`section.columns: 'auto'`). */
		sectionColumns() {
			return this.variant === 'after-list' && this.section?.columns === 'auto'
		},
	},

	methods: {
		/**
		 * A text of the section, translated; '' when not set.
		 *
		 * @param {string} key `title` or `subtitle`.
		 * @return {string}
		 */
		sectionText(key) {
			const value = this.variant === 'after-list' ? this.section?.[key] : ''
			if (typeof value !== 'string' || value === '') {
				return ''
			}
			return typeof this.cnTranslate === 'function' ? this.cnTranslate(value) : value
		},

		/**
		 * Keep the row a choosing list chose; a card showing it draws again.
		 *
		 * @param {string} id The list widget's id.
		 * @param {object|null} row The chosen row, or null.
		 * @return {void}
		 */
		onSelect(id, row) {
			const value = row && typeof row === 'object' ? row : null
			if ((this.chosen[id] || null) === value) {
				return
			}
			this.chosen = { ...this.chosen, [id]: value }
		},

		/**
		 * The record a `selectionFrom` card shows.
		 *
		 * @param {{selectionFrom: string}} entry A resolved entry.
		 * @return {object|null}
		 */
		chosenOf(entry) {
			return entry.selectionFrom ? (this.chosen[entry.selectionFrom] || null) : null
		},

		/**
		 * The id of the record a `selectionFrom` card shows, '' otherwise.
		 *
		 * @param {{selectionFrom: string}} entry A resolved entry.
		 * @return {string}
		 */
		chosenIdOf(entry) {
			const row = this.chosenOf(entry)
			const id = row ? (row.id || row['@self']?.id || '') : ''
			return String(id)
		},

		/**
		 * The card's title with `{field}` filled from the chosen record
		 * ("Kwalificatie: {legalName}").
		 *
		 * @param {{title: string, selectionFrom: string}} entry A resolved entry.
		 * @return {string}
		 */
		titleOf(entry) {
			const row = this.chosenOf(entry)
			return row && entry.title !== '' ? fillTemplate(entry.title, row) : entry.title
		},

		/**
		 * For a `selectionFrom` card, the chosen record as the widget's own
		 * record (`objectId`, `objectData`), so its `@objectId` / `@object.<field>`
		 * tokens read it as on that record's detail page. Only the props the
		 * widget declares are passed.
		 *
		 * @param {{renderer: object, selectionFrom: string}} entry A resolved entry.
		 * @return {object}
		 */
		chosenBindings(entry) {
			const row = this.chosenOf(entry)
			if (!row) {
				return {}
			}
			const declared = declaredPropNames(entry.renderer)
			const out = {}
			if (!declared || declared.has('objectId')) {
				out.objectId = this.chosenIdOf(entry)
			}
			if (!declared || declared.has('objectData')) {
				out.objectData = row
			}
			return out
		},

		/**
		 * Keep the header note a widget reports ("4 van 5 aanwezig"); only a
		 * changed note is stored, so a report on render does not loop.
		 *
		 * @param {string} id The widget id.
		 * @param {object} header `{ note?, link? }` from the widget.
		 * @return {void}
		 * @spec openspec/changes/side-panel-header-note/specs/side-panel-header-note/spec.md#requirement-a-side-panel-card-shows-the-note-its-widget-reports
		 */
		onHeader(id, header) {
			const note = header && typeof header === 'object' && typeof header.note === 'string' ? header.note : ''
			if ((this.headerNotes[id] || '') === note) {
				return
			}
			this.headerNotes = { ...this.headerNotes, [id]: note }
		},

		/**
		 * The content keys an entry's renderer declares as props. An undeclared
		 * key would fall through onto the renderer's root; the whole content
		 * still arrives as `content`.
		 *
		 * @param {{ renderer: object, content: object, type?: string, id: string }} entry A resolved entry.
		 * @return {object} The declared content keys.
		 * @spec openspec/changes/declared-props-detail-index-sidebar/specs/widget-hosts/spec.md#requirement-a-widget-host-passes-only-the-keys-a-widget-declares
		 */
		declaredContent(entry) {
			return pickDeclaredProps(entry.renderer, entry.content, entry.type || entry.id)
		},

		/**
		 * Resolve a widget type: the consumer registry, then the dashboard
		 * catalog (the type as written, then its alias), then the built-ins.
		 *
		 * @param {string} type The widget type.
		 * @return {object|null} The component, or null.
		 */
		resolveRenderer(type) {
			const consumer = (this.cnRegistry || {})[type]
			if (consumer) {
				return consumer.component ?? consumer
			}
			const entry = getWidgetTypeEntry(type) || getWidgetTypeEntry(canonicalWidgetType(type))
			if (entry && entry.renderer) {
				return entry.renderer
			}
			return BUILT_IN_WIDGETS[type] || BUILT_IN_WIDGETS[canonicalWidgetType(type)] || null
		},
	},
}
</script>

<style scoped>
.cn-index-page-widgets__note {
	align-self: center;
	color: var(--color-text-maxcontrast);
	font-size: 14px;
	white-space: nowrap;
}

.cn-index-page-widgets--stat-row {
	margin-bottom: var(--cn-board-section-gap, 20px);
}

.cn-index-page-widgets__cell {
	display: flex;
	min-width: 0;
}

.cn-index-page-widgets__cell > * {
	flex: 1 1 auto;
	min-width: 0;
}

/* The cards after the list, stacked full width (PqSocial). */
.cn-index-page-widgets--after-list {
	display: flex;
	flex-direction: column;
	gap: var(--cn-board-section-gap, 16px);
	margin-top: var(--cn-board-section-gap, 16px);
	min-width: 0;
}

/* `section.columns: 'auto'`: the cards side by side, at least 300px each (DqContracts Leveranciers). */
.cn-index-page-widgets--columns {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
	align-items: start;
}

.cn-index-page-widgets__head {
	display: flex;
	flex-direction: column;
	gap: 4px;
	grid-column: 1 / -1;
}

.cn-index-page-widgets__title {
	font-size: 20px;
	font-weight: 600;
	margin: 0;
}

.cn-index-page-widgets__subtitle {
	color: var(--color-text-maxcontrast);
}

/* The side panel column (DqTeamwachtrij: 300px, 16px between cards). Its
   place beside the toolbar and the list is set by CnIndexPage
   (`cn-index-page--with-side-panel`, index-page.css). */
.cn-index-page-widgets--side-panel {
	display: flex;
	flex-direction: column;
	gap: 16px;
	min-width: 0;
}
</style>
