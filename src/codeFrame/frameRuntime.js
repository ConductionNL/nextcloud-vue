/**
 * @copyright Copyright (c) 2026 Conduction B.V. <info@conduction.nl>
 * @license EUPL-1.2
 *
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 */

/**
 * The frame side of a code page or code widget (sandboxed-code-frame,
 * design D6 to D8). Built without imports into
 * `dist/code-frame/frame-runtime.js`; a host inlines it into the document it
 * serves, before the maker's code.
 *
 * It exposes `window.cn` to maker code: `cn.inputs`, `cn.onInputs(fn)`,
 * `cn.navigate(page, params)`, `cn.notice(text)` and
 * `cn.setField(field, value)`. It answers only messages whose `source` is
 * `window.parent` and whose `channel` matches the one from `connect`, and
 * sets the theme values from `connect` on its own `:root`.
 *
 * This file imports nothing on purpose: the build emits it as one script.
 *
 * @spec openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-the-page-checks-every-message-from-a-frame
 */

/** A theme key the runtime sets on `:root`: a CSS custom property name. */
const THEME_KEY = /^--[a-z0-9-]+$/

/**
 * Set the theme values on the frame's `:root`.
 *
 * @param {Document} doc The frame's document.
 * @param {object} theme `{ '--color-main-text': '#222', ... }`.
 */
export function applyCodeFrameTheme(doc, theme) {
	if (!doc || !doc.documentElement || !theme || typeof theme !== 'object') {
		return
	}
	for (const [key, value] of Object.entries(theme)) {
		if (THEME_KEY.test(key) && (typeof value === 'string' || typeof value === 'number')) {
			doc.documentElement.style.setProperty(key, String(value))
		}
	}
}

/**
 * Install the frame runtime on a window and return the `cn` object.
 *
 * @param {Window} win The frame's own window.
 * @return {object} `cn`, also set as `win.cn`.
 */
export function installFrameRuntime(win) {
	let channel = null
	const listeners = []
	const cn = {
		inputs: {},
		onInputs(fn) {
			if (typeof fn === 'function') {
				listeners.push(fn)
			}
		},
		navigate(page, params) {
			send({ type: 'navigate', page, params: params || {} })
		},
		notice(text) {
			send({ type: 'notice', text: String(text) })
		},
		setField(field, value) {
			send({ type: 'setField', field, value })
		},
	}

	/**
	 * Post a request to the page, once connected.
	 *
	 * @param {object} message The request.
	 */
	function send(message) {
		if (channel === null) {
			return
		}
		win.parent.postMessage({ ...message, channel }, '*')
	}

	win.addEventListener('message', (event) => {
		if (!event || event.source !== win.parent) {
			return
		}
		const data = event.data
		if (!data || typeof data !== 'object' || typeof data.channel !== 'string') {
			return
		}
		if (data.type === 'connect') {
			if (channel === null) {
				channel = data.channel
			}
			if (data.channel === channel) {
				applyCodeFrameTheme(win.document, data.theme)
			}
			return
		}
		if (data.channel !== channel || data.type !== 'inputs') {
			return
		}
		cn.inputs = data.data && typeof data.data === 'object' ? data.data : {}
		for (const fn of listeners) {
			try {
				fn(cn.inputs)
			} catch (e) {
				// A maker's listener that throws does not stop the others.
			}
		}
	})

	win.cn = cn
	return cn
}

if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
	installFrameRuntime(window)
}
