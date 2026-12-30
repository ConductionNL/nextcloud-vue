/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The shared unsaved-changes guard of a page. A page that uses it mounts
 * `CnLeaveConfirmDialog` while `leaveConfirmOpen` is true and answers with
 * `answerLeave`. Descendants (a tabs widget, a registered component) reach
 * the question as the injected `cnLeaveGuard`.
 *
 * @spec openspec/changes/page-shell-custom-widget/specs/page-shell/spec.md#requirement-a-dirty-component-is-guarded-on-leave
 */

export const leaveGuardMixin = {
	provide() {
		return { cnLeaveGuard: () => this.confirmLeave() }
	},

	data() {
		return { leaveConfirmOpen: false, leavePending: null }
	},

	methods: {
		/**
		 * Ask the user whether to leave. A second ask while one is open shares
		 * the first answer.
		 *
		 * @return {Promise<boolean>} True when the user chose to leave.
		 */
		confirmLeave() {
			if (this.leavePending) {
				return this.leavePending.promise
			}
			let settle
			const promise = new Promise((resolve) => {
				settle = resolve
			})
			this.leavePending = { promise, settle }
			this.leaveConfirmOpen = true
			return promise
		},

		/**
		 * Close the question with the user's answer.
		 *
		 * @param {boolean} mayLeave True to leave.
		 * @return {void}
		 */
		answerLeave(mayLeave) {
			const pending = this.leavePending
			this.leavePending = null
			this.leaveConfirmOpen = false
			if (pending) {
				pending.settle(mayLeave)
			}
		},
	},
}
