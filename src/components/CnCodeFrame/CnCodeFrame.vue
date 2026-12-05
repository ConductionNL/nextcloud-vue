<template>
	<div class="cn-code-frame">
		<p v-if="!frameUrl" class="cn-code-frame__note">
			{{ t('nextcloud-vue', 'Code for this part cannot run here.') }}
		</p>
		<p v-else-if="stopped" class="cn-code-frame__note">
			{{ t('nextcloud-vue', 'This part stopped because it tried to open another page.') }}
		</p>
		<iframe
			v-else
			ref="frame"
			class="cn-code-frame__frame"
			sandbox="allow-scripts"
			referrerpolicy="no-referrer"
			:title="frameTitle"
			:src="frameUrl"
			@load="onLoad" />
	</div>
</template>

<script>
import { getCurrentUser } from '@nextcloud/auth'
import { translate as t } from '@nextcloud/l10n'
import {
	checkCodeFrameMessage,
	codeFrameConnectMessage,
	codeFrameInputsMessage,
	createCodeFrameChannel,
} from '../../codeFrame/protocol.js'
import { createCodeFrameRequestHandler } from '../../codeFrame/requests.js'
import { safeHref } from '../../utils/safeHref.js'

/**
 * CnCodeFrame: the one place maker code runs (sandboxed-code-frame).
 *
 * A `type: custom` page with `config.code`, or a `code` widget, mounts this
 * component. It loads the document the HOST serves (CnAppRoot's
 * `codeFrameUrl` resolver, or the `codeFrameUrl` prop) into an iframe with a
 * fixed sandbox: `allow-scripts` and nothing else, no `allow` attribute, no
 * referrer. The library never writes the document itself.
 *
 * The frame runs at an opaque origin, so it cannot read the person's session.
 * After the first `load` the page posts `connect` and the declared inputs, as
 * JSON copies and never with a request token. Every message back is checked
 * (source, origin, size, channel, type, see `codeFrame/protocol.js`); a
 * checked request is emitted as `request` for the host page to decide.
 *
 * Without a resolver, without a signed-in user, or for a URL that is not
 * same-origin, it renders "Code for this part cannot run here." and creates
 * no frame. A second `load` means the frame navigated itself: the page stops
 * posting to it, removes it and says why. A message from an origin other than
 * the opaque one removes the frame the same way.
 *
 * Usage: `<CnCodeFrame page-id="plan" :inputs="['object']" :input-values="{ object }" title="Floor plan" @request="onRequest" />`
 */
