/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Open an `open-form` action's dialog from code, outside any page, and wait
 * for what it saves. This is how an app shows its own create form on another
 * app's page, such as Nextcloud Mail, without drawing a button there.
 *
 * @module utils/openActionForm
 */

import { createApp, h } from 'vue'
import CnActionButtons from '../components/CnActionButtons/CnActionButtons.vue'

/**
 * Mount the action's form dialog and resolve with the created object, or
 * with null when the dialog closes without one (cancel, close, or a schema
 * that could not be read).
 *
 * The dialog is the one `CnActionButtons` shows for the action on the app's
 * own pages, so `includeFields`, `fieldOverrides`, `props` seeds, a
 * `createOverride` and the success toast all behave the same. Its button bar
 * is not shown. Nothing provides what `CnAppRoot` would, so the caller hands a
 * `setup(app)` that installs pinia and provides `cnManifest`, `cnRegistry`,
 * `cnTranslate` and `cnLook` as its pages have them.
 *
 * @param {object} action The `open-form` action (`register`, `schema`, ...).
 * @param {{setup?: function(object): void}} [options] `setup` receives the Vue app before it mounts.
 * @return {Promise<object|null>} The created object, or null.
 * @spec openspec/changes/open-action-form/specs/open-action-form/spec.md
 */
export function openActionForm(action, options = {}) {
	return new Promise((resolve) => {
		const host = document.createElement('div')
		// Only the button bar lives here; the dialog teleports to <body>.
		host.style.display = 'none'
		document.body.appendChild(host)
		let app = null
		let settled = false
		const finish = (created) => {
			if (settled) {
				return
			}
			settled = true
			app.unmount()
			host.remove()
			resolve(created || null)
		}
		app = createApp({
			mounted() {
				const buttons = this.$refs.buttons
				buttons.$watch('formEntry', (entry) => {
					if (entry === null) {
						finish(null)
					}
				})
				Promise.resolve(buttons.openForm(action)).catch(() => finish(null))
			},
			render() {
				return h(CnActionButtons, { ref: 'buttons', actions: [action], onCreated: finish })
			},
		})
		if (typeof options.setup === 'function') {
			options.setup(app)
		}
		app.mount(host)
	})
}
