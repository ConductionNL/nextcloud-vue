<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-menu-form">
		<!-- Content (board LpMenuWidgetInstellen, nl "Inhoud"). -->
		<!-- The dialog heads this part "Content"; the form adds no second heading. -->
		<section class="cn-menu-form__part" data-testid="cn-menu-form-content">
			<CnTranslatableTextField
				:modelValue="title"
				:label="t('nextcloud-vue', 'Widget title')"
				data-testid="cn-menu-form-title"
				@update:modelValue="updateField('title', $event)" />

			<h5 id="cn-menu-form-items-title" class="cn-menu-form__items-title">
				{{ t('nextcloud-vue', 'Menu items') }}
			</h5>
			<p id="cn-menu-form-items-help" class="cn-menu-form__hint">
				{{ t('nextcloud-vue', 'Up to three levels. Drag a row by its handle, or focus a row and use Alt with an arrow key: up and down to change the order, right to place it under the item above, left to move it up a level. An item without an address is a heading.') }}
			</p>
			<ol
				class="cn-menu-form__rows"
				role="tree"
				aria-labelledby="cn-menu-form-items-title"
				aria-describedby="cn-menu-form-items-help">
				<li
					v-for="row in rows"
					:key="row.item.id"
					class="cn-menu-form__row"
					:class="{ 'cn-menu-form__row--drop': dropKey === row.item.id }"
					role="treeitem"
					:aria-level="row.level"
					:aria-label="rowLabel(row.item) || t('nextcloud-vue', 'Untitled item')"
					:style="{ paddingInlineStart: `${(row.level - 1) * 28}px` }"
					:data-testid="`cn-menu-form-row-${row.item.id}`"
					tabindex="0"
					@keydown="onRowKey($event, row)"
					@dragover.prevent="dropKey = row.item.id"
					@dragleave="dropKey = null"
					@drop.prevent="onDrop(row, $event)">
					<span
						class="cn-menu-form__handle"
						draggable="true"
						:title="t('nextcloud-vue', 'Drag to move, or use Alt and the arrow keys')"
						aria-hidden="true"
						@dragstart="onDragStart(row, $event)">
						<DragVertical :size="18" />
					</span>
					<CnIconBrowser
						v-if="showIcons"
						:value="row.item.icon || null"
						allowUrl
						clearable
						@input="onUpdateItem({ path: row.path, item: { icon: $event || '' } })" />
					<CnTranslatableTextField
						as="input"
						class="cn-menu-form__input"
						:modelValue="row.item.label"
						:label="t('nextcloud-vue', 'Label')"
						:placeholder="t('nextcloud-vue', 'Label')"
						@update:modelValue="onUpdateItem({ path: row.path, item: { label: $event } })" />
					<input
						type="text"
						class="cn-menu-form__input"
						:value="row.item.url"
						:aria-label="t('nextcloud-vue', 'Address')"
						:placeholder="t('nextcloud-vue', 'Address, empty for a heading')"
						@input="onUpdateItem({ path: row.path, item: { url: $event.target.value } })">
					<div class="cn-menu-form__groups">
						<NcSelect
							:modelValue="groupsOf(row.item)"
							:options="groupOptions"
							:multiple="true"
							:ariaLabelCombobox="t('nextcloud-vue', 'Groups')"
							label="label"
							:filterable="false"
							@search="onGroupSearch"
							@update:modelValue="onGroupsChange(row, $event)">
							<template #selected-option-container="selected">
								<span
									v-if="isFirstGroup(row.item, selected?.option)"
									class="cn-menu-form__groups-summary"
									:title="groupsSummary(row.item)">
									{{ groupsSummary(row.item) }}
								</span>
								<span v-else />
							</template>
						</NcSelect>
						<span
							v-if="groupsOf(row.item).length === 0"
							class="cn-menu-form__groups-everyone"
							aria-hidden="true">
							{{ t('nextcloud-vue', 'Everyone') }}
						</span>
					</div>
					<NcActions :ariaLabel="t('nextcloud-vue', 'Item actions')">
						<NcActionButton :disabled="!canMove(row, -1)" @click="applyMove(moveAmongSiblings(items, row.path, -1))">
							{{ t('nextcloud-vue', 'Up') }}
						</NcActionButton>
						<NcActionButton :disabled="!canMove(row, 1)" @click="applyMove(moveAmongSiblings(items, row.path, 1))">
							{{ t('nextcloud-vue', 'Down') }}
						</NcActionButton>
						<NcActionButton :disabled="row.level === 1" @click="applyMove(liftToParent(items, row.path))">
							{{ t('nextcloud-vue', 'Level up') }}
						</NcActionButton>
						<NcActionButton
							:disabled="!limits(row).levelDown"
							:title="limits(row).levelDown ? '' : depthHint"
							@click="applyMove(nestUnderPrevious(items, row.path))">
							{{ t('nextcloud-vue', 'Level down') }}
						</NcActionButton>
						<NcActionButton
							:disabled="!limits(row).addBelow"
							:title="limits(row).addBelow ? '' : depthHint"
							@click="onAddChild({ path: row.path })">
							{{ t('nextcloud-vue', 'Add item below') }}
						</NcActionButton>
						<NcActionCheckbox
							:modelValue="row.item.openInNewTab === true"
							@update:modelValue="onUpdateItem({ path: row.path, item: { openInNewTab: $event } })">
							{{ t('nextcloud-vue', 'Open in new tab') }}
						</NcActionCheckbox>
						<NcActionButton @click="onRemoveItem({ path: row.path })">
							{{ t('nextcloud-vue', 'Remove') }}
						</NcActionButton>
					</NcActions>
				</li>
			</ol>
			<p v-if="depthRefused" class="cn-menu-form__hint" data-testid="cn-menu-form-depth-hint">
				{{ depthHint }}
			</p>
			<button
				type="button"
				class="cn-menu-form__add-top"
				@click="onAddTop">
				+ {{ t('nextcloud-vue', 'Add item') }}
			</button>
			<div class="cn-menu-form__live" aria-live="polite" data-testid="cn-menu-form-announcement">
				{{ announcement }}
			</div>
		</section>

		<!-- Appearance (nl "Opmaak"). -->
		<section class="cn-menu-form__part" data-testid="cn-menu-form-appearance">
			<h4 class="cn-menu-form__part-title">
				{{ t('nextcloud-vue', 'Appearance') }}
			</h4>
			<div class="cn-menu-form__styles" role="radiogroup" :aria-label="t('nextcloud-vue', 'Style')">
				<NcCheckboxRadioSwitch
					v-for="option in styleOptions"
					:key="option.value"
					class="cn-menu-form__style-card"
					type="radio"
					name="cn-menu-form-style"
					:value="option.value"
					:modelValue="style"
					:data-testid="`cn-menu-form-style-${option.value}`"
					@update:modelValue="updateField('style', option.value)">
					<span class="cn-menu-form__style-name">{{ option.label }}</span>
					<span class="cn-menu-form__style-hint">{{ option.hint }}</span>
				</NcCheckboxRadioSwitch>
			</div>
			<NcSelect
				:modelValue="activeItemHighlight"
				:options="highlightOptions"
				:inputLabel="t('nextcloud-vue', 'Mark the active item')"
				:reduce="(option) => option.value"
				label="label"
				:clearable="false"
				@update:modelValue="updateField('activeItemHighlight', $event)" />
			<NcCheckboxRadioSwitch
				type="switch"
				:modelValue="showIcons"
				data-testid="cn-menu-form-show-icons"
				@update:modelValue="updateField('showIcons', $event)">
				{{ t('nextcloud-vue', 'Show icons') }}
			</NcCheckboxRadioSwitch>
			<NcCheckboxRadioSwitch
				v-if="style === 'tree'"
				type="switch"
				:modelValue="expandedByDefault"
				data-testid="cn-menu-form-expanded"
				@update:modelValue="updateField('expandedByDefault', $event)">
				{{ t('nextcloud-vue', 'Show headings open') }}
			</NcCheckboxRadioSwitch>
		</section>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcActionButton, NcActionCheckbox, NcActions, NcCheckboxRadioSwitch, NcSelect } from '@nextcloud/vue'
