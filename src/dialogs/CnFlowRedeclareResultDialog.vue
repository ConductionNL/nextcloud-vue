<!--
  CnFlowRedeclareResultDialog — what "Take over declaration" did, per flow.

  A bulk take-over is not all or nothing: the server answers per flow, so a
  caller with a grant for one runAs account and not for another sees which
  flows moved to them and why the others did not.

  SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
  SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<CnDialog :name="t('nextcloud-vue', 'Take over declaration')"
		size="normal"
		data-testid="flow-redeclare-result"
		@closing="$emit('close')">
		<ul class="cn-flow-redeclare-result">
			<li v-for="row in rows"
				:key="row.flow"
				:class="`cn-flow-redeclare-result__row--${row.status}`"
				data-testid="flow-redeclare-result-row">
				<span class="cn-flow-redeclare-result__name">{{ row.name }}</span>
				<span class="cn-flow-redeclare-result__outcome">{{ row.outcome }}</span>
			</li>
		</ul>
		<template #actions>
			<NcButton variant="primary" data-testid="flow-redeclare-result-close" @click="$emit('close')">
				{{ t('nextcloud-vue', 'Close') }}
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton } from '@nextcloud/vue'
import CnDialog from '../components/CnDialog/CnDialog.vue'

/**
 * The per-flow result of a runAs take-over: taken over, or refused with the
 * server's reason. Opened by the flow list after its bulk action.
 */
export default {
	name: 'CnFlowRedeclareResultDialog',

	components: { CnDialog, NcButton },

	props: {
		/**
		 * The server's answer, one entry per flow.
		 *
		 * @type {Array<{flow: string, status: string, reason: string|null, detail: string|null}>}
		 */
		results: {
			type: Array,
			default: () => [],
		},

		/**
		 * The flows the action ran on, to name each result by its flow's name.
		 *
		 * @type {Array<{id?: string, uuid?: string, name?: string}>}
		 */
		flows: {
			type: Array,
			default: () => [],
		},
	},

	/**
	 * @event close The dialog was closed.
	 */
	emits: ['close'],

	computed: {
		/**
		 * @return {Array<{flow: string, status: string, name: string, outcome: string}>} One display row per result.
		 */
		rows() {
			const names = new Map(this.flows.map((flow) => [String(flow.uuid || flow.id || ''), flow.name || '']))
			return this.results.map((result) => ({
				flow: String(result.flow),
				status: result.status === 'ok' ? 'ok' : 'refused',
				name: names.get(String(result.flow)) || String(result.flow),
				outcome: result.status === 'ok'
					? t('nextcloud-vue', 'Taken over')
					: t('nextcloud-vue', 'Refused: {reason}', { reason: result.detail || result.reason || '' }),
			}))
		},
	},

	methods: { t },
}
</script>

<style scoped>
.cn-flow-redeclare-result {
	list-style: none;
	margin: 0;
	padding: 0;
}

.cn-flow-redeclare-result li {
	display: flex;
	justify-content: space-between;
	gap: var(--default-grid-baseline, 4px);
	padding: calc(2 * var(--default-grid-baseline, 4px)) 0;
	border-bottom: 1px solid var(--color-border);
}

.cn-flow-redeclare-result__row--refused .cn-flow-redeclare-result__outcome {
	color: var(--color-error-text);
}
</style>
