<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<CnDialog
		:look="look"
		:width="width"
		defaultWidth="confirm"
		:kicker="kicker"
		:eyebrow="eyebrow"
		:subtitle="subtitle"
		:name="dialogTitle"
		size="small"
		:variant="isDanger ? 'danger' : 'default'"
		:noClose="loading"
		@closing="$emit('close')">
		<!-- Result phase -->
		<div v-if="result !== null"
			class="cn-confirm__result"
			data-testid="cn-modal"
			data-testid-modal="cn-confirm-dialog"
			data-testid-phase="result">
			<NcNoteCard v-if="result.success" type="success">
				{{ successText }}
			</NcNoteCard>
			<NcNoteCard v-if="result.error" type="error">
				{{ result.error }}
			</NcNoteCard>
		</div>

		<!-- Confirm phase -->
		<div v-else
			class="cn-confirm__confirm"
			data-testid="cn-modal"
			data-testid-modal="cn-confirm-dialog"
			data-testid-phase="confirm">
			<p v-if="isBoardLook"
				class="cn-dialog__sentence"
				data-testid="cn-confirm-sentence">
				{{ message }}
			</p>
			<NcNoteCard v-else :type="isDanger ? 'warning' : 'info'">
				{{ message }}
			</NcNoteCard>
			<!-- @slot default Extra body content below the message in the confirm phase, such as a checkbox, a list or a note. -->
			<slot />
			<CnConfirmValueField v-if="confirmValue !== ''"
				v-model="typedConfirmValue"
				:value="confirmValue"
				:label="confirmFieldLabel" />
			<NcTextArea v-if="reasonLabel !== ''"
				v-model="reason"
				class="cn-confirm__reason"
				:label="reasonLabel"
				:required="reasonRequired"
				:rows="3"
				resize="vertical"
				data-testid="cn-confirm-dialog-reason" />
		</div>

		<template #actions>
			<NcButton :disabled="loading"
				data-cn-dialog-cancel
				data-testid="cn-confirm-dialog-cancel"
				@click="$emit('close')">
				{{ result !== null ? closeLabel : cancelLabel }}
			</NcButton>
			<NcButton
				v-if="result === null"
				:variant="buttonVariant"
				:class="{ 'cn-dialog__confirm-pending': confirmValuePending }"
				:disabled="loading || confirmValuePending || reasonPending"
				:aria-disabled="confirmValuePending ? 'true' : undefined"
				data-testid="cn-confirm-dialog-confirm"
				@click="executeConfirm">
				<template #icon>
					<!--
						`name` is REQUIRED for accessibility, not decoration.
						NcLoadingIcon always renders `role="img"`, and without a
						`name` it emits `aria-label=""` — a role="img" with no
						accessible name, which fails WCAG 1.1.1 / 4.1.2 (axe
						`role-img-alt`). The spinner is also the ONLY thing that
						announces the in-flight state here: the button is
						`:disabled` while loading and its visible text does not
						change, so a screen-reader user otherwise gets no signal
						that the confirm is running.
					-->
					<NcLoadingIcon
						v-if="loading"
						:size="20"
						:name="t('nextcloud-vue', 'Loading …')" />
					<CnIcon v-else-if="confirmIcon" :name="confirmIcon" :size="20" />
				</template>
				{{ confirmLabel }}
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcLoadingIcon, NcNoteCard, NcTextArea } from '@nextcloud/vue'
import CnConfirmValueField from '../components/CnConfirmValueField/CnConfirmValueField.vue'
import CnDialog from '../components/CnDialog/CnDialog.vue'
import { CnIcon } from '../components/CnIcon/index.js'
import { confirmValueMixin } from '../mixins/confirmValue.js'
import { dialogBoardMixin } from '../mixins/dialogBoard.js'

/**
 * CnConfirmDialog — generic, verb-agnostic confirmation dialog.
 *
 * Two-phase UI (confirm → result), same pattern as `CnDeleteDialog` but
 * with no delete-specific copy or store coupling: the dialog does NOT
 * perform the confirmed operation itself — it emits a `confirm` event and
 * the parent performs the actual call, then reports back via `setResult()`
 * on a ref. Used by `CnWidgetObjectTable` to confirm-gate declarative
 * `object-op` actions (delete always; patch/create on `confirm: true`),
 * and reusable for any confirm→do→report flow.
 *
 * Destructive operations pass `variant="error"` so the primary button and
 * note-card styling read as destructive.
 *
 * ```vue
 * <CnConfirmDialog
 *   v-if="showConfirm"
 *   ref="confirmDialog"
 *   :dialog-title="t('myapp', 'Accept request')"
 *   :message="t('myapp', 'Accept this request?')"
 *   @confirm="onConfirm"
 *   @close="showConfirm = false" />
 * ```
 *
 * // In methods:
 * async onConfirm() {
 *   const ok = await doTheThing()
 *   this.$refs.confirmDialog.setResult(ok ? { success: true } : { error: 'It failed' })
 * }
 */