import DragVertical from 'vue-material-design-icons/DragVertical.vue'
import CnIconBrowser from '../CnIconBrowser/CnIconBrowser.vue'
import CnTranslatableTextField from '../CnTranslatableTextField/CnTranslatableTextField.vue'
import { groupDisplayName, searchNextcloudGroups } from '../../utils/groupAutocomplete.js'
import { asWidgetText, resolveWidgetText } from '../../utils/widgetText.js'
import {
	announce,
	dropAfter,
	flattenRows,
	liftToParent,
	moveAmongSiblings,
	nestUnderPrevious,
	rowLimits,
} from './menuTreeEdit.js'

const VALID_STYLES = ['dropdown', 'megamenu', 'tree']
const VALID_ORIENTATIONS = ['horizontal', 'vertical']
const VALID_HIGHLIGHTS = ['background', 'underline', 'left-bar', 'none']

const DEFAULT_CONTENT = Object.freeze({
	title: 'Menu',
	items: [],
	style: 'tree',
	orientation: 'horizontal',
	showIcons: true,
	expandedByDefault: true,
	activeItemHighlight: 'background',
})

/**
 * A new item id: a uuid, so the editor can move a row without it losing
 * its identity (launchpad menu-widget REQ-MENU-001).
 *
 * @return {string} the id.
 */
