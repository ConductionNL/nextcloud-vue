<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  CnStepProgress: where a record stands in its ordered steps, as "Step 4 of 5"
  and a row of small straight dots, one per step: done, current, missed or
  todo. Used as a table cell (`widget: "steps"`) and as a detail header chip
  (`format: "steps"`). The dots are decoration; one sentence carries the same
  facts for a screen reader and as the tooltip (WCAG 1.4.1).

  Keep this comment OUT of the template: a comment node beside the root element
  makes the component multi-root in Vue 3.
-->
<template>
	<span v-if="steps.length === 0 || summary.position === 0" class="cn-step-progress__dash" data-testid="cn-step-progress-empty">—</span>
	<span
		v-else
		class="cn-step-progress"
		:class="{ 'cn-step-progress--inline': inline }"
		:title="sentence"
		data-testid="cn-step-progress">
		<span v-if="visibleText" class="cn-step-progress__label" aria-hidden="true">{{ visibleText }}</span>
		<span v-if="showDots" class="cn-step-progress__dots" aria-hidden="true">
			<span
				v-for="step in steps"
				:key="step.id"
				class="cn-step-progress__dot"
				:class="`cn-step-progress__dot--${step.state}`"
				:data-testid="`cn-step-progress-dot-${step.state}`" />
		</span>
		<span class="cn-step-progress__sr-only">{{ sentence }}</span>
	</span>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { endpointCacheKey, fetchEndpointSource, getByPath, resolveEndpointRequest } from '../../composables/useEndpointSource.js'
import { fillRowTokens } from '../../utils/rowTokens.js'
import { missedWhenSkipped, stepStates, stepSummary } from '../../utils/stepProgress.js'
import { normalizeStages } from '../CnStagesWidget/stagesModel.js'

/**
 * CnStepProgress — a record's position in its ordered steps.
 *
 * The steps come from `config.stepsSource`: `{ url, params?, path?, idField?,
 * labelField?, orderField?, offPathField?, dateField?, missedField?,
 * deadlineField? }` reads them from an endpoint (the field names are the
 * stages widget's), or `{ field, ... }` reads them from a list on the record.
 * The url takes `@object.<field>`, `@objectId` and `@row.<field>`, all read
 * off the record. The record's `config.currentField` (default `status`) names
 * the current step.
 *
 * @spec openspec/specs/step-progress/spec.md#requirement-a-list-column-can-show-the-step-progress
 */
