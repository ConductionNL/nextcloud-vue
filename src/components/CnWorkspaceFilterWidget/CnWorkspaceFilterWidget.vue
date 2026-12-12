<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div
		class="cn-workspace-filter-widget"
		:class="{
			'cn-workspace-filter-widget--start': isStart,
			'cn-workspace-filter-widget--chips': style === 'chips',
			'cn-workspace-filter-widget--bar': isBar,
			'cn-workspace-filter-widget--inline': content.inline === true,
			'cn-workspace-filter-widget--end': content.align === 'end',
		}"
		data-testid="cn-workspace-filter-widget">
		<!-- The start card (`layout: "start"`): a title and one line of
		     guidance beside the control, as the "Contact starten" card. -->
		<div v-if="isStart && (title || description)" class="cn-workspace-filter-widget__text">
			<h3 v-if="title" class="cn-workspace-filter-widget__title">
				{{ title }}
			</h3>
			<p v-if="description" class="cn-workspace-filter-widget__description">
				{{ description }}
			</p>
		</div>

		<!-- A bar (`layout: "bar"`): its `controls` side by side in one row,
		     each a workspace filter of its own (chips, a switch, a select). -->
		<template v-if="isBar">
			<CnWorkspaceFilterWidget
				v-for="(control, index) in barRowControls"
				:key="index"
				:content="control"
				@change="$emit('change', $event)" />
			<!-- `filtersMenu`: the filter controls sit behind one "Filters (N)"
			     button and open in a popover with a clear button (board
			     PqMyWork's Filters menu), so the bar keeps one row. -->
			<NcPopover
				v-if="filtersMenu && barMenuControls.length"
				v-model:shown="filtersMenuOpen"
				placement="bottom-end"
				class="cn-workspace-filter-widget__menu"
				data-testid="cn-workspace-filter-menu">
				<template #trigger>
					<NcButton
						type="button"
						variant="secondary"
						data-testid="cn-workspace-filter-menu-button">
						{{ filtersMenuLabel }}
					</NcButton>
				</template>
				<div class="cn-workspace-filter-widget__menu-panel" data-testid="cn-workspace-filter-menu-panel">
					<h3 class="cn-workspace-filter-widget__menu-title">
						{{ filtersTitle }}
					</h3>
					<CnWorkspaceFilterWidget
						v-for="(control, index) in barMenuControls"
						:key="`menu-${index}`"
						:content="control"
						@change="$emit('change', $event)" />
					<NcButton
						type="button"
						variant="secondary"
						:disabled="activeFilterCount === 0"
						data-testid="cn-workspace-filter-menu-clear"
						@click="clearFilters">
						{{ clearFiltersLabel }}
					</NcButton>
				</div>
			</NcPopover>
			<!-- `clear`: how many filter controls are set, and one button that
			     sets them all back to their default. -->
			<div
				v-if="barClear && activeFilterCount > 0 && !filtersMenu"
				class="cn-workspace-filter-widget__clear"
				data-testid="cn-workspace-filter-clear">
				<span class="cn-workspace-filter-widget__active-count" data-testid="cn-workspace-filter-active-count">
					{{ activeFilterText }}
				</span>
				<NcButton
					type="button"
					variant="tertiary"
					data-testid="cn-workspace-filter-clear-button"
					@click="clearFilters">
					{{ clearFiltersLabel }}
				</NcButton>
			</div>
		</template>

		<!-- An input with a load button (`style: "input"`): the value goes to
		     the workspace only when it is loaded, and only when it is valid. -->
		<form
			v-if="!isBar && style === 'input'"
			class="cn-workspace-filter-widget__form"
			novalidate
			data-testid="cn-workspace-filter-form"
			@submit.prevent="submitInput">
			<div class="cn-workspace-filter-widget__field">
				<label :for="inputId" class="cn-workspace-filter-widget__field-label">{{ tr(label) }}</label>
				<input
					:id="inputId"
					v-model="draft"
					class="cn-workspace-filter-widget__input"
					type="text"
					:inputmode="inputType === 'year' ? 'numeric' : 'text'"
					:aria-invalid="inputError ? 'true' : 'false'"
					:aria-describedby="inputError ? `${inputId}-error` : undefined"
					data-testid="cn-workspace-filter-input">
				<p
					v-if="inputError"
					:id="`${inputId}-error`"
					class="cn-workspace-filter-widget__input-error"
					data-testid="cn-workspace-filter-input-error">
					{{ inputError }}
				</p>
			</div>
			<NcButton type="submit" variant="primary" data-testid="cn-workspace-filter-submit">
				{{ tr(content.submitLabel || '') || loadLabel }}
			</NcButton>
			<NcButton
				v-if="exportTableId"
				type="button"
				variant="secondary"
				class="cn-workspace-filter-widget__export"
				data-testid="cn-workspace-filter-export"
				@click="exportTable">
				{{ tr(content.exportTable.label || '') || exportLabel }}
			</NcButton>
		</form>

		<p v-if="!isBar && label && style !== 'chips' && style !== 'toggle' && style !== 'input'" class="cn-workspace-filter-widget__label">
			{{ tr(label) }}
		</p>

		<!-- An object picker (`objectSource`): searches OpenRegister on the
		     server, so it reaches every object, not a fetched page. -->
		<!-- The start card draws the picker as a search: a person-search
		     icon in front and no open chevron (PqDashboard "Contact starten"). -->
		<AccountSearch
			v-if="isStart && !isBar && style !== 'input' && objectSource"
			:size="20"
			class="cn-workspace-filter-widget__search-icon"
			aria-hidden="true" />
		<CnResourceSelect
			v-if="!isBar && style !== 'input' && objectSource"
			class="cn-workspace-filter-widget__control"
			:class="{ 'cn-workspace-filter-widget__control--search': isStart }"
			:register="objectSource.register"
			:schema="objectSource.schema"
			:labelField="objectSource.labelField || 'title'"
			:modelValue="selected === undefined || selected === null ? '' : String(selected)"
			:placeholder="tr(objectSource.placeholder || '')"
			:ariaLabelCombobox="tr(objectSource.ariaLabel || '') || title || label || writeKey"
			:preload="objectSource.preload !== false"
			:clearable="Boolean(content.allLabel)"
			:allowCreate="false"
			:appendToBody="content.inFiltersMenu !== true"
			data-testid="cn-workspace-filter-object"
			@update:modelValue="applySelection($event || '')" />

		<div v-else-if="loading && style !== 'input'" class="cn-workspace-filter-widget__status">
			{{ loadingLabel }}
		</div>

		<!-- Chips style (screens-page-lenses): one compact segmented group,
		     a count after each label, arrow keys move the choice. -->
		<CnSegmentedControl
			v-else-if="style === 'chips'"
			class="cn-workspace-filter-widget__chips"
			size="compact"
			:options="chipOptions"
			:modelValue="selected === undefined || selected === null ? null : String(selected)"
			:ariaLabel="tr(label) || writeKey"
			:phonePills="content.chipsOnPhone === 'pills'"
			data-testid="cn-workspace-filter-chips"
			@update:modelValue="applySelection" />

		<!-- Toggle style (screens-page-controls): a switch that writes
		     `onValue` / `offValue` (true / false) to the key; a checkbox with
		     `control: "checkbox"`. -->
		<NcCheckboxRadioSwitch
			v-else-if="style === 'toggle'"
			class="cn-workspace-filter-widget__toggle"
			:class="{ 'cn-workspace-filter-widget__toggle--checkbox': toggleAsCheckbox }"
			:type="toggleAsCheckbox ? 'checkbox' : 'switch'"
			:modelValue="toggleOn"
			data-testid="cn-workspace-filter-toggle"
			@update:modelValue="onToggle">
			{{ tr(label) }}
		</NcCheckboxRadioSwitch>

		<!-- Select style -->
		<NcSelect
			v-else-if="style === 'select'"
			:modelValue="isMultiple ? selectedOptions : selectedOption"
			:options="selectOptions"
			:multiple="isMultiple"
			:clearable="isMultiple"
			:inputLabel="content.inline || content.inFiltersMenu ? '' : (tr(label) || writeKey)"
			:labelOutside="content.inline === true || content.inFiltersMenu === true"
			:ariaLabelCombobox="tr(label) || writeKey"
			:appendToBody="content.inFiltersMenu !== true"
			label="label"
			data-testid="cn-workspace-filter-select"
			@update:modelValue="onSelect" />

		<!-- Radio-list style (default) -->
		<ul v-else-if="!isBar && style !== 'input'"
			class="cn-workspace-filter-widget__list"
			role="radiogroup"
			:aria-label="tr(label) || writeKey">
			<li
				v-for="option in selectOptions"
				:key="String(option.value)"
				class="cn-workspace-filter-widget__item">
				<NcCheckboxRadioSwitch
					type="radio"
					:name="radioGroupName"
					:modelValue="isActive(option) ? String(option.value) : ''"
					:value="String(option.value)"
					:data-testid="`cn-workspace-filter-option-${option.value}`"
					@update:modelValue="onRadioPick(option)">
					<span class="cn-workspace-filter-widget__option-label">{{ option.label }}</span>
					<span
						v-if="showCounts && option.count !== undefined && option.count !== null"
						class="cn-workspace-filter-widget__count">{{ option.count }}</span>
				</NcCheckboxRadioSwitch>
			</li>
		</ul>

		<button
			v-if="startLink && startLink.value !== undefined"
			type="button"
			class="cn-workspace-filter-widget__link cn-workspace-filter-widget__link--pick"
			data-testid="cn-workspace-filter-link"
			@click="applySelection(startLink.value)">
			{{ startLink.label }}
		</button>
		<component
			:is="startLink.to ? 'router-link' : 'a'"
			v-else-if="startLink"
			:to="startLink.to || undefined"
			:href="startLink.href || undefined"
			class="cn-workspace-filter-widget__link"
			data-testid="cn-workspace-filter-link">
			{{ startLink.label }}
		</component>
	</div>
</template>

<script>
import { emit, subscribe, unsubscribe } from '@nextcloud/event-bus'
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcCheckboxRadioSwitch, NcPopover, NcSelect } from '@nextcloud/vue'
import AccountSearch from 'vue-material-design-icons/AccountSearch.vue'
import CnResourceSelect from '../CnResourceSelect/CnResourceSelect.vue'
import CnSegmentedControl from '../CnSegmentedControl/CnSegmentedControl.vue'
import { fetchEndpointSource } from '../../composables/useEndpointSource.js'
import { getAggregation } from '../../utils/batchedAggregation.js'
import { sharedListTotal } from '../../utils/batchedListCount.js'
import { quarterKey } from '../../utils/periodOptions.js'
import { resolveFilterTokens } from '../../utils/resolveFilterTokens.js'

