<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div
		class="cn-page-edit-bar"
		role="toolbar"
		:aria-label="toolbarLabel || t('nextcloud-vue', 'Edit page')"
		data-testid="cn-page-edit-bar"
		@keydown.esc="onEscape">
		<Pencil :size="20" class="cn-page-edit-bar__icon" />
		<strong class="cn-page-edit-bar__title" :title="editingLabel">
			{{ editingLabel }}
		</strong>
		<!-- "Draft · n changes" or "No changes". -->
		<span
			v-if="showDraft"
			class="cn-page-edit-bar__pill"
			:class="{ 'cn-page-edit-bar__pill--dirty': changeCount > 0 }"
			role="status"
			data-testid="cn-page-edit-bar-draft">
			{{ changeCount > 0
				? n('nextcloud-vue', 'Draft · {count} change', 'Draft · {count} changes', changeCount, { count: changeCount })
				: t('nextcloud-vue', 'No changes') }}
		</span>
		<span class="cn-page-edit-bar__spacer" />
		<template v-if="columnChoices.length > 1">
			<span :id="columnsLabelId" class="cn-page-edit-bar__label">
				{{ t('nextcloud-vue', 'Columns') }}
			</span>
			<div
				class="cn-page-edit-bar__columns"
				role="group"
				:aria-labelledby="columnsLabelId"
				data-testid="cn-page-edit-bar-columns">
				<button
					v-for="option in columnChoices"
					:key="option"
					type="button"
					class="cn-page-edit-bar__column"
					:class="{ 'cn-page-edit-bar__column--on': option === columns }"
					:aria-pressed="option === columns ? 'true' : 'false'"
					:data-testid="`cn-page-edit-bar-columns-${option}`"
					@click="setColumns(option)">
					{{ option }}
				</button>
			</div>
		</template>
		<button
			type="button"
			class="cn-page-edit-bar__button"
			data-testid="cn-page-edit-bar-add-widget"
			@click="addWidget">
			<Plus :size="16" />
			{{ t('nextcloud-vue', 'Add widget') }}
		</button>
		<button
			v-if="showSettings"
			type="button"
			class="cn-page-edit-bar__button"
			aria-haspopup="dialog"
			data-testid="cn-page-edit-bar-settings"
			@click="openSettings">
			<Cog :size="16" />
			{{ settingsLabel || t('nextcloud-vue', 'Page settings') }}
		</button>
		<template v-if="undoable">
			<button
				type="button"
				class="cn-page-edit-bar__button cn-page-edit-bar__button--icon"
				:disabled="!canUndo"
				:aria-label="t('nextcloud-vue', 'Undo')"
				:title="t('nextcloud-vue', 'Undo')"
				data-testid="cn-page-edit-bar-undo"
				@click="undo">
				<UndoIcon :size="16" />
			</button>
			<button
				type="button"
				class="cn-page-edit-bar__button cn-page-edit-bar__button--icon"
				:disabled="!canRedo"
				:aria-label="t('nextcloud-vue', 'Redo')"
				:title="t('nextcloud-vue', 'Redo')"
				data-testid="cn-page-edit-bar-redo"
				@click="redo">
				<RedoIcon :size="16" />
			</button>
		</template>
		<template v-if="showDraft">
			<button
				type="button"
				class="cn-page-edit-bar__button"
				data-testid="cn-page-edit-bar-cancel"
				@click="cancel">
				{{ t('nextcloud-vue', 'Cancel') }}
			</button>
			<button
				type="button"
				class="cn-page-edit-bar__button cn-page-edit-bar__button--save"
				:disabled="changeCount === 0 || saving"
				data-testid="cn-page-edit-bar-save"
				@click="save">
				<Check :size="16" />
				{{ t('nextcloud-vue', 'Save') }}
			</button>
		</template>
		<!-- @slot end After Save: the host's own controls (launchpad docks its More menu here). -->
		<slot name="end" />
		<div ref="dock" class="cn-page-edit-bar__dock" />
	</div>
</template>

<script>
import { n, translate as t } from '@nextcloud/l10n'
import Check from 'vue-material-design-icons/Check.vue'
import Cog from 'vue-material-design-icons/Cog.vue'
import Pencil from 'vue-material-design-icons/Pencil.vue'
import Plus from 'vue-material-design-icons/Plus.vue'
import RedoIcon from 'vue-material-design-icons/Redo.vue'
import UndoIcon from 'vue-material-design-icons/Undo.vue'

let barCounter = 0