export default {
	name: 'CnStepProgress',

	props: {
		/**
		 * The record (a table row, or the detail page's object).
		 *
		 * @type {object|null}
		 */
		record: {
			type: Object,
			default: null,
		},

		/**
		 * The configuration: `stepsSource`, `currentField`, `missedWhenSkipped`
		 * (`true`, or a dot path into the steps response whose value is true),
		 * `label` (`position`, the default; `name`; `both`; `none`), `text` (a
		 * template with `{current}`, `{total}` and `{name}` that replaces the
		 * visible label, e.g. "stap {current} van {total}") and `dots`
		 * (default true).
		 *
		 * @type {object}
		 */
		config: {
			type: Object,
			default: () => ({}),
		},

		/** Lay the label and the dots on one line (the header chip), not stacked (the cell). */
		inline: {
			type: Boolean,
			default: false,
		},
	},

	data() {
		return {
			body: null,
		}
	},

	computed: {
		/** @return {object} The steps source block. */
		source() {
			const source = this.config && this.config.stepsSource
			return source && typeof source === 'object' ? source : {}
		},

		/** @return {string} The id of the step the record is on. */
		currentId() {
			const value = getByPath(this.record || {}, this.config.currentField || 'status')
			if (value && typeof value === 'object') {
				return String(value.id ?? value.uuid ?? '')
			}
			return value === null || value === undefined ? '' : String(value)
		},

		/** @return {Array<object>} The raw step rows. */
		stepRows() {
			if (typeof this.source.field === 'string' && this.source.field !== '') {
				const list = getByPath(this.record || {}, this.source.field)
				return Array.isArray(list) ? list : []
			}
			const rows = this.body ? getByPath(this.body, this.source.path || '') : null
			return Array.isArray(rows) ? rows : []
		},

		/** @return {Array<object>} The steps, each with its `state`. */
		steps() {
			const stages = normalizeStages(this.stepRows, { ...this.source, currentId: this.currentId })
			return stepStates(stages, this.currentId, { missedWhenSkipped: missedWhenSkipped(this.config.missedWhenSkipped, this.body) })
		},

		/** @return {{position: number, count: number, current: object|null, missed: Array<object>}} The summary. */
		summary() {
			return stepSummary(this.steps)
		},

		/** @return {string} "Step 4 of 5". */
		positionText() {
			return t('nextcloud-vue', 'Step {current} of {total}', { current: this.summary.position, total: this.summary.count })
		},

		/** @return {string} The visible label, per `config.label`, with the missed count. */
		visibleText() {
			if (typeof this.config.text === 'string' && this.config.text !== '') {
				const values = { current: this.summary.position, total: this.summary.count, name: this.summary.current ? this.summary.current.label : '' }
				return this.config.text.replace(/\{(current|total|name)\}/g, (match, key) => String(values[key]))
			}
			const mode = this.config.label || 'position'
			const name = this.summary.current ? this.summary.current.label : ''
			let text = ''
			if (mode === 'name') {
				text = name
			} else if (mode === 'both') {
				text = name ? `${this.positionText} · ${name}` : this.positionText
			} else if (mode !== 'none') {
				text = this.positionText
			}
			const missed = this.summary.missed.length
			if (missed > 0 && mode !== 'none') {
				text += ' · ' + t('nextcloud-vue', '{count} missed', { count: missed })
			}
			return text
		},

		/** @return {boolean} Whether the dots show. */
		showDots() {
			return this.config.dots !== false
		},

		/** @return {string} The full sentence for a screen reader and the tooltip. */
		sentence() {
			const current = this.summary.current ? this.summary.current.label : ''
			let text = current
				? t('nextcloud-vue', 'Step {current} of {total}, current step: {name}', { current: this.summary.position, total: this.summary.count, name: current })
				: this.positionText
			if (this.summary.missed.length > 0) {
				text += ', ' + t('nextcloud-vue', 'missed: {names}', { names: this.summary.missed.map((step) => step.label).join(', ') })
			}
			return text
		},

		/** @return {{objectId: (string|undefined), object: object}} The token context: the record. */
		tokenContext() {
			const record = this.record || {}
			return { objectId: record.id ?? record['@self']?.id ?? record.uuid, object: record }
		},

		/** @return {object|null} The endpoint block with the row tokens filled, or null without a url. */
		endpoint() {
			if (typeof this.source.url !== 'string' || this.source.url === '' || !this.record) {
				return null
			}
			return {
				url: fillRowTokens(this.source.url, this.record, { encode: true }),
				params: this.source.params ? fillRowTokens(this.source.params, this.record) : undefined,
			}
		},

		/** @return {string} The resolved request as one key; '' when there is nothing to ask yet. */
		requestKey() {
			if (!this.endpoint) {
				return ''
			}
			const request = resolveEndpointRequest(this.endpoint, this.tokenContext)
			return request.blocked ? '' : endpointCacheKey(request)
		},
	},

	watch: {
		requestKey: { handler: 'load', immediate: true },
	},

	methods: {
		/**
		 * Read the step rows from the endpoint. The request is shared, so rows
		 * that ask the same url send it once. A failed read shows the dash.
		 *
		 * @return {Promise<void>}
		 */
		async load() {
			if (this.requestKey === '') {
				this.body = null
				return
			}
			const key = this.requestKey
			let body
			try {
				body = await fetchEndpointSource(this.endpoint, this.tokenContext)
			} catch {
				body = null
			}
			// A newer request owns the answer.
			if (key === this.requestKey) {
				this.body = body
			}
		},
	},
}
</script>

<style scoped>
.cn-step-progress {
	display: inline-flex;
	flex-direction: column;
	gap: 6px;
	min-width: 0;
}

.cn-step-progress--inline {
	flex-direction: row;
	align-items: center;
	gap: 8px;
}

.cn-step-progress__label {
	white-space: nowrap;
}

.cn-step-progress__dots {
	display: flex;
	gap: 3px;
	min-width: 64px;
}

.cn-step-progress__dot {
	flex: 1 1 0;
	min-width: 8px;
	height: var(--cn-step-progress-dot-height, 4px);
	border-radius: 0;
	background: var(--cn-step-progress-todo, var(--color-border-dark));
}

.cn-step-progress__dot--done {
	background: var(--cn-step-progress-done, var(--color-success));
}

.cn-step-progress__dot--current {
	background: var(--cn-step-progress-current, var(--color-primary-element));
}

.cn-step-progress__dot--missed {
	background: var(--cn-step-progress-missed, var(--color-element-error, var(--color-error)));
}

.cn-step-progress__dash {
	color: var(--color-text-maxcontrast);
}

.cn-step-progress__sr-only {
	position: absolute;
	width: 1px;
	height: 1px;
	padding: 0;
	margin: -1px;
	overflow: hidden;
	clip-path: inset(50%);
	white-space: nowrap;
	border: 0;
}
</style>