/**
 * CnWorkspaceFilterWidget — a dashboard choice-list that writes the selected
 * value into the page workspace context so sibling widgets refetch (#91
 * Wave 3, the `workspace-filter` widget).
 *
 * Options come from ONE of three sources (checked in order):
 *  1. static `options[]` — each `{ value, label, count? }`.
 *  2. an OpenRegister `source` — `{ register, schema, groupBy, filter? }`,
 *     fetched from OR's `/grouped` facet so each distinct value becomes an
 *     option with its object `count`.
 *  3. an `endpointSource` — `{ url, params?, responsePath? }` returning an
 *     array of `{ value, label, count? }` (or `{ id, name }` / bare strings,
 *     normalised).
 *
 * The chosen value is written to the workspace context key named by `writes`
 * (`"@workspace.<key>"` or a bare `"<key>"`). CnDashboardPage provides
 * `cnWorkspaceContext`; every sibling widget whose declarative source
 * interpolates `@workspace.<key>` re-resolves its tokens and refetches when
 * the selection changes — the pipelinq WerkplekQueueFilter contract.
 *
 * An optional leading "All" option (`allLabel`) clears the key (writes the
 * empty string), so an optional `@workspace.<key>?` token drops and siblings
 * show the unfiltered set.
 *
 * ```js
 * content: {
 *   label: 'Queue',
 *   writes: '@workspace.queue',
 *   style: 'radio',                 // 'radio' (default) | 'select' | 'chips'
 *   allLabel: 'All',
 *   showCounts: true,
 *   source: { register: 'pipelinq', schema: 'werkitem', groupBy: 'queue' },
 * }
 * ```
 */
/**
 * The workspace key a `writes` value names (`@workspace.priority` → `priority`).
 *
 * @param {string} writes The `writes` value.
 * @return {string}
 */
function keyOf(writes) {
	return String(writes || '').replace(/^@(workspace|page)\./, '')
}

/**
 * The values of a comma-joined multiple selection.
 *
 * @param {unknown} value The stored value.
 * @return {string[]}
 */
function splitValues(value) {
	if (value === undefined || value === null || value === '') {
		return []
	}
	return String(value).split(',').map((part) => part.trim()).filter((part) => part !== '')
}

/**
 * Whether a bar control goes into the bar's Filters popover (`filtersMenu`):
 * a filter (`filter: true` with a `writes` key) that is a select or a picker.
 * Lens chips and switches stay in the row, as board PqMyWork draws them.
 *
 * @param {object} control A bar control.
 * @return {boolean}
 */
