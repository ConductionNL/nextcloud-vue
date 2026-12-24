<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<NcDialog
		:name="name"
		:size="isBoard ? 'normal' : size"
		:noClose="noClose || loading"
		:class="frameClass"
		:style="frameStyle"
		@closing="onClosing">
		<!-- The head (header and tabs) stays put while the body scrolls under it: the dialog has one scroll, the body's. -->
		<div v-if="hasHead" class="cn-dialog__head" data-testid="cn-dialog-head">
			<!-- @slot Replaces the shell header. Slot prop `titleId`: give the title element this id, so the dialog stays labelled by it (REQ-DG-022). -->
			<slot v-if="$slots.header" name="header" :titleId="titleId" />
			<CnDialogHeader v-else-if="!headless"
				:title="name"
				:kicker="kicker"
				:eyebrow="eyebrow"
				:titleId="titleId"
				:subtitle="subtitle"
				:noClose="noClose || loading"
				:hideClose="hideClose"
				@close="onHeaderClose" />
			<!-- @slot A tab strip under the header, part of the head that stays put while the body scrolls. -->
			<slot name="tabs" />
		</div>
		<div v-for="place in noticeBlocks('top')" :key="place" class="cn-dialog__notices cn-dialog__notices--top">
			<NcNoteCard v-for="card in stateCards"
				:key="card.type"
				:type="card.type"
				class="cn-dialog__state"
				:class="[`cn-dialog__state--${card.type}`]"
				:data-testid="`cn-dialog-${card.type}`">
				<p>{{ card.text }}</p>
			</NcNoteCard>
			<!-- @slot Replaces the drawn `notices` (R1), under the header or, with `noticesPlacement: 'bottom'`, above the footer. -->
			<slot name="notice">
				<CnCardNotices :notices="notices" @noticeAction="onNoticeAction" @noticeDismiss="onNoticeDismiss" />
			</slot>
		</div>
		<!-- @slot The dialog body, below the board header. Hidden after `success` unless `keepBodyOnSuccess` is set. -->
		<slot v-if="showBody" />
		<div v-for="place in noticeBlocks('bottom')" :key="place" class="cn-dialog__notices cn-dialog__notices--bottom">
			<NcNoteCard v-for="card in stateCards"
				:key="card.type"
				:type="card.type"
				class="cn-dialog__state"
				:class="[`cn-dialog__state--${card.type}`]"
				:data-testid="`cn-dialog-${card.type}`">
				<p>{{ card.text }}</p>
			</NcNoteCard>
			<slot name="notice">
				<CnCardNotices :notices="notices" @noticeAction="onNoticeAction" @noticeDismiss="onNoticeDismiss" />
			</slot>
		</div>
		<template v-if="$slots.footer" #actions>
			<!-- @slot Replaces the whole footer: the `actions` slot and the built-in close and primary buttons. -->
			<slot name="footer" />
		</template>
		<template v-else-if="builtinButtons.length" #actions>
			<!-- With built-in buttons the `actions` slot holds tertiary actions, drawn at the start of the footer (REQ-DG-025). -->
			<div v-if="$slots.actions" class="cn-dialog__tertiary" data-testid="cn-dialog-tertiary">
				<slot name="actions" />
			</div>
			<NcButton v-if="showClose"
				:disabled="loading"
				data-cn-dialog-cancel
				data-testid="cn-dialog-close"
				@click="onClose">
				{{ closeButtonLabel }}
			</NcButton>
			<NcButton v-if="showPrimary"
				:variant="resolvedPrimaryVariant"
				:disabled="loading || primaryDisabled"
				data-testid="cn-dialog-primary"
				@click="onPrimary">
				<template v-if="loading || primaryIcon" #icon>
					<NcLoadingIcon v-if="loading" :size="20" :name="t('nextcloud-vue', 'Loading …')" />
					<CnIcon v-else :name="primaryIcon" :size="20" />
				</template>
				{{ primaryLabel }}
			</NcButton>
		</template>
		<template v-else-if="$slots.actions" #actions>
			<!-- @slot The dialog footer buttons, drawn before the built-in close and primary buttons. -->
			<slot name="actions" />
		</template>
	</NcDialog>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcDialog, NcLoadingIcon, NcNoteCard } from '@nextcloud/vue'