export function newMenuItemId() {
	if (typeof globalThis.crypto?.randomUUID === 'function') {
		return globalThis.crypto.randomUUID()
	}
	return 'item-' + Math.random().toString(36).slice(2) + Date.now().toString(36)
}

/**
 * A blank menu item with a fresh id.
 *
 * @return {object} the item.
 */
function blankItem() {
	return { id: newMenuItemId(), label: '', url: '', icon: '', openInNewTab: false, groupVisibility: null, children: [] }
}

/**
 * CnMenuWidgetForm — sub-form for creating or editing a `menu` placement, as
 * the LpMenuWidgetInstellen board draws it (launchpad menu-widget REQ-MENU-009).
 * Content: the title and one ordered list with a row per item at every level
 * (handle, indent, icon, label, address, groups, row menu); rows move by drag
 * or Alt with the arrow keys, each move announced, and a fourth level is
 * refused. Appearance: the style as three cards, the active-item mark, and the
 * Show icons / Show headings open switches. The stored `orientation` is kept
 * but no longer offered. `validate()` mirrors the depth check.
 *
 * @spec openspec/specs/cn-widget-library/spec.md
 */
export default {
	name: 'CnMenuWidgetForm',

	components: {
		CnTranslatableTextField,
		CnIconBrowser,
		DragVertical,
		NcActionButton,
		NcActionCheckbox,
		NcActions,
		NcCheckboxRadioSwitch,
		NcSelect,
	},

	props: {
		/** The placement being edited, or `null` in create mode. */
		editingWidget: {
			type: Object,
			default: null,
		},

		/** Initial content values (registry defaults when not editing). */
		value: {
			type: Object,
			default: () => ({ ...DEFAULT_CONTENT }),
		},
	},

	emits: [
		/**
		 * Emitted on every change with the assembled content payload.
		 *
		 * @type {object}
		 */
		'update:content',
	],

	data() {
		const initial = this.editingWidget?.content || this.value || {}
		return {
			title: asWidgetText(initial.title ?? (this.editingWidget?.customTitle || undefined), DEFAULT_CONTENT.title),
			items: Array.isArray(initial.items) ? this.cloneItems(initial.items) : [],
			style: VALID_STYLES.includes(initial.style) ? initial.style : DEFAULT_CONTENT.style,
			orientation: VALID_ORIENTATIONS.includes(initial.orientation) ? initial.orientation : DEFAULT_CONTENT.orientation,
			showIcons: typeof initial.showIcons === 'boolean' ? initial.showIcons : DEFAULT_CONTENT.showIcons,
			expandedByDefault: typeof initial.expandedByDefault === 'boolean' ? initial.expandedByDefault : DEFAULT_CONTENT.expandedByDefault,
			activeItemHighlight: VALID_HIGHLIGHTS.includes(initial.activeItemHighlight) ? initial.activeItemHighlight : DEFAULT_CONTENT.activeItemHighlight,
			announcement: '',
			depthRefused: false,
			dragFrom: null,
			dropKey: null,
			groupOptions: [],
		}
	},

	computed: {
		/**
		 * The menu-style dropdown options.
		 *
		 * @return {Array<{value: string, label: string}>} the options.
		 */
		styleOptions() {
			return [
				{ value: 'tree', label: t('nextcloud-vue', 'Tree'), hint: t('nextcloud-vue', 'Headings with their items under them, in a column') },
				{ value: 'dropdown', label: t('nextcloud-vue', 'Bar'), hint: t('nextcloud-vue', 'One row; a heading folds out') },
				{ value: 'megamenu', label: t('nextcloud-vue', 'Mega menu'), hint: t('nextcloud-vue', 'One row; a heading opens a panel with everything under it') },
			]
		},

		/**
		 * The editor rows: every item in reading order with its level and path.
		 *
		 * @return {Array<{item: object, level: number, path: number[]}>} the rows.
		 */
		rows() {
			return flattenRows(this.items)
		},

		/**
		 * The hint for a refused fourth level.
		 *
		 * @return {string} the hint.
		 */
		depthHint() {
			return t('nextcloud-vue', 'Three levels is the maximum')
		},

		/**
		 * The active-item-highlight dropdown options.
		 *
		 * @return {Array<{value: string, label: string}>} the options.
		 */
		highlightOptions() {
			return [
				{ value: 'underline', label: t('nextcloud-vue', 'Underline') },
				{ value: 'background', label: t('nextcloud-vue', 'Background') },
				{ value: 'left-bar', label: t('nextcloud-vue', 'Left Bar') },
				{ value: 'none', label: t('nextcloud-vue', 'None') },
			]
		},

		/**
		 * The assembled `content` payload emitted to the parent.
		 *
		 * @return {object} the content blob.
		 */
		assembledContent() {
			return {
				title: this.title,
				items: this.cloneItems(this.items),
				style: this.style,
				orientation: this.orientation,
				showIcons: this.showIcons,
				expandedByDefault: this.expandedByDefault,
				activeItemHighlight: this.activeItemHighlight,
			}
		},
	},

	mounted() {
		// The group names, so a stored group id reads as its name.
		this.onGroupSearch('')
	},

	methods: {
		/**
		 * An item's label as text, in any language it has.
		 *
		 * @param {object} item The menu item.
		 * @return {string}
		 */
		rowLabel(item) {
			return resolveWidgetText(item?.label, '', '')
		},

		/**
		 * Set a field and emit.
		 *
		 * @param {string} field the field name.
		 * @param {unknown} value the new value.
		 * @return {void}
		 */
		updateField(field, value) {
			this[field] = value
			this.emitChange()
		},

		/**
		 * Emit `update:content` with the assembled payload.
		 *
		 * @return {void}
		 */
		emitChange() {
			this.$emit('update:content', this.assembledContent)
		},

		/**
		 * Deep-clone a (possibly nested) items array into a normalised shape.
		 * Every other field of an item (its `groupVisibility`, `openInNewTab`,
		 * a count source...) is kept, so editing never drops what the form
		 * does not show; an item without an `id` gets one.
		 *
		 * @param {object[]} arr the items to clone.
		 * @return {object[]} the cloned items.
		 */
		cloneItems(arr) {
			if (!Array.isArray(arr)) {
				return []
			}
			return arr.map((it) => ({
				...(it && typeof it === 'object' ? it : {}),
				id: typeof it?.id === 'string' && it.id !== '' ? it.id : newMenuItemId(),
				label: asWidgetText(it?.label),
				url: typeof it?.url === 'string' ? it.url : '',
				icon: typeof it?.icon === 'string' ? it.icon : '',
				groupVisibility: Array.isArray(it?.groupVisibility) ? [...it.groupVisibility] : null,
				children: this.cloneItems(it?.children || []),
			}))
		},

		/**
		 * Apply a mutator to the item at a given index path.
		 *
		 * @param {object[]} items the items array to descend.
		 * @param {number[]} path the index path.
		 * @param {(arr: object[], index: number) => void} mutator called with `(arr, index)`.
		 * @return {void}
		 */
		setItemAtPath(items, path, mutator) {
			if (path.length === 0) {
				return
			}
			const head = path[0]
			if (path.length === 1) {
				mutator(items, head)
				return
			}
			if (items[head] && Array.isArray(items[head].children)) {
				this.setItemAtPath(items[head].children, path.slice(1), mutator)
			}
		},

		/**
		 * Handle an `update-item` event from the editor.
		 *
		 * @param {{path: number[], item: object}} payload the editor payload.
		 * @return {void}
		 */
		onUpdateItem({ path, item }) {
			this.setItemAtPath(this.items, path, (arr, idx) => {
				const existing = arr[idx]
				arr.splice(idx, 1, {
					...existing,
					label: item.label !== undefined ? asWidgetText(item.label) : existing.label,
					url: typeof item.url === 'string' ? item.url : existing.url,
					icon: typeof item.icon === 'string' ? item.icon : existing.icon,
					openInNewTab: typeof item.openInNewTab === 'boolean' ? item.openInNewTab : existing.openInNewTab,
					groupVisibility: item.groupVisibility !== undefined ? item.groupVisibility : existing.groupVisibility,
					children: Array.isArray(existing?.children) ? existing.children : [],
				})
			})
			this.emitChange()
		},

		/**
		 * Handle a `remove-item` event from the editor.
		 *
		 * @param {{path: number[]}} payload the editor payload.
		 * @return {void}
		 */
		onRemoveItem({ path }) {
			this.setItemAtPath(this.items, path, (arr, idx) => {
				arr.splice(idx, 1)
			})
			this.emitChange()
		},

		/**
		 * Handle an `add-child` event from the editor.
		 *
		 * @param {{path: number[]}} payload the editor payload.
		 * @return {void}
		 */
		onAddChild({ path }) {
			this.setItemAtPath(this.items, path, (arr, idx) => {
				const target = arr[idx]
				if (!Array.isArray(target.children)) {
					target.children = []
				}
				target.children.push(blankItem())
			})
			this.emitChange()
		},

		/**
		 * Append a new top-level item.
		 *
		 * @return {void}
		 */
		onAddTop() {
			this.items.push(blankItem())
			this.emitChange()
		},

		/**
		 * The row menu limits of a row (Level down, Add item below).
		 *
		 * @param {{path: number[]}} row the row.
		 * @return {{levelDown: boolean, addBelow: boolean}} what is allowed.
		 */
		limits(row) {
			return rowLimits(this.items, row.path)
		},

		/**
		 * Whether a row can move one place up (-1) or down (1).
		 *
		 * @param {{path: number[]}} row the row.
		 * @param {-1|1} delta the direction.
		 * @return {boolean} true when the move is possible.
		 */
		canMove(row, delta) {
			return moveAmongSiblings(this.items, row.path, delta) !== null
		},

		/**
		 * Apply a move result: the new tree, the announced sentence and the
		 * focus on the moved row; a refused move shows the depth hint.
		 *
		 * @param {{items: object[], path: number[]}|null} result the move result.
		 * @return {boolean} true when the move was applied.
		 */
		applyMove(result) {
			if (result === null) {
				this.depthRefused = true
				return false
			}
			this.depthRefused = false
			this.items = result.items
			this.announcement = announce(result.items, result.path)
			this.emitChange()
			const moved = flattenRows(result.items).find((row) => row.path.join('.') === result.path.join('.'))
			this.$nextTick(() => {
				const el = moved && this.$el?.querySelector?.(`[data-testid="cn-menu-form-row-${moved.item.id}"]`)
				if (el && typeof el.focus === 'function') {
					el.focus()
				}
			})
			return true
		},

		/**
		 * Alt with an arrow key on a focused row: up and down among the
		 * siblings, right nests under the previous sibling, left lifts.
		 *
		 * @param {KeyboardEvent} event the key event.
		 * @param {{path: number[]}} row the row.
		 * @return {void}
		 */
		onRowKey(event, row) {
			if (!event.altKey || event.target !== event.currentTarget) {
				return
			}
			const moves = {
				ArrowUp: () => moveAmongSiblings(this.items, row.path, -1),
				ArrowDown: () => moveAmongSiblings(this.items, row.path, 1),
				ArrowRight: () => nestUnderPrevious(this.items, row.path),
				ArrowLeft: () => liftToParent(this.items, row.path),
			}
			if (!moves[event.key]) {
				return
			}
			event.preventDefault()
			this.applyMove(moves[event.key]())
		},

		/**
		 * Start dragging a row by its handle.
		 *
		 * @param {{path: number[]}} row the row.
		 * @param {DragEvent} event the drag event.
		 * @return {void}
		 */
		onDragStart(row, event) {
			this.dragFrom = row.path
			if (event?.dataTransfer) {
				event.dataTransfer.effectAllowed = 'move'
				event.dataTransfer.setData('text/plain', row.item.id)
			}
		},

		/**
		 * Drop a dragged row on another: after it at its level, or, dropped
		 * on the right half of a row, as its first child.
		 *
		 * @param {{path: number[]}} row the row dropped on.
		 * @param {DragEvent} event the drop event.
		 * @return {void}
		 */
		onDrop(row, event) {
			this.dropKey = null
			if (this.dragFrom === null) {
				return
			}
			const box = event?.currentTarget?.getBoundingClientRect?.()
			const asChild = Boolean(box && box.width > 0 && event.clientX > box.left + box.width / 2)
			const from = this.dragFrom
			this.dragFrom = null
			this.applyMove(dropAfter(this.items, from, row.path, asChild))
		},

		/**
		 * The groups select value of an item: one option per group id.
		 *
		 * @param {object} item the item.
		 * @return {Array<{id: string, label: string}>} the selected groups.
		 */
		groupsOf(item) {
			const ids = Array.isArray(item?.groupVisibility) ? item.groupVisibility : []
			return ids.map((id) => this.groupOptions.find((option) => option.id === id) || { id, label: groupDisplayName(id) || id })
		},

		/**
		 * Store the picked groups; none picked means everyone (null).
		 *
		 * @param {{path: number[]}} row the row.
		 * @param {Array<{id: string}>} picked the picked options.
		 * @return {void}
		 */
		/**
		 * The row's groups as one line, as the board draws the select
		 * ("Dienstverlening, KCC").
		 *
		 * @param {object} item The menu item.
		 * @return {string} the group names, comma separated.
		 */
		groupsSummary(item) {
			return this.groupsOf(item).map((option) => option.label).join(', ')
		},

		/**
		 * Whether an option is the row's first chosen group: the summary is
		 * drawn once, in its place.
		 *
		 * @param {object} item The menu item.
		 * @param {object} option A chosen group option.
		 * @return {boolean} true for the first group.
		 */
		isFirstGroup(item, option) {
			return this.groupsOf(item)[0]?.id === option?.id
		},

		onGroupsChange(row, picked) {
			const ids = (Array.isArray(picked) ? picked : []).map((option) => option?.id).filter((id) => typeof id === 'string' && id !== '')
			this.onUpdateItem({ path: row.path, item: { groupVisibility: ids.length > 0 ? ids : null } })
		},

		/**
		 * Search the Nextcloud groups for the groups select.
		 *
		 * @param {string} query the typed text.
		 * @return {Promise<void>}
		 */
		async onGroupSearch(query) {
			try {
				this.groupOptions = await searchNextcloudGroups(query)
			} catch {
				this.groupOptions = []
			}
		},

		/**
		 * Validate the menu — mirrors the 3-level depth cap.
		 *
		 * @return {string[]} the validation errors (empty when valid).
		 */
		validate() {
			const errors = []
			const walk = (list, depth) => {
				if (depth > 3) {
					errors.push(t('nextcloud-vue', 'Menu items can nest at most 3 levels deep'))
					return
				}
				list.forEach((it) => {
					if (Array.isArray(it.children) && it.children.length > 0) {
						walk(it.children, depth + 1)
					}
				})
			}
			walk(this.items, 1)
			return Array.from(new Set(errors))
		},
	},
}
</script>

