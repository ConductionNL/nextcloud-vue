<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div class="cn-dialog-header" data-testid="cn-dialog-header">
		<div class="cn-dialog-header__text">
			<!--
				The kicker is context, not a heading and not part of the
				dialog's name (REQ-DG-023): a plain line above the title.
			-->
			<span v-if="kickerText"
				class="cn-dialog-header__kicker cn-dialog-header__eyebrow"
				data-testid="cn-dialog-eyebrow">{{ kickerText }}</span>
			<!--
				The visible title is the dialog's accessible name (REQ-DG-015,
				dialog-shell D2): an h2 with an id that CnDialog points the
				dialog's aria-labelledby at, while NcDialog's own heading leaves
				the accessibility tree, so the title is announced once.
			-->
			<h2 :id="titleId || undefined"
				class="cn-dialog-header__title"
				data-testid="cn-dialog-title">
				{{ title }}
			</h2>
			<p v-if="subtitle"
				class="cn-dialog-header__subtitle"
				data-testid="cn-dialog-subtitle">
				{{ subtitle }}
			</p>
		</div>
		<NcButton v-if="!hideClose"
			class="cn-dialog-header__close"
			:class="{ 'cn-dialog-header__close--quiet': quietClose }"
			variant="tertiary"
			:aria-label="closeLabel"
			:disabled="noClose"
			data-testid="cn-dialog-close"
			@click="onClose">
			<template #icon>
				<Close :size="20" />
			</template>
		</NcButton>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton } from '@nextcloud/vue'
import Close from 'vue-material-design-icons/Close.vue'

/**
 * CnDialogHeader - the dialog shell's header: an optional kicker, the
 * title as an h2 (the dialog's accessible name), a subtitle and the close
 * button on the title's line. `eyebrow` is read when `kicker` is empty.
 *
 * The close button emits `close` and is disabled while `noClose` is set, so a
 * dialog that is loading cannot be dismissed (REQ-DG-015).
 *
 * @spec openspec/specs/dialog-system/spec.md#requirement-a-dialog-can-carry-an-eyebrow-and-a-subtitle
 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md#requirement-req-dg-023-the-header-kicker-left-aligned-title-close-in-line
 *
 * @event close Emitted when the close button is pressed.
 */
export default {
	name: 'CnDialogHeader',

	components: { NcButton, Close },

	props: {
		/** Dialog title. */
		title: { type: String, default: '' },
		/** Context line above the title, such as the dashboard's name. */
		kicker: { type: String, default: '' },
		/** Alias of `kicker`, read when `kicker` is empty. */
		eyebrow: { type: String, default: '' },
		/** Id of the title element; CnDialog labels the dialog with it. */
		titleId: { type: String, default: '' },
		/** Sentence under the title. */
		subtitle: { type: String, default: '' },
		/** Disable the close button (a loading dialog). */
		noClose: { type: Boolean, default: false },
		/** Draw no close button at all: a dialog that cannot be closed (#2636). */
		hideClose: { type: Boolean, default: false },
		/** Accessible name of the close button. */
		closeLabel: { type: String, default: () => t('nextcloud-vue', 'Close') },
	},

	emits: ['close'],

	data() {
		return {
			// The close button draws no focus ring until the first key press:
			// the focus the dialog's focus trap gives it on open is not the
			// reader's, and a ring there read as an odd circle round the X.
			quietClose: true,
		}
	},

	computed: {
		/**
		 * The kicker, or the `eyebrow` alias when no kicker is given.
		 *
		 * @return {string}
		 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md#requirement-req-dg-023-the-header-kicker-left-aligned-title-close-in-line
		 */
		kickerText() {
			return this.kicker || this.eyebrow
		},
	},

	mounted() {
		if (typeof document !== 'undefined') {
			document.addEventListener('keydown', this.onFirstKey, true)
		}
	},

	beforeUnmount() {
		if (typeof document !== 'undefined') {
			document.removeEventListener('keydown', this.onFirstKey, true)
		}
	},

	methods: {
		/**
		 * The first key press after the dialog opened: from now on a keyboard
		 * focus on the close button shows its ring (WCAG 2.4.7).
		 *
		 * @return {void}
		 */
		onFirstKey() {
			this.quietClose = false
			document.removeEventListener('keydown', this.onFirstKey, true)
		},

		/** Forward the close button press. */
		onClose() {
			/**
			 * @event close Emitted when the close button is pressed.
			 */
			this.$emit('close')
		},
	},
}
</script>
