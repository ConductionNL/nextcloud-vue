<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div class="cn-map-preview-frame" :style="{ height }" data-testid="cn-map-preview-frame">
		<span
			v-for="(pin, index) in shownPins"
			:key="index"
			class="cn-map-preview-frame__pin"
			:style="{ left: `${pin.x * 100}%`, top: `${pin.y * 100}%` }" />
	</div>
</template>

<script>
/**
 * A still map for a widget picker's miniature: a plain frame with sample
 * pins, drawn without Leaflet or map tiles, so it loads nothing. Internal to
 * the map widgets (`map`, `object-geo`).
 */
export default {
	name: 'CnMapPreviewFrame',

	props: {
		/**
		 * Pins as fractions of the frame, `[{ x, y }]` with 0..1 from the top left.
		 *
		 * @type {Array<{x: number, y: number}>}
		 */
		pins: {
			type: Array,
			default: () => [],
		},

		/** The frame's CSS height. */
		height: {
			type: String,
			default: '100%',
		},
	},

	computed: {
		/**
		 * The pins that lie inside the frame.
		 *
		 * @return {Array<{x: number, y: number}>}
		 */
		shownPins() {
			const inside = (value) => typeof value === 'number' && value >= 0 && value <= 1
			return this.pins.filter((pin) => pin && inside(pin.x) && inside(pin.y))
		},
	},
}
</script>

<style scoped>
.cn-map-preview-frame {
	position: relative;
	min-height: 120px;
	overflow: hidden;
	background-color: var(--color-background-dark);
	background-image:
		linear-gradient(var(--color-border) 1px, transparent 1px),
		linear-gradient(90deg, var(--color-border) 1px, transparent 1px);
	background-size: 48px 48px;
}

.cn-map-preview-frame__pin {
	position: absolute;
	width: 14px;
	height: 14px;
	margin: -7px 0 0 -7px;
	border: 2px solid var(--color-main-background);
	border-radius: 50%;
	background-color: var(--color-primary-element);
}
</style>
