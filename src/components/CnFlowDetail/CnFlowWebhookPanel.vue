<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<section class="cn-flow-webhook-panel" data-testid="flow-webhook-panel">
		<h4 class="cn-flow-webhook-panel__title">
			{{ t('nextcloud-vue', 'Address') }}
		</h4>
		<div v-if="address" class="cn-flow-webhook-panel__row">
			<code class="cn-flow-webhook-panel__code" data-testid="flow-webhook-address">{{ address }}</code>
			<NcButton variant="tertiary"
				:aria-label="t('nextcloud-vue', 'Copy the address')"
				:title="t('nextcloud-vue', 'Copy the address')"
				data-testid="flow-webhook-copy"
				@click="copyAddress">
				<template #icon>
					<ContentCopy :size="18" />
				</template>
			</NcButton>
		</div>
		<p v-else class="cn-flow-webhook-panel__help" data-testid="flow-webhook-no-address">
			{{ t('nextcloud-vue', 'The address appears after the first save.') }}
		</p>
		<p class="cn-flow-webhook-panel__help">
			{{ t('nextcloud-vue', 'POST with a JSON body of up to 1 MB. An unknown address answers 404.') }}
		</p>
		<p v-if="copied" class="cn-flow-webhook-panel__help" role="status">
			{{ t('nextcloud-vue', 'Address copied') }}
		</p>

		<div v-if="issued"
			class="cn-flow-webhook-panel__issued"
			data-testid="flow-board-webhook-secrets">
			<h4 class="cn-flow-webhook-panel__title">
				{{ t('nextcloud-vue', 'Key, visible once') }}
			</h4>
			<code class="cn-flow-webhook-panel__code" data-testid="flow-board-webhook-secret">{{ issued.secret }}</code>
			<p class="cn-flow-webhook-panel__help">
				{{ t('nextcloud-vue', 'Save the key now. After you close this, it is not shown again; it is stored encrypted.') }}
			</p>
			<NcButton variant="secondary" data-testid="flow-board-webhook-secrets-close" @click="onDismiss">
				{{ t('nextcloud-vue', 'Close') }}
			</NcButton>
		</div>

		<template v-if="usesKey">
			<NcButton variant="secondary"
				:disabled="locked || !token"
				data-testid="flow-webhook-new-key"
				@click="onNewKey">
				{{ t('nextcloud-vue', 'Make a new key') }}
			</NcButton>
			<p class="cn-flow-webhook-panel__help">
				{{ t('nextcloud-vue', 'A new key refuses calls made with the old one. Saving issues it.') }}
			</p>
		</template>

		<h4 class="cn-flow-webhook-panel__title">
			{{ t('nextcloud-vue', 'Authentication') }}
		</h4>
		<pre class="cn-flow-webhook-panel__code" data-testid="flow-webhook-check">{{ checkLines }}</pre>
		<p class="cn-flow-webhook-panel__help" data-testid="flow-webhook-refusal">
			{{ refusalText }}
		</p>

		<h4 class="cn-flow-webhook-panel__title">
			{{ t('nextcloud-vue', 'Run input') }}
		</h4>
		<p class="cn-flow-webhook-panel__help">
			{{ t('nextcloud-vue', 'The body is the run\'s input: a field "order" is input.order in the steps. The body is data, never a setting.') }}
		</p>

		<h4 class="cn-flow-webhook-panel__title">
			{{ t('nextcloud-vue', 'Run as') }}
		</h4>
		<p data-testid="flow-webhook-run-as">
			{{ runAs || t('nextcloud-vue', 'No account chosen') }}
		</p>
		<p class="cn-flow-webhook-panel__help">
			{{ t('nextcloud-vue', 'Every run acts as this account; without one the flow is not saved.') }}
		</p>
	</section>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { NcButton } from '@nextcloud/vue'
import ContentCopy from 'vue-material-design-icons/ContentCopy.vue'

/** The signature header the receiving endpoint reads. */
const SIGNATURE_HEADER = 'X-OpenRegister-Signature'
/** The shared-secret header the receiving endpoint reads. */
const SECRET_HEADER = 'X-OpenRegister-Secret'
/** The delivery id header read when the trigger declares no rule. */
const DELIVERY_HEADER = 'X-Delivery-Id'

/**
 * The panel of an incoming-webhook trigger on the full canvas
 * (OrFlowTriggerWebhook board): the address with a copy button, the key the
 * last save issued (shown once), "Make a new key", how a caller authenticates,
 * what the body becomes, and the account every run acts as.
 *
 * The panel only explains and asks: the server issues and rotates keys, and it
 * answers a wrong or missing signature with 404 and no run.
 *
 * CnFlowBoard renders it for the selected trigger and answers `rotate` by
 * marking the node with `rotateSecret` and saving.
 *
 * @spec openspec/changes/flow-full-canvas/specs/flow-board/spec.md
 */
