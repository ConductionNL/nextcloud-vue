<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div
		class="cn-stat-grid"
		:class="{ 'cn-stat-grid--tiles-box': content.tiles === 'box', 'cn-stat-grid--tiles-card': content.tiles === 'card' }"
		:style="{ '--cn-stat-grid-columns': columnCount }"
		data-testid="cn-stat-grid">
		<CnStatWidget
			v-for="cell in shownCells"
			:key="cell.key"
			class="cn-stat-grid__cell"
			:content="cell.content" />
	</div>
</template>

<script>
import { fetchSharedResponse, resolveEndpointRequest } from '../../composables/useEndpointSource.js'
import { evaluateVisibleWhen } from '../../utils/visibleWhen.js'
import { CnStatWidget } from '../CnStatWidget/index.js'

/**
 * CnStatGridWidget — the `stat-grid` widget: several figures in a grid inside
 * one card (DqDagAfsluiten "Uw dag").
 *
 * Each cell is a stat (`label`, `valueField`, `caption`, `format`, …) drawn
 * flat and stacked. The cells read the grid's `endpointSource`, and a cell
 * that names its own `endpointSource` reads that instead, so one figure can
 * come from another app. A cell with `visibleWhen` shows only once the
 * condition holds; a condition that fails or cannot be read hides it.
 * With `tiles: "box"` each figure sits on a small grey tile of its own
 * (DqTenant "Facturatie").
 */
export default {
	name: 'CnStatGridWidget',

	components: { CnStatWidget },

	inject: {
		/** Detail-page object context, for `@objectId` in a condition. */
		cnObjectContext: { default: null },
	},

	props: {
		/**
		 * `{ columns?: number, tiles?: 'box'|'card', endpointSource?: object, cells: Array<object> }`.
		 * A cell is a stat's content plus `endpointSource?` and `visibleWhen?`.
		 * `tiles: 'box'` draws each figure on a grey tile of its own;
		 * `tiles: 'card'` on a white card of its own, for a borderless widget
		 * whose figures the board draws as separate cards (DqProcessAnalysis
		 * "Klachten: terugkerende patronen").
		 *
		 * @type {{columns?: number, tiles?: 'box'|'card', endpointSource?: object, cells?: Array<object>}}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},
	},

	data() {
		return {
			// Cell index to whether its `visibleWhen` held.
			allowed: {},
		}
	},

	computed: {
		/** @return {number} The columns, 1 to 4; 2 by default. */
		columnCount() {
			const n = Math.floor(Number(this.content?.columns))
			return Number.isFinite(n) && n >= 1 ? Math.min(n, 4) : 2
		},

		/**
		 * The cells, each as the content its stat draws.
		 *
		 * @return {Array<{key: string, index: number, gated: boolean, content: object}>}
		 * @spec openspec/specs/stat-grid-widget/spec.md#requirement-a-stat-grid-draws-figures-from-a-shared-or-their-own-source
		 */
		cells() {
			const list = Array.isArray(this.content?.cells) ? this.content.cells : []
			return list
				.map((cell, index) => ({ cell, index }))
				.filter(({ cell }) => cell && typeof cell === 'object')
				.map(({ cell, index }) => {
					const { visibleWhen, key, endpointSource, ...stat } = cell
					return {
						key: String(key || index),
						index,
						gated: Boolean(visibleWhen),
						condition: visibleWhen,
						content: {
							...stat,
							endpointSource: endpointSource || this.content.endpointSource,
							layout: 'stacked',
							flat: true,
						},
					}
				})
		},

		/**
		 * The cells to draw: every ungated cell, and a gated one once its
		 * condition held.
		 *
		 * @return {Array<object>}
		 * @spec openspec/specs/stat-grid-widget/spec.md#requirement-a-cell-can-show-only-while-a-condition-holds
		 */
		shownCells() {
			return this.cells.filter((cell) => !cell.gated || this.allowed[cell.index] === true)
		},
	},

	watch: {
		cells: {
			handler() {
				this.evaluate()
			},

			immediate: true,
		},
	},

	methods: {
		/**
		 * Evaluate every gated cell's condition; a failed read hides the cell.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/stat-grid-widget/spec.md#requirement-a-cell-can-show-only-while-a-condition-holds
		 * @spec openspec/changes/stat-grid-conditions-reuse-grid-read/specs/stat-grid-widget/spec.md#requirement-a-cell-condition-on-the-grids-url-reads-the-grids-answer
		 */
		async evaluate() {
			const base = { objectId: this.cnObjectContext?.objectId, object: this.cnObjectContext?.object }
			const ctx = { ...base, remoteReads: this.gridReads(base) }
			await Promise.all(this.cells.filter((cell) => cell.gated).map(async (cell) => {
				let shown
				try {
					shown = (await evaluateVisibleWhen(cell.condition, ctx)) === true
				} catch {
					shown = false
				}
				this.allowed = { ...this.allowed, [cell.index]: shown }
			}))
		},

		/**
		 * The grid's own endpointSource read, keyed by its url, for the cell
		 * conditions: a condition on that url reads the answer the figures draw
		 * from (the shared endpoint-source cache) instead of a second GET. Only a
		 * GET without params, which is what a condition url names.
		 *
		 * @param {object} base The token context.
		 * @return {Map<string, Promise<unknown>>} The reads by url, empty when none.
		 * @spec openspec/changes/stat-grid-conditions-reuse-grid-read/specs/stat-grid-widget/spec.md#requirement-a-cell-condition-on-the-grids-url-reads-the-grids-answer
		 */
		gridReads(base) {
			const reads = new Map()
			const source = this.content?.endpointSource
			if (!source || typeof source !== 'object' || !source.url) {
				return reads
			}
			const request = resolveEndpointRequest(source, base)
			const named = this.cells.some((cell) => cell.gated && cell.condition?.endpoint === source.url)
			if (!named || request.blocked || request.method !== 'GET' || Object.keys(request.params).length > 0) {
				return reads
			}
			reads.set(request.url, fetchSharedResponse({ url: request.url, method: 'GET', params: {} }))
			return reads
		},
	},
}
</script>

