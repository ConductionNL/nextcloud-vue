<!--
  CnDetailGrid — Data-driven label-value grid for detail/info sections.

  Supports two layout modes:
  - grid (default): Responsive card grid with label stacked above value
  - horizontal: Vertical list of rows with label on left, value on right

  Items can be data-driven via the `items` prop, or customized per-item
  via named scoped slots (#item-{index}, #label-{index}, #item-actions-{index}).
-->
<template>
	<div
		class="cn-detail-grid"
		:class="rootClasses"
		:style="rootStyles">
		<!-- Translation header (cn-detail-translation-aware-surfacing).
		     Renders the `CnTranslatedBadge` for the bound object when
		     `:object` is passed. The badge auto-hides via its own
		     v-if when `_translationMeta.translatedFrom` is null, so
		     the header block harmlessly stays in the DOM for source
		     objects with no visible content. -->
		<div v-if="object && !$slots.header" class="cn-detail-grid__translation-header">
			<CnTranslatedBadge :object="object" />
		</div>
		<!-- @slot header Replaces the default translation-badge header row above the grid. -->
		<!-- @binding {object} object The source object the grid renders. -->
		<slot name="header" :object="object" />

		<!-- Empty state -->
		<div v-if="!items.length && !$slots.default" class="cn-detail-grid__empty">
			<!-- @slot empty Replaces the default empty-state text shown when there are no items. -->
			<slot name="empty">
				{{ emptyLabel }}
			</slot>
		</div>

		<!-- Data-driven items -->
		<div
			v-for="(item, index) in items"
			:key="index"
			class="cn-detail-grid__item"
			:class="itemClasses">
			<!-- Label -->
			<div class="cn-detail-grid__label">
				<!-- @slot label-{index} Per-item label override (e.g. `#label-0`). Defaults to `item.label`. -->
				<!-- @binding {object} item The item definition being rendered. -->
				<!-- @binding {number} index The item's position in `items`. -->
				<slot :name="'label-' + index" :item="item" :index="index">
					{{ item.label }}
				</slot>
			</div>

			<!-- Value. A row that is present but holds nothing carries the
			     --empty modifier, the same one CnObjectDataWidget uses, so a
			     reader and a test can tell "present and blank" from "present
			     with a value" rather than reading a lone dash. -->
			<div
				class="cn-detail-grid__value"
				:class="{
					'cn-detail-grid__value--empty': isEmptyValue(item),
				}">
				<!-- @slot item-{index} Per-item value override (e.g. `#item-0`). Defaults to `item.value` or the AD-18 reference widget. -->
				<!-- @binding {object} item The item definition being rendered. -->
				<!-- @binding {number} index The item's position in `items`. -->
				<slot :name="'item-' + index" :item="item" :index="index">
					<!-- referenceType (AD-18): render the integration's
					     single-entity widget instead of a raw value. A
					     consumer-supplied #item-<index> slot still wins. -->
					<component
						:is="resolveReferenceWidget(item)"
						v-if="resolveReferenceWidget(item)"
						v-bind="referenceWidgetProps(item)" />
					<!-- An item carrying `href` renders as a link. Used for a
					     folder, which is a place you go to rather than a number
					     you read. A URL that does not survive the scheme guard
					     falls through to plain text: a dead `href="#"` looks
					     clickable and is not, which is worse than no link. -->
					<a
						v-else-if="linkHref(item)"
						:href="linkHref(item)"
						class="cn-detail-grid__link">
						{{ displayValue(item) }}
					</a>
					<template v-else>
						{{ displayValue(item) }}
					</template>
				</slot>
				<!-- `previousValue`: the trend against the previous record, beside the value. -->
				<span v-if="trendOf(item)"
					class="cn-detail-grid__trend"
					:class="'cn-detail-grid__trend--' + trendOf(item).direction"
					:title="trendOf(item).label"
					:aria-label="trendOf(item).label"
					role="img"
					data-testid="cn-detail-grid-trend">{{ trendOf(item).arrow }}</span>
			</div>

			<!-- Optional per-item actions -->
			<div v-if="$slots['item-actions-' + index]" class="cn-detail-grid__actions">
				<!-- @slot item-actions-{index} Optional per-item action buttons rendered after the value (e.g. `#item-actions-0`). -->
				<!-- @binding {object} item The item definition being rendered. -->
				<!-- @binding {number} index The item's position in `items`. -->
				<slot :name="'item-actions-' + index" :item="item" :index="index" />
			</div>
		</div>

		<!-- @slot default Appended after the data-driven items — add manual rows or arbitrary content here. -->
		<slot />
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import CnTranslatedBadge from '../CnTranslatedBadge/CnTranslatedBadge.vue'
import { useIntegrationRegistry } from '../../composables/useIntegrationRegistry.js'
import { computeField } from '../../utils/computeField.js'
import { safeHref } from '../../utils/safeHref.js'