function inFiltersMenu(control) {
	return control.filter === true && Boolean(control.writes) && control.style !== 'chips' && control.style !== 'toggle'
}

export default {
	name: 'CnWorkspaceFilterWidget',

	components: { AccountSearch, CnResourceSelect, CnSegmentedControl, NcButton, NcPopover, NcSelect, NcCheckboxRadioSwitch },

	inject: {
		/**
		 * Page-level workspace context. CnDashboardPage provides a `ref({})`;
		 * Vue 2.7's Options-API inject AUTO-UNWRAPS it, so this is the plain
		 * reactive bag (the raw-ref `{ value }` shape is also handled on write).
		 * Null on pages without one (the widget then just emits `@change`).
		 */
		cnWorkspaceContext: { default: null },
		/** Host translate function, for the start card's texts. */
		cnTranslate: { default: () => (key) => key },
	},

	props: {
		/**
		 * Persisted configuration blob.
		 *
		 * Start card keys (abstract-start-card): `layout: "start"` draws
		 * `title` and `description` beside the control, and `link`
		 * (`{ label, route? | href? | value? }`) after it; with `value` the link
		 * picks that value (`"@config.example_client?"` names an app setting,
		 * and an unset one draws no link). `objectSource`
		 * (`{ register, schema, labelField?, placeholder?, ariaLabel?, preload? }`)
		 * makes the control an OpenRegister object picker that searches on the
		 * server and writes the picked object's id; without a selection and
		 * without `allLabel` it selects the first object.
		 *
		 * Chips (screens-page-lenses): `style: "chips"` draws the options as one
		 * compact segmented group with a count after each label. An option's
		 * `countFrom` (`{ register, schema, filter? }`, or a list of them that
		 * are added up) counts that list; a static `count` is used otherwise.
		 * `urlKey` keeps the choice in the address (`?<urlKey>=<value>`), and
		 * the address wins over `default` on load. The dashboard page starts its
		 * workspace with that value before any widget mounts; a filter gated by
		 * `visibleWhen` only with `seedDefault: true` (workspaceDefaults).
		 *
		 * Page controls (screens-page-controls): `style: "toggle"` is a switch
		 * that writes `onValue` / `offValue` (true / false); `layout: "bar"`
		 * with `controls` draws several controls side by side in one row, and
		 * `align: "end"` pushes a control to the right edge.
		 *
		 * Input (workspace-filter-input): `style: "input"` draws a labelled text
		 * field and a load button (`submitLabel`). The value is written only
		 * when it is loaded and only when valid: `inputType: "quarter"` reads
		 * `YYYY-Qn` and `"year"` reads `YYYY`, both seeded with the current one;
		 * any other input takes a `pattern` (a regular expression) if given.
		 * `exportTable: { exportId, label? }` adds a button beside the load
		 * button that asks the object table with that `exportId` for its rows
		 * as CSV (DqTermijnen "CSV exporteren").
		 *
		 * @type {{label?: string, submitLabel?: string, exportTable?: {exportId: string, label?: string}, inputType?: string, pattern?: string, controls?: Array<object>, onValue?: unknown, offValue?: unknown, align?: string, urlKey?: string, writes?: string, style?: string, allLabel?: string, multiple?: boolean, filter?: boolean, clear?: {label?: string, countLabel?: string}, showCounts?: boolean, options?: Array, source?: object, endpointSource?: object, objectSource?: object, default?: (string|number), seedDefault?: boolean, layout?: string, title?: string, description?: string, link?: object}}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},
	},

	emits: ['change'],

	data() {
		return {
			/** Whether the bar's Filters popover is open (`filtersMenu`). */
			filtersMenuOpen: false,
			/** The input's text before it is loaded (`style: "input"`). */
			draft: '',
			/** Why the input's text was refused, or ''. */
			inputError: '',
			/** Fetched options (from source / endpointSource); static options use content.options directly. */
			fetchedOptions: null,
			/** True while options are being fetched. */
			loading: false,
			/** The currently-selected value (mirrors the workspace key). */
			selected: undefined,
			/** Counted totals of the options that ask (`countFrom`), by option position. */
			optionCounts: {},
		}
	},

	computed: {
		/** Section label. */
		label() {
			return this.content.label || ''
		},

		/** Whether the widget draws the start card. */
		isStart() {
			return this.content.layout === 'start'
		},

		/** The start card's title, translated. */
		title() {
			return this.tr(this.content.title || '')
		},

		/** The start card's guidance line, translated. */
		description() {
			return this.tr(this.content.description || '')
		},

		/**
		 * The link after the control, or null.
		 *
		 * @return {{label: string, to?: object, href?: string}|null}
		 */
		startLink() {
			const link = this.content.link
			if (!link || typeof link !== 'object' || !link.label) {
				return null
			}
			// `value`: the link picks that value, as if chosen in the control
			// (an example client, often from an app setting); none, no link.
			if ('value' in link) {
				const value = link.value
				return (typeof value === 'string' && value !== '' && !value.startsWith('@')) || typeof value === 'number'
					? { label: this.tr(link.label), value }
					: null
			}
			if (link.route && typeof link.route === 'object' && link.route.name) {
				return { label: this.tr(link.label), to: link.route }
			}
			if (typeof link.href === 'string' && link.href !== '') {
				return { label: this.tr(link.label), href: link.href }
			}
			return null
		},

		/**
		 * The object picker declaration, or null.
		 *
		 * @return {{register: string, schema: string, labelField?: string}|null}
		 */
		objectSource() {
			const src = this.content.objectSource
			return src && typeof src === 'object' && src.register && src.schema ? src : null
		},

		/**
		 * Whether a toggle draws as a checkbox (`control: "checkbox"`) instead of a switch.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/workspace-filter/spec.md#requirement-a-toggle-can-draw-as-a-checkbox
		 */
		toggleAsCheckbox() {
			return this.content.control === 'checkbox'
		},

		/** Choice style: 'chips', 'select' or 'radio' (default). */
		style() {
			return ['select', 'chips', 'toggle', 'input'].includes(this.content.style) ? this.content.style : 'radio'
		},

		/**
		 * The chips: each option with its label translated and its count,
		 * the static one or the counted one.
		 *
		 * @return {Array<{value: string, label: string, count?: number}>}
		 * @spec openspec/specs/page-lenses/spec.md#requirement-a-workspace-filter-can-draw-chips-with-counts
		 */
		chipOptions() {
			return this.displayOptions.map((option, index) => {
				const counted = this.optionCounts[index]
				const count = counted !== undefined && counted !== null ? counted : option.count
				const chip = { value: String(option.value), label: this.tr(option.label) }
				if (this.showCounts && Number.isFinite(count)) {
					chip.count = count
				}
				return chip
			})
		},

		/**
		 * Whether the widget is a bar of controls (`layout: "bar"`).
		 *
		 * @return {boolean}
		 * @spec openspec/specs/page-controls/spec.md#requirement-a-bar-holds-the-pages-controls-in-one-row
		 */
		isBar() {
			return this.content.layout === 'bar' && Array.isArray(this.content.controls)
		},

		/**
		 * The bar's controls, each an inline workspace filter of its own.
		 *
		 * @return {Array<object>}
		 */
		barControls() {
			return this.content.controls
				.filter((control) => control && typeof control === 'object')
				.map((control) => ({ ...control, inline: true }))
		},

		/**
		 * Whether the bar puts its filter controls (`filter: true`) behind one
		 * "Filters (N)" button with a popover (`filtersMenu: true`).
		 *
		 * @return {boolean}
		 */
		filtersMenu() {
			return this.isBar && this.content.filtersMenu === true
		},

		/**
		 * The controls drawn in the bar's row: all of them, or, with
		 * `filtersMenu`, those that do not go into the Filters popover.
		 *
		 * @return {Array<object>}
		 */
		barRowControls() {
			if (!this.filtersMenu) {
				return this.barControls
			}
			return this.barControls.filter((control) => !inFiltersMenu(control))
		},

		/**
		 * The filter controls drawn in the Filters popover, label above the
		 * control: selects and pickers; lens chips and switches stay in the row.
		 * Their option lists open inside the popover (`inFiltersMenu`), so
		 * picking an option is not a click outside it and leaves it open.
		 *
		 * @return {Array<object>}
		 */
		barMenuControls() {
			if (!this.filtersMenu) {
				return []
			}
			return this.barControls
				.filter(inFiltersMenu)
				.map((control) => ({ ...control, inline: false, align: undefined, inFiltersMenu: true }))
		},

		/** @return {string} "Filters", or "Filters (N)" while N filters are set. */
		filtersMenuLabel() {
			return this.activeFilterCount > 0 ? this.activeFilterText : this.filtersTitle
		},

		/** @return {string} The Filters popover's title (the bar's `filtersLabel`). */
		filtersTitle() {
			return this.tr(this.content.filtersLabel || '') || t('nextcloud-vue', 'Filters')
		},

		/**
		 * The bar's `clear` declaration (`{ label?, countLabel? }`), or null.
		 *
		 * @return {object|null}
		 * @spec openspec/changes/archive/2026-12-05-workspace-filter-multi-and-clear/tasks.md#task-2
		 */
		barClear() {
			const clear = this.content.clear
			return clear && typeof clear === 'object' ? clear : null
		},

		/**
		 * How many filters the bar's `filter: true` controls hold: each value of
		 * a multiple select counts, a single value counts once, and a control
		 * on its default (or empty) counts none.
		 *
		 * @return {number}
		 * @spec openspec/changes/archive/2026-12-05-workspace-filter-multi-and-clear/tasks.md#task-2
		 */
		activeFilterCount() {
			const bag = this.readWorkspaceBag()
			return this.filterControls().reduce((total, control) => {
				const value = bag[keyOf(control.writes)]
				if (value === undefined || value === null || value === '') {
					return total
				}
				if (control.default !== undefined && String(value) === String(control.default)) {
					return total
				}
				return total + (control.multiple === true ? splitValues(value).length : 1)
			}, 0)
		},

		/** @return {string} "Filters (N)", or the bar's own `countLabel` with `{count}`. */
		activeFilterText() {
			const own = this.barClear?.countLabel
			if (own) {
				return this.tr(own).replace('{count}', String(this.activeFilterCount))
			}
			return t('nextcloud-vue', 'Filters ({count})', { count: this.activeFilterCount })
		},

		/** @return {string} The clear button's label. */
		clearFiltersLabel() {
			return this.tr(this.barClear?.label || '') || t('nextcloud-vue', 'Clear filters')
		},

		/**
		 * Whether a select takes several values (`multiple: true`), written
		 * to the workspace comma-joined.
		 *
		 * @return {boolean}
		 * @spec openspec/changes/archive/2026-12-05-workspace-filter-multi-and-clear/tasks.md#task-1
		 */
		isMultiple() {
			return this.content.multiple === true && this.style === 'select'
		},

		/** @return {Array<object>} The selected option objects of a multiple select. */
		selectedOptions() {
			const values = splitValues(this.selected)
			return this.selectOptions.filter((option) => values.includes(String(option.value)))
		},

		/** @return {unknown} The value a switch writes when on. */
		onValue() {
			return this.content.onValue !== undefined ? this.content.onValue : true
		},

		/** @return {unknown} The value a switch writes when off. */
		offValue() {
			return this.content.offValue !== undefined ? this.content.offValue : false
		},

		/** @return {boolean} Whether the switch is on. */
		toggleOn() {
			return this.selected !== undefined && String(this.selected) === String(this.onValue)
		},

		/**
		 * The address key that carries the choice (`urlKey`), or ''.
		 *
		 * @return {string}
		 */
		urlKey() {
			return typeof this.content.urlKey === 'string' ? this.content.urlKey : ''
		},

		/** Whether to render per-option counts. */
		showCounts() {
			return this.content.showCounts !== false
		},

		/**
		 * What an input reads: `quarter`, `year` or `text`.
		 *
		 * @return {string}
		 * @spec openspec/specs/workspace-filter-input/spec.md#requirement-a-workspace-filter-can-be-an-input-loaded-by-a-button
		 */
		inputType() {
			return ['quarter', 'year'].includes(this.content.inputType) ? this.content.inputType : 'text'
		},

		/**
		 * The form an input's text must have, or null for any.
		 *
		 * @return {RegExp|null}
		 */
		inputPattern() {
			if (this.inputType === 'quarter') {
				return /^\d{4}-Q[1-4]$/
			}
			if (this.inputType === 'year') {
				return /^\d{4}$/
			}
			try {
				return this.content.pattern ? new RegExp(this.content.pattern) : null
			} catch {
				return null
			}
		},

		/** The input's id, unique per key. */
		inputId() {
			return `cn-wsf-input-${this.writeKey || 'value'}`
		},

		/** The load button's label when the content names none. */
		loadLabel() {
			return t('nextcloud-vue', 'Load')
		},

		/** @return {string} The library label of the table export button. */
		exportLabel() {
			return t('nextcloud-vue', 'Export CSV')
		},

		/** @return {string} The `exportId` of the table the input exports, or ''. */
		exportTableId() {
			const target = this.content && this.content.exportTable
			return target && typeof target.exportId === 'string' ? target.exportId : ''
		},

		/** The bare workspace key the selection writes (strips a `@workspace.` / `@page.` prefix). */
		writeKey() {
			const w = this.content.writes || ''
			return String(w).replace(/^@(workspace|page)\./, '')
		},

		/** A stable radiogroup name so the radios are mutually exclusive. */
		radioGroupName() {
			return `cn-wsf-${this.writeKey || 'filter'}`
		},

		/** The option list actually rendered — the optional "All" entry prepended. */
		displayOptions() {
			const base = this.normalisedOptions
			if (this.content.allLabel) {
				return [{ value: '', label: this.content.allLabel }, ...base]
			}
			return base
		},

		/** Normalised `{ value, label, count? }` options from whichever source is configured. */
		normalisedOptions() {
			const raw = this.fetchedOptions !== null
				? this.fetchedOptions
				: (Array.isArray(this.content.options) ? this.content.options : [])
			return raw.map((o) => this.normaliseOption(o)).filter((o) => o.value !== undefined && o.value !== null)
		},

		/**
		 * The options a select or the radio list draws, each label run through
		 * the host's translate (the chips did already; the bar's sort select
		 * showed its English keys beside a translated switch).
		 *
		 * @return {Array<{value: unknown, label: string, count?: number}>}
		 * @spec openspec/specs/workspace-filter/spec.md#requirement-every-workspace-filter-style-translates-its-texts
		 */
		selectOptions() {
			return this.displayOptions.map((option) => ({ ...option, label: this.tr(option.label) }))
		},

		/** The selected option object (for NcSelect). */
		selectedOption() {
			return this.selectOptions.find((o) => String(o.value) === String(this.selected)) || null
		},

		/**
		 * The reactive workspace value for this key — watched so an external
		 * write (another widget) syncs the local selection.
		 *
		 * @return {unknown}
		 */
		workspaceValue() {
			return this.readWorkspace()
		},

		loadingLabel() {
			return t('nextcloud-vue', 'Loading…')
		},
	},

	watch: {
		/** Re-fetch options when a dynamic source changes. */
		content: {
			deep: true,
			handler() {
				this.loadOptions()
			},
		},

		/**
		 * Track external workspace changes (another widget writing the same key).
		 *
		 * @param {unknown} val The new workspace value for this key.
		 */
		workspaceValue(val) {
			if (val !== undefined) {
				this.selected = val
			}
		},
	},

	created() {
		// Seed the selection: existing workspace value → content.default → the
		// "All" clear option (empty) when present, else the first option once
		// loaded (handled in loadOptions).
		const fromAddress = this.readAddress()
		const existing = this.readWorkspace()
		if (this.style === 'input') {
			const seed = existing !== undefined && existing !== null && existing !== '' ? String(existing) : this.inputDefault()
			this.draft = seed
			this.selected = seed
			if (seed !== '' && seed !== existing) {
				this.writeWorkspace(seed)
			}
			return
		}
		if (fromAddress !== undefined) {
			this.selected = fromAddress
			// The page may have seeded this value already (workspaceDefaults):
			// writing it again would hand every reader a new bag for nothing.
			if (existing === undefined || String(existing) !== String(fromAddress)) {
				this.writeWorkspace(fromAddress)
			}
		} else if (existing !== undefined) {
			this.selected = existing
		} else if (this.content.default !== undefined) {
			this.selected = this.content.default
			this.writeWorkspace(this.content.default)
		} else if (this.style === 'toggle') {
			// A switch starts off, and says so, so a condition on its key holds.
			this.selected = this.offValue
			this.writeWorkspace(this.offValue)
		}
		this.loadOptions()
	},

	mounted() {
		this.onPageRefresh = () => this.loadCounts()
		subscribe('cn:page:refresh', this.onPageRefresh)
		this.loadCounts()
	},

	beforeUnmount() {
		unsubscribe('cn:page:refresh', this.onPageRefresh)
	},

	methods: {
		/**
		 * The choice named in the address (`?<urlKey>=…`), when it is one of
		 * the options; undefined otherwise.
		 *
		 * @return {string|undefined}
		 * @spec openspec/specs/page-lenses/spec.md#requirement-the-choice-is-in-the-address
		 */
		readAddress() {
			if (!this.urlKey || !this.$route || !this.$route.query) {
				return undefined
			}
			const raw = this.$route.query[this.urlKey]
			if (this.style === 'toggle') {
				if (raw === undefined) {
					return undefined
				}
				return [this.onValue, this.offValue].find((value) => String(value) === String(raw))
			}
			const isKnown = (value) => this.displayOptions.some((option) => String(option.value) === String(value))
			if (this.isMultiple) {
				const values = splitValues(raw).filter(isKnown)
				return values.length > 0 ? values.join(',') : undefined
			}
			return isKnown(raw) ? String(raw) : undefined
		},

		/**
		 * Write the choice to the address, replacing the history entry and
		 * keeping the other query keys.
		 *
		 * @param {unknown} value The chosen value.
		 * @return {void}
		 * @spec openspec/specs/page-lenses/spec.md#requirement-the-choice-is-in-the-address
		 */
		writeAddress(value) {
			if (!this.urlKey || !this.$router || !this.$route) {
				return
			}
			const query = this.$route.query || {}
			if (String(query[this.urlKey]) === String(value)) {
				return
			}
			const result = this.$router.replace({ query: { ...query, [this.urlKey]: String(value) } })
			if (result && typeof result.catch === 'function') {
				result.catch(() => {})
			}
		},

		/**
		 * Count the lists behind the options that ask (`countFrom`: a list
		 * `{ register, schema, filter? }`, or several that are added up). The
		 * counts of one task, every option and every filter instance on the
		 * page, go out as one `POST /api/objects/counts`, identical ones once
		 * (`sharedListTotal`); a count the batch cannot answer is its own list
		 * request; an option whose count failed shows none.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/page-lenses/spec.md#requirement-a-workspace-filter-can-draw-chips-with-counts
		 * @spec openspec/changes/archive/2026-12-05-list-counts-in-one-request/specs/index-page/spec.md#requirement-list-counts-go-out-as-one-request
		 */
		async loadCounts() {
			const options = this.displayOptions
			const seq = (this.countSeq = (this.countSeq || 0) + 1)
			const ctx = { workspace: this.readWorkspaceBag() }
			await Promise.all(options.map(async (option, index) => {
				const raw = (Array.isArray(this.content.options) ? this.content.options : [])
					.find((candidate) => candidate && typeof candidate === 'object' && String(candidate.value ?? candidate.id) === String(option.value))
				const from = raw ? raw.countFrom : null
				const lists = (Array.isArray(from) ? from : [from]).filter((list) => list && typeof list === 'object' && list.register && list.schema)
				if (lists.length === 0) {
					return
				}
				let total
				try {
					const parts = await Promise.all(lists.map((list) => sharedListTotal(list.register, list.schema, list.filter || {}, ctx)))
					if (parts.some((part) => part === null)) {
						throw new Error('no total')
					}
					total = parts.reduce((sum, part) => sum + part, 0)
				} catch {
					total = null
				}
				if (seq === this.countSeq) {
					this.optionCounts = { ...this.optionCounts, [index]: total }
				}
			}))
		},

		/**
		 * Normalise a raw option into `{ value, label, count? }`. Accepts
		 * `{ value, label, count }`, `{ id, name }`, `{ key, count }` (OR
		 * facet), or a bare string/number.
		 *
		 * @param {unknown} o The raw option.
		 * @return {{value: unknown, label: string, count?: number}}
		 */
		normaliseOption(o) {
			if (o === null || o === undefined) {
				return { value: undefined, label: '' }
			}
			if (typeof o !== 'object') {
				return { value: o, label: String(o) }
			}
			const value = o.value !== undefined ? o.value : (o.id !== undefined ? o.id : o.key)
			const label = o.label !== undefined ? o.label : (o.name !== undefined ? o.name : String(value))
			const out = { value, label: String(label) }
			if (o.count !== undefined) {
				out.count = o.count
			}
			return out
		},

		/**
		 * Load options for the active source (static content.options need no
		 * fetch). Seeds the first option as the selection when nothing is set
		 * and no "All" clear option exists.
		 *
		 * @return {Promise<void>}
		 */
		async loadOptions() {
			if (this.objectSource) {
				await this.seedFirstObject()
				return
			}
			if (this.content.endpointSource && this.content.endpointSource.url) {
				await this.loadFromEndpoint()
			} else if (this.content.source && this.content.source.schema) {
				await this.loadFromOrSource()
			} else {
				this.fetchedOptions = null
			}
			// Default selection: when nothing is selected and there's no "All"
			// clear affordance, adopt the first option so siblings have a value.
			if ((this.selected === undefined || this.selected === '') && !this.content.allLabel && !this.isMultiple) {
				const first = this.normalisedOptions[0]
				if (first && this.readWorkspace() === undefined && this.content.default === undefined) {
					this.selected = first.value
					this.writeWorkspace(first.value)
				}
			}
		},

		/**
		 * Translate a manifest string through the host app.
		 *
		 * @param {string} text The text.
		 * @return {string}
		 */
		tr(text) {
			if (typeof text !== 'string' || text === '') {
				return ''
			}
			return typeof this.cnTranslate === 'function' ? this.cnTranslate(text) : text
		},

		/**
		 * The object picker's default: with nothing selected, no `default` and
		 * no `allLabel`, select the first object the source lists, so the page
		 * always has one in focus. Fail-safe: a failed read selects nothing.
		 *
		 * @return {Promise<void>}
		 */
		async seedFirstObject() {
			if ((this.selected !== undefined && this.selected !== '') || this.content.allLabel || this.content.default !== undefined) {
				return
			}
			const src = this.objectSource
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([
					import('@nextcloud/axios'),
					import('@nextcloud/router'),
				])
				const url = generateUrl('/apps/openregister/api/objects/{register}/{schema}', { register: src.register, schema: src.schema })
				const res = await axios.get(url, { params: { _limit: 1 } })
				const data = res && res.data
				const rows = Array.isArray(data) ? data : ((data && data.results) || [])
				const first = rows[0]
				const id = first && (first.id || (first['@self'] && first['@self'].id))
				if (id && (this.selected === undefined || this.selected === '') && this.readWorkspace() === undefined) {
					this.selected = String(id)
					this.writeWorkspace(String(id))
				}
			} catch {
				// Nothing selected: the siblings wait for a pick.
			}
		},

		/**
		 * Fetch options from an `endpointSource` (array of options at
		 * responsePath). Fail-safe: a failed fetch leaves an empty list.
		 *
		 * @return {Promise<void>}
		 */
		async loadFromEndpoint() {
			this.loading = true
			try {
				const payload = await fetchEndpointSource(this.content.endpointSource, {
					workspace: this.readWorkspaceBag(),
				})
				this.fetchedOptions = Array.isArray(payload) ? payload : []
			} catch {
				this.fetchedOptions = []
			} finally {
				this.loading = false
			}
		},

		/**
		 * Fetch options from an OpenRegister `/grouped` facet — each distinct
		 * `groupBy` value becomes an option with its object count. Fail-safe.
		 *
		 * @return {Promise<void>}
		 */
		async loadFromOrSource() {
			const src = this.content.source
			this.loading = true
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([
					import('@nextcloud/axios'),
					import('@nextcloud/router'),
				])
				const url = generateUrl(
					'/apps/openregister/api/objects/aggregations/{register}/{schema}/grouped',
					{ register: src.register, schema: src.schema },
				)
				const params = { groupBy: src.groupBy, metric: 'count' }
				const filter = resolveFilterTokens(src.filter || {}, { workspace: this.readWorkspaceBag() })
				for (const [k, v] of Object.entries(filter)) {
					if (v !== '' && v !== null && v !== undefined) {
						params[`filter[${k}]`] = v
					}
				}
				const res = await getAggregation(axios, url, { kind: 'grouped', register: src.register, schema: src.schema }, params)
				const groups = (res && res.data && res.data.groups) || []
				this.fetchedOptions = groups
					.filter((g) => g.key !== null && g.key !== undefined && g.key !== '')
					.map((g) => ({ value: g.key, label: String(g.key), count: Number(g.value) || 0 }))
			} catch {
				this.fetchedOptions = []
			} finally {
				this.loading = false
			}
		},

		/**
		 * Whether an option is the active selection.
		 *
		 * @param {object} option The option.
		 * @return {boolean}
		 */
		isActive(option) {
			return String(option.value) === String(this.selected ?? '')
		},

		/**
		 * Radio-list pick handler.
		 *
		 * @param {object} option The picked option.
		 * @return {void}
		 */
		onRadioPick(option) {
			this.applySelection(option.value)
		},

		/**
		 * Switch handler: write `onValue` or `offValue`.
		 *
		 * @param {boolean} on Whether the switch is on.
		 * @return {void}
		 * @spec openspec/specs/page-controls/spec.md#requirement-a-toggle-and-a-select-are-page-controls
		 */
		onToggle(on) {
			this.applySelection(on ? this.onValue : this.offValue)
		},

		/**
		 * NcSelect input handler.
		 *
		 * @param {object|null} option The picked option object.
		 * @return {void}
		 */
		onSelect(option) {
			if (Array.isArray(option)) {
				this.applySelection(option.map((picked) => picked.value).join(','))
				return
			}
			this.applySelection(option ? option.value : '')
		},

		/**
		 * The bar's filter controls (`filter: true` with a `writes` key).
		 *
		 * @return {Array<object>}
		 * @spec openspec/changes/archive/2026-12-05-workspace-filter-multi-and-clear/tasks.md#task-2
		 */
		filterControls() {
			if (!this.isBar) {
				return []
			}
			return this.content.controls.filter((control) => control && control.filter === true && control.writes)
		},

		/**
		 * Set every filter control of the bar back to its default (or empty),
		 * in the workspace and in the address.
		 *
		 * @return {void}
		 * @spec openspec/changes/archive/2026-12-05-workspace-filter-multi-and-clear/tasks.md#task-2
		 */
		clearFilters() {
			const controls = this.filterControls()
			const query = { ...((this.$route && this.$route.query) || {}) }
			let addressChanged = false
			for (const control of controls) {
				const value = control.default !== undefined ? control.default : ''
				this.writeWorkspaceKey(keyOf(control.writes), value)
				if (typeof control.urlKey === 'string' && control.urlKey !== '' && query[control.urlKey] !== undefined) {
					if (control.default !== undefined) {
						query[control.urlKey] = String(control.default)
					} else {
						delete query[control.urlKey]
					}
					addressChanged = true
				}
				this.$emit('change', { key: keyOf(control.writes), value })
			}
			if (addressChanged && this.$router) {
				const result = this.$router.replace({ query })
				if (result && typeof result.catch === 'function') {
					result.catch(() => {})
				}
			}
		},

		/**
		 * Apply a new selection: mirror it locally, write it into the workspace
		 * context (so sibling widgets refetch), and emit `@change`.
		 *
		 * @param {unknown} value The new value.
		 * @return {void}
		 */
		/**
		 * The value an input starts with: `content.default`, else the current
		 * quarter or year for those types, else empty. For a quarter or year
		 * input, `default: "previous"` is the last complete one (DqTermijnen
		 * opens on the last complete quarter).
		 *
		 * @return {string}
		 */
		inputDefault() {
			const today = new Date()
			if (this.content.default === 'previous' && this.inputType === 'quarter') {
				return quarterKey(new Date(today.getFullYear(), today.getMonth() - 3, 1))
			}
			if (this.content.default === 'previous' && this.inputType === 'year') {
				return String(today.getFullYear() - 1)
			}
			if (this.content.default !== undefined && this.content.default !== null) {
				return String(this.content.default)
			}
			if (this.inputType === 'quarter') {
				return quarterKey(today)
			}
			return this.inputType === 'year' ? String(today.getFullYear()) : ''
		},

		/**
		 * Ask the table named by `exportTable.exportId` for its rows as CSV.
		 *
		 * @return {void}
		 * @spec openspec/specs/workspace-filter-export-table/spec.md#requirement-a-workspace-filter-input-can-export-the-table-it-loads
		 */
		exportTable() {
			emit('cn:widget:export', { exportId: this.exportTableId })
		},

		/**
		 * Load the input's text into the workspace, or say why it is refused.
		 *
		 * @return {void}
		 * @spec openspec/specs/workspace-filter-input/spec.md#requirement-a-workspace-filter-can-be-an-input-loaded-by-a-button
		 */
		submitInput() {
			const value = String(this.draft || '').trim()
			const pattern = this.inputPattern
			if (value === '' || (pattern && !pattern.test(value))) {
				this.inputError = this.inputType === 'quarter'
					? t('nextcloud-vue', 'Enter a quarter as YYYY-Qn, for example 2026-Q3.')
					: (this.inputType === 'year' ? t('nextcloud-vue', 'Enter a year as four digits, for example 2026.') : t('nextcloud-vue', 'This value has the wrong form.'))
				return
			}
			this.inputError = ''
			this.applySelection(value)
		},

		applySelection(value) {
			this.selected = value
			this.writeWorkspace(value)
			this.writeAddress(value)
			/**
			 * @event change Emitted when the selection changes. Payload: `{ key, value }`.
			 */
			this.$emit('change', { key: this.writeKey, value })
		},

		/**
		 * The unwrapped workspace bag (or `{}`).
		 *
		 * @return {object}
		 */
		readWorkspaceBag() {
			const holder = this.cnWorkspaceContext
			if (!holder || typeof holder !== 'object') {
				return {}
			}
			return ('value' in holder) ? (holder.value || {}) : holder
		},

		/**
		 * Read the current workspace value for this widget's key (undefined
		 * when unset).
		 *
		 * @return {unknown}
		 */
		readWorkspace() {
			if (!this.writeKey) {
				return undefined
			}
			const bag = this.readWorkspaceBag()
			return bag[this.writeKey]
		},

		/**
		 * Write a value into the reactive workspace bag under this widget's key
		 * (the CnInteractionFormWidget write pattern — replace-in-place for the
		 * unwrapped bag, `.value` for the raw-ref shape).
		 *
		 * @param {unknown} value The value to write.
		 * @return {void}
		 */
		writeWorkspace(value) {
			this.writeWorkspaceKey(this.writeKey, value)
		},

		/**
		 * Write a value into the workspace bag under any key.
		 *
		 * @param {string} key The workspace key.
		 * @param {unknown} value The value to write.
		 * @return {void}
		 */
		writeWorkspaceKey(key, value) {
			if (!key) {
				return
			}
			const holder = this.cnWorkspaceContext
			if (!holder || typeof holder !== 'object') {
				return
			}
			if ('value' in holder) {
				holder.value = { ...(holder.value || {}), [key]: value }
				return
			}
			holder[key] = value
		},
	},
}
</script>