export default {
	name: 'CnConfirmDialog',

	components: {
		CnDialog,
		CnIcon,
		NcButton,
		NcNoteCard,
		NcLoadingIcon,
		NcTextArea,
		CnConfirmValueField,
	},

	mixins: [dialogBoardMixin, confirmValueMixin],

	props: {
		/** Dialog title shown in the NcDialog header. */
		dialogTitle: {
			type: String,
			default: () => t('nextcloud-vue', 'Confirm action'),
		},

		/** Confirmation question shown in the confirm phase's note card. */
		message: {
			type: String,
			default: () => t('nextcloud-vue', 'Are you sure you want to continue?'),
		},

		/**
		 * Visual variant of the primary confirm button. Use `danger` (or
		 * `error`, read as it) for destructive operations (delete): the primary
		 * takes the danger fill, Cancel gets the focus when the dialog opens,
		 * and the confirm-phase note card renders as a warning instead of an
		 * info note.
		 */
		variant: {
			type: String,
			default: 'primary',
			validator: (v) => ['primary', 'error', 'danger', 'warning', 'success'].includes(v),
		},

		/** Context line above the title, such as the dashboard's name (dialog-shell REQ-DG-023). */
		kicker: {
			type: String,
			default: '',
		},

		/**
		 * A CnIcon name drawn on the primary button, e.g. `DeleteOutline` for a
		 * delete (board DqFilterVerwijderen). Empty draws none.
		 */
		confirmIcon: {
			type: String,
			default: '',
		},

		/** Label of the primary button that fires the `confirm` event. */
		confirmLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Confirm'),
		},

		/** Label of the cancel button (visible during the confirm phase). */
		cancelLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Cancel'),
		},

		/** Label of the close button (visible during the result phase). */
		closeLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Close'),
		},

		/** Success message shown in the result phase after `setResult({ success: true })`. */
		successText: {
			type: String,
			default: () => t('nextcloud-vue', 'Done.'),
		},

		/**
		 * Label of a reason field in the confirm phase, such as "Reason" for a
		 * rejection. Empty shows no field. The text entered is sent with the
		 * `confirm` event as `{ reason }`.
		 */
		reasonLabel: {
			type: String,
			default: '',
		},

		/** Whether the reason field must be filled in: Confirm stays disabled while it is empty. */
		reasonRequired: {
			type: Boolean,
			default: false,
		},
	},

	emits: ['close', 'confirm'],

	data() {
		return {
			/** True between the confirm click and the parent's setResult() call. */
			loading: false,
			/** @type {{ success?: boolean, error?: string }|null} Result phase payload (null = confirm phase). */
			result: null,
			/** Auto-close timer handle for the success result phase. */
			closeTimeout: null,
			/** The text in the reason field (`reasonLabel`). */
			reason: '',
		}
	},

	computed: {
		/**
		 * Whether this confirm is destructive: `danger`, or `error` read as it
		 * (dialog-shell REQ-DG-026).
		 *
		 * @return {boolean}
		 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md#requirement-req-dg-026-the-danger-variant-for-destructive-confirms
		 */
		isDanger() {
			return this.variant === 'danger' || this.variant === 'error'
		},

		/**
		 * The confirm button's NcButton variant: `error` for a danger confirm.
		 *
		 * @return {string}
		 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md#requirement-req-dg-026-the-danger-variant-for-destructive-confirms
		 */
		buttonVariant() {
			return this.isDanger ? 'error' : this.variant
		},

		/**
		 * Whether a required reason is still empty, which keeps Confirm disabled.
		 *
		 * @return {boolean}
		 * @spec openspec/changes/endpoint-verb-actions/specs/manifest-actions/spec.md#requirement-an-api-call-action-can-ask-for-a-reason
		 */
		reasonPending() {
			return this.reasonLabel !== '' && this.reasonRequired && this.reason.trim() === ''
		},
	},

	beforeUnmount() {
		if (this.closeTimeout) {
			clearTimeout(this.closeTimeout)
		}
	},

	methods: {
		// Exposed to the template for the loading spinner's accessible name —
		// the same `methods: { t }` pattern the other dialogs in this folder
		// use (e.g. CnEditPagesModal). The prop defaults above call `t()`
		// directly at module scope, which the template cannot do.
		t,
		/**
		 * Primary-button click: enter the loading state and hand control to
		 * the parent, which performs the confirmed operation.
		 */
		executeConfirm() {
			if (!this.confirmValueMatches || this.reasonPending) {
				return
			}
			this.loading = true
			/**
			 * @event confirm Emitted when the user confirms. The parent performs
			 * the actual operation and reports back via `setResult()`. With a
			 * `reasonLabel`, the payload carries the entered text.
			 * @type {{ reason?: string }|undefined}
			 */
			if (this.reasonLabel !== '') {
				this.$emit('confirm', { reason: this.reason.trim() })
			} else {
				this.$emit('confirm')
			}
		},

		/**
		 * Report the confirmed operation's outcome. Call this from the parent
		 * after the operation completes; flips the dialog into its result
		 * phase. A success auto-closes after 2 seconds.
		 *
		 * @param {{ success?: boolean, error?: string }} resultData The outcome to display.
		 * @public
		 */
		setResult(resultData) {
			this.loading = false
			this.result = resultData
			if (resultData && resultData.success) {
				this.closeTimeout = setTimeout(() => {
					/**
					 * @event close Emitted when the dialog should close (cancel,
					 * close button, or auto-close 2s after a success result).
					 */
					this.$emit('close')
				}, 2000)
			}
		},
	},
}
</script>

<style scoped>
.cn-confirm__confirm {
	padding: 4px 0;
}

.cn-confirm__reason {
	margin-top: 8px;
}
</style>
