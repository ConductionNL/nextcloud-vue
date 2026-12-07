<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<!-- Board LpRemoveWidget: which widget leaves which page, that it is a
	     change in the draft and how to get it back; Cancel and Remove
	     (primary, red). A tile and a container get their own sentence. -->
	<CnDialog
		v-if="open"
		class="cn-remove-widget-dialog"
		:name="dialogTitle"
		:kicker="pageName"
		width="confirm"
		defaultWidth="confirm"
		size="small"
		variant="danger"
		data-testid="cn-remove-widget-dialog"
		@closing="$emit('close')">
		<p class="cn-dialog__sentence" data-testid="cn-remove-widget-what">
			{{ whatSentence }}
		</p>
		<p class="cn-remove-widget-dialog__draft" data-testid="cn-remove-widget-draft">
			{{ draftSentence }}
		</p>
		<template #actions>
			<NcButton data-cn-dialog-cancel data-testid="cn-remove-widget-cancel" @click="$emit('close')">
				{{ t('nextcloud-vue', 'Cancel') }}
			</NcButton>
			<NcButton variant="error" data-testid="cn-remove-widget-confirm" @click="onConfirm">
				{{ t('nextcloud-vue', 'Remove') }}
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import { n, translate as t } from '@nextcloud/l10n'
import { NcButton } from '@nextcloud/vue'
import CnDialog from '../components/CnDialog/CnDialog.vue'

/**
 * CnRemoveWidgetDialog — the one "Remove widget?" question of every
 * Conduction widget builder (hydra change shared-page-editor-kit, board
 * LpRemoveWidget). It names the widget and the page, says that the removal is
 * a change in the draft and how to get it back, and for a container how many
 * widgets go with it.
 *
 * The dialog does no work: it emits `confirm`, the editor removes the
 * placement from its draft.
 *
 * ```vue
 * <CnRemoveWidgetDialog
 *   :open="removing !== null"
 *   :widget-name="removing.title"
 *   :page-name="dashboard.name"
 *   :kind="removing.type === 'container' ? 'container' : 'widget'"
 *   :child-count="removing.children.length"
 *   @confirm="removePlacement(removing.id)"
 *   @close="removing = null" />
 * ```
 *
 * @spec openspec/changes/shared-page-editor-kit (hydra): shared dialogs
 */
export default {
	name: 'CnRemoveWidgetDialog',

	components: { CnDialog, NcButton },

	props: {
		/** Whether the question is shown. */
		open: { type: Boolean, default: false },
		/** The widget's shown name, such as its title. */
		widgetName: { type: String, default: '' },
		/** The page it leaves, such as the dashboard's name. */
		pageName: { type: String, default: '' },
		/** What is removed: `widget`, `tile` or `container`. */
		kind: {
			type: String,
			default: 'widget',
			validator: (value) => ['widget', 'tile', 'container'].includes(value),
		},

		/** For a container: how many widgets it holds; they go with it. */
		childCount: { type: Number, default: 0 },
		/** Whether the page has a draft that Cancel in the edit bar can undo. Off: the removal is saved at once. */
		draft: { type: Boolean, default: true },
		/** Where a saved version can be brought back, such as "Dashboard settings, tab Versions". Empty: not said. */
		restoreHint: { type: String, default: '' },
	},

	emits: ['confirm', 'close'],

	computed: {
		dialogTitle() {
			if (this.kind === 'tile') {
				return t('nextcloud-vue', 'Remove tile?')
			}
			if (this.kind === 'container') {
				return t('nextcloud-vue', 'Remove container?')
			}
			return t('nextcloud-vue', 'Remove widget?')
		},

		shownName() {
			return this.widgetName || t('nextcloud-vue', 'This widget')
		},

		whatSentence() {
			const vars = { name: this.shownName, page: this.pageName, count: this.childCount }
			if (this.kind === 'container' && this.childCount > 0) {
				return n('nextcloud-vue', '{name} holds {count} widget. It goes with it.', '{name} holds {count} widgets. They go with it.', this.childCount, vars)
			}
			if (this.kind === 'tile') {
				return this.pageName
					? t('nextcloud-vue', '{name} leaves {page}. The app itself stays reachable from the app menu.', vars)
					: t('nextcloud-vue', '{name} leaves this page. The app itself stays reachable from the app menu.', vars)
			}
			return this.pageName
				? t('nextcloud-vue', '{name} leaves {page}, with its own settings.', vars)
				: t('nextcloud-vue', '{name} leaves this page, with its own settings.', vars)
		},

		draftSentence() {
			if (!this.draft) {
				return t('nextcloud-vue', 'This is saved at once.')
			}
			if (this.restoreHint) {
				return t('nextcloud-vue', 'This is a change in your draft. Until you save, Cancel in the edit bar brings it back; after that, use {where}.', { where: this.restoreHint })
			}
			return t('nextcloud-vue', 'This is a change in your draft. Until you save, Cancel in the edit bar brings it back.')
		},
	},

	methods: {
		t,
		onConfirm() {
			/**
			 * @event confirm The user chose Remove.
			 */
			this.$emit('confirm')
		},
	},
}
</script>

<style scoped>
.cn-remove-widget-dialog__draft {
	margin-top: 8px;
	color: var(--color-text-maxcontrast);
}
</style>
