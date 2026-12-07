<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<!-- Board LpChooseWidget: one 1120 px window titled with the page over
	     "Add widget": the search, the kinds with their counts and, to their
	     right, the cards in two columns; Cancel and Add widget at the foot. -->
	<!-- With `panel` it is a labelled region beside the page instead: no
	     backdrop and no focus trap, so the page stays a drop target while it
	     is open (portaliq REQ-SNW-004). -->
	<component
		:is="panel ? 'aside' : 'CnDialog'"
		v-if="open"
		class="cn-widget-picker"
		:class="{ 'cn-widget-picker--panel': panel }"
		v-bind="shellProps"
		data-testid="cn-widget-picker"
		v-on="shellListeners">
		<div v-if="panel" class="cn-widget-picker__panel-head">
			<div>
				<p v-if="pageName" class="cn-widget-picker__panel-kicker">
					{{ pageName }}
				</p>
				<h3 class="cn-widget-picker__panel-title">
					{{ shownTitle }}
				</h3>
			</div>
			<NcButton data-testid="cn-widget-picker-close" @click="$emit('close')">
				{{ t('nextcloud-vue', 'Close') }}
			</NcButton>
		</div>
		<!-- @slot before Above the search, such as an assistant line that proposes a widget. -->
		<slot name="before" />

		<!-- The hit count in a live region: a screen reader hears "3 widgets
		     found" while the list narrows. -->
		<p
			v-if="query.trim() !== ''"
			class="hidden-visually"
			role="status"
			aria-live="polite"
			data-testid="cn-widget-picker-hits">
			{{ n('nextcloud-vue', '%n widget found', '%n widgets found', visibleItems.length) }}
		</p>
		<div class="cn-widget-picker__search">
			<NcTextField
				v-model="query"
				:label="t('nextcloud-vue', 'Search widgets')"
				:placeholder="t('nextcloud-vue', 'Search for a widget')"
				:showTrailingButton="query !== ''"
				trailingButtonIcon="close"
				data-testid="cn-widget-picker-search"
				@trailingButtonClick="query = ''" />
		</div>

		<div class="cn-widget-picker__body">
			<nav class="cn-widget-picker__kinds" :aria-label="t('nextcloud-vue', 'Kinds of widget')">
				<button
					v-for="kind in shownKinds"
					:key="kind.id"
					type="button"
					class="cn-widget-picker__kind"
					:class="{
						'cn-widget-picker__kind--chosen': chosenKind === kind.id,
						'cn-widget-picker__kind--disabled': kind.disabled,
					}"
					:aria-pressed="chosenKind === kind.id ? 'true' : 'false'"
					:aria-disabled="kind.disabled ? 'true' : undefined"
					:title="kind.disabled ? kind.disabledReason : undefined"
					:data-testid="`cn-widget-picker-kind-${kind.id}`"
					@click="chooseKind(kind)">
					<span class="cn-widget-picker__kind-label">{{ kind.label }}</span>
					<span class="cn-widget-picker__kind-count" data-testid="cn-widget-picker-count">{{ counts[kind.id] || 0 }}</span>
				</button>
			</nav>

			<div class="cn-widget-picker__list">
				<!-- @slot detail Replaces the cards while the `detail` prop is set, such as a tile form opened from a card. -->
				<slot v-if="detail" name="detail" />
				<template v-else>
					<p
						v-if="chosenKindEntry && chosenKindEntry.disabled && chosenKindEntry.disabledReason"
						class="cn-widget-picker__reason"
						data-testid="cn-widget-picker-kind-reason">
						{{ chosenKindEntry.disabledReason }}
					</p>
					<!-- @slot over-cards Over the cards, such as a menu of spots opened from a card. -->
					<slot name="over-cards" />
					<p
						v-if="visibleItems.length === 0"
						class="cn-widget-picker__empty"
						role="status"
						data-testid="cn-widget-picker-empty">
						{{ query.trim() !== '' ? t('nextcloud-vue', 'No widget matches your search.') : t('nextcloud-vue', 'There are no widgets of this kind.') }}
					</p>
					<template v-else>
						<section
							v-for="section in visibleSections"
							:key="section.id"
							class="cn-widget-picker__section"
							:data-testid="`cn-widget-picker-section-${section.id}`">
							<div v-if="section.label" class="cn-widget-picker__section-head">
								<h3 class="cn-widget-picker__section-title">
									{{ section.label }}
								</h3>
								<p v-if="section.hint" class="cn-widget-picker__section-hint">
									{{ section.hint }}
								</p>
							</div>
							<ul
								class="cn-widget-picker__cards"
								role="listbox"
								:aria-label="section.label || t('nextcloud-vue', 'Widgets')">
								<li
									v-for="item in section.items"
									:key="itemKey(item)"
									role="option"
									class="cn-widget-picker__card"
									:class="{
										'cn-widget-picker__card--chosen': isChosen(item),
										'cn-widget-picker__card--disabled': isDisabled(item),
									}"
									:aria-selected="isChosen(item) ? 'true' : 'false'"
									:aria-disabled="isDisabled(item) ? 'true' : undefined"
									:tabindex="isDisabled(item) ? -1 : 0"
									:draggable="draggable && !isDisabled(item) ? 'true' : 'false'"
									:data-testid="item.testid || `cn-widget-picker-card-${item.type}`"
									@click="choose(item)"
									@dblclick="place(item)"
									@keydown.enter.prevent="onEnter(item)"
									@keydown.space.prevent="choose(item)"
									@dragstart="onDragStart(item, $event)"
									@dragend="$emit('dragend', item)">
									<!-- @slot card-preview Above the card's name, such as a miniature of the widget. -->
									<!-- @binding {object} item The catalog item. -->
									<slot name="card-preview" :item="item" />
									<span class="cn-widget-picker__card-row">
										<span class="cn-widget-picker__card-icon" aria-hidden="true">
											<!-- @slot card-icon Replaces the card's icon. -->
											<!-- @binding {object} item The catalog item. -->
											<slot name="card-icon" :item="item">
												<img
													v-if="item.iconUrl"
													:src="item.iconUrl"
													alt=""
													class="cn-widget-picker__card-image">
												<span v-else-if="item.iconClass" :class="item.iconClass" class="cn-widget-picker__card-image" />
												<CnWidgetIcon v-else :name="item.icon || 'Widgets'" :size="24" />
											</slot>
										</span>
										<span class="cn-widget-picker__card-text">
											<span class="cn-widget-picker__card-name">{{ item.name }}</span>
											<span v-if="item.description" class="cn-widget-picker__card-description">{{ item.description }}</span>
											<span
												v-if="isDisabled(item) && item.disabledReason"
												class="cn-widget-picker__card-reason">{{ item.disabledReason }}</span>
											<span
												v-if="item.badge"
												class="cn-widget-picker__card-badge"
												data-testid="cn-widget-picker-card-badge">{{ item.badge }}</span>
										</span>
									</span>
								</li>
							</ul>
						</section>
					</template>
					<!-- @slot after-cards Under the cards, such as a way to ask for an app that is missing. -->
					<slot name="after-cards" />
				</template>
			</div>
		</div>

		<div v-if="panel && !detail && !placeOnClick" class="cn-widget-picker__panel-foot">
			<NcButton
				variant="primary"
				:disabled="!chosen"
				data-testid="cn-widget-picker-add"
				@click="place(chosen)">
				{{ t('nextcloud-vue', 'Add widget') }}
			</NcButton>
		</div>

		<template v-if="!panel" #actions>
			<NcButton
				v-if="!detail"
				data-cn-dialog-cancel
				data-testid="cn-widget-picker-cancel"
				@click="$emit('close')">
				{{ t('nextcloud-vue', 'Cancel') }}
			</NcButton>
			<NcButton
				v-if="!detail"
				variant="primary"
				:disabled="!chosen"
				data-testid="cn-widget-picker-add"
				@click="place(chosen)">
				{{ t('nextcloud-vue', 'Add widget') }}
			</NcButton>
		</template>
	</component>
