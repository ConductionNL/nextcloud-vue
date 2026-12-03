<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-countdown-form">
		<h4 class="cn-countdown-form__section">
			{{ t('nextcloud-vue', 'Countdown widget') }}
		</h4>

		<CnTranslatableTextField
			:modelValue="draft.label || ''"
			:label="t('nextcloud-vue', 'Title')"
			:placeholder="t('nextcloud-vue', 'Time left')"
			@update:modelValue="updateField('label', $event)" />

		<NcTextField
			:modelValue="draft.field || ''"
			:label="t('nextcloud-vue', 'Date property')"
			placeholder="deadline"
			@update:modelValue="updateField('field', $event)" />
		<p class="cn-countdown-form__hint">
			{{ t('nextcloud-vue', 'The property on this record holding the date to count down to.') }}
		</p>

		<NcTextField
			:modelValue="warnValue"
			type="number"
			:label="t('nextcloud-vue', 'Warn when this many days are left')"
			@update:modelValue="updateThreshold('warn', $event)" />

		<NcTextField
			:modelValue="dangerValue"
			type="number"
			:label="t('nextcloud-vue', 'Alert when this many days are left')"
			@update:modelValue="updateThreshold('danger', $event)" />
		<p class="cn-countdown-form__hint">
			{{ t('nextcloud-vue', 'Leave both empty to keep the tile one colour. A date in the past always shows as overdue.') }}
		</p>

		<NcCheckboxRadioSwitch
			:modelValue="draft.showDate !== false"
			type="switch"
			@update:modelValue="updateField('showDate', $event)">
			{{ t('nextcloud-vue', 'Show the date under the countdown') }}
		</NcCheckboxRadioSwitch>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcCheckboxRadioSwitch, NcTextField } from '@nextcloud/vue'
import CnTranslatableTextField from '../CnTranslatableTextField/CnTranslatableTextField.vue'

/**
 * CnCountdownWidgetForm — the config sub-form for a `countdown` widget
 * (`CnCountdownWidget`).
 *
 * Picks the date property to count down to and the two threshold bands.
 * Emits `update:content`.
 */
export default {
	name: 'CnCountdownWidgetForm',

	components: {
		CnTranslatableTextField,
		NcCheckboxRadioSwitch,
		NcTextField,
	},

	props: {
		/**
		 * The stored config: `{ field, label, icon, thresholds, showDate }`.
		 *
		 * @type {{ field?: string, label?: string, icon?: string, thresholds?: object, showDate?: boolean }}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * The config as `CnAddWidgetModal` hands it to a sub-form; read when
		 * `content` is empty.
		 *
		 * @type {object|null}
		 */
		value: {
			type: Object,
			default: null,
		},

		/**
		 * The placement being edited (`CnAddWidgetModal` edit mode); its
		 * `content` is read when `content` and `value` are empty.
		 *
		 * @type {{content?: object}|null}
		 */
		editingWidget: {
			type: Object,
			default: null,
		},
	},

	emits: ['update:content'],

	data() {
		return {
			draft: this.initialDraft(),
		}
	},

	computed: {
		/** @return {string} The warn threshold as an input value. */
		warnValue() {
			const v = this.draft.thresholds?.warn
			return Number.isFinite(v) ? String(v) : ''
		},

		/** @return {string} The danger threshold as an input value. */
		dangerValue() {
			const v = this.draft.thresholds?.danger
			return Number.isFinite(v) ? String(v) : ''
		},
	},

	watch: {
		/**
		 * Follow a host that drives the form through `content`.
		 *
		 * @return {void}
		 */
		content() {
			this.draft = this.initialDraft()
		},
	},

	methods: {
		t,

		/**
		 * The config the form starts from: `content`, else `value`, else the
		 * edited placement's content.
		 *
		 * @return {object} A copy of the starting config.
		 */
		initialDraft() {
			const filled = (c) => c && typeof c === 'object' && Object.keys(c).length > 0
			const source = [this.content, this.value, this.editingWidget?.content].find(filled) || {}
			return { ...source }
		},

		/**
		 * The errors that keep the widget from being saved: a countdown needs the
		 * date property it counts down to.
		 *
		 * @return {string[]} The validation errors; empty when the config can be saved.
		 * @spec openspec/changes/widget-config-dialog-board/specs/widget-config-dialog-board/spec.md
		 */
		validate() {
			const field = typeof this.draft.field === 'string' ? this.draft.field.trim() : ''
			return field === '' ? [t('nextcloud-vue', 'Enter the date property to count down to.')] : []
		},

		/**
		 * Set one top-level config field.
		 *
		 * @param {string} key The field name.
		 * @param {unknown} value The new value.
		 * @return {void}
		 */
		updateField(key, value) {
			this.emit({ [key]: value })
		},

		/**
		 * Set one threshold. An empty input removes the band rather than storing
		 * 0, which would colour every future date as urgent.
		 *
		 * @param {string} key Either `warn` or `danger`.
		 * @param {string} raw The typed value.
		 * @return {void}
		 */
		updateThreshold(key, raw) {
			const thresholds = { ...(this.draft.thresholds || {}) }
			const parsed = Number(raw)
			if (raw === '' || raw === null || !Number.isFinite(parsed)) {
				delete thresholds[key]
			} else {
				thresholds[key] = parsed
			}
			this.emit({ thresholds })
		},

		/**
		 * Emit the merged config.
		 *
		 * @param {object} patch The changed fields.
		 * @return {void}
		 */
		emit(patch) {
			this.draft = { ...this.draft, ...patch }
			/**
			 * @event update:content Emitted with the edited config blob.
			 * @type {object}
			 */
			this.$emit('update:content', { ...this.draft })
		},
	},
}
</script>

<style scoped>
.cn-countdown-form {
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.cn-countdown-form__section {
	margin: 8px 0 0;
}

.cn-countdown-form__hint {
	color: var(--color-text-maxcontrast);
	font-size: 0.85em;
	margin: 0;
}
</style>
