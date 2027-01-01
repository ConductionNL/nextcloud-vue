<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<CnNextStepCard
		v-if="step && items.length > 0"
		:title="filled(step.title)"
		:items="items"
		:after="filled(step.after)" />
</template>

<script>
import { subscribe, unsubscribe } from '@nextcloud/event-bus'
import CnNextStepCard from './CnNextStepCard.vue'
import { fetchEndpointSource } from '../../composables/useEndpointSource.js'
import { nextStepSourceOf, resolveNextStep } from '../../utils/detailActionModel.js'
import { firstFilled } from '../../utils/fillTemplate.js'

const PAGE_REFRESH_CHANNEL = 'cn:page:refresh'

/**
 * CnNextStepWidget: the `next-step` detail widget type.
 *
 * Renders CnNextStepCard for the bound record's stage from
 * `content: { field?, stages: { <stage>: { title?, checklist, after?, source? } } }`.
 * Labels take `{path}` tokens; a stage's `source` endpoint answers under `@source`,
 * read again on a page refresh (`cn:page:refresh`).
 * The checklist only: the page's own primary button stays where the page
 * puts it. Resolved by its registry key, and exported for an app that renders it itself.
 */
export default {
	name: 'CnNextStepWidget',

	components: {
		CnNextStepCard,
	},

	props: {
		/** The widget's content: `{ field?, title?, stages }`. */
		content: {
			type: Object,
			default: () => ({}),
		},

		/** The bound record. */
		objectData: {
			type: Object,
			default: null,
		},
	},

	data() {
		return {
			/** What the stage's `source` answered, or null while unknown. */
			sourceAnswer: null,
			sourceSeq: 0,
		}
	},

	computed: {
		/**
		 * The stage's `source`, or null.
		 *
		 * @return {object|null}
		 */
		source() {
			return nextStepSourceOf(this.content, this.objectData)
		},

		/**
		 * The record the card reads, with the source's answer under `@source`.
		 *
		 * @return {object|null}
		 * @spec openspec/specs/next-step-checklist-tokens/spec.md#requirement-a-what-now-checklist-item-can-name-record-fields-and-counts
		 */
		record() {
			return this.sourceAnswer === null ? this.objectData : { ...(this.objectData || {}), '@source': this.sourceAnswer }
		},

		/**
		 * The checklist with its tokens filled; an item none of whose candidates fills is left out.
		 *
		 * @return {Array<object>}
		 */
		items() {
			return (this.step ? this.step.items : [])
				.map((item) => ({ ...item, label: this.filled(item.label), hint: this.filled(item.hint) }))
				.filter((item) => item.label !== '')
		},

		/**
		 * The card for the record's stage.
		 *
		 * @return {object|null} The resolved card, or null when the stage declares none.
		 * @spec openspec/specs/detail-action-model/spec.md#requirement-next-step-card
		 */
		step() {
			return resolveNextStep(this.content, this.record)
		},
	},

	watch: {
		source: {
			immediate: true,
			handler() {
				this.readSource()
			},
		},
	},

	mounted() {
		this._onPageRefresh = (payload) => {
			payload?.waitUntil?.(this.readSource())
		}
		subscribe(PAGE_REFRESH_CHANNEL, this._onPageRefresh)
	},

	beforeUnmount() {
		unsubscribe(PAGE_REFRESH_CHANNEL, this._onPageRefresh)
	},

	methods: {
		/**
		 * A title or `after` line with its record fields filled, the first
		 * candidate that fills.
		 *
		 * @param {string|string[]} text The text or its candidates.
		 * @return {string} The text.
		 * @spec openspec/specs/next-step-title-tokens/spec.md#requirement-a-what-now-title-can-name-record-fields
		 */
		filled(text) {
			return firstFilled(text, this.record)
		},

		/**
		 * Read the stage's `source`; a failed read leaves the card on the record alone.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/next-step-checklist-tokens/spec.md#requirement-a-what-now-stage-can-read-its-counts-from-an-endpoint
		 */
		async readSource() {
			const seq = ++this.sourceSeq
			const objectId = this.objectData ? (this.objectData.id || this.objectData.uuid || null) : null
			if (!this.source || !objectId) {
				this.sourceAnswer = null
				return
			}
			const answer = await fetchEndpointSource(this.source, { objectId, object: this.objectData }, { force: true }).catch(() => null)
			if (seq === this.sourceSeq) {
				this.sourceAnswer = answer === undefined ? null : answer
			}
		},
	},
}
</script>