/**
 * CnPageEditBar: the bar over a page in edit mode (board LpEdit), shared by
 * every Conduction widget builder (hydra change shared-page-editor-kit). It
 * names the page being edited and holds the draft pill ("Draft · n changes"
 * or "No changes"), the column choice, Add widget, page settings, optional
 * undo and redo, Cancel and Save. Its last element is a dock: an empty
 * element handed to the host through `dock`, where a page menu can be moved
 * so a floating menu never covers Save.
 *
 * The bar stores and decides nothing: every control emits, the host acts.
 * It runs edge to edge in the deep brand colour; a host sets
 * `--cn-page-edit-bar-background` and `--cn-page-edit-bar-margin` to fit its
 * own page (launchpad pulls it out of its dashboard inset).
 *
 * ```vue
 * <CnPageEditBar
 *   :page-name="dashboard.name"
 *   :columns="dashboard.gridColumns"
 *   :change-count="draftChanges"
 *   :saving="saving"
 *   show-settings
 *   settings-label="Dashboard settings"
 *   @set-columns="setColumns"
 *   @add-widget="openPicker"
 *   @open-settings="openSettings"
 *   @cancel="cancel"
 *   @save="save" />
 * ```
 *
 * @spec openspec/changes/shared-page-editor-kit (hydra): one page editor, board LpEdit
 */
export default {
	name: 'CnPageEditBar',

	components: {
		Check,
		Cog,
		Pencil,
		Plus,
		RedoIcon,
		UndoIcon,
	},

	props: {
		/** The name of the page being edited, in "You are editing {name}". */
		pageName: { type: String, default: '' },

		/** The bar's title; default "You are editing {name}" with `pageName`. */
		title: { type: String, default: '' },

		/** The toolbar's accessible name; default "Edit page". */
		toolbarLabel: { type: String, default: '' },

		/** The page's current number of grid columns. */
		columns: { type: Number, default: 12 },

		/**
		 * The column counts offered; one entry or none hides the choice.
		 *
		 * @type {number[]}
		 */
		columnChoices: { type: Array, default: () => [6, 8, 12] },

		/** Show the page settings button; it emits `open-settings`. */
		showSettings: { type: Boolean, default: false },

		/** The page settings button's label; default "Page settings". */
		settingsLabel: { type: String, default: '' },

		/** The number of changes in the draft, for the pill and Save. */
		changeCount: { type: Number, default: 0 },

		/** Whether a Save is under way; Save is disabled meanwhile. */
		saving: { type: Boolean, default: false },

		/** Show the draft pill, Cancel and Save; off for a host that saves the page itself. */
		showDraft: { type: Boolean, default: true },

		/** Show undo and redo. */
		undoable: { type: Boolean, default: false },

		/** Whether there is a change to undo. */
		canUndo: { type: Boolean, default: false },

		/** Whether there is an undone change to redo. */
		canRedo: { type: Boolean, default: false },
	},

	emits: ['set-columns', 'add-widget', 'open-settings', 'undo', 'redo', 'cancel', 'save', 'leave', 'dock'],

	data() {
		return {
			columnsLabelId: `cn-page-edit-bar-columns-${++barCounter}`,
		}
	},

	computed: {
		editingLabel() {
			return this.title || t('nextcloud-vue', 'You are editing {name}', { name: this.pageName })
		},
	},

	mounted() {
		/**
		 * @event dock The bar's dock element on mount (null on unmount): the host may move a page menu into it.
		 * @type {HTMLElement|null}
		 */
		this.$emit('dock', this.$refs.dock)
	},

	beforeUnmount() {
		this.$emit('dock', null)
	},

	methods: {
		t,
		n,

		setColumns(columns) {
			/**
			 * @event set-columns A column count was chosen.
			 * @type {number}
			 */
			this.$emit('set-columns', columns)
		},

		addWidget() {
			/**
			 * @event add-widget Add widget was pressed: the host opens its picker.
			 */
			this.$emit('add-widget')
		},

		openSettings() {
			/**
			 * @event open-settings The page settings button was pressed.
			 */
			this.$emit('open-settings')
		},

		undo() {
			/**
			 * @event undo Undo was pressed (with `undoable`).
			 */
			this.$emit('undo')
		},

		redo() {
			/**
			 * @event redo Redo was pressed (with `undoable`).
			 */
			this.$emit('redo')
		},

		cancel() {
			/**
			 * @event cancel Cancel was pressed: the host asks about unsaved changes or leaves.
			 */
			this.$emit('cancel')
		},

		save() {
			/**
			 * @event save Save was pressed.
			 */
			this.$emit('save')
		},

		onEscape() {
			/**
			 * @event leave Escape inside the bar: the host leaves edit mode (asking first when there are changes).
			 */
			this.$emit('leave')
		},
	},
}
</script>

<style scoped>
/* Board LpEdit: edge to edge under the top bar, in the deep brand colour (an
   NL Design theme names it its primary hover colour). */
/* One row on a wide screen: the title shrinks (ellipsis) before anything wraps.
   Wrapping comes back on a narrow screen, where the actions cannot fit. */
.cn-page-edit-bar {
	display: flex;
	flex-wrap: nowrap;
	align-items: center;
	gap: 12px;
	margin: var(--cn-page-edit-bar-margin, 0 0 16px);
	padding: var(--cn-page-edit-bar-padding, 12px 28px);
	background: var(--cn-page-edit-bar-background, var(--color-primary-element-hover, var(--color-primary-element)));
	color: var(--color-primary-element-text);
}

