<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<section v-if="card"
		class="cn-flow-dry-run cn-flow-dry-run--card"
		:aria-label="title"
		data-testid="flow-dry-run-card">
		<h3 class="cn-flow-dry-run__title">
			{{ t('nextcloud-vue', 'Test: a trial run without carrying anything out') }}
		</h3>
		<p class="cn-flow-dry-run__intro" data-testid="flow-dry-run-note">
			<InformationOutline :size="18" />
			<span>{{ t('nextcloud-vue', 'Nothing was sent or changed; the saved flow was worked through, not the canvas.') }}</span>
		</p>
		<p v-if="result.error"
			class="cn-flow-dry-run__error"
			role="alert"
			data-testid="flow-dry-run-error">
			{{ result.error }}
		</p>
		<table class="cn-flow-dry-run__table">
			<thead>
				<tr>
					<th scope="col">
						{{ subjectHead }}
					</th>
					<th scope="col">
						{{ t('nextcloud-vue', 'Step') }}
					</th>
					<th scope="col">
						{{ t('nextcloud-vue', 'Would do') }}
					</th>
				</tr>
			</thead>
			<tbody>
				<tr v-for="(step, index) in steps"
					:key="`${index}-${step.nodeId}`"
					data-testid="flow-dry-run-row">
					<td>
						<strong v-if="index === 0">{{ subjectName }}</strong>
					</td>
					<td>{{ step.label || step.type || step.nodeId }}</td>
					<td>
						<CnStatusBadge :label="outcomeOf(step).label" :variant="outcomeOf(step).variant" size="small" />
						{{ wouldDo(step) }}
					</td>
				</tr>
			</tbody>
		</table>
		<div class="cn-flow-dry-run__foot">
			<span class="cn-flow-dry-run__count">{{ n('nextcloud-vue', '%n step', '%n steps', steps.length) }}</span>
			<NcButton data-testid="flow-dry-run-again" @click="$emit('again')">
				<template #icon>
					<Autorenew :size="18" />
				</template>
				{{ t('nextcloud-vue', 'Test again') }}
			</NcButton>
			<NcButton variant="primary" data-testid="flow-dry-run-close" @click="$emit('close')">
				{{ t('nextcloud-vue', 'Close') }}
			</NcButton>
		</div>
	</section>
	<section v-else
		class="cn-flow-dry-run"
		:aria-label="title"
		data-testid="flow-dry-run-result">
		<div class="cn-flow-dry-run__head">
			<h3 class="cn-flow-dry-run__title">
				{{ title }}
			</h3>
			<NcButton variant="tertiary" data-testid="flow-dry-run-close" @click="$emit('close')">
				{{ t('nextcloud-vue', 'Close') }}
			</NcButton>
		</div>
		<p class="cn-flow-dry-run__note" data-testid="flow-dry-run-note">
			{{ t('nextcloud-vue', 'Nothing was changed or sent.') }}
		</p>
		<p v-if="result.error"
			class="cn-flow-dry-run__error"
			role="alert"
			data-testid="flow-dry-run-error">
			{{ result.error }}
		</p>
		<ol class="cn-flow-dry-run__steps">
			<li v-for="(step, index) in steps"
				:key="`${index}-${step.nodeId}`"
				class="cn-flow-dry-run__step"
				data-testid="flow-dry-run-step">
				<span class="cn-flow-dry-run__step-name">{{ step.label || step.type || step.nodeId }}</span>
				<span v-if="step.error" class="cn-flow-dry-run__error" data-testid="flow-dry-run-step-error">{{ step.error }}</span>
				<span v-if="summaryOf(step)" class="cn-flow-dry-run__summary">{{ summaryOf(step) }}</span>
				<ul v-if="changesOf(step).length > 0" class="cn-flow-dry-run__list">
					<li v-for="change in changesOf(step)" :key="change.field" data-testid="flow-dry-run-change">
						{{ change.field }}: {{ valueText(change.value) }}
					</li>
				</ul>
				<ul v-if="messagesOf(step).length > 0" class="cn-flow-dry-run__list">
					<li v-for="(message, m) in messagesOf(step)" :key="m" data-testid="flow-dry-run-message">
						{{ t('nextcloud-vue', 'To {recipients}', { recipients: (message.to || []).join(', ') }) }}<template v-if="message.subject">
							· {{ message.subject }}
						</template>
					</li>
				</ul>
			</li>
		</ol>
	</section>
</template>

<script>
import { translatePlural as n, translate as t } from '@nextcloud/l10n'
import { NcButton } from '@nextcloud/vue'
import Autorenew from 'vue-material-design-icons/Autorenew.vue'
import InformationOutline from 'vue-material-design-icons/InformationOutline.vue'
import { CnStatusBadge } from '../CnStatusBadge/index.js'

/**
 * CnFlowDryRunResult — what trying a flow with a record showed: every step
 * the flow reached, in order, what it did (a step without side effects) or
 * would do (any other step), the fields it would change and the messages it
 * would send. Drawn beside the canvas by CnFlowBoard (DqFlow "Testen met een
 * zaak"). Nothing was changed or sent, and the panel says so. With `card` it
 * is the test run card of board OrFlowTestrunKaart: the same answer as a table.
 *
 * @spec openspec/specs/flow-test-with-a-record/spec.md#requirement-the-result-shows-each-step-beside-the-canvas
 */