<style scoped>
.cn-stat-grid {
	display: grid;
	grid-template-columns: repeat(var(--cn-stat-grid-columns, 2), minmax(0, 1fr));
	gap: 16px 20px;
}

/* `tiles: "box"`: each figure on a grey tile of its own, 10px apart, padded
   10px 12px with an 8px radius; its 13px label 2px over a 17px value and a
   13px caption, all at the normal line height (board DqTenant "Facturatie").
   @spec openspec/specs/stat-grid-widget/spec.md */
.cn-stat-grid--tiles-box {
	gap: 10px;
}

/* `tiles: "card"`: each figure on a white card of its own, 16px apart,
   padded 20px 22px with a 12px radius and the card border, as a page's
   KPI cards (board DqProcessAnalysis complaint figures). Meant for a
   `borderless` widget, so the cards are not drawn inside another card.
   @spec openspec/specs/stat-grid-widget/spec.md#requirement-a-stat-grid-can-put-its-figures-on-cards */
.cn-stat-grid--tiles-card {
	gap: 16px;
}

.cn-stat-grid--tiles-card > .cn-stat-grid__cell {
	--cn-kpi-stacked-padding: 0;
	box-sizing: border-box;
	min-height: 0;
	padding: 20px 22px;
	border: 1px solid var(--color-border);
	border-radius: 12px;
	background: var(--color-main-background);
}

.cn-stat-grid--tiles-box > .cn-stat-grid__cell {
	--cn-kpi-stacked-padding: 0;
	--cn-kpi-stacked-gap: 2px;
	--cn-kpi-stacked-title-size: 13px;
	--cn-kpi-stacked-value-size: 17px;
	--cn-kpi-stacked-value-line-height: normal;
	box-sizing: border-box;
	min-height: 0;
	padding: 10px 12px;
	border: 0;
	border-radius: 8px;
	background: var(--color-background-hover);
}

.cn-stat-grid--tiles-box > .cn-stat-grid__cell :deep(.cn-kpi-card__title),
.cn-stat-grid--tiles-box > .cn-stat-grid__cell :deep(.cn-kpi-card__caption-line) {
	font-size: 13px;
	font-weight: 400;
	line-height: normal;
}

/* A boxed tile's caption runs on as long as it is (the board's month line
   takes three lines), where a stacked caption stops at two. */
.cn-stat-grid--tiles-box > .cn-stat-grid__cell :deep(.cn-kpi-card__caption-line) {
	-webkit-line-clamp: unset;
	line-clamp: unset;
	overflow: visible;
}
</style>
