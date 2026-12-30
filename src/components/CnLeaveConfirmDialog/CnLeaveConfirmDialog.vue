<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<CnDialog
		defaultWidth="confirm"
		variant="danger"
		:name="leaveTitle"
		size="small"
		data-testid="cn-leave-dialog"
		@closing="answer(false)">
		<p>{{ leaveMessage }}</p>
		<template #actions>
			<NcButton data-testid="cn-leave-stay" @click="answer(false)">
				{{ stayLabel }}
			</NcButton>
			<NcButton
				variant="error"
				data-testid="cn-leave-confirm"
				@click="answer(true)">
				{{ leaveLabel }}
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton } from '@nextcloud/vue'
import CnDialog from '../CnDialog/CnDialog.vue'

/**
 * CnLeaveConfirmDialog — the shared "unsaved changes" question: Stay or
 * Leave. A page mounts it while a leave is pending and answers the guard
 * with the `answer` event (see the `leaveGuard` mixin).
 */
export default {
	name: 'CnLeaveConfirmDialog',

	components: { CnDialog, NcButton },

	emits: ['answer'],

	computed: {
		leaveTitle() {
			return t('nextcloud-vue', 'Unsaved changes')
		},

		leaveMessage() {
			return t('nextcloud-vue', 'You have unsaved changes. Leave without saving them?')
		},

		stayLabel() {
			return t('nextcloud-vue', 'Stay')
		},

		leaveLabel() {
			return t('nextcloud-vue', 'Leave')
		},
	},

	methods: {
		/**
		 * Report the user's choice.
		 *
		 * @param {boolean} mayLeave True to leave and drop the unsaved changes.
		 * @return {void}
		 */
		answer(mayLeave) {
			/**
			 * @event answer Emitted when the user chooses Stay (`false`) or Leave (`true`).
			 * @type {boolean}
			 */
			this.$emit('answer', mayLeave)
		},
	},
}
</script>