/**
 * CnDetailGrid — Data-driven label-value grid for detail/info sections.
 *
 * Simple data-driven grid
 * ```vue
 * <CnDetailGrid :items="[
 *   { label: 'ID', value: '12345' },
 *   { label: 'Status', value: 'Active' },
 *   { label: 'Created', value: '2024-01-15' },
 * ]" />
 * ```
 *
 * Grid with custom slot content
 * ```vue
 * <CnDetailGrid :items="[
 *   { label: 'ID', value: item.id },
 *   { label: 'Action' },
 * ]">
 *   <template #item-1>
 *     <CnStatusBadge :label="item.action" />
 *   </template>
 * </CnDetailGrid>
 * ```
 *
 * Horizontal row layout
 * ```vue
 * <CnDetailGrid layout="horizontal" :items="fields" />
 * ```
 */
export default {
	name: 'CnDetailGrid',

	components: {
		CnTranslatedBadge,
	},

	inject: {
		cnFormatters: { default: () => ({}) },
	},

	props: {
		/**
		 * The OR object backing the detail grid. When passed AND it
		 * carries a `_translationMeta.translatedFrom` value, the grid
		 * renders a `CnTranslatedBadge` above the items so the user
		 * sees that the projection is a translation rather than the
		 * source row. Optional — existing consumers that don't pass
		 * `:object` see no visual change. See
		 * `openspec/changes/cn-detail-translation-aware-surfacing`.
		 *
		 * @type {object|null}
		 */
		object: {
			type: Object,
			default: null,
		},

		/**
		 * Array of detail items to render.
		 *
		 * An item may carry `referenceType: '<integration-id>'` (AD-18)
		 * to render the integration's single-entity widget for its
		 * value instead of a plain string; `value` then acts as the
		 * widget's input value.
		 *
		 * An item may instead carry `compute` (see `utils/computeField.js`):
		 * its value is then derived from `object`, and an optional
		 * `formatter` id from the app's formatter registry, with
		 * `formatterOptions`, formats it (for example `currency`).
		 *
		 * An item may carry `previousValue`, the same field on the previous
		 * record of its group (last period's score, for example): a number
		 * beside a numeric `value` shows an up, down or equal trend after the
		 * value, with `previousDisplay` as the shown previous value when given.
		 *
		 * @type {Array<{ label: string, value?: string|number, referenceType?: string, compute?: object, formatter?: string, formatterOptions?: object, previousValue?: number, previousDisplay?: string }>}
		 */
		items: {
			type: Array,
			default: () => [],
		},

		/**
		 * Object context forwarded to integration single-entity
		 * widgets rendered for items that declare a `referenceType`:
		 * `{ register, schema, objectId }`. Optional.
		 *
		 * @type {object|null}
		 */
		referenceContext: {
			type: Object,
			default: null,
		},

		/**
		 * Layout mode.
		 * - 'grid': Responsive card grid, label stacked above value
		 * - 'horizontal': Vertical list of rows, label on left, value on right
		 */
		layout: {
			type: String,
			default: 'grid',
			validator: (v) => ['grid', 'horizontal'].includes(v),
		},

		/**
		 * Number of fixed grid columns. Set to 0 (default) for responsive auto-fit.
		 * Only applies to layout="grid".
		 */
		columns: {
			type: Number,
			default: 0,
		},

		/**
		 * Minimum width (px) for auto-fit grid items.
		 * Only applies when columns is 0 and layout is 'grid'.
		 */
		minItemWidth: {
			type: Number,
			default: 250,
		},

		/**
		 * Minimum width (px) for labels in horizontal mode.
		 */
		labelWidth: {
			type: Number,
			default: 150,
		},

		/**
		 * Whether to show the left accent border on items.
		 */
		accent: {
			type: Boolean,
			default: true,
		},

		/**
		 * Text shown when the items array is empty.
		 */
		emptyLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'No details available'),
		},
	},

	setup() {
		// Pluggable integration registry — used to render items that
		// declare `referenceType: '<integration-id>'` (AD-18) via the
		// integration's single-entity widget. Cheap when no such
		// items exist.
		const { resolveWidget, getById } = useIntegrationRegistry()
		return {
			resolveRegistryWidget: resolveWidget,
			getRegistryIntegration: getById,
		}
	},

	computed: {
		rootClasses() {
			return {
				'cn-detail-grid--grid': this.layout === 'grid',
				'cn-detail-grid--horizontal': this.layout === 'horizontal',
				'cn-detail-grid--accent': this.accent,
			}
		},

		rootStyles() {
			if (this.layout === 'grid') {
				if (this.columns > 0) {
					return { 'grid-template-columns': `repeat(${this.columns}, 1fr)` }
				}
				return { 'grid-template-columns': `repeat(auto-fit, minmax(${this.minItemWidth}px, 1fr))` }
			}
			if (this.layout === 'horizontal') {
				return { '--cn-detail-grid-label-width': this.labelWidth + 'px' }
			}
			return {}
		},

		itemClasses() {
			return {
				'cn-detail-grid__item--horizontal': this.layout === 'horizontal',
			}
		},
	},

	methods: {
		/**
		 * The trend of a numeric item against its `previousValue`: the direction,
		 * the arrow shown and the label read out, or null when either is not a number.
		 *
		 * @spec openspec/changes/pill-and-basis-point-formatters/specs/cell-pill-and-basis-point-formats/spec.md#requirement-a-detail-field-can-show-its-trend-against-the-previous-record
		 * @param {object} item - The item definition.
		 * @return {{direction: string, arrow: string, label: string}|null} The trend.
		 */
		trendOf(item) {
			const toNumber = (raw) => (raw === null || raw === undefined || raw === '' || typeof raw === 'boolean' ? NaN : Number(raw))
			const current = toNumber(item.value)
			const previous = toNumber(item.previousValue)
			if (!Number.isFinite(current) || !Number.isFinite(previous)) {
				return null
			}
			const shown = typeof item.previousDisplay === 'string' && item.previousDisplay !== '' ? item.previousDisplay : String(item.previousValue)
			if (current > previous) {
				return { direction: 'up', arrow: '↑', label: t('nextcloud-vue', 'Up from {previous}', { previous: shown }) }
			}
			if (current < previous) {
				return { direction: 'down', arrow: '↓', label: t('nextcloud-vue', 'Down from {previous}', { previous: shown }) }
			}
			return { direction: 'equal', arrow: '=', label: t('nextcloud-vue', 'Same as before') }
		},

		/**
		 * Whether the item is present but carries no value.
		 *
		 * `empty: true` lets a caller say so explicitly when it has already
		 * formatted the absence into a placeholder of its own.
		 *
		 * @param {object} item - The item definition.
		 * @return {boolean} True when the row is blank.
		 */
		isEmptyValue(item) {
			const value = this.itemValue(item)
			return item.empty === true || value === undefined || value === null
		},

		/**
		 * An item's value: its `value`, or for an item with `compute` the value
		 * derived from `object`, passed through the item's `formatter` (from the
		 * injected `cnFormatters`) with its `formatterOptions`.
		 *
		 * @spec openspec/changes/computed-fields-and-buckets/specs/computed-fields/spec.md
		 * @param {object} item - The item definition.
		 * @return {unknown} The value.
		 */
		itemValue(item) {
			if (!item.compute) {
				return item.value
			}
			const value = computeField(this.object, item.compute)
			const format = item.formatter ? (this.cnFormatters || {})[item.formatter] : null
			if (value === null || typeof format !== 'function') {
				return value
			}
			try {
				return format(value, this.object, undefined, item.formatterOptions)
			} catch {
				return value
			}
		},

		/**
		 * The item's value as rendered, with the empty placeholder.
		 *
		 * @param {object} item - The item definition.
		 * @return {unknown} The value, or a dash when it carries none.
		 */
		displayValue(item) {
			const value = this.itemValue(item)
			if (value === undefined || value === null) {
				return '-'
			}
			return value
		},

		/**
		 * An item's link target, once the scheme guard has passed it.
		 *
		 * `safeHref` answers '#' rather than nothing for a `javascript:` or
		 * `data:` URL, so the '#' is treated here as a refusal: the item
		 * renders as plain text instead of as a link that goes nowhere.
		 *
		 * @param {object} item - The item definition.
		 * @return {string|null} The href to render, or null for no link.
		 */
		linkHref(item) {
			if (!item.href) {
				return null
			}
			const href = safeHref(item.href)
			return href === '#' ? null : href
		},

		/**
		 * Resolve an item's reference integration widget, if any.
		 * Returns the integration's single-entity widget component
		 * (AD-19 fallback to its main `widget`) when the item declares
		 * a `referenceType` mapping to a registered integration; null
		 * otherwise.
		 *
		 * @param {object} item A detail item.
		 * @return {object|null} Vue component, or null.
		 */
		resolveReferenceWidget(item) {
			if (!item || typeof item.referenceType !== 'string' || item.referenceType === '') {
				return null
			}
			if (typeof this.getRegistryIntegration === 'function' && this.getRegistryIntegration(item.referenceType) === null) {
				return null
			}
			return this.resolveRegistryWidget(item.referenceType, 'single-entity')
		},

		/**
		 * Props passed to a reference integration widget: the item's
		 * value, the rendering surface, the item itself, and the
		 * object context (from `referenceContext`).
		 *
		 * @param {object} item A detail item.
		 * @return {object} Props object for the widget component.
		 */
		referenceWidgetProps(item) {
			return {
				surface: 'single-entity',
				value: item.value,
				item,
				...(this.referenceContext || {}),
			}
		},
	},
}
</script>

