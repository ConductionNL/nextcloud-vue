<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<CnDialog
		v-if="open"
		class="cn-reset-layout-dialog"
		:name="t('nextcloud-vue', 'Reset the layout?')"
		:kicker="pageName"
		width="confirm"
		defaultWidth="confirm"
		size="small"
		variant="danger"
		data-testid="cn-reset-layout-dialog"
		@closing="$emit('close')">
		<p class="cn-dialog__sentence" data-testid="cn-reset-layout-sentence">
			{{ sentence }}
		</p>
		<template #actions>
			<NcButton data-cn-dialog-cancel data-testid="cn-reset-layout-cancel" @click="$emit('close')">
				{{ t('nextcloud-vue', 'Cancel') }}
			</NcButton>
			<NcButton variant="error" data-testid="cn-reset-layout-confirm" @click="confirm">
				{{ t('nextcloud-vue', 'Reset') }}
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton } from '@nextcloud/vue'
import CnDialog from '../components/CnDialog/CnDialog.vue'

/**
 * CnResetLayoutDialog — the question before a page goes back to the layout
 * of a role or the app's default, in every Conduction widget builder (hydra
 * change shared-page-editor-kit, shared dialogs). It names where the layout
 * comes from and that the user's own changes go; it emits `confirm` and the
 * editor loads that layout into its draft.
 *
 * ```vue
 * <CnResetLayoutDialog :open="asking" :source-name="t('myapp', 'Managers')" @confirm="loadRoleLayout" @close="asking = false" />
 * ```
 *
 * @spec openspec/changes/shared-page-editor-kit (hydra): shared dialogs
 */
export default {
	name: 'CnResetLayoutDialog',

	components: { CnDialog, NcButton },

	props: {
		/** Whether the question is shown. */
		open: { type: Boolean, default: false },
		/** The page, shown above the title. */
		pageName: { type: String, default: '' },
		/** Where the layout comes from, such as a role's name. Empty: the default layout. */
		sourceName: { type: String, default: '' },
	},

	emits: ['confirm', 'close'],

	computed: {
		sentence() {
			return this.sourceName
				? t('nextcloud-vue', 'The page gets the layout of {source} again. Your own changes to the layout go.', { source: this.sourceName })
				: t('nextcloud-vue', 'The page gets the default layout again. Your own changes to the layout go.')
		},
	},

	methods: {
		t,
		confirm() {
			/**
			 * @event confirm The user chose Reset.
			 */
			this.$emit('confirm')
		},
	},
}
</script>