import CnCardNotices from '../CnCardNotices/CnCardNotices.vue'
import CnDialogHeader from '../CnDialogHeader/CnDialogHeader.vue'
import { useLook } from '../../composables/useLook.js'
import { resolveDialogWidth } from '../../utils/dialogWidths.js'
import { CnIcon } from '../CnIcon/index.js'

let titleIdCounter = 0

/**
 * CnDialog - the one place where a `Cn*` dialog turns into the
 * board dialog (screens-dialog-parity).
 *
 * In both looks it renders the shell header above the default slot
 * (dialog-shell REQ-DG-022/023): an optional kicker (`kicker`, or its alias
 * `eyebrow`), the title as an h2, a subtitle and the close button on the
 * title's line. The title is the dialog's accessible name; NcDialog's own
 * heading stays in the DOM, visually hidden and out of the accessibility
 * tree. `headless` leaves the header out. The look changes sizes and colours
 * only: in the Nextcloud look it is `NcDialog` with the caller's `size`; in
 * the board look it passes `size="normal"`, puts `cn-look-board` and
 * `cn-dialog-board` on the teleported container (a class on CnAppRoot cannot
 * reach it) and sets `--cn-dialog-width` from the width role.
 *
 * Other attributes (`open`, `data-testid`, listeners such as `update:open`)
 * fall through to NcDialog.
 *
 * It is also the shell for a hand-built dialog, so the dialog does not redraw
 * the same state cards and footer. All of this is opt-in; without these props
 * the dialog renders as before.
 *
 * - `loading` disables the footer buttons, draws a loading icon on the primary
 *   button and blocks closing.
 * - `error` draws an error note card in the notice block (see `noticesPlacement`).
 * - `success` draws a success note card (the string, or `successText`), hides
 *   the body (unless `keepBodyOnSuccess`), hides the primary button and turns
 *   the cancel button into a close button.
 * - `showClose` draws the built-in cancel/close button (`close` event);
 *   `primaryLabel` draws the primary button (`primary` event).
 * - The `header` slot replaces the header, the `footer` slot the whole footer.
 *
 * ```vue
 * <CnDialog
 *   :name="t('myapp', 'Lock object')"
 *   :loading="loading"
 *   :error="error"
 *   :success="success"
 *   :success-text="t('myapp', 'Object locked')"
 *   show-close
 *   :primary-label="t('myapp', 'Lock')"
 *   primary-icon="LockOutline"
 *   @primary="lock"
 *   @close="close"
 *   @closing="close">
 *   <NcTextField v-model="process" :label="t('myapp', 'Process name')" />
 * </CnDialog>
 * ```
 *
 * @spec openspec/specs/dialog-system/spec.md
 *
 * @event closing Emitted when the dialog asks to close (close button, Escape, backdrop). Blocked while `noClose` or `loading` is set.
 * @event close Emitted when the built-in cancel/close footer button is clicked.
 * @event primary Emitted when the built-in primary footer button is clicked while it is enabled.
 * @slot default The dialog body, below the board header.
 * @slot header Replaces the board header, or adds content above the body in the Nextcloud look.
 * @slot tabs A tab strip under the header; it stays put with the header while the body scrolls.
 * @slot actions The dialog footer buttons. With the built-in close or primary button they are tertiary actions at the start of the footer.
 * @slot footer Replaces the whole footer.
 */