</template>

<script>
import { translatePlural as n, translate as t } from '@nextcloud/l10n'
import { NcButton, NcTextField } from '@nextcloud/vue'
import CnDialog from '../components/CnDialog/CnDialog.vue'
import CnWidgetIcon from '../components/CnWidgetGrid/CnWidgetIcon.vue'
import { DEFAULT_WIDGET_SIZE, listWidgetCatalog } from '../components/CnWidgetGrid/dashboardWidgetRegistry.js'

/** The kind that lists every card. */
const ALL = 'all'

/**
 * CnWidgetPickerModal — the one add-widget window of every Conduction widget
 * builder (launchpad dashboards, buildiq app pages, portaliq site pages;
 * hydra change shared-page-editor-kit, board LpChooseWidget).
 *
 * The cards come from the widget catalog: every `dashboardWidgetRegistry`
 * type with a form that the `surface` allows (see `listWidgetCatalog`), plus
 * the `items` the host hands in, such as Nextcloud Dashboard widgets, saved
 * blocks or site widgets. Each item is
 * `{ type, name, description?, icon?, category, defaultSize?, disabled?, disabledReason? }`.
 * The kinds are All plus each item's `category`, or the host's `kinds`
 * (`[{ id, label, disabled?, disabledReason? }]`) in that order. A kind the
 * role may not use is greyed with its reason, never hidden.
 *
 * A card is chosen by a click and placed with Add widget; a double click or
 * Enter places it at once. The window only emits `select` with the item (its
 * `defaultSize` filled in): where the widget goes is the editor's job.
 *
 * ```vue
 * <CnWidgetPickerModal
 *   :open="pickerOpen"
 *   :page-name="dashboard.name"
 *   :items="ncDashboardItems"
 *   :kinds="[{ id: 'widgets', label: t('myapp', 'Widgets') }, { id: 'apps', label: t('myapp', 'Other apps') }]"
 *   @select="addWidget"
 *   @close="pickerOpen = false" />
 * ```
 *
 * @spec openspec/changes/shared-page-editor-kit (hydra): one add-widget window
 */
