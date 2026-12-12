<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-mark-grid" data-testid="cn-mark-grid">
		<p v-if="error" class="cn-mark-grid__state" role="alert">
			{{ error }}
		</p>
		<p v-else-if="!loading && rows.length === 0 && content.emptyText" class="cn-mark-grid__state" data-testid="cn-mark-grid-empty">
			{{ content.emptyText }}
		</p>
		<template v-else-if="rows.length > 0">
			<table class="cn-mark-grid__table">
				<caption v-if="content.caption" class="hidden-visually">
					{{ content.caption }}
				</caption>
				<thead>
					<tr>
						<td class="cn-mark-grid__corner" />
						<th v-for="column in columns"
							:key="column.key"
							scope="col"
							class="cn-mark-grid__col">
							{{ column.label }}
						</th>
					</tr>
				</thead>
				<tbody>
					<tr v-for="row in rows" :key="row.key" :data-testid="`cn-mark-grid-row-${row.key}`">
						<th scope="row" class="cn-mark-grid__row">
							{{ row.label }}
						</th>
						<td v-for="column in columns" :key="column.key" class="cn-mark-grid__slot">
							<span
								class="cn-mark-grid__cell"
								:class="cellClass(row.cells[column.key])"
								:title="cellTitle(row.cells[column.key])"
								:aria-current="row.cells[column.key] && row.cells[column.key].state === 'today' ? 'date' : null"
								:data-testid="`cn-mark-grid-cell-${row.key}-${column.key}`">
								<span v-if="cellMark(row.cells[column.key])" aria-hidden="true">{{ cellMark(row.cells[column.key]) }}</span>
								<span v-if="cellTitle(row.cells[column.key])" class="hidden-visually">{{ cellTitle(row.cells[column.key]) }}</span>
							</span>
						</td>
					</tr>
				</tbody>
			</table>
			<ul v-if="legend.length > 0" class="cn-mark-grid__legend" data-testid="cn-mark-grid-legend">
				<li v-for="(entry, index) in legend" :key="index" class="cn-mark-grid__legend-row">
					<span class="cn-mark-grid__cell cn-mark-grid__cell--key" :class="toneClass(entry.tone)" aria-hidden="true">{{ entry.mark }}</span>
					<span>{{ entry.text }}</span>
				</li>
			</ul>
			<p v-if="note" class="cn-mark-grid__note" data-testid="cn-mark-grid-note">
				{{ note }}
			</p>
		</template>
	</div>
</template>

<script>
import { inject, ref } from 'vue'
import { useEndpointSource } from '../../composables/useEndpointSource.js'
import { unwrapAppConfig } from '../../utils/formatMetric.js'

const TONES = ['info', 'warning', 'error', 'success']

/**
 * @param {unknown} value A value, a ref or a computed.
 * @return {unknown} Its plain value.
 */
function unwrap(value) {
	return value && typeof value === 'object' && 'value' in value ? value.value : value
}

/**
 * CnMarkGridWidget — the `mark-grid` widget: a grid of days, a row per week and
 * a column per weekday, each day a small square that may carry a one-letter
 * mark in a tone, with a legend and a note under it. Board vaartveld/LqDetail
 * draws a pupil's "Aanwezigheid dit schooljaar" this way: Z for a day off
 * sick, L for late, today outlined and the days still to come blank.
 *
 * The widget is generic: it draws whatever its endpoint answers, so the app
 * decides what a mark means. The answer (at `endpointSource.responsePath`) is
 *
 * ```json
 * {
 *   "columns": [{ "key": "mon", "label": "ma" }],
 *   "rows": [{ "key": "2026-40", "label": "Week 40", "cells": { "mon": { "mark": "L", "tone": "warning", "label": "Te laat", "state": "past" } } }],
 *   "legend": [{ "mark": "L", "tone": "warning", "text": "2 keer te laat in het 1e uur" }],
 *   "note": "Geen uren zonder melding"
 * }
 * ```
 *
 * A cell's `state` is `past` (a grey square), `today` (outlined) or `future`
 * (an empty square); a missing cell draws as `future`. `tone` is one of
 * `info`, `warning`, `error` or `success`. On a detail page the grid takes the
 * host's titled card, as a content-only widget.
 */
