<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<!-- Board BqSaveBlock: keep a widget (or a selection of widgets) as a
	     block colleagues insert on other pages. -->
	<CnDialog
		v-if="open"
		class="cn-save-block-dialog"
		:name="dialogTitle"
		:kicker="pageName"
		data-testid="cn-save-block-dialog"
		@closing="$emit('close')">
		<p class="cn-dialog__sentence" data-testid="cn-save-block-intro">
			{{ intro }}
		</p>
		<NcTextField
			v-model="form.name"
			:label="t('nextcloud-vue', 'Block name')"
			data-testid="cn-save-block-name" />
		<div class="cn-save-block-dialog__row">
			<NcTextField
				:modelValue="slug"
				:label="t('nextcloud-vue', 'Slug (kebab-case, at most 48 characters)')"
				data-testid="cn-save-block-slug"
				@update:modelValue="editSlug" />
			<NcTextField
				v-model="form.category"
				:label="t('nextcloud-vue', 'Category (for example list, detail, dashboard)')"
				data-testid="cn-save-block-category" />
		</div>
		<NcTextArea
			v-model="form.description"
			:label="t('nextcloud-vue', 'Description')"
			data-testid="cn-save-block-description" />
		<!-- @slot summary What the block captures, such as the schemas its widgets read. -->
		<slot name="summary" />
		<p
			v-for="(error, index) in errors"
			:key="index"
			class="cn-save-block-dialog__error"
			role="alert"
			data-testid="cn-save-block-error">
			{{ error }}
		</p>
		<template #actions>
			<NcButton data-cn-dialog-cancel data-testid="cn-save-block-cancel" @click="$emit('close')">
				{{ t('nextcloud-vue', 'Cancel') }}
			</NcButton>
			<NcButton
				variant="primary"
				:disabled="!canSave"
				data-testid="cn-save-block-save"
				@click="save">
				<template #icon>
					<ContentSaveOutline :size="20" />
				</template>
				{{ saving ? t('nextcloud-vue', 'Saving…') : t('nextcloud-vue', 'Save block') }}
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import { n, translate as t } from '@nextcloud/l10n'
import { NcButton, NcTextArea, NcTextField } from '@nextcloud/vue'
import ContentSaveOutline from 'vue-material-design-icons/ContentSaveOutline.vue'
import CnDialog from '../components/CnDialog/CnDialog.vue'

/**
 * Turn a name into a kebab-case slug of at most 48 characters.
 *
 * @param {string} name The name.
 * @return {string} The slug.
 */
export function blockSlug(name) {
	return String(name || '')
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 48)
		.replace(/-+$/g, '')
}

/**
 * CnSaveBlockDialog — keep a widget, or a selection of widgets, as a block
 * colleagues insert on other pages (hydra change shared-page-editor-kit,
 * board BqSaveBlock). The dialog asks the name, the slug (derived from the
 * name until the user types one), a category and a description, shows what the block captures in the `summary` slot, and emits
 * `save` with `{ name, slug, description, category }`; the host writes the
 * block and reports problems back through `errors`. A saved block appears
 * in `CnWidgetPicker` as a card of the kind Blocks.
 *
 * ```vue
 * <CnSaveBlockDialog :open="saving !== null" :widget-count="selection.length" :errors="errors" @save="writeBlock" @close="saving = null" />
 * ```
 *
 * @spec openspec/changes/shared-page-editor-kit (hydra): shared dialogs
 */
export default {
	name: 'CnSaveBlockDialog',

	components: { CnDialog, ContentSaveOutline, NcButton, NcTextArea, NcTextField },

	props: {
		/** Whether the dialog is open. Opening it starts from `initialName`. */
		open: { type: Boolean, default: false },
		/** The page the widgets come from, shown above the title. */
		pageName: { type: String, default: '' },
		/** How many widgets the block holds; more than one makes it a section. */
		widgetCount: { type: Number, default: 1 },
		/** The name to start from, such as the widget's title. */
		initialName: { type: String, default: '' },
		/**
		 * Problems the host found on save, such as a name already in use; each shown as an alert.
		 *
		 * @type {string[]}
		 */
		errors: { type: Array, default: () => [] },
		/** Whether the host is saving; Save is disabled meanwhile. */
		saving: { type: Boolean, default: false },
	},

	emits: ['save', 'close'],

	data() {
		return {
			form: { name: this.initialName, slug: '', description: '', category: '' },
		}
	},

	computed: {
		dialogTitle() {
			return this.widgetCount > 1 ? t('nextcloud-vue', 'Save widgets as a block') : t('nextcloud-vue', 'Save widget as a block')
		},

		intro() {
			return this.widgetCount > 1
				? n('nextcloud-vue', 'Keep the selected widget as a block colleagues insert on other pages.', 'Keep the {count} selected widgets as a block colleagues insert on other pages.', this.widgetCount, { count: this.widgetCount })
				: t('nextcloud-vue', 'Keep this widget as a block colleagues insert on other pages.')
		},

		/** The slug the user typed, else the one derived from the name. */
		slug() {
			return this.form.slug !== '' ? this.form.slug : blockSlug(this.form.name)
		},

		canSave() {
			return !this.saving && this.form.name.trim() !== '' && blockSlug(this.slug) !== ''
		},
	},

	watch: {
		open(now) {
			if (now) {
				this.form = { name: this.initialName, slug: '', description: '', category: '' }
			}
		},
	},

	methods: {
		t,
		/**
		 * Keep what the user types as the slug; emptied, it follows the name again.
		 *
		 * @param {string} value The typed slug.
		 */
		editSlug(value) {
			this.form.slug = String(value || '')
		},

		save() {
			if (!this.canSave) {
				return
			}
			/**
			 * @event save The block to write: `{ name, slug, description, category }`.
			 * @type {{name: string, slug: string, description: string, category: string}}
			 */
			this.$emit('save', {
				name: this.form.name.trim(),
				slug: blockSlug(this.slug),
				description: this.form.description.trim(),
				category: this.form.category.trim(),
			})
		},
	},
}
</script>

<style scoped>
.cn-save-block-dialog__row {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
	gap: 12px;
}

.cn-save-block-dialog__error {
	color: var(--color-error-text, var(--color-error));
}
</style>
