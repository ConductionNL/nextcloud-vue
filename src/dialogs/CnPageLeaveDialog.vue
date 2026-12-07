<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<!-- Board LpEdit: whoever leaves edit mode with changes gets the question
	     Save changes? with Do not save, Keep editing and Save. -->
	<CnDialog
		v-if="open"
		class="cn-page-leave-dialog"
		:name="t('nextcloud-vue', 'Save changes?')"
		:kicker="pageName"
		width="confirm"
		defaultWidth="confirm"
		size="small"
		data-testid="cn-page-leave-dialog"
		@closing="choose('keep')">
		<p class="cn-dialog__sentence" data-testid="cn-page-leave-sentence">
			{{ sentence }}
		</p>
		<template #actions>
			<NcButton
				variant="tertiary"
				data-testid="cn-page-leave-discard"
				@click="choose('discard')">
				{{ t('nextcloud-vue', 'Do not save') }}
			</NcButton>
			<NcButton data-cn-dialog-cancel data-testid="cn-page-leave-keep" @click="choose('keep')">
				{{ t('nextcloud-vue', 'Keep editing') }}
			</NcButton>
			<NcButton variant="primary" data-testid="cn-page-leave-save" @click="choose('save')">
				{{ t('nextcloud-vue', 'Save') }}
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import { n, translate as t } from '@nextcloud/l10n'
import { NcButton } from '@nextcloud/vue'
import CnDialog from '../components/CnDialog/CnDialog.vue'

/**
 * CnPageLeaveDialog — the question when someone leaves edit mode with
 * unsaved changes (hydra change shared-page-editor-kit, board LpEdit):
 * Do not save, Keep editing or Save. It emits `choose` with `discard`,
 * `keep` or `save`; closing the dialog keeps editing.
 *
 * `CnPageEditor` asks it; an app with its own edit flow can use it alone.
 *
 * @spec openspec/changes/shared-page-editor-kit (hydra): one page editor
 */
export default {
	name: 'CnPageLeaveDialog',

	components: { CnDialog, NcButton },

	props: {
		/** Whether the question is shown. */
		open: { type: Boolean, default: false },
		/** The page being edited, shown above the title. */
		pageName: { type: String, default: '' },
		/** How many changes are not saved yet. */
		changes: { type: Number, default: 0 },
	},

	emits: ['choose'],

	computed: {
		sentence() {
			if (this.changes > 0) {
				return n('nextcloud-vue', 'You have {count} change that is not saved yet.', 'You have {count} changes that are not saved yet.', this.changes, { count: this.changes })
			}
			return t('nextcloud-vue', 'You have changes that are not saved yet.')
		},
	},

	methods: {
		t,
		choose(choice) {
			/**
			 * @event choose The answer: `discard`, `keep` or `save`.
			 * @type {string}
			 */
			this.$emit('choose', choice)
		},
	},
}
</script>