export default {
	name: 'CnCodeFrame',

	inject: {
		cnCodeFrameUrl: { default: null },
		cnManifest: { default: null },
	},

	props: {
		/**
		 * The manifest page id the code belongs to, passed to the URL resolver.
		 */
		pageId: { type: String, default: '' },
		/**
		 * The widget id, for a `code` widget; empty for a code page.
		 */
		widgetId: { type: String, default: '' },
		/**
		 * The app id passed to the URL resolver.
		 */
		appId: { type: String, default: '' },
		/**
		 * The input names the manifest declares (`object`, `rows`, `route`, `user`). Only these are posted.
		 *
		 * @type {string[]}
		 */
		inputs: { type: Array, default: () => [] },
		/**
		 * The values the page has, by input name. Undeclared names are never posted.
		 */
		inputValues: { type: Object, default: () => ({}) },
		/**
		 * The frame's accessible title.
		 */
		title: { type: String, default: '' },
		/**
		 * Resolves the document URL: `({ appId, pageId, widgetId, kind }) => string`. Falls back to CnAppRoot's `codeFrameUrl`.
		 *
		 * @type {Function|null}
		 */
		codeFrameUrl: { type: Function, default: null },
		/**
		 * Theme values posted with `connect`.
		 */
		theme: { type: Object, default: () => ({}) },
		/**
		 * The record the page shows. `setField` always writes this record, never one the message names.
		 */
		object: { type: Object, default: null },
		/**
		 * That record's schema: `setField` accepts only its properties that are not `readOnly`, with a value of their type.
		 */
		schema: { type: Object, default: null },
		/**
		 * Writes the record under the person's own session (e.g. the object store's `saveObject`). Without it `setField` is dropped.
		 *
		 * @type {Function|null}
		 */
		saveObject: { type: Function, default: null },
	},

	emits: ['request', 'stopped'],

	data() {
		return {
			channel: createCodeFrameChannel(),
			loads: 0,
			stopped: false,
		}
	},

	computed: {
		/**
		 * The document URL, or '' when the frame may not be created.
		 *
		 * @return {string} The URL.
		 * @spec openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-a-code-page-or-code-widget-renders-in-a-fixed-sandbox
		 */
		frameUrl() {
			const resolver = this.codeFrameUrl || (typeof this.cnCodeFrameUrl === 'function' ? this.cnCodeFrameUrl : null)
			if (!resolver || !getCurrentUser()) {
				return ''
			}
			let url
			try {
				url = resolver({ appId: this.appId, pageId: this.pageId, widgetId: this.widgetId, kind: 'component' })
			} catch {
				return ''
			}
			if (typeof url !== 'string' || url === '' || safeHref(url) === '#') {
				return ''
			}
			try {
				const parsed = new URL(url, window.location.origin)
				return parsed.origin === window.location.origin && /^https?:$/.test(parsed.protocol) ? url : ''
			} catch {
				return ''
			}
		},

		frameTitle() {
			return this.title || t('nextcloud-vue', 'Custom code')
		},
	},

	watch: {
		inputValues: {
			deep: true,
			handler() {
				if (this.loads === 1 && !this.stopped) {
					this.post(codeFrameInputsMessage(this.channel, this.inputs, this.inputValues))
				}
			},
		},
	},

	created() {
		this.handleRequest = createCodeFrameRequestHandler({
			manifest: () => this.cnManifest,
			navigate: (location) => this.$router && this.$router.push(location),
			notify: (text, kind) => this.notify(text, kind),
			inputs: () => this.inputs,
			object: () => this.object,
			schema: () => this.schema,
			saveObject: (record) => (typeof this.saveObject === 'function' ? this.saveObject(record) : Promise.reject(new Error('no saveObject'))),
			refusedText: t('nextcloud-vue', 'You cannot change this record.'),
		})
	},

	mounted() {
		window.addEventListener('message', this.onMessage)
	},

	beforeUnmount() {
		window.removeEventListener('message', this.onMessage)
	},

	methods: {
		t,

		/**
		 * Post a message into the frame. An opaque origin has no name to target, so `*`.
		 *
		 * @param {object} message The message.
		 */
		post(message) {
			const target = this.$refs.frame && this.$refs.frame.contentWindow
			if (target && !this.stopped) {
				target.postMessage(message, '*')
			}
		},

		/**
		 * First load: connect and post the inputs. A second load: the frame navigated itself, stop it.
		 *
		 * @spec openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-the-page-checks-every-message-from-a-frame
		 */
		onLoad() {
			this.loads += 1
			if (this.loads > 1) {
				this.stop()
				return
			}
			this.post(codeFrameConnectMessage(this.channel, this.theme))
			this.post(codeFrameInputsMessage(this.channel, this.inputs, this.inputValues))
		},

		/**
		 * Stop the frame: nothing more is posted, the frame is removed and the note says why.
		 */
		stop() {
			this.stopped = true
			window.removeEventListener('message', this.onMessage)
			/**
			 * @event stopped Emitted when the frame is removed (it navigated itself, or answered from an unexpected origin).
			 */
			this.$emit('stopped')
		},

		/**
		 * Check a message; emit a checked request, remove the frame on a wrong origin.
		 *
		 * @param {MessageEvent} event The message event.
		 * @spec openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-the-page-checks-every-message-from-a-frame
		 */
		onMessage(event) {
			const frameWindow = this.$refs.frame ? this.$refs.frame.contentWindow : null
			const verdict = checkCodeFrameMessage(event, { frameWindow, channel: this.channel, kind: 'code' })
			if (!verdict.ok) {
				if (verdict.removeFrame) {
					// eslint-disable-next-line no-console -- a frame that is not sandboxed as expected is worth a trace
					console.warn('CnCodeFrame: a message came from an unexpected origin; the frame is removed')
					this.stop()
				}
				return
			}
			/**
			 * @event request A checked request from the frame (`navigate`, `notice` or `setField`) for the page to decide.
			 * @type {{type: string, channel: string}}
			 */
			this.$emit('request', verdict.message)
			this.handleRequest(verdict.message)
		},

		/**
		 * Show a frame's notice or a refusal as a toast, as plain text.
		 *
		 * @param {string} text The text.
		 * @param {'info'|'error'} kind The toast kind.
		 */
		async notify(text, kind) {
			try {
				const dialogs = await import('@nextcloud/dialogs')
				const show = kind === 'error' ? dialogs.showError : dialogs.showInfo
				if (typeof show === 'function') {
					show(text)
				}
			} catch {
				// No toast library on this host: the notice is dropped, nothing else changes.
			}
		},
	},
}
</script>

<style scoped>
.cn-code-frame {
	width: 100%;
	height: 100%;
	min-height: 120px;
}

.cn-code-frame__frame {
	display: block;
	width: 100%;
	height: 100%;
	min-height: 120px;
	border: 0;
}

.cn-code-frame__note {
	margin: 0;
	padding: 12px;
	color: var(--color-text-maxcontrast);
}
</style>
