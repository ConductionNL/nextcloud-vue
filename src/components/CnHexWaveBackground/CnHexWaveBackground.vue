<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div
		ref="host"
		class="cn-hex-wave-background"
		aria-hidden="true"
		data-testid="cn-hex-wave-background" />
</template>

<script>
import { isolate, mountHexWave } from '../../utils/hexWave.js'

import '../../css/hex-wave.css'

/**
 * CnHexWaveBackground draws a honeycomb of pointy-top hexes behind a surface,
 * with soft fronts of light that run out from one origin cell like a
 * heartbeat: a strong pulse, a softer one, then rest. The origin cell can hold
 * an emblem, such as the organisation's logo, aligned to the grid.
 *
 * It fills its nearest positioned ancestor, so give the parent
 * `position: relative` (and `overflow: hidden` if it should clip). It sits
 * behind the parent's content (z-index -1 in a stacking context the parent
 * gets through `isolation: isolate`), so put it anywhere in the parent. The grid
 * is decoration, hidden from assistive technology, and never takes clicks.
 *
 * Colours, speed and rhythm are the theme's, through the library's own
 * custom properties: `--cn-hex-wave-light` (the light of a front),
 * `--cn-hex-wave-line` (the lines between cells), `--cn-hex-wave-peak` (the
 * strongest fill opacity), `--cn-hex-wave-speed` (px per second),
 * `--cn-hex-wave-period` (one beat), `--cn-hex-wave-gap` (line width) and
 * `--cn-hex-wave-fade-radius` (px from the origin over which the pulse fades
 * out; unset, it does not fade).
 * Without them it draws the approved Conduction design on a cobalt ground.
 *
 * It does no work before first paint beyond laying out the grid once, it
 * pauses while the tab is hidden, and `prefers-reduced-motion: reduce` (or
 * `:enabled="false"`) shows the static grid.
 *
 * A page without Vue uses the same source: `mountHexWave(element, options)`
 * from `src/utils/hexWave.js` with `src/css/hex-wave.css`.
 *
 * ```vue
 * <div style="position: relative; height: 320px; background: #21468b; overflow: hidden">
 *   <CnHexWaveBackground origin-x="25%" origin-y="50%" />
 * </div>
 * ```
 */
export default {
	name: 'CnHexWaveBackground',

	props: {
		/**
		 * Circumradius of one hex cell, in px.
		 */
		cell: {
			type: Number,
			default: 38,
		},

		/**
		 * Horizontal position of the origin cell: px from the left (a number)
		 * or a percentage of the width (such as `'50%'`).
		 *
		 * @type {number|string}
		 */
		originX: {
			type: [Number, String],
			default: '50%',
		},

		/**
		 * Vertical position of the origin cell: px from the top (a number)
		 * or a percentage of the height.
		 *
		 * @type {number|string}
		 */
		originY: {
			type: [Number, String],
			default: '50%',
		},

		/**
		 * URL of an image drawn in the origin cell, such as the organisation's
		 * emblem in white. Empty draws no emblem; the origin cell stays open.
		 */
		emblem: {
			type: String,
			default: '',
		},

		/**
		 * Whether the waves run. `false` shows the static grid, as
		 * `prefers-reduced-motion: reduce` does.
		 */
		enabled: {
			type: Boolean,
			default: true,
		},

		/**
		 * Px from the origin over which the pulse fades out (1 - smoothstep of
		 * the distance). `null` reads `--cn-hex-wave-fade-radius` from the
		 * page, and without that the wave does not fade.
		 */
		fadeRadius: {
			type: Number,
			default: null,
		},
	},

	computed: {
		options() {
			return {
				cell: this.cell,
				originX: this.originX,
				originY: this.originY,
				emblem: this.emblem,
				enabled: this.enabled,
				fadeRadius: this.fadeRadius,
			}
		},
	},

	watch: {
		options(next) {
			if (this.wave) {
				this.wave.update(next)
			}
		},
	},

	mounted() {
		const parent = this.$el.parentElement
		this.isolated = parent ? isolate(parent) : null
		this.wave = mountHexWave(this.$refs.host, this.options)
	},

	beforeUnmount() {
		if (this.wave) {
			this.wave.destroy()
			this.wave = null
		}
		if (this.isolated) {
			this.isolated.restore()
			this.isolated = null
		}
	},
}
</script>

<style scoped>
.cn-hex-wave-background {
	position: absolute;
	z-index: -1;
	inset: 0;
	overflow: hidden;
	pointer-events: none;
}
</style>
