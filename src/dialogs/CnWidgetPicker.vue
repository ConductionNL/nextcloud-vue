<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<!-- REQ-SWG-006: while a card is dragged the window steps aside into a
	     slim tray at the bottom: no backdrop, nothing above it covered, so
	     the grid takes the pointer and the host's drop outline shows. -->
	<div
		v-if="open && dragging"
		class="cn-widget-picker-tray"
		role="region"
		:aria-label="t('nextcloud-vue', 'Add widget, collapsed while dragging')"
		data-testid="cn-widget-picker-tray"
		@keydown.esc.stop.prevent="endDrag">
		<div class="cn-widget-picker-tray__head">
			<div>
				<p v-if="kicker" class="cn-widget-picker-tray__kicker">
					{{ kicker }}
				</p>
				<h3 class="cn-widget-picker-tray__title">
					{{ t('nextcloud-vue', 'Add widget, collapsed while dragging') }}
				</h3>
			</div>
			<div class="cn-widget-picker-tray__actions">
				<NcButton data-testid="cn-widget-picker-tray-add-at" @click="trayAddAt">
					{{ t('nextcloud-vue', 'Add at…') }}
				</NcButton>
				<NcButton data-testid="cn-widget-picker-tray-open" @click="endDrag">
					{{ t('nextcloud-vue', 'Open window') }}
				</NcButton>
				<NcButton data-testid="cn-widget-picker-tray-close" @click="closeFromTray">
					{{ t('nextcloud-vue', 'Close') }}
				</NcButton>
			</div>
		</div>
		<ul class="cn-widget-picker-tray__row">
			<li
				v-for="card in trayCards"
				:key="cardKey(card)"
				class="cn-widget-picker-tray__card"
				:class="{ 'cn-widget-picker-tray__card--dragged': cardKey(card) === cardKey(dragging.card) }">
				{{ card.title }}
			</li>
		</ul>
		<p class="cn-widget-picker-tray__hint">
			{{ t('nextcloud-vue', 'Drag a card into place. The window comes back when you drop or press Esc.') }}
		</p>
	</div>

	<!-- Board LpChooseWidget: one 1120 px window, the kicker over "Add
	     widget", the search, the kinds with their counts and, to their
	     right, the cards under their section headings; Cancel and Add
	     widget at the foot. -->
	<CnDialog
		v-else-if="open"
		class="cn-widget-picker"
		:name="shownTitle"
		:kicker="kicker"
		size="large"
		width="browse"
		defaultWidth="browse"
		data-testid="cn-widget-picker"
		@closing="$emit('close')">
		<!-- @slot before-search Above the search field, such as an assistant line that proposes a widget. Nothing is rendered without it. -->
		<slot name="before-search" />

		<p
			class="hidden-visually"
			role="status"
			aria-live="polite"
			data-testid="cn-widget-picker-hits">
			{{ query.trim() !== '' ? n('nextcloud-vue', '%n widget found', '%n widgets found', visibleCards.length) : '' }}
		</p>
		<div class="cn-widget-picker__search">
			<NcTextField
				ref="search"
				v-model="query"
				:label="t('nextcloud-vue', 'Search widgets')"
				:showTrailingButton="query !== ''"
				trailingButtonIcon="close"
				data-testid="cn-widget-picker-search"
				@keydown.esc.stop.prevent="onSearchEscape"
				@trailingButtonClick="query = ''">
				<template #icon>
					<Magnify :size="20" />
				</template>
			</NcTextField>
		</div>

		<div class="cn-widget-picker__body">
			<nav class="cn-widget-picker__kinds" :aria-label="t('nextcloud-vue', 'Kinds of widget')">
				<button
					v-for="kind in shownKinds"
					:key="kind.id"
					type="button"
					class="cn-widget-picker__kind"
					:class="{ 'cn-widget-picker__kind--chosen': chosenKind === kind.id }"
					:aria-pressed="chosenKind === kind.id ? 'true' : 'false'"
					:data-testid="`cn-widget-picker-kind-${kind.id}`"
					@click="chosenKind = kind.id">
					<span class="cn-widget-picker__kind-label">{{ kind.label }}</span>
					<span class="cn-widget-picker__kind-count" data-testid="cn-widget-picker-count">{{ counts[kind.id] || 0 }}</span>
				</button>
			</nav>

			<div class="cn-widget-picker__list">
				<!-- @slot card-form Shown in the place of the cards after a card with `opensForm` is chosen, such as a tile form. -->
				<!-- @binding {object} card The card that opened the form. -->
				<!-- @binding {Function} back Shows the cards again. -->
				<slot
					v-if="formCard"
					name="card-form"
					:card="formCard"
					:back="back" />
				<template v-else>
					<div
						v-if="menu"
						ref="menu"
						class="cn-widget-picker__menu"
						data-testid="cn-widget-picker-add-at"
						@keydown.esc.stop.prevent="closeMenu">
						<p :id="menuHeadingId" class="cn-widget-picker__menu-heading">
							{{ menu.heading }}
						</p>
						<ul class="cn-widget-picker__menu-list" role="menu" :aria-labelledby="menuHeadingId">
							<li v-for="choice in menu.choices" :key="choice.id" role="none">
								<button
									type="button"
									role="menuitem"
									class="cn-widget-picker__menu-item"
									:data-testid="`cn-widget-picker-add-at-${choice.id}`"
									@click="chooseSpot(choice)">
									{{ choice.label }}
								</button>
							</li>
						</ul>
					</div>
					<p
						v-if="visibleCards.length === 0"
						class="cn-widget-picker__empty"
						role="status"
						data-testid="cn-widget-picker-empty">
						{{ t('nextcloud-vue', 'No widgets found') }}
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
							<ul class="cn-widget-picker__cards">
								<li v-for="card in section.cards" :key="cardKey(card)">
									<div
										:ref="`card-${cardKey(card)}`"
										role="button"
										class="cn-widget-picker__card"
										:class="{
											'cn-widget-picker__card--chosen': isChosen(card),
											'cn-widget-picker__card--disabled': isUnavailable(card),
										}"
										:aria-pressed="isChosen(card) ? 'true' : 'false'"
										:aria-disabled="isUnavailable(card) ? 'true' : undefined"
										tabindex="0"
										:draggable="isDraggable(card) ? 'true' : 'false'"
										:data-testid="card.testid || `cn-widget-picker-card-${card.type}`"
										@click="choose(card)"
										@dblclick="placeFirstFree(card)"
										@keydown.enter.prevent="openMenu(card)"
										@keydown.space.prevent="choose(card)"
										@dragstart="onDragStart(card, $event)">
										<CnWidgetMiniature
											v-if="card.miniature || $slots.miniature"
											:card="card">
											<template v-if="$slots.miniature" #miniature>
												<!-- @slot miniature Draws a card's miniature in place of its registry type's renderer. -->
												<!-- @binding {object} card The card. -->
												<slot name="miniature" :card="card" />
											</template>
										</CnWidgetMiniature>
										<span class="cn-widget-picker__card-row">
											<span class="cn-widget-picker__card-icon" aria-hidden="true">
												<img
													v-if="card.iconUrl"
													:src="card.iconUrl"
													alt=""
													class="cn-widget-picker__card-image">
												<CnWidgetIcon v-else :name="card.icon || 'Widgets'" :size="24" />
											</span>
											<span class="cn-widget-picker__card-text">
												<span class="cn-widget-picker__card-name">{{ card.title }}</span>
												<span v-if="card.line" class="cn-widget-picker__card-description">{{ card.line }}</span>
												<span
													v-if="isUnavailable(card) && card.unavailable.reason"
													class="cn-widget-picker__card-reason"
													data-testid="cn-widget-picker-card-reason">{{ card.unavailable.reason }}</span>
												<span
													v-for="badge in badgesOf(card)"
													:key="badge"
													class="cn-widget-picker__card-badge"
													data-testid="cn-widget-picker-card-badge">{{ badge }}</span>
											</span>
											<span v-if="isChosen(card)" class="cn-widget-picker__card-check" aria-hidden="true">✓</span>
										</span>
									</div>
								</li>
							</ul>
						</section>
					</template>
					<!-- @slot after-sections Below the last section, such as a way to ask for an app that is missing. Nothing is rendered without it. -->
					<slot name="after-sections" />
				</template>
			</div>
		</div>

		<!-- A card form (such as a tile form) brings its own Cancel and Save, so the
		     picker's footer steps aside while it shows (launchpad#3497). -->
		<template v-if="formCard" #actions>
			<!-- @slot card-form-actions The footer while a card form shows; empty without it, as the form carries its own buttons. -->
			<!-- @binding {object} card The card that opened the form. -->
			<!-- @binding {Function} back Shows the cards again. -->
			<slot name="card-form-actions" :card="formCard" :back="back" />
		</template>
		<template v-else #actions>
			<NcButton data-cn-dialog-cancel data-testid="cn-widget-picker-cancel" @click="$emit('close')">
				{{ t('nextcloud-vue', 'Cancel') }}
			</NcButton>
			<NcButton
				variant="primary"
				:disabled="!chosen"
				data-testid="cn-widget-picker-add"
				@click="placeFirstFree(chosen)">
				{{ t('nextcloud-vue', 'Add widget') }}
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import { translatePlural as n, translate as t } from '@nextcloud/l10n'
import { NcButton, NcTextField } from '@nextcloud/vue'
import Magnify from 'vue-material-design-icons/Magnify.vue'
import CnDialog from '../components/CnDialog/CnDialog.vue'
import CnWidgetIcon from '../components/CnWidgetGrid/CnWidgetIcon.vue'
import CnWidgetMiniature from '../components/CnWidgetMiniature/CnWidgetMiniature.vue'
import { DEFAULT_WIDGET_SIZE } from '../components/CnWidgetGrid/dashboardWidgetRegistry.js'
import { addAtChoices, firstFreeSpot } from '../utils/widgetPlacement.js'