export default {
	name: 'CnDialog',

	components: { NcButton, NcDialog, NcLoadingIcon, NcNoteCard, CnCardNotices, CnDialogHeader, CnIcon },

	props: {
		/** Dialog title; also the accessible name. */
		name: { type: String, required: true },
		/** NcDialog size, used in the Nextcloud look only. */
		size: { type: String, default: 'small' },
		/** Block closing while an operation runs. */
		noClose: { type: Boolean, default: false },
		/**
		 * Draw no close button in the board header: the dialog cannot be
		 * closed at all, rather than for a moment (#2636). Use with noClose.
		 */
		hideClose: { type: Boolean, default: false },
		/** The look; unset follows the injected `cnLook`. */
		look: { type: String, default: undefined },
		/** Width role in the board look (`confirm`, `form`, `wizard`). */
		width: { type: String, default: '' },
		/** The component's own default width role. */
		defaultWidth: { type: String, default: 'form' },
		/** Context line above the title, such as the dashboard's name (REQ-DG-023). */
		kicker: { type: String, default: '' },
		/** Alias of `kicker`, read when `kicker` is empty. */
		eyebrow: { type: String, default: '' },
		/** Sentence under the title (board look). */
		subtitle: { type: String, default: '' },
		/**
		 * Leave out the shell header: the body draws its own title and close
		 * button (CnUserSettingsDialog). `name` stays the accessible name.
		 */
		headless: { type: Boolean, default: false },
		/**
		 * The dialog's state banners (R1): each a `notice` content
		 * (`{ variant, role?, layout?, title?, text, actions?, dismissible? }`),
		 * such as the refusal a save answered.
		 *
		 * @type {Array<object>}
		 */
		notices: { type: Array, default: () => [] },
		/** Where the notices go: `top` (under the header) or `bottom` (above the footer buttons). */
		noticesPlacement: { type: String, default: 'top' },
		/**
		 * An operation is in flight: disables the footer buttons, draws a
		 * loading icon on the primary button and blocks closing.
		 */
		loading: { type: Boolean, default: false },
		/** Error message drawn in an error note card with the notices (see `noticesPlacement`). Empty draws none. */
		error: { type: String, default: '' },
		/**
		 * The operation succeeded. `true` draws `successText`, a string draws
		 * itself. Hides the body (see `keepBodyOnSuccess`) and the primary
		 * button, and the cancel button reads `closeLabel`.
		 *
		 * @type {boolean|string}
		 */
		success: { type: [Boolean, String], default: false },
		/** Success message used when `success` is `true`. Empty falls back to "Done.". */
		successText: { type: String, default: '' },
		/** Keep the body visible after `success`. */
		keepBodyOnSuccess: { type: Boolean, default: false },
		/** Draw the built-in cancel/close footer button, which emits `close`. */
		showClose: { type: Boolean, default: false },
		/** Label of the built-in cancel button before success. Empty falls back to "Cancel". */
		cancelLabel: { type: String, default: '' },
		/** Label of the built-in close button after success. Empty falls back to "Close". */
		closeLabel: { type: String, default: '' },
		/** Label of the built-in primary footer button, which emits `primary`. Empty draws no primary button. */
		primaryLabel: { type: String, default: '' },
		/** Variant of the built-in primary button. Use `error` for a destructive action. */
		primaryVariant: {
			type: String,
			default: 'primary',
			validator: (v) => ['primary', 'secondary', 'tertiary', 'error', 'warning', 'success'].includes(v),
		},

		/** A CnIcon name drawn on the primary button when it is not loading. Empty draws none. */
		primaryIcon: { type: String, default: '' },
		/** Disable the primary button, e.g. while the form is incomplete. */
		primaryDisabled: { type: Boolean, default: false },
		/**
		 * `default` or `danger` (REQ-DG-026); `error` is read as `danger`. A
		 * danger dialog fills its primary with the danger colour and puts the
		 * focus on Cancel when it opens, so Enter on open destroys nothing.
		 */
		variant: {
			type: String,
			default: 'default',
			validator: (v) => ['default', 'danger', 'error'].includes(v),
		},
	},

	emits: ['closing', 'close', 'primary', 'notice-action', 'notice-dismiss'],

	setup(props) {
		const { isBoard, lookClass } = useLook(props)
		titleIdCounter += 1
		return { isBoard, lookClass, titleId: `cn-dialog-title-${titleIdCounter}` }
	},

	computed: {
		/** @return {boolean} Whether the `notices` prop holds any. */
		hasNotices() {
			return Array.isArray(this.notices) && this.notices.length > 0
		},

		/** @return {string} The success note card text, or '' for none. */
		successMessage() {
			if (typeof this.success === 'string') {
				return this.success
			}
			return this.success ? (this.successText || t('nextcloud-vue', 'Done.')) : ''
		},

		/**
		 * The state note cards to draw, inside the notice block (so they follow
		 * `noticesPlacement`). A list rather than `v-if`, so a dialog without
		 * state renders no placeholder and keeps its markup.
		 *
		 * @return {Array<{type: string, text: string}>}
		 */
		stateCards() {
			const cards = []
			if (this.successMessage) {
				cards.push({ type: 'success', text: this.successMessage })
			}
			if (this.error) {
				cards.push({ type: 'error', text: this.error })
			}
			return cards
		},

		/** @return {string[]} The built-in footer buttons to draw: `close` and/or `primary`. */
		builtinButtons() {
			const buttons = []
			if (this.showClose) {
				buttons.push('close')
			}
			if (this.showPrimary) {
				buttons.push('primary')
			}
			return buttons
		},

		/** @return {boolean} Whether the default slot is drawn. */
		showBody() {
			return !this.successMessage || this.keepBodyOnSuccess
		},

		/** @return {boolean} Whether the primary button is drawn. */
		showPrimary() {
			return this.primaryLabel !== '' && !this.successMessage
		},

		/** @return {string} The built-in cancel/close button label. */
		closeButtonLabel() {
			return this.successMessage
				? (this.closeLabel || t('nextcloud-vue', 'Close'))
				: (this.cancelLabel || t('nextcloud-vue', 'Cancel'))
		},

		resolvedWidth() {
			return resolveDialogWidth(this.width, this.defaultWidth)
		},

		/**
		 * Whether the shell draws the header (dialog-shell REQ-DG-022): always,
		 * unless the dialog is headless. A filled `header` slot is the header too.
		 *
		 * @return {boolean}
		 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md#requirement-req-dg-022-one-dialog-shell-for-every-conduction-dialog
		 */
		hasShellHeader() {
			return !this.headless || Boolean(this.$slots.header)
		},

		/**
		 * Whether the head is drawn: a header, or a tab strip.
		 *
		 * @return {boolean}
		 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md
		 */
		hasHead() {
			return this.hasShellHeader || Boolean(this.$slots.tabs)
		},

		/**
		 * Whether this is a destructive confirm (REQ-DG-026).
		 *
		 * @return {boolean}
		 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md#requirement-req-dg-026-the-danger-variant-for-destructive-confirms
		 */
		isDanger() {
			return this.variant === 'danger' || this.variant === 'error'
		},

		/**
		 * The built-in primary's NcButton variant: `error` for a danger dialog.
		 *
		 * @return {string}
		 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md#requirement-req-dg-026-the-danger-variant-for-destructive-confirms
		 */
		resolvedPrimaryVariant() {
			return this.isDanger ? 'error' : this.primaryVariant
		},

		/**
		 * Whether the dialog has footer content: the `footer` or `actions`
		 * slot, a built-in button, or NcDialog `buttons` passed through.
		 * Without it NcDialog still renders its empty footer box, so the
		 * frame is marked to leave it out (no hairline, no empty strip).
		 *
		 * @return {boolean}
		 * @spec openspec/specs/dialog-system/spec.md
		 */
		hasFooter() {
			const passed = this.$attrs.buttons
			return Boolean(this.$slots.footer || this.$slots.actions)
				|| this.builtinButtons.length > 0
				|| (Array.isArray(passed) && passed.length > 0)
		},

		frameClass() {
			const shell = this.hasShellHeader ? ['cn-dialog', 'cn-dialog--shell'] : ['cn-dialog']
			if (this.isDanger) {
				shell.push('cn-dialog--danger')
			}
			if (!this.hasFooter) {
				shell.push('cn-dialog--no-footer')
			}
			return this.isBoard
				? [...shell, this.lookClass, 'cn-dialog-board', `cn-dialog-board--${this.resolvedWidth.role}`]
				: shell
		},

		frameStyle() {
			return this.isBoard ? { '--cn-dialog-width': `${this.resolvedWidth.px}px` } : null
		},
	},

	created() {
		// Not reactive: the one-shot focus-on-Cancel state of a danger dialog.
		this.cancelFocusArmed = false
		this.cancelFocusCleanup = null
		this.focusReturnTarget = null
	},

	mounted() {
		this.labelByTitle()
		this.focusCancelOnOpen()
	},

	updated() {
		this.labelByTitle()
		this.focusCancelOnOpen()
	},

	beforeUnmount() {
		if (this.cancelFocusCleanup) {
			this.cancelFocusCleanup()
		}
	},

	unmounted() {
		this.returnFocusToTrigger()
	},

	methods: {
		t,

		/**
		 * Label the dialog by its visible title (REQ-DG-015, dialog-shell D2).
		 *
		 * NcDialog renders its own heading and points the modal's
		 * `aria-labelledby` at it, with no prop to change that. Once the
		 * dialog is in the DOM, the modal element is pointed at the shell
		 * title instead and NcDialog's heading leaves the accessibility tree,
		 * so the title a sighted user reads is the name, announced once. A
		 * headless dialog, or a header slot without the `titleId`, keeps
		 * NcDialog's heading as the name.
		 *
		 * @return {void}
		 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md#requirement-req-dg-015-accessibility-focus-trap-aria-and-dismissal-prevention-during-loading
		 */
		labelByTitle() {
			this.$nextTick(() => {
				if (typeof document === 'undefined') {
					return
				}
				const title = document.getElementById(this.titleId)
				const modal = title ? title.closest('[role="dialog"]') : null
				if (!modal) {
					return
				}
				modal.setAttribute('aria-labelledby', this.titleId)
				const ncHeading = modal.querySelector('.dialog__name')
				if (ncHeading) {
					ncHeading.setAttribute('aria-hidden', 'true')
				}
			})
		},

		/**
		 * The notice block to draw at one place: one entry when the notices go
		 * there, else none. A list rather than `v-if`, so a dialog without
		 * notices renders no placeholder and keeps its markup.
		 *
		 * @param {string} place `top` or `bottom`.
		 * @return {string[]} `[place]` or `[]`.
		 * @spec openspec/specs/card-state-notices/spec.md#requirement-a-card-draws-its-notices-at-the-top
		 */
		noticeBlocks(place) {
			const at = this.noticesPlacement === 'bottom' ? 'bottom' : 'top'
			return at === place && (this.$slots.notice || this.hasNotices || this.stateCards.length > 0) ? [place] : []
		},

		/**
		 * Forward a close request.
		 *
		 * @param {unknown} [result] The NcDialog closing payload.
		 */
		onClosing(result) {
			/**
			 * @event closing Emitted when the dialog asks to close (close button, Escape, backdrop). Blocked while `noClose` or `loading` is set.
			 */
			this.$emit('closing', result)
		},

		/**
		 * Put the focus on Cancel when a danger dialog opens (REQ-DG-026).
		 *
		 * NcModal's focus trap focuses the first tabbable element (the header's
		 * close button) once its open transition ends, and takes no initial
		 * focus. So the Cancel button (marked `data-cn-dialog-cancel`) is
		 * focused now, and the first focus the trap moves elsewhere inside the
		 * dialog within a second is sent back to Cancel. Runs once per mount.
		 *
		 * @return {void}
		 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md#requirement-req-dg-026-the-danger-variant-for-destructive-confirms
		 */
		focusCancelOnOpen() {
			if (!this.isDanger || this.cancelFocusArmed || typeof document === 'undefined') {
				return
			}
			this.$nextTick(() => {
				const title = document.getElementById(this.titleId)
				const modal = title ? title.closest('[role="dialog"]') : null
				if (!modal || this.cancelFocusArmed) {
					return
				}
				const cancel = () => modal.querySelector('[data-cn-dialog-cancel]')
				if (!cancel()) {
					return
				}
				this.cancelFocusArmed = true
				const before = document.activeElement
				this.focusReturnTarget = before && before !== document.body && !modal.contains(before) ? before : null
				const focusCancel = () => {
					const button = cancel()
					if (button && document.activeElement !== button) {
						button.focus()
					}
				}
				let timer = null
				const listener = { onFocusIn: null }
				const cleanup = () => {
					document.removeEventListener('focusin', listener.onFocusIn, true)
					clearTimeout(timer)
					this.cancelFocusCleanup = null
				}
				listener.onFocusIn = (event) => {
					if (event.target === cancel() || !modal.contains(event.target)) {
						return
					}
					cleanup()
					focusCancel()
				}
				document.addEventListener('focusin', listener.onFocusIn, true)
				timer = setTimeout(cleanup, 1000)
				this.cancelFocusCleanup = cleanup
				focusCancel()
			})
		},

		/**
		 * Give the focus back to the element that opened a danger dialog
		 * (dialog-system, focus returns to the trigger). NcModal's focus trap
		 * returns it to what was focused when the trap started, which is
		 * Cancel once `focusCancelOnOpen` moved it there, and Cancel is gone.
		 * Leaves the focus alone when something else already took it.
		 *
		 * @return {void}
		 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md#requirement-req-dg-015-accessibility-focus-trap-aria-and-dismissal-prevention-during-loading
		 */
		returnFocusToTrigger() {
			const target = this.focusReturnTarget
			this.focusReturnTarget = null
			if (!target || typeof document === 'undefined') {
				return
			}
			setTimeout(() => {
				const active = document.activeElement
				if (target.isConnected && (!active || active === document.body)) {
					target.focus()
				}
			}, 0)
		},

		/**
		 * The header's close button: ask to close as NcModal's own close
		 * button did, which the shell header replaces in both looks. It emits
		 * `closing`, and tells a `v-model:open` / `@update:open` caller that
		 * the dialog closes (that listener falls through to NcDialog, so it is
		 * called here). Blocked while `noClose` or `loading` is set.
		 *
		 * @return {void}
		 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md#requirement-req-dg-023-the-header-kicker-left-aligned-title-close-in-line
		 */
		onHeaderClose() {
			if (this.noClose || this.loading) {
				return
			}
			this.onClosing()
			const updateOpen = this.$attrs['onUpdate:open']
			for (const listener of [].concat(updateOpen || [])) {
				if (typeof listener === 'function') {
					listener(false)
				}
			}
		},

		/**
		 * Forward a notice's action button.
		 *
		 * @param {object} entry The clicked action.
		 * @param {object} notice The notice it belongs to.
		 */
		onNoticeAction(entry, notice) {
			/**
			 * @event notice-action Emitted when a notice's action button is clicked, with `(entry, notice)`.
			 */
			this.$emit('notice-action', entry, notice)
		},

		/**
		 * Forward a dismissed notice.
		 *
		 * @param {object} notice The dismissed notice.
		 */
		onNoticeDismiss(notice) {
			/**
			 * @event notice-dismiss Emitted when a dismissible notice is closed, with the notice.
			 */
			this.$emit('notice-dismiss', notice)
		},

		/** Forward a click on the built-in cancel/close button. */
		onClose() {
			/**
			 * @event close Emitted when the built-in cancel/close footer button is clicked.
			 */
			this.$emit('close')
		},

		/** Forward a click on the built-in primary button while it is enabled. */
		onPrimary() {
			if (this.loading || this.primaryDisabled) {
				return
			}
			/**
			 * @event primary Emitted when the built-in primary footer button is clicked while it is enabled.
			 */
			this.$emit('primary')
		},
	},
}
</script>