export default {
	name: 'CnFlowWebhookPanel',

	components: { ContentCopy, NcButton },

	props: {
		/**
		 * The webhook trigger node, `{ id, type, config }`.
		 *
		 * @type {{id: string, type: string, config: object}}
		 */
		node: { type: Object, required: true },
		/**
		 * The address and key the last save issued for this node, or null.
		 *
		 * @type {{address: string, secret: string}|null}
		 */
		issued: { type: Object, default: null },
		/** Whether the graph is locked, which disables "Make a new key". */
		locked: { type: Boolean, default: false },
	},

	emits: ['rotate', 'dismiss'],

	data() {
		return { copied: false }
	},

	computed: {
		/** @return {object} The node's config. */
		config() {
			return this.node?.config || {}
		},

		/** @return {string} The address token, empty before the first save. */
		token() {
			return typeof this.config.token === 'string' ? this.config.token : ''
		},

		/** @return {string} The full address, empty before the first save. */
		address() {
			if (this.issued?.address) {
				return this.absolute(this.issued.address)
			}

			return this.token ? window.location.origin + generateUrl(`/apps/openregister/api/v1/flows/hooks/${this.token}`) : ''
		},

		/** @return {string} The authentication method: signature, secret, none or profile. */
		method() {
			const method = this.config.authentication
			if (method === undefined || method === null || method === '') {
				return 'signature'
			}

			return typeof method === 'string' ? method : 'profile'
		},

		/** @return {boolean} Whether callers authenticate with the key OpenRegister issued. */
		usesKey() {
			return this.method === 'signature' || this.method === 'secret'
		},

		/** @return {string} The delivery id header, the declared one or the default. */
		deliveryHeader() {
			const rule = this.config.deliveryId
			return rule && typeof rule.header === 'string' && rule.header !== '' ? rule.header : DELIVERY_HEADER
		},

		/** @return {string} The headers a caller sends, one per line. */
		checkLines() {
			const delivery = `${this.deliveryHeader}: ${t('nextcloud-vue', 'your own id per delivery')}`
			if (this.method === 'signature') {
				return `${SIGNATURE_HEADER}: ${t('nextcloud-vue', 'HMAC-SHA256 of the body under the key')}\n${delivery}`
			}
			if (this.method === 'secret') {
				return `${SECRET_HEADER}: ${t('nextcloud-vue', 'the key')}\n${delivery}`
			}
			if (this.method === 'none') {
				return t('nextcloud-vue', 'No check: anyone who knows the address can start a run.')
			}

			return t('nextcloud-vue', 'Checked by the connection profile of this trigger.')
		},

		/** @return {string} What a refused call answers, and what a repeat does. */
		refusalText() {
			const repeat = t('nextcloud-vue', 'The same delivery id within 24 hours returns the same run.')
			if (this.method === 'signature') {
				return `${t('nextcloud-vue', 'A wrong or missing signature answers 404 and starts no run.')} ${repeat}`
			}
			if (this.method === 'none') {
				return repeat
			}

			return `${t('nextcloud-vue', 'A wrong or missing key answers 401 and starts no run.')} ${repeat}`
		},

		/** @return {string} The Nextcloud user every run acts as. */
		runAs() {
			return typeof this.config.runAs === 'string' ? this.config.runAs.trim() : ''
		},
	},

	methods: {
		t,

		/**
		 * @param {string} address An address, absolute or relative to the host.
		 * @return {string} The address with the host in front.
		 */
		absolute(address) {
			return /^https?:\/\//.test(address) ? address : window.location.origin + address
		},

		/** Copy the address to the clipboard, when the browser allows it. */
		async copyAddress() {
			try {
				await navigator.clipboard.writeText(this.address)
				this.copied = true
			} catch {
				this.copied = false
			}
		},

		/** Ask for a new key. */
		onNewKey() {
			/**
			 * @event rotate Emitted when "Make a new key" is pressed; the parent marks the node and saves.
			 * @type {string}
			 */
			this.$emit('rotate', this.node.id)
		},

		/** Forget the shown key. */
		onDismiss() {
			/**
			 * @event dismiss Emitted when the shown key is closed; it is not shown again.
			 */
			this.$emit('dismiss')
		},
	},
}
</script>

<style scoped>
.cn-flow-webhook-panel {
	display: flex;
	flex-direction: column;
	gap: calc(var(--default-grid-baseline) * 2);
}

.cn-flow-webhook-panel__title {
	margin: calc(var(--default-grid-baseline) * 2) 0 0;
	font-weight: bold;
}

.cn-flow-webhook-panel__row {
	display: flex;
	align-items: center;
	gap: var(--default-grid-baseline);
}

.cn-flow-webhook-panel__code {
	overflow-wrap: anywhere;
	white-space: pre-wrap;
	margin: 0;
	padding: var(--default-grid-baseline) calc(var(--default-grid-baseline) * 2);
	border-radius: var(--border-radius);
	background: var(--color-background-dark);
	font-family: var(--font-face-monospace, monospace);
}

.cn-flow-webhook-panel__issued {
	display: flex;
	flex-direction: column;
	gap: var(--default-grid-baseline);
	padding: calc(var(--default-grid-baseline) * 2);
	border: 2px solid var(--color-warning);
	border-radius: var(--border-radius-large);
}

.cn-flow-webhook-panel__help {
	margin: 0;
	color: var(--color-text-maxcontrast);
}
</style>