export default {
	name: 'CnWidgetPickerModal',

	components: { CnDialog, CnWidgetIcon, NcButton, NcTextField },

	props: {
		/** Whether the window is open. Opening it clears the search and the choice. */
		open: { type: Boolean, default: false },
		/** The page the widget goes on, shown above the title. */
		pageName: { type: String, default: '' },
		/** The title; defaults to "Add widget". */
		title: { type: String, default: '' },
		/**
		 * The app's own catalog items, after the registry's.
		 *
		 * @type {Array<{type: string, name: string, description: string, icon: string, category: string, defaultSize: {w: number, h: number}, disabled: boolean, disabledReason: string}>}
		 */
		items: { type: Array, default: () => [] },
		/** Include the registry's types for `surface`. Off for a host whose catalog is its own items only. */
		includeRegistry: { type: Boolean, default: true },
		/** The surface the page is, as the registry's `surfaces` names it. */
		surface: { type: String, default: 'app-dashboard' },
		/** List only the registry types a user may add themselves (`userAddable: true`). */
		userAddableOnly: { type: Boolean, default: false },
		/**
		 * The kinds, named and in order. Unset: each item's `category` in catalog order.
		 * A kind with `disabled` is greyed with its `disabledReason`; its cards cannot be placed.
		 *
		 * @type {Array<{id: string, label: string, disabled: boolean, disabledReason: string}>}
		 */
		kinds: { type: Array, default: null },
		/**
		 * Headings inside the list, `[{ id, label, hint? }]` in order; a card files under its
		 * `section`. Unset: one list without headings. A card whose section is not named goes last.
		 *
		 * @type {Array<{id: string, label: string, hint: string}>}
		 */
		sections: { type: Array, default: null },
		/** Show the `detail` slot instead of the cards, and leave out the footer (the detail draws its own). */
		detail: { type: Boolean, default: false },
		/** Cards can be dragged out of the window onto the page; the host handles `dragstart`. */
		draggable: { type: Boolean, default: false },
		/** Enter on a card places it. Off: Enter emits `enter` so the host can offer spots first. */
		placeOnEnter: { type: Boolean, default: true },
		/** The kind chosen when the window opens; defaults to All. */
		initialKind: { type: String, default: ALL },
		/**
		 * Render as a labelled region beside the page instead of a modal window:
		 * no backdrop and no focus trap, so the page stays a drop target while
		 * the cards are dragged onto it. Escape and Close emit `close`.
		 */
		panel: { type: Boolean, default: false },
		/** A click places the card at once, as a palette does; off, a click chooses and Add widget places. */
		placeOnClick: { type: Boolean, default: false },
	},

	emits: ['select', 'close', 'enter', 'dragstart', 'dragend', 'search'],

	data() {
		return {
			query: '',
			chosenKind: this.initialKind,
			// The chosen card's key: a key, not the item, so a reactive proxy of the item still matches it (Vue 3).
			chosenKey: '',
		}
	},

	computed: {
		chosen() {
			return this.chosenKey === '' ? null : (this.visibleItems.find((item) => this.itemKey(item) === this.chosenKey) || null)
		},

		shellProps() {
			if (this.panel) {
				return { role: 'region', 'aria-label': this.shownTitle }
			}
			return { name: this.shownTitle, kicker: this.pageName, size: 'large', width: 'browse', defaultWidth: 'browse' }
		},

		shellListeners() {
			if (this.panel) {
				return {
					keydown: (event) => {
						if (event.key === 'Escape') {
							event.stopPropagation()
							this.$emit('close')
						}
					},
				}
			}
			return { closing: () => this.$emit('close') }
		},

		shownTitle() {
			return this.title || this.t('nextcloud-vue', 'Add widget')
		},

		catalog() {
			const registry = this.includeRegistry ? listWidgetCatalog(this.surface, { userAddableOnly: this.userAddableOnly }) : []
			const own = (Array.isArray(this.items) ? this.items : [])
				.filter((item) => item && typeof item.type === 'string' && item.type !== '')
				.map((item) => ({
					...item,
					name: String(item.name || item.type),
					description: String(item.description || ''),
					icon: String(item.icon || ''),
					category: String(item.category || 'widgets'),
				}))
			// An app item overrides a registry type of the same name and category.
			const ownKeys = new Set(own.map((item) => `${item.category}:${item.type}`))
			return [...registry.filter((item) => !ownKeys.has(`${item.category}:${item.type}`)), ...own]
		},

		kindList() {
			if (Array.isArray(this.kinds) && this.kinds.length > 0) {
				return this.kinds.map((kind) => ({
					id: String(kind.id),
					label: String(kind.label || kind.id),
					disabled: kind.disabled === true,
					disabledReason: String(kind.disabledReason || ''),
				}))
			}
			const seen = []
			for (const item of this.catalog) {
				if (!seen.includes(item.category)) {
					seen.push(item.category)
				}
			}
			return seen.map((id) => ({ id, label: this.kindLabel(id), disabled: false, disabledReason: '' }))
		},

		shownKinds() {
			return [{ id: ALL, label: this.t('nextcloud-vue', 'All'), disabled: false, disabledReason: '' }, ...this.kindList]
		},

		chosenKindEntry() {
			return this.shownKinds.find((kind) => kind.id === this.chosenKind) || null
		},

		disabledKinds() {
			return new Set(this.kindList.filter((kind) => kind.disabled).map((kind) => kind.id))
		},

		matching() {
			const needle = this.query.trim().toLowerCase()
			if (needle === '') {
				return this.catalog
			}
			return this.catalog.filter((item) => {
				const keywords = Array.isArray(item.keywords) ? item.keywords.join(' ') : ''
				return `${item.name} ${item.description} ${keywords}`.toLowerCase().includes(needle)
			})
		},

		counts() {
			const counts = { [ALL]: this.matching.length }
			for (const item of this.matching) {
				counts[item.category] = (counts[item.category] || 0) + 1
			}
			return counts
		},

		visibleItems() {
			if (this.chosenKind === ALL) {
				return this.matching
			}
			return this.matching.filter((item) => item.category === this.chosenKind)
		},

		visibleSections() {
			if (!Array.isArray(this.sections) || this.sections.length === 0) {
				return [{ id: 'all', label: '', hint: '', items: this.visibleItems }]
			}
			const named = this.sections.map((section) => ({
				id: String(section.id),
				label: String(section.label || ''),
				hint: String(section.hint || ''),
				items: this.visibleItems.filter((item) => item.section === section.id),
			}))
			const ids = new Set(named.map((section) => section.id))
			const rest = this.visibleItems.filter((item) => !ids.has(item.section))
			if (rest.length > 0) {
				named.push({ id: 'other', label: '', hint: '', items: rest })
			}
			return named.filter((section) => section.items.length > 0)
		},
	},

	watch: {
		open(now) {
			if (now) {
				this.query = ''
				this.chosenKey = ''
				this.chosenKind = this.initialKind
			}
		},

		query(now) {
			/**
			 * @event search The search text changed, such as for a request form that starts from it.
			 * @type {string}
			 */
			this.$emit('search', now)
		},

		visibleItems(items) {
			if (this.chosenKey && !items.some((item) => this.itemKey(item) === this.chosenKey)) {
				this.chosenKey = ''
			}
		},
	},

	methods: {
		t,
		n,
		kindLabel(id) {
			const labels = {
				widgets: this.t('nextcloud-vue', 'Widgets'),
				tiles: this.t('nextcloud-vue', 'Tiles and links'),
				apps: this.t('nextcloud-vue', 'Other apps'),
				blocks: this.t('nextcloud-vue', 'Blocks'),
				site: this.t('nextcloud-vue', 'Site'),
			}
			return labels[id] || id
		},

		itemKey(item) {
			return `${item.category}:${item.type}`
		},

		isDisabled(item) {
			return item.disabled === true || this.disabledKinds.has(item.category)
		},

		isChosen(item) {
			return this.chosenKey !== '' && this.itemKey(item) === this.chosenKey
		},

		chooseKind(kind) {
			this.chosenKind = kind.id
		},

		choose(item) {
			if (this.isDisabled(item)) {
				return
			}
			if (this.placeOnClick) {
				this.place(item)
				return
			}
			this.chosenKey = this.itemKey(item)
		},

		onEnter(item) {
			if (this.placeOnEnter) {
				this.place(item)
				return
			}
			if (this.isDisabled(item)) {
				return
			}
			this.chosenKey = this.itemKey(item)
			/**
			 * @event enter Enter on a card while `placeOnEnter` is off: the host offers where it goes.
			 * @type {object}
			 */
			this.$emit('enter', item)
		},

		onDragStart(item, event) {
			if (!this.draggable || this.isDisabled(item)) {
				event.preventDefault()
				return
			}
			/**
			 * @event dragstart A card is dragged out of the window: the item and the DragEvent.
			 * @type {object}
			 */
			this.$emit('dragstart', item, event)
		},

		place(item) {
			if (!item || this.isDisabled(item)) {
				return
			}
			const size = item.defaultSize || {}
			// A placed card is no longer chosen; the window may stay open (a form, a drop).
			this.chosenKey = ''
			/**
			 * @event select The user placed a card: the catalog item, with `defaultSize` filled in.
			 * @type {{type: string, name: string, category: string, defaultSize: {w: number, h: number}}}
			 */
			this.$emit('select', {
				...item,
				defaultSize: {
					w: Number(size.w) > 0 ? Number(size.w) : DEFAULT_WIDGET_SIZE.w,
					h: Number(size.h) > 0 ? Number(size.h) : DEFAULT_WIDGET_SIZE.h,
				},
			})
		},
	},
}
</script>

