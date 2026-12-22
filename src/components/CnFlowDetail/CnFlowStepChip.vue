<!--
  CnFlowStepChip — the icon chip that says what kind of step a step is, by
  colour and icon. The kind is never said by colour alone: the chip is
  decorative and the step's accessible name carries the kind in words.

  SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
  SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<span class="cn-flow-step-chip"
		:class="`cn-flow-step-chip--${kind}`"
		aria-hidden="true"
		data-testid="flow-step-chip">
		<component :is="icon" :size="size" />
	</span>
</template>

<script>
import Account from 'vue-material-design-icons/Account.vue'
import CallSplit from 'vue-material-design-icons/CallSplit.vue'
import Cog from 'vue-material-design-icons/Cog.vue'
import Connection from 'vue-material-design-icons/Connection.vue'
import Database from 'vue-material-design-icons/Database.vue'
import EmailOutline from 'vue-material-design-icons/EmailOutline.vue'
import Flag from 'vue-material-design-icons/Flag.vue'
import LightningBolt from 'vue-material-design-icons/LightningBolt.vue'
import Star from 'vue-material-design-icons/Star.vue'
import { flowStepKind } from '../../utils/flowStepKind.js'

const ICONS = {
	trigger: LightningBolt,
	logic: CallSplit,
	human: Account,
	messaging: EmailOutline,
	objects: Database,
	ai: Star,
	integrations: Connection,
	end: Flag,
	other: Cog,
}

export default {
	name: 'CnFlowStepChip',

	props: {
		/** The step's catalogue category (`triggers`, `logic`, `human`, ...). */
		category: {
			type: String,
			default: '',
		},

		/** The step's catalogue role: `trigger`, `step` or `end`. */
		role: {
			type: String,
			default: 'step',
		},

		/** The icon size in pixels. */
		size: {
			type: Number,
			default: 16,
		},
	},

	computed: {
		/**
		 * @return {string} The kind the chip is drawn for.
		 */
		kind() {
			return flowStepKind(this.category, this.role)
		},

		/**
		 * @return {object} The icon component.
		 */
		icon() {
			return ICONS[this.kind] || ICONS.other
		},
	},
}
</script>

<style scoped>
.cn-flow-step-chip {
	flex: none;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	inline-size: 30px;
	block-size: 30px;
	border-radius: 9px;
	color: var(--color-primary-element-text, #fff);
	background: var(--color-text-maxcontrast);
}

.cn-flow-step-chip--trigger { background: var(--color-success-text, var(--color-success)); }

.cn-flow-step-chip--logic { background: var(--cn-flow-kind-logic, #4a3f8f); }

.cn-flow-step-chip--human { background: var(--color-warning-text, #7a4f00); }

.cn-flow-step-chip--messaging,
.cn-flow-step-chip--objects { background: var(--color-primary-element); }

.cn-flow-step-chip--ai { background: var(--cn-flow-kind-ai, #6b2a8f); }

.cn-flow-step-chip--integrations { background: var(--cn-flow-kind-integrations, #1d5e66); }

.cn-flow-step-chip--end { background: var(--color-error-text, var(--color-error)); }
</style>
