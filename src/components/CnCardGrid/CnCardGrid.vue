<template>
	<div class="cn-card-grid">
		<!-- Loading state -->
		<div v-if="loading" class="cn-card-grid__loading">
			<NcLoadingIcon :size="32" />
		</div>

		<!-- Empty state -->
		<div v-else-if="objects.length === 0" class="cn-card-grid__empty">
			<slot name="empty">
				<CnEmptyContent :name="resolvedEmptyText">
					<template #icon>
						<ViewGrid :size="64" />
					</template>
				</CnEmptyContent>
			</slot>
		</div>

		<!-- Card grid -->
		<div v-else
			class="cn-card-grid__grid"
			:class="{ 'cn-card-grid__grid--board': isBoardLook }"
			:style="gridStyle">
			<div
				v-for="object in objects"
				:key="object[rowKey]"
				class="cn-card-grid__item">
				<slot
					name="card"
					:object="object"
					:selected="isSelected(object)"
					:schema="schema">
					<CnObjectCard
						:object="object"
						:schema="schema"
						:selectable="selectable"
						:clickToView="clickToView"
						:selected="isSelected(object)"
						:cardFields="cardFields"
						:layout="cardLayout"
						:pillLooks="pillLooks"
						:cardFieldColumns="cardFieldColumns"
						:status="statusOf ? statusOf(object) : null"
						:leading="leadingOf ? leadingOf(object) : null"
						:footerAction="footerActionOf ? footerActionOf(object) : null"
						:accent="accentOf ? accentOf(object) : null"
						:imageFallbackIcon="imageFallbackIcon"
						v-on="cardListeners(object)">
						<template v-if="$slots['card-actions']" #actions="{ object: obj }">
							<slot name="card-actions" :object="obj" />
						</template>
						<template v-if="$slots['card-badges']" #badges="{ object: obj }">
							<slot name="card-badges" :object="obj" />
						</template>
					</CnObjectCard>
				</slot>
			</div>
		</div>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcLoadingIcon } from '@nextcloud/vue'
import ViewGrid from 'vue-material-design-icons/ViewGrid.vue'
import CnEmptyContent from '../CnEmptyContent/CnEmptyContent.vue'
import { normalizeLook } from '../../composables/useLook.js'
import { CnObjectCard } from '../CnObjectCard/index.js'

/**
 * CnCardGrid — Responsive grid container for CnObjectCard instances.
 *
 * Displays objects in a responsive CSS grid layout using schema-driven cards.
 * Supports selection, loading/empty states, and custom card rendering via slots.
 *
 * ```vue
 * <CnCardGrid
 *   :objects="publications"
 *   :schema="pubSchema"
 *   :selectable="true"
 *   :selected-ids="selectedIds"
 *   @click="openPublication"
 *   @select="onSelect">
 *   <template #card-actions="{ object }">
 *     <NcActions><NcActionButton>Edit</NcActionButton></NcActions>
 *   </template>
 * </CnCardGrid>
 * ```
 */