<style scoped>
.cn-widget-picker--panel {
	display: flex;
	flex-direction: column;
	gap: 12px;
	padding: 12px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large, 10px);
	background: var(--color-main-background);
}

.cn-widget-picker__panel-head {
	display: flex;
	align-items: flex-start;
	justify-content: space-between;
	gap: 8px;
}

.cn-widget-picker__panel-kicker {
	margin: 0;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-widget-picker__panel-title {
	margin: 0;
	font-size: 17px;
	font-weight: 700;
}

.cn-widget-picker--panel .cn-widget-picker__body {
	grid-template-columns: 1fr;
	min-height: 0;
}

.cn-widget-picker--panel .cn-widget-picker__kinds {
	flex-direction: row;
	flex-wrap: wrap;
}

.cn-widget-picker--panel .cn-widget-picker__cards {
	grid-template-columns: 1fr;
}

.cn-widget-picker__panel-foot {
	display: flex;
	justify-content: flex-end;
}

.cn-widget-picker__search {
	margin-bottom: 12px;
}

.cn-widget-picker__body {
	display: grid;
	grid-template-columns: 200px 1fr;
	gap: 16px;
	min-height: 360px;
}

.cn-widget-picker__kinds {
	display: flex;
	flex-direction: column;
	gap: 2px;
}

.cn-widget-picker__kind {
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding: 8px 12px;
	border: 0;
	border-radius: var(--border-radius-element, 8px);
	background: transparent;
	color: var(--color-main-text);
	text-align: start;
	cursor: pointer;
}

.cn-widget-picker__kind:hover,
.cn-widget-picker__kind:focus-visible {
	background: var(--color-background-hover);
}

.cn-widget-picker__kind--chosen {
	background: var(--color-primary-element-light);
	font-weight: bold;
}

.cn-widget-picker__kind--disabled {
	color: var(--color-text-maxcontrast);
}

.cn-widget-picker__kind-count {
	color: var(--color-text-maxcontrast);
	font-variant-numeric: tabular-nums;
}

.cn-widget-picker__cards {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 8px;
	margin: 0;
	padding: 0;
	list-style: none;
}

.cn-widget-picker__card {
	display: flex;
	flex-direction: column;
	gap: 8px;
	padding: 12px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large, 12px);
	background: var(--color-main-background);
	cursor: pointer;
}