<style scoped>
.cn-menu-form {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.cn-menu-form__part {
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.cn-menu-form__part-title {
	margin: 0;
	font-size: 15px;
	font-weight: 600;
}

.cn-menu-form__rows {
	display: flex;
	flex-direction: column;
	gap: 4px;
	margin: 0;
	padding: 0;
	list-style: none;
}

.cn-menu-form__row {
	display: flex;
	align-items: center;
	gap: 6px;
	border-radius: var(--border-radius);
}

.cn-menu-form__row:focus-visible {
	outline: 2px solid var(--color-primary-element);
}

.cn-menu-form__row--drop {
	background: var(--color-primary-element-light);
}

.cn-menu-form__handle {
	display: inline-flex;
	cursor: grab;
	color: var(--color-text-maxcontrast);
}

.cn-menu-form__input {
	flex: 1 1 150px;
	min-width: 0;
}

.cn-menu-form__input + .cn-menu-form__input {
	flex-grow: 1.3;
}

/* The board's groups select: one line at 150px, "Everyone" when empty. */
.cn-menu-form__groups {
	position: relative;
	flex: 0 0 150px;
	min-width: 0;
}

.cn-menu-form__groups :deep(.nc-select.v-select.select) {
	width: 100%;
	min-width: 0;
}

.cn-menu-form__groups :deep(.vs__selected-options) {
	flex-wrap: nowrap;
	align-items: center;
	overflow: hidden;
}

.cn-menu-form__groups-summary {
	overflow: hidden;
	padding-inline-start: 8px;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.cn-menu-form__groups-everyone {
	position: absolute;
	inset-block: 0;
	inset-inline-start: 12px;
	display: flex;
	align-items: center;
	color: var(--color-main-text);
	pointer-events: none;
}

.cn-menu-form__hint {
	margin: 0;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-menu-form__live {
	position: absolute;
	width: 1px;
	height: 1px;
	overflow: hidden;
	clip-path: inset(50%);
	white-space: nowrap;
}

.cn-menu-form__styles {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
	gap: 8px;
}

/* Scoped under the group so it outranks NcCheckboxRadioSwitch's own root
   padding and centring, which otherwise left an unchecked card at padding 0
   with its text centred on the card's height (#2814). */
.cn-menu-form__styles .cn-menu-form__style-card {
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large, 8px);
	padding: 8px;
	align-items: flex-start;
}

/* NcCheckboxRadioSwitch centres its radio and text on the card's height and
   keeps its text from shrinking, so a card with less text sat its radio lower
   and a long hint ran into the border (#2814): top-align, and let the text wrap. */
.cn-menu-form__style-card :deep(.checkbox-content) {
	align-items: flex-start;
	width: 100%;
	max-width: 100%;
}

.cn-menu-form__style-card :deep(.checkbox-content__text) {
	flex-shrink: 1;
	min-width: 0;
	overflow-wrap: anywhere;
}

/* The chosen style, as the board marks "Boom": a primary border on the tint. */
.cn-menu-form__styles .cn-menu-form__style-card:has(input:checked) {
	border: 2px solid var(--color-primary-element);
	background: var(--color-primary-element-light);
	padding: 7px;
}

.cn-menu-form__part + .cn-menu-form__part {
	padding-top: 16px;
	border-top: 1px solid var(--color-border);
}

.cn-menu-form__style-name {
	display: block;
	font-weight: 600;
}

.cn-menu-form__style-hint {
	display: block;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-menu-form__toggle {
	display: flex;
	align-items: center;
	gap: 8px;
	font-size: 14px;
}

.cn-menu-form__items {
	display: flex;
	flex-direction: column;
	gap: 8px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius);
	padding: 8px;
}

.cn-menu-form__items-title {
	margin: 0;
	font-size: 14px;
	font-weight: 600;
}

.cn-menu-form__add-top {
	align-self: flex-start;
	min-height: 40px;
	padding: 0 16px;
	border: 1px solid var(--color-border-dark);
	border-radius: var(--border-radius-element, 8px);
	background: var(--color-main-background);
	color: var(--color-main-text);
	cursor: pointer;
	font-size: 14px;
	font-weight: 600;
}
</style>