export default {
	name: 'CnCardGrid',

	components: {
		NcLoadingIcon,
		CnEmptyContent,
		ViewGrid,
		CnObjectCard,
	},

	inject: {
		/**
		 * Host translate function provided by CnAppRoot as
		 * `cnTranslate: this.translate` (bound to the host app's id). The
		 * manifest-authored empty-state copy is run through it. Defaults to
		 * an identity function so an untranslated key renders as itself.
		 */
		cnTranslate: { default: () => (key) => key },
		/** The look CnAppRoot provides; `board` lays the cards out on the board track. */
		cnLook: { default: 'nextcloud' },
	},

	props: {
		/** Array of objects to display as cards */
		objects: {
			type: Array,
			default: () => [],
		},

		/** Schema definition (passed through to CnObjectCard) */
		schema: {
			type: Object,
			default: null,
		},

		/** Whether data is loading */
		loading: {
			type: Boolean,
			default: false,
		},

		/** Whether cards can be selected */
		selectable: {
			type: Boolean,
			default: false,
		},

		/**
		 * When true, a body click on a selectable card emits `click`
		 * (navigation) and selection happens via the checkbox only — the
		 * card-grid counterpart of CnIndexPage's `rowClickToView`.
		 *
		 * @type {boolean}
		 */
		clickToView: {
			type: Boolean,
			default: false,
		},

		/** Array of currently selected object IDs */
		selectedIds: {
			type: Array,
			default: () => [],
		},

		/** Property name used as unique identifier */
		rowKey: {
			type: String,
			default: 'id',
		},

		/**
		 * The property keys each card's facts list shows (manifest key
		 * `config.cardFields`), passed through to CnObjectCard.
		 *
		 * @type {Array<string>}
		 */
		cardFields: {
			type: Array,
			default: null,
		},

		/**
		 * Board look: the record layout each card draws (manifest key
		 * `config.cardLayout`), passed through to CnObjectCard `layout`.
		 *
		 * @type {object}
		 * @spec openspec/changes/board-record-card-layout/specs/board-record-card-layout/spec.md#requirement-a-board-card-can-draw-the-record-layout-from-config
		 */
		cardLayout: {
			type: Object,
			default: null,
		},

		/**
		 * The referenced records' colour and icon names, by field and id
		 * (`{ [field]: { [id]: { color, icon } } }`), passed through to
		 * CnObjectCard for the record layout's pills that declare `resolve`.
		 */
		pillLooks: {
			type: Object,
			default: () => ({}),
		},

		/** The page's columns by key, passed through to CnObjectCard. */
		cardFieldColumns: {
			type: Object,
			default: null,
		},

		/** Board look: `(object) => status` for each card's status pill. See CnObjectCard `status`. */
		statusOf: {
			type: Function,
			default: null,
		},

		/** Board look: `(object) => { initials | icon }` for each card's leading element. See CnObjectCard `leading`. */
		leadingOf: {
			type: Function,
			default: null,
		},

		/** Board look: `(object) => { label, meta? }` for each card's footer action. See CnObjectCard `footerAction`. */
		footerActionOf: {
			type: Function,
			default: null,
		},

		/** `(object) => { variant, icon?, label? }` for each card's status accent. See CnObjectCard `accent`. */
		accentOf: {
			type: Function,
			default: null,
		},

		/** MDI icon drawn in a card's image place when it has no image. See CnObjectCard `imageFallbackIcon`. */
		imageFallbackIcon: {
			type: String,
			default: '',
		},

		/** Text shown when there are no objects */
		emptyText: {
			type: String,
			default: () => t('nextcloud-vue', 'No items found'),
		},
	},

	emits: ['click', 'select', 'aux-click'],

	computed: {
		/**
		 * Whether the cards lie on the board look's track.
		 *
		 * @return {boolean}
		 */
		isBoardLook() {
			return normalizeLook(this.cnLook) === 'board'
		},

		/**
		 * Under the board look the grid is `minmax(var(--cn-card-grid-min,
		 * 260px), 1fr)` with a `var(--cn-card-grid-gap, 16px)` gap, theme
		 * hooks for both; without it the style is empty and the stylesheet's
		 * 320px track stands.
		 *
		 * @spec openspec/specs/card-board-look/spec.md#requirement-the-card-grid-takes-the-board-track
		 * @return {object}
		 */
		gridStyle() {
			if (!this.isBoardLook) {
				return {}
			}
			return {
				gridTemplateColumns: 'repeat(auto-fill, minmax(var(--cn-card-grid-min, 260px), 1fr))',
				gap: 'var(--cn-card-grid-gap, 16px)',
			}
		},

		/**
		 * The empty-state copy run through the host translate function.
		 *
		 * @return {string}
		 */
		resolvedEmptyText() {
			const fn = typeof this.cnTranslate === 'function' ? this.cnTranslate : (k) => k
			return this.emptyText ? fn(this.emptyText) : this.emptyText
		},
	},

	methods: {
		isSelected(object) {
			return this.selectedIds.includes(object[this.rowKey])
		},

		/**
		 * Listeners bound on each CnObjectCard. Selectable cards select via
		 * `@select` only; the `@click` (navigation) listener is bound for
		 * non-selectable cards — otherwise CnObjectCard's deprecated
		 * click-to-select path fires (a body click would both select AND
		 * navigate, unlike a table row which only selects) — and for
		 * `clickToView` cards, where a body click navigates and the checkbox
		 * is the only selection surface.
		 *
		 * @param {object} object The card's object.
		 * @return {object} Event listeners for the card.
		 */
		cardListeners(object) {
			const listeners = { select: () => this.toggleSelect(object) }
			if (!this.selectable || this.clickToView) {
				listeners.click = (_card, event) => this.$emit('click', object, event)
				// A middle click, kept off `click` so a navigating listener stays put.
				listeners['aux-click'] = (_card, event) => {
					/**
					 * @event aux-click Emitted when a navigating card is middle-clicked, for opening it in a new tab (see `openRowTarget`). Payload: `(object, event)` — the card's object and the native auxclick event.
					 * @type {object} The card's object.
					 */
					this.$emit('aux-click', object, event)
				}
			}
			return listeners
		},

		toggleSelect(object) {
			const id = object[this.rowKey]
			const newIds = this.isSelected(object)
				? this.selectedIds.filter((i) => i !== id)
				: [...this.selectedIds, id]
			this.$emit('select', newIds)
		},
	},
}
</script>

<style scoped>
.cn-card-grid__grid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
	gap: 16px;
}

/* A card slot whose component renders nothing (e.g. a custom card that hides
   itself with `v-if` for a client-side filter) leaves an empty grid item that
   would still occupy a grid track and a row gap — pushing the visible cards
   down with a large blank gap above them. Collapse those empty cells so the
   remaining cards start at the top. A comment-only node (`v-if` false) still
   matches `:empty` per the CSS spec, so this catches the v-if-hidden case. */
.cn-card-grid__item:empty {
	display: none;
}

.cn-card-grid__loading {
	display: flex;
	justify-content: center;
	padding: 40px;
}

.cn-card-grid__empty {
	padding: 40px 20px;
	text-align: center;
}
</style>