.cn-widget-picker__card:hover,
.cn-widget-picker__card:focus-visible {
	border-color: var(--color-primary-element);
}

.cn-widget-picker__card--chosen {
	border-color: var(--color-primary-element);
	box-shadow: 0 0 0 1px var(--color-primary-element);
}

.cn-widget-picker__card--disabled {
	opacity: 0.6;
	cursor: not-allowed;
}

.cn-widget-picker__card-icon {
	display: inline-flex;
	color: var(--color-primary-element);
}

.cn-widget-picker__card-image {
	width: 24px;
	height: 24px;
	object-fit: contain;
}

.cn-widget-picker__card-row {
	display: flex;
	gap: 12px;
	align-items: flex-start;
}

.cn-widget-picker__section + .cn-widget-picker__section {
	margin-top: 16px;
}

.cn-widget-picker__section-head {
	margin-bottom: 8px;
}

.cn-widget-picker__section-title {
	margin: 0;
	font-size: 1em;
	font-weight: bold;
}

.cn-widget-picker__section-hint {
	margin: 0;
	color: var(--color-text-maxcontrast);
}

.cn-widget-picker__card-text {
	display: flex;
	flex-direction: column;
	gap: 2px;
	min-width: 0;
}

.cn-widget-picker__card-badge {
	align-self: flex-start;
	padding: 0 8px;
	border-radius: var(--border-radius-pill, 999px);
	background: var(--color-background-dark);
	color: var(--color-main-text);
	font-size: 0.85em;
}

.cn-widget-picker__card-name {
	font-weight: bold;
}

.cn-widget-picker__card-description,
.cn-widget-picker__card-reason,
.cn-widget-picker__reason,
.cn-widget-picker__empty {
	color: var(--color-text-maxcontrast);
}

@media (max-width: 720px) {
	.cn-widget-picker__body {
		grid-template-columns: 1fr;
	}

	.cn-widget-picker__kinds {
		flex-direction: row;
		flex-wrap: wrap;
	}

	.cn-widget-picker__cards {
		grid-template-columns: 1fr;
	}
}
</style>
