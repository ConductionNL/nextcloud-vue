<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-progress-list-widget" data-testid="cn-progress-list-widget">
		<p v-if="loading" class="cn-progress-list-widget__state">
			{{ loadingText }}
		</p>
		<p v-else-if="error" class="cn-progress-list-widget__state cn-progress-list-widget__state--error">
			{{ error }}
		</p>
		<p v-else-if="items.length === 0" class="cn-progress-list-widget__state">
			{{ emptyText }}
		</p>
		<CnProgressBar v-else :items="items" />
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import CnProgressBar from '../CnProgressBar/CnProgressBar.vue'
import { getByPath, useEndpointSource } from '../../composables/useEndpointSource.js'

/**
 * CnProgressListWidget — the `progress-list` widget: one progress bar per row
 * of an endpoint's array answer.
 *
 * `labelField`, `countField` and `totalField` are dot-paths into a row; a
 * `label` template fills `{field}` tokens from the row instead of `labelField`.
 * The widget shares its request with sibling widgets of the same
 * `endpointSource`, and shows the shared error or empty state.
 */
export default {
	name: 'CnProgressListWidget',

	components: { CnProgressBar },

	props: {
		/**
		 * `{ endpointSource: object, labelField?: string, label?: string, countField: string, totalField?: string, emptyText?: string }`.
		 *
		 * @type {{endpointSource?: object, labelField?: string, label?: string, countField?: string, totalField?: string, emptyText?: string}}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},
	},

	/**
	 * Reads the endpoint through the shared request cache.
	 *
	 * @param {object} props The component props.
	 * @return {object} The endpoint data, loading and error state.
	 * @spec openspec/changes/progress-list-widget/specs/progress-list-widget/spec.md#requirement-a-progress-list-widget-draws-one-progress-bar-per-endpoint-row
	 */
	setup(props) {
		const { data, loading, error } = useEndpointSource(() => props.content?.endpointSource || null)
		return { epData: data, loading, error }
	},

	computed: {
		/**
		 * @return {string} The text while loading.
		 * @spec openspec/changes/progress-list-widget/specs/progress-list-widget/spec.md#requirement-a-progress-list-widget-draws-one-progress-bar-per-endpoint-row
		 */
		loadingText() {
			return t('nextcloud-vue', 'Loading…')
		},

		/**
		 * @return {string} The text for an empty answer.
		 * @spec openspec/changes/progress-list-widget/specs/progress-list-widget/spec.md#requirement-a-progress-list-widget-draws-one-progress-bar-per-endpoint-row
		 */
		emptyText() {
			return this.content?.emptyText || t('nextcloud-vue', 'Nothing to show yet.')
		},

		/**
		 * One progress bar item per row of the answer.
		 *
		 * @return {Array<{key: string, label: string, count: number, total?: number}>}
		 * @spec openspec/changes/progress-list-widget/specs/progress-list-widget/spec.md#requirement-a-progress-list-widget-draws-one-progress-bar-per-endpoint-row
		 */
		items() {
			const rows = Array.isArray(this.epData) ? this.epData : []
			return rows
				.filter((row) => row && typeof row === 'object')
				.map((row, index) => {
					const item = {
						key: String(index),
						label: this.labelOf(row),
						count: Number(getByPath(row, this.content?.countField)) || 0,
					}
					if (this.content?.totalField) {
						item.total = Number(getByPath(row, this.content.totalField)) || 0
					}
					return item
				})
		},
	},

	methods: {
		/**
		 * The label of a row: the `label` template with `{field}` tokens from the row, else `labelField`.
		 *
		 * @param {object} row The row.
		 * @return {string} The label.
		 * @spec openspec/changes/progress-list-widget/specs/progress-list-widget/spec.md#requirement-a-progress-list-widget-draws-one-progress-bar-per-endpoint-row
		 */
		labelOf(row) {
			const template = this.content?.label
			if (typeof template === 'string' && template !== '') {
				return template.replace(/\{([^{}]+)\}/g, (_, path) => {
					const value = getByPath(row, path.trim())
					return value === undefined || value === null ? '' : String(value)
				})
			}
			const value = getByPath(row, this.content?.labelField)
			return value === undefined || value === null ? '' : String(value)
		},
	},
}
</script>

<style scoped>
.cn-progress-list-widget__state {
	margin: 0;
	color: var(--color-text-maxcontrast);
}

.cn-progress-list-widget__state--error {
	color: var(--color-error-text);
}
</style>