.cn-page-edit-bar__icon {
	flex: none;
}

/* Only the title gives way; buttons and the pill keep their labels on one line. */
.cn-page-edit-bar > * {
	flex-shrink: 0;
}

@media (max-width: 1024px) {
	.cn-page-edit-bar {
		flex-wrap: wrap;
	}
}

/* A long name is cut with an ellipsis (its full text in the tooltip), so the
   actions stay on the one row LpEdit draws. */
.cn-page-edit-bar > .cn-page-edit-bar__title {
	flex: 0 1 auto;
	min-width: 0;
	overflow: hidden;
	font-size: 16px;
	font-weight: 600;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.cn-page-edit-bar__pill {
	display: inline-flex;
	align-items: center;
	height: 26px;
	padding: 0 12px;
	border-radius: 13px;
	background: color-mix(in srgb, var(--color-primary-element-text) 16%, transparent);
	font-size: 13px;
	font-weight: 600;
	white-space: nowrap;
}

.cn-page-edit-bar__pill--dirty {
	background: var(--color-primary-element-text);
	color: var(--color-primary-element);
}

.cn-page-edit-bar__spacer {
	flex: 1;
}

.cn-page-edit-bar__label {
	font-size: 14px;
	font-weight: 600;
}

.cn-page-edit-bar__columns {
	display: flex;
	gap: 2px;
	padding: 3px;
	border-radius: var(--border-radius-element, 8px);
	background: color-mix(in srgb, var(--color-primary-element-text) 16%, transparent);
}

.cn-page-edit-bar__column,
.cn-page-edit-bar__button {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	margin: 0;
	border-radius: var(--border-radius-element, 8px);
	font: inherit;
	font-size: 14px;
	font-weight: 600;
	cursor: pointer;
}

.cn-page-edit-bar__column {
	min-width: 38px;
	height: 32px;
	justify-content: center;
	padding: 0 10px;
	border: 0;
	background: transparent;
	color: var(--color-primary-element-text);
}

.cn-page-edit-bar__column--on {
	background: var(--color-primary-element-text);
	color: var(--color-primary-element);
}

.cn-page-edit-bar__button {
	height: 38px;
	padding: 0 14px;
	border: 1px solid var(--color-primary-element-text);
	background: transparent;
	color: var(--color-primary-element-text);
}

.cn-page-edit-bar__button--icon {
	justify-content: center;
	min-width: 38px;
	padding: 0;
}

.cn-page-edit-bar__button:disabled {
	opacity: 0.5;
	cursor: default;
}

.cn-page-edit-bar__button--save {
	padding: 0 16px;
	border-color: transparent;
	background: var(--color-primary-element-text);
	color: var(--color-primary-element);
}

.cn-page-edit-bar__dock:empty {
	display: none;
}

/* Nextcloud's global button rule paints a pale background on hover and focus,
   under the bar's label (#3499). A plain button or off column takes
   Nextcloud's primary colour, which it pairs with the label colour and which
   differs from the bar's own background; the on column and Save keep their
   own fill, so the two never look alike. */
.cn-page-edit-bar__column:not(.cn-page-edit-bar__column--on):hover,
.cn-page-edit-bar__column:not(.cn-page-edit-bar__column--on):focus,
.cn-page-edit-bar__button:not(.cn-page-edit-bar__button--save):not(:disabled):hover,
.cn-page-edit-bar__button:not(.cn-page-edit-bar__button--save):not(:disabled):focus {
	background: var(--cn-page-edit-bar-hover-background, var(--color-primary-element));
	color: var(--color-primary-element-text);
}

.cn-page-edit-bar__button:not(.cn-page-edit-bar__button--save):disabled:hover,
.cn-page-edit-bar__button:not(.cn-page-edit-bar__button--save):disabled:focus {
	background: transparent;
	color: var(--color-primary-element-text);
}

.cn-page-edit-bar__column--on:hover,
.cn-page-edit-bar__column--on:focus,
.cn-page-edit-bar__button--save:disabled,
.cn-page-edit-bar__button--save:hover,
.cn-page-edit-bar__button--save:focus {
	background: var(--color-primary-element-text);
	color: var(--color-primary-element);
}

.cn-page-edit-bar__button--save:not(:disabled):hover {
	background: color-mix(in srgb, var(--color-primary-element-text) 88%, var(--color-primary-element));
}

.cn-page-edit-bar__column:focus-visible,
.cn-page-edit-bar__button:focus-visible {
	outline: 2px solid var(--color-primary-element-text);
	outline-offset: 2px;
}

@media (max-width: 640px) {
	.cn-page-edit-bar {
		padding: var(--cn-page-edit-bar-padding-narrow, 12px 16px);
	}
}
</style>