/** The kind that lists every card. */
const ALL = 'all'

let uid = 0

/**
 * Lower case without diacritics, so "Kalendar" finds "kalendár".
 *
 * @param {string} text The text.
 * @return {string}
 */
function fold(text) {
	return String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/**
 * CnWidgetPicker — the Add widget gallery of every Conduction page builder
 * (launchpad dashboards, buildiq app pages, portaliq site pages;
 * shared-widget-gallery, boards LpChooseWidget and LpDragWidget).
 *
 * The host feeds it: the cards come from `catalogue` (build them from the
 * registry with `widgetCatalogue()` and add the host's own), the kinds and
 * sections from `kinds` and `sections`. A card is
 * `{ type, title, line?, kind, icon?, synonyms?, size: {w, h}, miniature?, section?, badge?, badges?, unavailable?: {reason}, opensForm? }`;
 * `badges` lists every badge a card shows and wins over the single `badge`.
 * The picker makes no request, imports no store and never changes the
 * host's grid: it reports what the user does through events.
 *
 * Every host places cards the same way (REQ-SWG-004): a click selects, Add
 * widget or a double click emits `add` with the first free spot (from
 * `placements` and `columns`), and the picker stays open. Enter on a card
 * opens the Add at… menu (first free spot, top, bottom, choose column and
 * row). A drag emits `drag-start` and the window collapses to a tray at the
 * bottom with no backdrop, so the host's `CnWidgetDropOutline` over its
 * `CnDashboardGrid` takes the drop; the window comes back on the drop, on
 * Escape, or when the host calls `endDrag()`.
 *
 * A card that is not available here (`unavailable: {reason}`) is shown grey
 * with its reason and cannot be chosen, dragged or placed; it is never hidden.
 *
 * ```vue
 * <CnWidgetPicker
 *   :open="pickerOpen"
 *   kicker="Mijn werkplek"
 *   :catalogue="cards"
 *   :kinds="[{ id: 'content', label: t('myapp', 'Content') }]"
 *   :placements="layout"
 *   @add="({ card, spot }) => place(card, spot)"
 *   @drag-start="({ card, size, keyboard, start }) => dragging = { card, size, keyboard, start }"
 *   @drag-end="dragging = null"
 *   @close="pickerOpen = false" />
 * ```
 *
 * @spec openspec/changes/shared-widget-gallery/specs/widget-picker/spec.md#requirement-the-widget-picker-is-host-neutral-and-fed-by-the-host-req-swg-001
 */
export default {
	name: 'CnWidgetPicker',

	components: { CnDialog, CnWidgetIcon, CnWidgetMiniature, Magnify, NcButton, NcTextField },

	props: {
		/** Whether the picker is open. Opening it clears the search and the choice. */
		open: { type: Boolean, default: false },
		/** The line above the title, such as the page's name. */
		kicker: { type: String, default: '' },
		/** The title; defaults to "Add widget". */
		title: { type: String, default: '' },
		/**
		 * The cards, in order. Build registry cards with `widgetCatalogue()` and add the host's own.
		 *
		 * @type {Array<{type: string, title: string, line: string, kind: string, icon: string, iconUrl: string, synonyms: string[], size: {w: number, h: number}, miniature: string, section: string, badge: string, badges: string[], unavailable: {reason: string}, opensForm: boolean, testid: string}>}
		 */
		catalogue: { type: Array, default: () => [] },
		/**
		 * The kinds, labelled and in order, after All. Unset: each card's `kind` in catalogue order.
		 *
		 * @type {Array<{id: string, label: string}>}
		 */
		kinds: { type: Array, default: null },
		/**
		 * The headings over the cards, in order; a card files under its `section`. Unset: one list without headings.
		 *
		 * @type {Array<{id: string, label: string, hint: string}>}
		 */
		sections: { type: Array, default: null },
		/** The host's placements (`gridX`, `gridY`, `gridWidth`, `gridHeight`), for the first free spot and Add at…. */
		placements: { type: Array, default: () => [] },
		/** The host grid's column count. */
		columns: { type: Number, default: 12 },
		/** The name of a placed widget, for "Bottom, after <widget>". */
		titleOf: { type: Function, default: (placement) => String(placement.title || placement.customTitle || placement.type || '') },
		/** The kind chosen when the picker opens. */
		initialKind: { type: String, default: ALL },
		/**
		 * Open where the person left off: when `open` turns true, keep the search text, the kind and the chosen
		 * card of the last time and focus that card (or the search field), instead of starting afresh. For a
		 * host that returns to the picker from a set-up form's Cancel.
		 */
		resume: { type: Boolean, default: false },
	},

	emits: ['add', 'drag-start', 'drag-end', 'card-form', 'close', 'search'],

	data() {
		uid++
		return {
			query: '',
			chosenKind: this.initialKind,
			// The chosen card's key, not the card: a reactive proxy of the card still matches it.
			chosenKey: '',
			formCard: null,
			menu: null,
			menuCard: null,
			dragging: null,
			menuHeadingId: `cn-widget-picker-menu-${uid}`,
		}
	},

	computed: {
		shownTitle() {
			return this.title || t('nextcloud-vue', 'Add widget')
		},

		cards() {
			return (Array.isArray(this.catalogue) ? this.catalogue : [])
				.filter((card) => card && typeof card.type === 'string' && card.type !== '')
				.map((card) => ({
					...card,
					title: String(card.title || card.type),
					line: String(card.line || ''),
					kind: String(card.kind || 'content'),
					size: this.sizeOf(card),
				}))
		},

		shownKinds() {
			let list
			if (Array.isArray(this.kinds) && this.kinds.length > 0) {
				list = this.kinds.map((kind) => ({ id: String(kind.id), label: String(kind.label || kind.id) }))
			} else {
				list = []
				for (const card of this.cards) {
					if (!list.some((kind) => kind.id === card.kind)) {
						list.push({ id: card.kind, label: card.kind })
					}
				}
			}
			return [{ id: ALL, label: t('nextcloud-vue', 'All') }, ...list]
		},

		matching() {
			const needle = fold(this.query.trim())
			if (needle === '') {
				return this.cards
			}
			return this.cards.filter((card) => {
				const words = [card.title, card.line, card.type, ...(Array.isArray(card.synonyms) ? card.synonyms : [])]
				return words.some((word) => fold(word).includes(needle))
			})
		},

		counts() {
			const counts = { [ALL]: this.matching.length }
			for (const card of this.matching) {
				counts[card.kind] = (counts[card.kind] || 0) + 1
			}
			return counts
		},

		visibleCards() {
			return this.chosenKind === ALL ? this.matching : this.matching.filter((card) => card.kind === this.chosenKind)
		},

		visibleSections() {
			if (!Array.isArray(this.sections) || this.sections.length === 0) {
				return [{ id: 'all', label: '', hint: '', cards: this.visibleCards }]
			}
			const named = this.sections.map((section) => ({
				id: String(section.id),
				label: String(section.label || ''),
				hint: String(section.hint || ''),
				cards: this.visibleCards.filter((card) => card.section === section.id),
			}))
			const ids = new Set(named.map((section) => section.id))
			const rest = this.visibleCards.filter((card) => !ids.has(card.section))
			if (rest.length > 0) {
				named.push({ id: 'other', label: '', hint: '', cards: rest })
			}
			return named.filter((section) => section.cards.length > 0)
		},

		chosen() {
			return this.chosenKey === '' ? null : (this.visibleCards.find((card) => this.cardKey(card) === this.chosenKey) || null)
		},

		trayCards() {
			return this.visibleCards.filter((card) => !this.isUnavailable(card))
		},
	},

	watch: {
		open(now) {
			if (now) {
				if (!this.resume) {
					this.query = ''
					this.chosenKey = ''
					this.chosenKind = this.initialKind
				}
				this.formCard = null
				this.menu = null
				this.dragging = null
				if (this.resume) {
					this.focusResumed()
				}
			}
		},

		query(now) {
			/**
			 * @event search The search text changed, such as for a request form that starts from it.
			 * @type {string}
			 */
			this.$emit('search', now)
		},

		visibleCards(cards) {
			if (this.chosenKey && !cards.some((card) => this.cardKey(card) === this.chosenKey)) {
				this.chosenKey = ''
			}
		},
	},

	beforeUnmount() {
		this.stopListening()
	},

	methods: {
		t,
		n,

		cardKey(card) {
			return card ? `${card.kind || 'content'}:${card.type}` : ''
		},

		sizeOf(card) {
			const size = card.size || {}
			return {
				w: Number(size.w) > 0 ? Number(size.w) : DEFAULT_WIDGET_SIZE.w,
				h: Number(size.h) > 0 ? Number(size.h) : DEFAULT_WIDGET_SIZE.h,
			}
		},

		/**
		 * The badges a card shows: its `badges` when it has any, else its single `badge`. Each text shows once,
		 * so it can serve as the pill's key.
		 *
		 * @param {object} card The card.
		 * @return {string[]} The distinct badge texts, in order.
		 */
		badgesOf(card) {
			const list = Array.isArray(card.badges) && card.badges.length > 0 ? card.badges : [card.badge]
			return [...new Set(list.filter((badge) => typeof badge === 'string' && badge !== ''))]
		},

		isUnavailable(card) {
			return Boolean(card && card.unavailable)
		},

		isChosen(card) {
			return this.chosenKey !== '' && this.cardKey(card) === this.chosenKey
		},

		isDraggable(card) {
			return !this.isUnavailable(card) && card.opensForm !== true
		},

		// A click only selects (REQ-SWG-004); a card with a form shows the host's form.
		choose(card) {
			if (this.isUnavailable(card)) {
				return
			}
			this.chosenKey = this.cardKey(card)
			if (card.opensForm === true) {
				this.formCard = card
				/**
				 * @event card-form A card with `opensForm` was chosen; its form shows in the `#card-form` slot.
				 * @type {{card: object}}
				 */
				this.$emit('card-form', { card })
			}
		},

		back() {
			this.formCard = null
		},

		emitAdd(card, spot) {
			/**
			 * @event add Place this card at this spot; the host changes its grid. The picker stays open.
			 * @type {{card: object, spot: {x: number, y: number, w: number, h: number, makeRoom: (boolean|string)}}}
			 */
			this.$emit('add', { card, spot })
		},

		placeFirstFree(card) {
			if (!card || this.isUnavailable(card) || card.opensForm === true) {
				return
			}
			this.chosenKey = this.cardKey(card)
			this.emitAdd(card, { ...firstFreeSpot(card.size, this.placements, this.columns), makeRoom: false })
		},

		openMenu(card) {
			if (this.isUnavailable(card) || card.opensForm === true) {
				this.choose(card)
				return
			}
			this.chosenKey = this.cardKey(card)
			this.menuCard = card
			this.menu = addAtChoices({ title: card.title, size: card.size, placements: this.placements, columns: this.columns, titleOf: this.titleOf })
			this.$nextTick(() => {
				const first = this.$refs.menu && this.$refs.menu.querySelector('[role="menuitem"]')
				if (first) {
					first.focus()
				}
			})
		},

		// NcModal's Escape hotkey skips text fields, so Escape in the search did nothing:
		// it closes the picker here, as it does everywhere else in the window.
		onSearchEscape() {
			this.$emit('close')
		},

		closeMenu() {
			const card = this.menuCard
			this.menu = null
			this.menuCard = null
			this.focusCard(card)
		},

		chooseSpot(choice) {
			const card = this.menuCard
			this.menu = null
			this.menuCard = null
			if (choice.id === 'choose') {
				this.startDrag(card, { keyboard: true, start: { x: choice.spot.x, y: choice.spot.y } })
				return
			}
			this.emitAdd(card, choice.spot)
			this.focusCard(card)
		},

		// The dialog moves focus to its first control once it is up, so the chosen card is focused after that.
		focusResumed() {
			this.$nextTick(() => setTimeout(() => {
				if (!this.open || this.dragging) {
					return
				}
				const ref = this.chosen ? this.$refs[`card-${this.chosenKey}`] : null
				const card = Array.isArray(ref) ? ref[0] : ref
				const search = this.$refs.search && this.$refs.search.$el
				const target = card || (search && typeof search.querySelector === 'function' ? search.querySelector('input') : null)
				if (target && typeof target.focus === 'function') {
					target.focus()
				}
			}, 50))
		},

		focusCard(card) {
			if (!card) {
				return
			}
			this.$nextTick(() => {
				const ref = this.$refs[`card-${this.cardKey(card)}`]
				const el = Array.isArray(ref) ? ref[0] : ref
				if (el && typeof el.focus === 'function') {
					el.focus()
				}
			})
		},

		onDragStart(card, event) {
			if (!this.isDraggable(card)) {
				event.preventDefault()
				return
			}
			if (event.dataTransfer) {
				event.dataTransfer.effectAllowed = 'copy'
				event.dataTransfer.setData('text/plain', card.type)
			}
			this.startDrag(card, { keyboard: false })
		},

		startDrag(card, { keyboard, start = null }) {
			this.dragging = { card, keyboard }
			/**
			 * @event drag-start A card is dragged, or placed by keyboard (`keyboard: true`, from `start`): the host shows its drop outline.
			 * @type {{card: object, size: {w: number, h: number}, keyboard: boolean, start: ({x: number, y: number}|null)}}
			 */
			this.$emit('drag-start', { card, size: card.size, keyboard, start })
			if (!keyboard) {
				this.listen()
			}
		},

		// A mouse drag ends on the drop or the dragend, wherever the dragged element went.
		listen() {
			this.stopListening()
			this.onWindowDragEnd = () => setTimeout(() => this.endDrag(), 0)
			window.addEventListener('dragend', this.onWindowDragEnd, true)
			window.addEventListener('drop', this.onWindowDragEnd, true)
		},

		stopListening() {
			if (this.onWindowDragEnd) {
				window.removeEventListener('dragend', this.onWindowDragEnd, true)
				window.removeEventListener('drop', this.onWindowDragEnd, true)
				this.onWindowDragEnd = null
			}
		},

		/**
		 * End a drag or a keyboard placement and bring the window back. The host
		 * calls it from its drop outline's `drop` or `cancel` after a keyboard placement.
		 *
		 * @public
		 */
		endDrag() {
			if (!this.dragging) {
				return
			}
			const card = this.dragging.card
			this.stopListening()
			this.dragging = null
			/**
			 * @event drag-end The drag or keyboard placement ended; the window is back.
			 */
			this.$emit('drag-end')
			this.focusCard(card)
		},

		trayAddAt() {
			const card = this.dragging && this.dragging.card
			this.endDrag()
			if (card) {
				this.$nextTick(() => this.openMenu(card))
			}
		},

		closeFromTray() {
			this.endDrag()
			/**
			 * @event close The picker is closed: Cancel, Escape or Close.
			 */
			this.$emit('close')
		},
	},
}
</script>

<style scoped>
.cn-widget-picker__search {
	margin-bottom: 12px;
}

.cn-widget-picker__body {
	display: grid;
	/* Board LpChooseWidget: a 180 px kinds column, 20 px to the cards. */
	grid-template-columns: 180px 1fr;
	gap: 20px;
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
	border-radius: 4px;
	background: transparent;
	color: var(--color-main-text);
	/* Nextcloud gives every button bold text; only the chosen kind is bold. */
	font-weight: normal;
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
	/* Board LpChooseWidget: the count in a small pill beside the kind. */
	min-width: 24px;
	padding: 0 6px;
	border-radius: var(--border-radius-pill, 999px);
	background: var(--color-background-dark);
	color: var(--color-text-maxcontrast);
	font-size: 0.85em;
	font-weight: normal;
	line-height: 20px;
	text-align: center;
	font-variant-numeric: tabular-nums;
}

.cn-widget-picker__cards {
	display: grid;
	/* Four cards a row at the 1120 px window (board LpChooseWidget), fewer in a narrower one. */
	grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
	gap: 10px;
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
	border-radius: 0;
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
	flex: 0 0 auto;
	align-items: center;
	justify-content: center;
	/* Board LpChooseWidget: the icon on a light square of the primary colour. */
	width: 32px;
	height: 32px;
	border-radius: var(--border-radius, 6px);
	background: var(--color-primary-element-light);
	color: var(--color-primary-element);
}

.cn-widget-picker__card--disabled .cn-widget-picker__card-icon {
	background: var(--color-background-dark);
	color: var(--color-text-maxcontrast);
}

.cn-widget-picker__card-image {
	width: 24px;
	height: 24px;
	object-fit: contain;
	/* Other apps' widget icons are dark glyphs; invert them on a dark theme. */
	filter: var(--background-invert-if-dark);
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
	/* Board LpChooseWidget: the hint on the heading's line, after it. */
	display: flex;
	flex-wrap: wrap;
	align-items: baseline;
	column-gap: 12px;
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
	font-size: 0.85em;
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

.cn-widget-picker__card-description {
	font-size: 0.85em;
	line-height: 1.4;
}

.cn-widget-picker__card-description,
.cn-widget-picker__card-reason,
.cn-widget-picker__reason,
.cn-widget-picker__empty {
	color: var(--color-text-maxcontrast);
}

.cn-widget-picker__card-check {
	align-self: flex-end;
	margin-top: -4px;
	color: var(--color-primary-element);
	font-weight: bold;
}

.cn-widget-picker__menu {
	margin: 0 0 12px;
	padding: 12px;
	border: 1px solid var(--color-border);
	background: var(--color-main-background);
}

.cn-widget-picker__menu-heading {
	margin: 0 0 8px;
	font-weight: bold;
}

.cn-widget-picker__menu-list {
	display: flex;
	flex-direction: column;
	gap: 2px;
	margin: 0;
	padding: 0;
	list-style: none;
}

.cn-widget-picker__menu-item {
	width: 100%;
	padding: 8px 12px;
	border: 0;
	border-radius: 4px;
	background: transparent;
	color: var(--color-main-text);
	text-align: start;
	cursor: pointer;
}

.cn-widget-picker__menu-item:hover,
.cn-widget-picker__menu-item:focus-visible {
	background: var(--color-background-hover);
}

/* REQ-SWG-006: during a drag the window is a slim tray at the bottom, no
   backdrop, covering nothing above it, so the grid takes the pointer. */
.cn-widget-picker-tray {
	position: fixed;
	inset-inline: 0;
	inset-block-end: 0;
	z-index: 10000;
	display: flex;
	flex-direction: column;
	gap: 8px;
	box-sizing: border-box;
	max-height: 200px;
	padding: 12px 16px;
	border-top: 1px solid var(--color-border);
	background: var(--color-main-background);
	box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.15);
}

.cn-widget-picker-tray__head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
}

