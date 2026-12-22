<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<CnDialog
		:name="title || t('nextcloud-vue', 'Are you sure?')"
		size="small"
		defaultWidth="confirm"
		:variant="isDanger ? 'danger' : 'default'"
		@closing="$emit('close', false)">
		<NcNoteCard :type="isDanger ? 'warning' : 'info'">
			{{ message }}
		</NcNoteCard>
		<template #actions>
			<NcButton data-cn-dialog-cancel data-testid="cn-write-confirm-cancel" @click="$emit('close', false)">
				{{ t('nextcloud-vue', 'Cancel') }}
			</NcButton>
			<NcButton
				:variant="isDanger ? 'error' : 'primary'"
				data-testid="cn-write-confirm-ok"
				@click="$emit('close', true)">
				{{ confirmLabel || t('nextcloud-vue', 'Confirm') }}
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcNoteCard } from '@nextcloud/vue'
import CnDialog from '../components/CnDialog/CnDialog.vue'

/**
 * CnWriteConfirmDialog — the small yes/no asked before a destructive write
 * (a danger or final-state transition). Single phase: it closes with `true`
 * on Confirm and `false` on Cancel or dismiss, so it works both mounted in a
 * template and spawned by `useWriteFeedback().confirm()`. Internal.
 *
 * It renders on the dialog shell (`CnDialog`, dialog-shell REQ-DG-022):
 * shell header, Cancel then Confirm at the end of the footer, and for
 * `variant="error"` (or `"danger"`) the danger variant, which puts the focus
 * on Cancel when it opens (REQ-DG-026).
 *
 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md#requirement-req-dg-027-every-library-dialog-adopts-the-shell
 */
export default {
	name: 'CnWriteConfirmDialog',

	components: { CnDialog, NcButton, NcNoteCard },

	props: {
		/** The question. */
		message: {
			type: String,
			default: '',
		},

		/** Dialog title; defaults to "Are you sure?". */
		title: {
			type: String,
			default: '',
		},

		/** Confirm button label; defaults to "Confirm". */
		confirmLabel: {
			type: String,
			default: '',
		},

		/** `error` (or `danger`) for a destructive step: the danger variant. */
		variant: {
			type: String,
			default: 'primary',
		},
	},

	emits: [
		/**
		 * The dialog is done. Payload: `true` when confirmed, `false` otherwise.
		 *
		 * @event close
		 * @type {boolean}
		 */
		'close',
	],

	computed: {
		/**
		 * Whether this confirms a destructive step (REQ-DG-026).
		 *
		 * @return {boolean}
		 */
		isDanger() {
			return this.variant === 'error' || this.variant === 'danger'
		},
	},

	methods: { t },
}
</script>
