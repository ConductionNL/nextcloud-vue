<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div
		role="group"
		class="cn-index-segment-switch"
		:aria-label="label || null"
		data-testid="cn-index-segment-switch">
		<button
			v-for="(segment, index) in segments"
			:key="index"
			type="button"
			class="cn-index-segment-switch__button"
			:aria-pressed="index === activeIndex ? 'true' : 'false'"
			:data-testid="`cn-index-segment-switch-${index}`"
			@click="onPress(index)">
			{{ segment.label }}
		</button>
	</div>
</template>

<script>
/**
 * CnIndexSegmentSwitch: the segmented switch an index page draws before its
 * search field for `segmentFilters` (board frankendesk/DqCases: Mijn zaken,
 * Team werkplekken, Alles). One button is pressed; pressing another emits its
 * index. The labels arrive translated. Styles in css/segment-switch.css.
 *
 * @spec openspec/changes/index-page-segment-switch/specs/index-page/spec.md#requirement-an-index-page-can-narrow-its-list-with-a-segment-switch-beside-the-quick-filters
 */
export default {
	name: 'CnIndexSegmentSwitch',

	props: {
		/** The entries, each `{ label }`, in order. */
		segments: {
			type: Array,
			required: true,
		},

		/** The index of the pressed entry. */
		activeIndex: {
			type: Number,
			default: 0,
		},

		/** The group's accessible name. */
		label: {
			type: String,
			default: '',
		},
	},

	emits: ['change'],

	methods: {
		/**
		 * Press an entry; pressing the pressed one again changes nothing.
		 *
		 * @param {number} index The entry.
		 * @return {void}
		 */
		onPress(index) {
			if (index !== this.activeIndex) {
				this.$emit('change', index)
			}
		},
	},
}
</script>