export default {
	name: 'CnMarkGridWidget',

	props: {
		/**
		 * `{ endpointSource: object, caption?: string, emptyText?: string }`. The
		 * endpoint answers the columns, rows, legend and note (see above);
		 * `caption` names the table for a screen reader; `emptyText` shows when
		 * the answer has no rows.
		 *
		 * @type {{endpointSource?: object, caption?: string, emptyText?: string}}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},

		/** The current record's id, for the `@objectId` token. */
		objectId: {
			type: [String, Number],
			default: null,
		},

		/** The current record, for `@object.<field>` tokens. */
		objectData: {
			type: Object,
			default: null,
		},
	},

	/**
	 * @param {object} props The component props.
	 * @return {object} The endpoint state.
	 * @spec openspec/specs/mark-grid-widget/spec.md
	 */
	setup(props) {
		const objectCtxRaw = inject('cnObjectContext', null)
		const workspaceRaw = inject('cnWorkspaceContext', null)
		const appConfigRaw = inject('cnAppConfig', ref({}))
		const { data, loading, error } = useEndpointSource(
			() => props.content?.endpointSource || null,
			{
				ctx: () => {
					const injected = unwrap(objectCtxRaw) || {}
					return {
						...injected,
						objectId: props.objectId ?? injected.objectId ?? props.objectData?.id ?? null,
						object: props.objectData || injected.object || null,
						workspace: unwrap(workspaceRaw) || {},
						config: unwrapAppConfig(appConfigRaw) || {},
					}
				},
			},
		)
		return { data, loading, error }
	},

	computed: {
		/** @return {object} The endpoint's answer, or an empty one. */
		answer() {
			const value = this.data
			return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
		},

		/** @return {Array<{key: string, label: string}>} The weekday columns. */
		columns() {
			return (Array.isArray(this.answer.columns) ? this.answer.columns : [])
				.filter((column) => column && column.key !== undefined)
				.map((column) => ({ key: String(column.key), label: String(column.label ?? column.key) }))
		},

		/** @return {Array<{key: string, label: string, cells: object}>} The week rows. */
		rows() {
			return (Array.isArray(this.answer.rows) ? this.answer.rows : [])
				.filter((row) => row && typeof row === 'object')
				.map((row, index) => ({
					key: String(row.key ?? index),
					label: String(row.label ?? ''),
					cells: row.cells && typeof row.cells === 'object' ? row.cells : {},
				}))
		},

		/** @return {Array<{mark: string, tone: string, text: string}>} The legend lines. */
		legend() {
			return (Array.isArray(this.answer.legend) ? this.answer.legend : [])
				.filter((entry) => entry && entry.text)
				.map((entry) => ({ mark: String(entry.mark ?? ''), tone: entry.tone, text: String(entry.text) }))
		},

		/** @return {string} The line under the legend. */
		note() {
			return typeof this.answer.note === 'string' ? this.answer.note : ''
		},
	},

	methods: {
		/**
		 * @param {object|undefined} cell A day.
		 * @return {string[]} The square's classes: its state and its tone.
		 */
		cellClass(cell) {
			const state = ['past', 'today', 'future'].includes(cell?.state) ? cell.state : 'future'
			return [`cn-mark-grid__cell--${state}`, ...this.toneClass(cell?.mark ? cell.tone : null)]
		},

		/**
		 * @param {string|null|undefined} tone A tone.
		 * @return {string[]} The tone class, none for an unknown tone.
		 */
		toneClass(tone) {
			return TONES.includes(tone) ? [`cn-mark-grid__cell--${tone}`] : []
		},

		/**
		 * @param {object|undefined} cell A day.
		 * @return {string} The day's mark, at most two characters.
		 */
		cellMark(cell) {
			return typeof cell?.mark === 'string' ? cell.mark.slice(0, 2) : ''
		},

		/**
		 * @param {object|undefined} cell A day.
		 * @return {string} The day's description, for a tooltip and a screen reader.
		 */
		cellTitle(cell) {
			return typeof cell?.label === 'string' ? cell.label : ''
		},
	},
}
</script>

<style scoped>
/* Board vaartveld/LqDetail "Aanwezigheid dit schooljaar": 12px week labels,
   22px squares 4px apart on the hover ground, a mark in 11px bold, today
   outlined in the primary colour, days to come white with a border. */
.cn-mark-grid__table {
	border-collapse: separate;
	border-spacing: 4px;
	margin: -4px;
}

.cn-mark-grid__corner,
.cn-mark-grid__col,
.cn-mark-grid__row {
	padding: 0;
	font-size: 12px;
	font-weight: 400;
	color: var(--color-text-maxcontrast);
}

.cn-mark-grid__col {
	text-align: center;
}

.cn-mark-grid__row {
	padding-inline-end: 12px;
	text-align: start;
	white-space: nowrap;
}

.cn-mark-grid__slot {
	padding: 0;
}

.cn-mark-grid__cell {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	box-sizing: border-box;
	width: 22px;
	height: 22px;
	border-radius: 4px;
	font-size: 11px;
	font-weight: 700;
	line-height: 1;
}

.cn-mark-grid__cell--past {
	background: var(--color-background-hover);
}

.cn-mark-grid__cell--future {
	border: 1px solid var(--color-border);
	background: var(--color-main-background);
}

.cn-mark-grid__cell--today {
	border: 2px solid var(--color-primary-element);
	background: var(--color-main-background);
}

.cn-mark-grid__cell--info {
	background: color-mix(in srgb, var(--color-info) 16%, var(--color-main-background));
	color: var(--color-info-text, var(--color-info));
}

.cn-mark-grid__cell--warning {
	background: color-mix(in srgb, var(--color-warning) 20%, var(--color-main-background));
	color: var(--color-warning-text, var(--color-main-text));
}

.cn-mark-grid__cell--error {
	background: color-mix(in srgb, var(--color-element-error, var(--color-error)) 16%, var(--color-main-background));
	color: var(--color-error-text, var(--color-error));
}

.cn-mark-grid__cell--success {
	background: color-mix(in srgb, var(--color-success) 16%, var(--color-main-background));
	color: var(--color-success-text, var(--color-success));
}

.cn-mark-grid__legend {
	display: flex;
	flex-direction: column;
	gap: 6px;
	margin: 14px 0 0;
	padding: 0;
	list-style: none;
	font-size: 12px;
}

.cn-mark-grid__legend-row {
	display: flex;
	align-items: center;
	gap: 8px;
}

.cn-mark-grid__cell--key {
	width: 18px;
	height: 18px;
	font-size: 10px;
}

.cn-mark-grid__note,
.cn-mark-grid__state {
	margin: 6px 0 0;
	font-size: 12px;
	color: var(--color-text-maxcontrast);
}
</style>