<style scoped>
/* ===== Grid layout (default) ===== */
.cn-detail-grid--grid {
	display: grid;
	gap: calc(4 * var(--default-grid-baseline, 4px));
}

/* ===== Horizontal layout ===== */
.cn-detail-grid--horizontal {
	display: flex;
	flex-direction: column;
	gap: calc(3 * var(--default-grid-baseline, 4px));
}

/* ===== Item (card style) ===== */
.cn-detail-grid__item {
	display: flex;
	flex-direction: column;
	gap: var(--default-grid-baseline, 4px);
	padding: calc(2 * var(--default-grid-baseline, 4px)) calc(3 * var(--default-grid-baseline, 4px));
	background: var(--color-background-hover);
	border-radius: 0 var(--border-radius) var(--border-radius) 0;
}

/* Accent edge: a straight bar that stops where the corner curve starts. A
   horizontal item rounds all four corners, so a border here would bend into
   them. */
.cn-detail-grid--accent .cn-detail-grid__item {
	position: relative;
	padding-inline-start: calc(3 * var(--default-grid-baseline, 4px) + 3px);
}

.cn-detail-grid--accent .cn-detail-grid__item::before {
	content: '';
	position: absolute;
	inset-inline-start: 0;
	inset-block: var(--border-radius, 8px);
	border-inline-start: 3px solid var(--color-primary-element);
	pointer-events: none;
}