export default {
	name: 'CnFlowDryRunResult',

	components: { Autorenew, CnStatusBadge, InformationOutline, NcButton },

	props: {
		/**
		 * OpenRegister's dry-run answer: `{ status, error?, steps: [{ nodeId,
		 * type, label, status, error?, preview: { performed, summary?, changes?,
		 * messages? } }] }`.
		 */
		result: {
			type: Object,
			required: true,
		},

		/** Draw the test run card, a table with Test again. */
		card: {
			type: Boolean,
			default: false,
		},
	},

	emits: ['close', 'again'],

	computed: {
		/** @return {Array<object>} The steps reached, in order. */
		steps() {
			return Array.isArray(this.result.steps) ? this.result.steps : []
		},

		/** @return {string} The panel's heading. */
		title() {
			return t('nextcloud-vue', 'Test result')
		},

		/** @return {boolean} Whether the flow was tried on an example payload. */
		onPayload() {
			return this.result.subject?.payload !== undefined
		},

		/** @return {string} The head of the first column. */
		subjectHead() {
			return this.onPayload ? t('nextcloud-vue', 'Example') : t('nextcloud-vue', 'Record')
		},

		/** @return {string} What the flow was tried on. */
		subjectName() {
			return this.onPayload ? t('nextcloud-vue', 'Example payload') : (this.result.subject?.label || this.result.subject?.uuid || '')
		},
	},

	methods: {
		t,
		n,

		/**
		 * @param {object} step A step.
		 * @return {{label: string, variant: string}} How the step came out.
		 */
		outcomeOf(step) {
			if (step.status === 'failed') {
				return { label: t('nextcloud-vue', 'Would fail'), variant: 'error' }
			}
			if (step.status === 'skipped') {
				return { label: t('nextcloud-vue', 'Skipped'), variant: 'default' }
			}
			if (step.status === 'pinned') {
				return { label: t('nextcloud-vue', 'Pinned output used'), variant: 'default' }
			}

			return { label: t('nextcloud-vue', 'Would succeed'), variant: 'success' }
		},

		/**
		 * @param {object} step A step.
		 * @return {string} What it would do, with the fields and messages it names.
		 */
		wouldDo(step) {
			const fields = this.changesOf(step).map((change) => `${change.field}: ${this.valueText(change.value)}`)
			const messages = this.messagesOf(step).map((message) => t('nextcloud-vue', 'To {recipients}', { recipients: (message.to || []).join(', ') }))

			return [step.error, this.summaryOf(step), ...fields, ...messages].filter(Boolean).join(' · ')
		},

		/**
		 * @param {object} step A step.
		 * @return {string} What it did or would do.
		 */
		summaryOf(step) {
			if (step.status === 'pinned') {
				return t('nextcloud-vue', 'The step did not run; its pinned output was used.')
			}

			return (step.preview && step.preview.summary) || ''
		},

		/**
		 * @param {object} step A step.
		 * @return {Array<{field: string, value: unknown}>} The fields it would change.
		 */
		changesOf(step) {
			return step.preview && Array.isArray(step.preview.changes) ? step.preview.changes : []
		},

		/**
		 * @param {object} step A step.
		 * @return {Array<object>} The messages it would send.
		 */
		messagesOf(step) {
			return step.preview && Array.isArray(step.preview.messages) ? step.preview.messages : []
		},

		/**
		 * @param {unknown} value A field value.
		 * @return {string} It as text.
		 */
		valueText(value) {
			return value !== null && typeof value === 'object' ? JSON.stringify(value) : String(value ?? '')
		},
	},
}
</script>

<style scoped>
.cn-flow-dry-run {
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.cn-flow-dry-run--card {
	gap: 12px;
}

.cn-flow-dry-run__intro {
	display: flex;
	align-items: flex-start;
	gap: 8px;
	margin: 0;
	font-size: 13px;
}

.cn-flow-dry-run__table {
	inline-size: 100%;
	border-collapse: collapse;
	font-size: 13px;
	table-layout: fixed;
	overflow-wrap: anywhere;
}

.cn-flow-dry-run__table th {
	color: var(--color-text-maxcontrast);
	font-weight: 600;
	text-align: start;
}

.cn-flow-dry-run__table th,
.cn-flow-dry-run__table td {
	padding: 6px 8px 6px 0;
	border-block-end: 1px solid var(--color-border);
	vertical-align: top;
}

.cn-flow-dry-run__foot {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

.cn-flow-dry-run__count {
	flex: 1 1 auto;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-flow-dry-run__head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
}

.cn-flow-dry-run__title {
	margin: 0;
	font-size: 15px;
	font-weight: 700;
}

.cn-flow-dry-run__note {
	margin: 0;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-flow-dry-run__error {
	margin: 0;
	color: var(--color-error-text, var(--color-error));
}

.cn-flow-dry-run__steps {
	display: flex;
	flex-direction: column;
	gap: 10px;
	margin: 0;
	padding-inline-start: 20px;
}

.cn-flow-dry-run__step {
	display: flex;
	flex-direction: column;
	gap: 2px;
}

.cn-flow-dry-run__step-name {
	font-weight: 600;
}

.cn-flow-dry-run__summary,
.cn-flow-dry-run__list {
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-flow-dry-run__list {
	margin: 0;
	padding-inline-start: 16px;
}
</style>