<style scoped>
.cn-workspace-filter-widget__form {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-end;
	gap: 12px 16px;
}

.cn-workspace-filter-widget__field {
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.cn-workspace-filter-widget__field-label {
	font-size: 14px;
	font-weight: 600;
	color: var(--color-main-text);
}

.cn-workspace-filter-widget__input {
	box-sizing: border-box;
	min-height: var(--default-clickable-area, 34px);
	margin: 0;
	padding: 0 12px;
	border: 1px solid var(--color-border-maxcontrast);
	border-radius: var(--border-radius-element, 8px);
	background: var(--color-main-background);
	color: var(--color-main-text);
	font: inherit;
}

.cn-workspace-filter-widget__input[aria-invalid='true'] {
	border-color: var(--color-element-error, var(--color-error));
}

.cn-workspace-filter-widget__input-error {
	margin: 0;
	color: var(--color-error-text, var(--color-error));
	font-size: 13px;
}

.cn-workspace-filter-widget {
	display: flex;
	flex-direction: column;
	gap: 8px;
	width: 100%;
}

.cn-workspace-filter-widget__label {
	margin: 0;
	font-weight: 600;
	color: var(--color-main-text);
}

.cn-workspace-filter-widget__status {
	color: var(--color-text-maxcontrast);
	font-size: 0.9em;
}

.cn-workspace-filter-widget__list {
	list-style: none;
	margin: 0;
	padding: 0;
	display: flex;
	flex-direction: column;
	gap: 2px;
}

/* The chips: the compact segmented group, left, in the card the grid draws. */
.cn-workspace-filter-widget--chips {
	flex-direction: row;
	flex-wrap: wrap;
	align-items: center;
}

/* A bar: its controls in one row, an `align: "end"` control pushed right. */
.cn-workspace-filter-widget--bar {
	flex-direction: row;
	flex-wrap: wrap;
	align-items: center;
	gap: 12px 16px;
}

/* An inline control sits in a bar: label left of the control, width to its content. */
.cn-workspace-filter-widget--inline {
	flex-direction: row;
	align-items: center;
	gap: 8px;
	width: auto;
}

.cn-workspace-filter-widget--inline .cn-workspace-filter-widget__label {
	font-weight: 400;
	color: var(--color-text-maxcontrast);
}

.cn-workspace-filter-widget--end {
	margin-inline-start: auto;
}

.cn-workspace-filter-widget--end ~ .cn-workspace-filter-widget--end {
	margin-inline-start: 0;
}

/* The Filters popover: the filter controls stacked, label above each. */
.cn-workspace-filter-widget__menu-panel {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 12px;
	min-width: 260px;
	padding: 16px;
}

.cn-workspace-filter-widget__menu-panel > .cn-workspace-filter-widget {
	align-self: stretch;
}

.cn-workspace-filter-widget__menu-title {
	margin: 0;
	font-size: 1em;
	font-weight: 600;
}

.cn-workspace-filter-widget__clear {
	display: flex;
	align-items: center;
	gap: 8px;
}

.cn-workspace-filter-widget__active-count {
	color: var(--color-text-maxcontrast);
	font-variant-numeric: tabular-nums;
}

.cn-workspace-filter-widget__toggle {
	font-weight: 600;
}

/* The start card: text left, control (and link) right, as PqDashboard's
   "Contact starten". It is the card's whole body, so it carries the card's
   inner spacing (20px 22px). */
.cn-workspace-filter-widget--start {
	flex-direction: row;
	flex-wrap: wrap;
	align-items: center;
	gap: 12px 20px;
	padding: 20px 22px;
	box-sizing: border-box;
}

.cn-workspace-filter-widget__text {
	flex: 1 1 300px;
	min-width: 0;
}

.cn-workspace-filter-widget__title {
	margin: 0 0 2px;
	font-size: 17px;
	font-weight: 700;
	line-height: 1.2;
	color: var(--color-main-text);
}

.cn-workspace-filter-widget__description {
	margin: 0;
	max-width: 420px;
	color: var(--color-text-maxcontrast);
}

.cn-workspace-filter-widget--start .cn-workspace-filter-widget__control,
.cn-workspace-filter-widget--start > .v-select {
	flex: 1 1 360px;
	min-width: 240px;
}

/* The search look: the icon sits over the field's start, the field makes
   room for it, and the chevron goes. */
.cn-workspace-filter-widget__search-icon {
	position: relative;
	/* Above the select's search field, which stacks at 1; clicks go through to it. */
	z-index: 2;
	pointer-events: none;
	flex: none;
	width: 0;
	overflow: visible;
	/* The glyph starts where the span stands, not centred over its 0px. */
	justify-content: flex-start;
	color: var(--color-text-maxcontrast);
	/* The row gap (20px) plus the 12px inset inside the field. */
	transform: translateX(32px);
}

/* The glyph keeps its 20px in the 0px wide span. */
.cn-workspace-filter-widget__search-icon :deep(svg) {
	flex: none;
}

/* The select's search is a text field of its own: its text starts after the glyph. */
.cn-workspace-filter-widget__control--search :deep(.vs__dropdown-toggle),
.cn-workspace-filter-widget__control--search :deep(.input-field__input) {
	padding-inline-start: 36px;
}

.cn-workspace-filter-widget__control--search :deep(.vs__open-indicator-button),
.cn-workspace-filter-widget__control--search :deep(.vs__open-indicator) {
	display: none;
}

.cn-workspace-filter-widget__link {
	font-weight: 600;
	color: var(--color-primary-element);
	text-decoration: underline;
	white-space: nowrap;
}

/* A link that picks a value is a button drawn as the link. */
.cn-workspace-filter-widget__link--pick {
	min-height: 0;
	margin: 0;
	padding: 0;
	border: 0;
	background: none;
	font: inherit;
	font-weight: 600;
	cursor: pointer;
}

.cn-workspace-filter-widget__count {
	margin-inline-start: 6px;
	padding: 0 6px;
	border-radius: 999px;
	background: var(--color-background-hover);
	color: var(--color-text-maxcontrast);
	font-size: 0.85em;
}

/* On a phone the bar's controls take a row each (the chips already wrap), and
   a switch and a select are 44px touch targets. */
@media (max-width: 640px) {
	.cn-workspace-filter-widget--bar > .cn-workspace-filter-widget--inline {
		flex: 1 1 100%;
	}

	.cn-workspace-filter-widget--bar > .cn-workspace-filter-widget--end {
		margin-inline-start: 0;
	}

	.cn-workspace-filter-widget--inline .cn-workspace-filter-widget__toggle {
		min-height: 44px;
	}

	/* The doubled class outranks NcSelect's own `.nc-select.v-select.select`
	   260px minimum, which tied with this rule and, loaded later, won: at
	   320px a select ran 56px past the page edge (WCAG 1.4.10, pipelinq
	   issue 4426).
	   @spec openspec/specs/filter-widget-reflows/spec.md#requirement-the-workspace-filter-widget-fits-a-320px-viewport-req-fwr-001 */
	.cn-workspace-filter-widget--inline :deep(.v-select.v-select) {
		flex: 1 1 auto;
		min-width: 0;
	}

	/* The chips row may be narrower than its pills: the phone pill group
	   scrolls inside it instead of widening the card past the page edge
	   (390px in a 264px card on pipelinq's My work).
	   @spec openspec/specs/filter-widget-reflows/spec.md#requirement-the-workspace-filter-widget-fits-a-320px-viewport-req-fwr-001 */
	.cn-workspace-filter-widget--chips {
		min-width: 0;
		max-width: 100%;
	}

	.cn-workspace-filter-widget--inline :deep(.vs__dropdown-toggle) {
		min-height: 44px;
	}
}
</style>