/* Horizontal item: row direction */
.cn-detail-grid__item--horizontal {
	flex-direction: row;
	align-items: center;
	gap: calc(4 * var(--default-grid-baseline, 4px));
	border-radius: var(--border-radius);
}

/* ===== Label ===== */
.cn-detail-grid__label {
	font-size: 0.85em;
	color: var(--color-text-maxcontrast);
	font-weight: 500;
}

.cn-detail-grid--horizontal .cn-detail-grid__label {
	min-width: var(--cn-detail-grid-label-width, 150px);
	flex-shrink: 0;
}

/* ===== Link ===== */
.cn-detail-grid__link {
	color: var(--color-primary-element);
	text-decoration: underline;
}

.cn-detail-grid__link:hover,
.cn-detail-grid__link:focus-visible {
	text-decoration: none;
}

/* ===== Value ===== */
.cn-detail-grid__value {
	font-size: 1em;
	color: var(--color-main-text);
	overflow-wrap: anywhere;
	margin: 0.5rem;
}

.cn-detail-grid__trend {
	margin-inline-start: 6px;
	color: var(--color-text-maxcontrast);
	font-weight: bold;
}

.cn-detail-grid__value--empty {
	color: var(--color-text-maxcontrast);
	font-style: italic;
}

.cn-detail-grid--horizontal .cn-detail-grid__value {
	flex: 1;
}

/* ===== Actions ===== */
.cn-detail-grid__actions {
	flex-shrink: 0;
	display: flex;
	align-items: center;
}

/* ===== Translation header (cn-detail-translation-aware-surfacing) ===== */
.cn-detail-grid__translation-header {
	grid-column: 1 / -1;
	margin-bottom: var(--default-grid-baseline, 4px);
}

/* ===== Empty state ===== */
.cn-detail-grid__empty {
	color: var(--color-text-maxcontrast);
	font-style: italic;
	padding: calc(2 * var(--default-grid-baseline, 4px));
}

/* ===== Responsive ===== */
@media (max-width: 600px) {
	.cn-detail-grid--grid {
		grid-template-columns: 1fr !important;
	}

	.cn-detail-grid__item--horizontal {
		flex-direction: column;
		align-items: flex-start;
	}
}
</style>