.cn-widget-picker-tray__kicker {
	margin: 0;
	color: var(--color-text-maxcontrast);
	font-size: 0.85em;
}

.cn-widget-picker-tray__title {
	margin: 0;
	font-size: 1em;
	font-weight: bold;
}

.cn-widget-picker-tray__actions {
	display: flex;
	gap: 8px;
}

.cn-widget-picker-tray__row {
	display: flex;
	gap: 8px;
	margin: 0;
	padding: 0;
	overflow-x: auto;
	list-style: none;
}

.cn-widget-picker-tray__card {
	flex: 0 0 auto;
	padding: 8px 12px;
	border: 1px solid var(--color-border);
	background: var(--color-main-background);
}

.cn-widget-picker-tray__card--dragged {
	border: 2px dashed var(--color-primary-element);
	color: var(--color-text-maxcontrast);
}

.cn-widget-picker-tray__hint {
	margin: 0;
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

<style>
/* Unscoped: NcDialog renders the content element. The window has one scroll,
   the body's, so the search above it and the footer below it stay in view
   (board LpChooseWidget). */
.cn-widget-picker .dialog__content {
	display: flex;
	flex-direction: column;
	overflow: hidden;
}

.cn-widget-picker .dialog__content > .cn-widget-picker__body {
	flex: 1 1 auto;
	min-height: 0;
	overflow-y: auto;
}
</style>
