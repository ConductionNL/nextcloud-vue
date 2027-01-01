<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div class="cn-gantt-view" data-testid="cn-gantt-view">
		<p v-if="empty" class="cn-gantt-view__empty" data-testid="cn-gantt-empty">
			{{ t('nextcloud-vue', 'Nothing to place on a time scale') }}
		</p>

		<template v-else>
			<div class="cn-gantt-view__toolbar">
				<div class="cn-gantt-view__zoom" role="group" :aria-label="t('nextcloud-vue', 'Zoom')">
					<button
						v-for="level in zoomLevels"
						:key="level.key"
						type="button"
						class="cn-gantt-view__zoom-button"
						:class="{ 'cn-gantt-view__zoom-button--active': currentZoom === level.key }"
						:aria-pressed="currentZoom === level.key ? 'true' : 'false'"
						:data-testid="'cn-gantt-zoom-' + level.key"
						@click="currentZoom = level.key">
						{{ level.label }}
					</button>
				</div>
			</div>

			<div class="cn-gantt-view__chart">
				<div class="cn-gantt-view__scale" aria-hidden="true">
					<span
						v-for="tick in ticks"
						:key="'tick-' + tick"
						class="cn-gantt-view__tick"
						:style="{ insetInlineStart: percentOf(tick) + '%' }">
						{{ tickLabel(tick) }}
					</span>
				</div>

				<div class="cn-gantt-view__lines" :style="{ '--cn-gantt-line-height': lineHeight + 'px' }">
					<!--
						The dependency arrows are drawn behind the bars, in one
						SVG over the whole chart: x is a percentage of the
						window, y the middle of the line a bar sits on.
					-->
					<svg
						v-if="arrows.length > 0"
						class="cn-gantt-view__arrows"
						data-testid="cn-gantt-arrows"
						aria-hidden="true"
						viewBox="0 0 100 100"
						preserveAspectRatio="none"
						:style="{ blockSize: (layout.lines.length * lineHeight) + 'px' }">
						<path
							v-for="arrow in arrows"
							:key="'arrow-' + arrow.from + '-' + arrow.to"
							class="cn-gantt-view__arrow"
							:class="{ 'cn-gantt-view__arrow--late': arrow.late }"
							data-testid="cn-gantt-arrow"
							:data-from="arrow.from"
							:data-to="arrow.to"
							:d="arrowPath(arrow)"
							vector-effect="non-scaling-stroke" />
					</svg>

					<div
						v-for="(line, index) in layout.lines"
						:key="lineKey(line, index)"
						class="cn-gantt-view__line"
						:class="'cn-gantt-view__line--' + line.type">
						<template v-if="line.type === 'group'">
							<button
								type="button"
								class="cn-gantt-view__group-toggle"
								data-testid="cn-gantt-group-toggle"
								:data-group="line.group.key"
								:aria-expanded="line.group.collapsed ? 'false' : 'true'"
								@click="toggleGroup(line.group.key)">
								{{ line.group.collapsed ? '▸' : '▾' }} {{ line.group.label }}
							</button>
							<span
								v-if="line.group.collapsed"
								class="cn-gantt-view__bar cn-gantt-view__bar--summary"
								data-testid="cn-gantt-summary"
								:data-group="line.group.key"
								role="img"
								:aria-label="summaryLabel(line.group)"
								:style="barStyle(line.group.summary)" />
						</template>

						<button
							v-else
							type="button"
							class="cn-gantt-view__bar"
							:class="{ 'cn-gantt-view__bar--editable': editable, 'cn-gantt-view__bar--saving': savingKey === line.bar.key }"
							data-testid="cn-gantt-bar"
							:data-bar-id="line.bar.key"
							:aria-label="barLabel(line.bar)"
							:aria-describedby="describedBy(line.bar)"
							:style="barStyle(shown(line.bar))"
							@click="onBarClick(line.bar, $event)"
							@keydown="onBarKeydown(line.bar, $event)"
							@pointerdown="onPointerDown(line.bar, $event)">
							{{ nameOf(line.bar.row) }}
						</button>
						<span
							v-if="line.type === 'bar' && waitsOnText(line.bar) !== ''"
							:id="waitsOnId(line.bar)"
							class="cn-gantt-view__sr"
							data-testid="cn-gantt-waits-on">
							{{ waitsOnText(line.bar) }}
						</span>
					</div>
				</div>
			</div>

			<p v-if="editable" :id="hintId" class="cn-gantt-view__hint">
				{{ t('nextcloud-vue', 'Move a bar with the left and right arrow keys, one day at a time, or a week with Shift.') }}
			</p>

			<div v-if="unplanned.length > 0" class="cn-gantt-view__unplanned" data-testid="cn-gantt-unplanned">
				<h3 class="cn-gantt-view__unplanned-header">
					{{ t('nextcloud-vue', 'Unplanned') }} ({{ unplanned.length }})
				</h3>
				<button
					v-for="row in unplanned"
					:key="'unplanned-' + keyOf(row)"
					type="button"
					class="cn-gantt-view__bar cn-gantt-view__bar--unplanned"
					data-testid="cn-gantt-unplanned-row"
					:aria-label="t('nextcloud-vue', '{name}, no dates', { name: nameOf(row) })"
					@click="$emit('row-click', row, $event)">
					{{ nameOf(row) }}
				</button>
			</div>
		</template>

		<p class="cn-gantt-view__announce" aria-live="polite" data-testid="cn-gantt-announce">
			{{ announcement }}
		</p>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import {
	buildGanttLayout,
	DAY,
	paddedWindow,
	rowKeyOf,
	storedDateOf,
	ticksOf,
} from '../../utils/ganttLayout.js'

/**
 * CnGanttView — records as bars on a time axis, with the dependencies between
 * them as arrows.
 *
 * Each dated record is a bar on its own line. With `groupField` the records
 * sit under their parent (a project), and a collapsed group is one summary
 * bar from its earliest start to its latest end. With `dependsOnField` every
 * record a bar waits on gets an arrow to it; an arrow into a bar that starts
 * before the other ends is drawn as late.
 *
 * Unlike `CnDateAxisView`, a Gantt may reschedule, but only when `editable`
 * is set and the host gives a `save` function: dragging a bar, or the arrow
 * keys on a focused bar (a day, a week with Shift), move both dates by the
 * same amount and call `save({ row, start, end, startValue, endValue })`.
 * While it runs the bar shows its new place; a refused save (the promise
 * rejects) puts the bar back and says why. Every move is announced in a live
 * region, so a keyboard user hears the new dates.
 *
 * Records with no usable dates are listed as unplanned below the chart,
 * never dropped.
 *
 * ```vue
 * <CnGanttView
 *     :rows="tasks"
 *     startField="startDate"
 *     endField="dueDate"
 *     dependsOnField="blockedBy"
 *     groupField="project"
 *     labelField="title"
 *     editable
 *     :save="saveDates"
 *     @row-click="openTask" />
 * ```
 */
export default {
	name: 'CnGanttView',

	props: {
		/** The records to draw. */
		rows: {
			type: Array,
			default: () => [],
		},

		/** The field holding a record's start date. */
		startField: {
			type: String,
			default: '',
		},

		/** The field holding a record's end date. */
		endField: {
			type: String,
			default: '',
		},

		/** The field holding the ids of the records this one waits on (one id or a list). Empty draws no arrows. */
		dependsOnField: {
			type: String,
			default: '',
		},

		/** The field naming a record's parent (a project); records are grouped under it. Empty draws one flat list. */
		groupField: {
			type: String,
			default: '',
		},

		/** The field a bar is named by; the row key when empty. */
		labelField: {
			type: String,
			default: '',
		},

		/** The row key field. */
		rowKey: {
			type: String,
			default: 'id',
		},

		/**
		 * The zoom level the chart opens on.
		 *
		 * @type {'day'|'week'|'month'}
		 */
		zoom: {
			type: String,
			default: 'week',
			validator: (value) => ['day', 'week', 'month'].includes(value),
		},

		/** Whether bars can be dragged and moved with the keyboard. Needs `save`. */
		editable: {
			type: Boolean,
			default: false,
		},

		/**
		 * Saves a move. Gets `{ row, start, end, startValue, endValue }`
		 * (instants in milliseconds, values in the shape the fields were read
		 * in) and returns a promise; a rejection puts the bar back.
		 *
		 * @type {Function|null}
		 */
		save: {
			type: Function,
			default: null,
		},

		/** The group keys that open collapsed. */
		collapsedGroups: {
			type: Array,
			default: () => [],
		},
	},

	emits: ['row-click', 'moved', 'move-refused'],

	data() {
		return {
			currentZoom: this.zoom,
			collapsed: [...this.collapsedGroups].map(String),
			/** Bars shown at a new place while their save runs, by key. */
			pending: {},
			savingKey: '',
			announcement: '',
			drag: null,
			lineHeight: 32,
			hintId: 'cn-gantt-hint-' + Math.random().toString(36).slice(2, 10),
		}
	},

	computed: {
		/** @return {object} The layout. */
		layout() {
			return buildGanttLayout({
				rows: this.rows,
				startField: this.startField,
				endField: this.endField,
				dependsOnField: this.dependsOnField,
				groupField: this.groupField,
				rowKey: this.rowKey,
				collapsed: this.collapsed,
				ungroupedLabel: t('nextcloud-vue', 'No group'),
			})
		},

		/** @return {Array<object>} The arrows. */
		arrows() {
			return this.layout.arrows
		},

		/** @return {object} For each bar key, the names of the records it waits on. */
		waitsOnByKey() {
			const nameByKey = {}
			for (const group of this.layout.groups) {
				for (const bar of group.bars) {
					nameByKey[bar.key] = this.nameOf(bar.row)
				}
			}
			const waits = {}
			for (const arrow of this.arrows) {
				(waits[arrow.to] = waits[arrow.to] || []).push(nameByKey[arrow.from])
			}
			return waits
		},

		/** @return {Array<object>} The records without usable dates. */
		unplanned() {
			return this.layout.unplanned
		},

		/** @return {boolean} Whether there is nothing at all to show. */
		empty() {
			return this.layout.lines.length === 0 && this.unplanned.length === 0
		},

		/** @return {{from: number|null, to: number|null}} The window, on whole units, widened by pending moves. */
		window() {
			const instants = Object.values(this.pending).flatMap((moved) => [moved.start, moved.end])
			const data = this.layout.window
			const from = [data.from, ...instants].filter((value) => value !== null)
			const to = [data.to, ...instants].filter((value) => value !== null)
			return paddedWindow({
				from: from.length ? Math.min(...from) : null,
				to: to.length ? Math.max(...to) : null,
			}, this.currentZoom)
		},

		/** @return {Array<number>} The ticks of the scale. */
		ticks() {
			return ticksOf(this.window, this.currentZoom)
		},

		/** @return {Array<{key: string, label: string}>} The zoom levels. */
		zoomLevels() {
			return [
				{ key: 'day', label: t('nextcloud-vue', 'Day') },
				{ key: 'week', label: t('nextcloud-vue', 'Week') },
				{ key: 'month', label: t('nextcloud-vue', 'Month') },
			]
		},

		/** @return {boolean} Whether a move can be saved at all. */
		canMove() {
			return this.editable && typeof this.save === 'function'
		},
	},

	watch: {
		zoom(value) {
			this.currentZoom = value
		},

		collapsedGroups(value) {
			this.collapsed = [...value].map(String)
		},

		rows() {
			// Fresh rows from the host carry the saved dates themselves.
			this.pending = {}
		},
	},

	beforeUnmount() {
		this.stopDrag()
	},

	methods: {
		t,

		/**
		 * A record's key.
		 *
		 * @param {object} row The record.
		 * @return {string} The key.
		 */
		keyOf(row) {
			return rowKeyOf(row, this.rowKey)
		},

		/**
		 * What a record is called.
		 *
		 * @param {object} row The record.
		 * @return {string} The name.
		 */
		nameOf(row) {
			const named = this.labelField === '' ? '' : String(row?.[this.labelField] ?? '')
			return named || this.keyOf(row)
		},

		/**
		 * A line's render key.
		 *
		 * @param {object} line The line.
		 * @param {number} index Its index.
		 * @return {string} The key.
		 */
		lineKey(line, index) {
			return line.type === 'group' ? 'group-' + line.group.key : 'bar-' + line.bar.key + '-' + index
		},

		/**
		 * A bar where it is shown now: its pending place while a move is
		 * saved, else its own dates.
		 *
		 * @param {object} bar The bar.
		 * @return {{start: number, end: number}} The dates.
		 */
		shown(bar) {
			return this.pending[bar.key] ?? bar
		},

		/**
		 * An instant as a percentage of the window.
		 *
		 * @param {number} instant Milliseconds.
		 * @return {number} The percentage.
		 */
		percentOf(instant) {
			const { from, to } = this.window
			const span = (to ?? 0) - (from ?? 0)
			if (span <= 0) {
				return 0
			}
			return ((instant - from) / span) * 100
		},

		/**
		 * Where a bar sits.
		 *
		 * @param {{start: number, end: number}} span The dates.
		 * @return {object} The style.
		 */
		barStyle(span) {
			const start = this.percentOf(span.start)
			const width = this.percentOf(span.end) - start
			return {
				marginInlineStart: start + '%',
				// A one-day record still needs something to see and to grab.
				inlineSize: Math.max(width, 1) + '%',
			}
		},

		/**
		 * The path of one arrow: out of the end of the bar waited on, down to
		 * the line of the bar that waits, into its start.
		 *
		 * @param {object} arrow The arrow.
		 * @return {string} The SVG path.
		 */
		arrowPath(arrow) {
			const lines = Math.max(this.layout.lines.length, 1)
			const y = (line) => ((line + 0.5) / lines) * 100
			const lineAt = (index) => this.layout.lines[index]
			// A collapsed group is one summary bar: leave it at its far edge, enter it at its near edge.
			const fromEnd = lineAt(arrow.fromLine)?.group?.summary?.end
			const toStart = lineAt(arrow.toLine)?.group?.summary?.start
			const fromBar = lineAt(arrow.fromLine)?.bar
			const toBar = lineAt(arrow.toLine)?.bar
			const x1 = this.percentOf(fromBar ? this.shown(fromBar).end : (fromEnd ?? arrow.fromInstant))
			const x2 = this.percentOf(toBar ? this.shown(toBar).start : (toStart ?? arrow.toInstant))
			const bend = Math.max(x1, x2 - 1)
			return `M ${x1} ${y(arrow.fromLine)} H ${bend} V ${y(arrow.toLine)} H ${x2}`
		},

		/**
		 * A tick's label for the zoom level.
		 *
		 * @param {number} instant The tick.
		 * @return {string} The label.
		 */
		tickLabel(instant) {
			const iso = new Date(instant).toISOString()
			return this.currentZoom === 'month' ? iso.slice(0, 7) : iso.slice(5, 10)
		},

		/**
		 * An instant as a day.
		 *
		 * @param {number} instant Milliseconds.
		 * @return {string} The day.
		 */
		dayOf(instant) {
			return new Date(instant).toISOString().slice(0, 10)
		},

		/**
		 * A bar's accessible name: the record and both its dates.
		 *
		 * @param {object} bar The bar.
		 * @return {string} The name.
		 */
		barLabel(bar) {
			const span = this.shown(bar)
			return t('nextcloud-vue', '{name}, {from} to {to}', {
				name: this.nameOf(bar.row),
				from: this.dayOf(span.start),
				to: this.dayOf(span.end),
			})
		},

		/**
		 * The names of the records a bar waits on, as one sentence; empty when it waits on none.
		 *
		 * @param {object} bar The bar.
		 * @return {string} The sentence.
		 */
		waitsOnText(bar) {
			const names = this.waitsOnByKey[bar.key]
			return names?.length ? t('nextcloud-vue', 'waits on {names}', { names: names.join(', ') }) : ''
		},

		/**
		 * The id of the element that holds a bar's dependencies.
		 *
		 * @param {object} bar The bar.
		 * @return {string} The id.
		 */
		waitsOnId(bar) {
			return this.hintId + '-waits-' + String(bar.key).replace(/[^\w-]/g, '_')
		},

		/**
		 * The ids a bar is described by: its dependencies and, on an editable chart, the keyboard hint.
		 *
		 * @param {object} bar The bar.
		 * @return {string|null} The ids, or null when there are none.
		 */
		describedBy(bar) {
			const ids = [this.waitsOnText(bar) !== '' ? this.waitsOnId(bar) : '', this.editable ? this.hintId : '']
			const joined = ids.filter(Boolean).join(' ')
			return joined === '' ? null : joined
		},

		/**
		 * A collapsed group's accessible name.
		 *
		 * @param {object} group The group.
		 * @return {string} The name.
		 */
		summaryLabel(group) {
			return t('nextcloud-vue', '{name}, {from} to {to}', {
				name: group.label,
				from: this.dayOf(group.summary.start),
				to: this.dayOf(group.summary.end),
			})
		},

		/**
		 * Collapse or expand a group.
		 *
		 * @param {string} key The group key.
		 * @return {void}
		 */
		toggleGroup(key) {
			this.collapsed = this.collapsed.includes(key)
				? this.collapsed.filter((other) => other !== key)
				: [...this.collapsed, key]
		},

		/**
		 * A bar was clicked. The click that ends a drag is not an open.
		 *
		 * @param {object} bar The bar.
		 * @param {MouseEvent} event The click.
		 * @return {void}
		 */
		onBarClick(bar, event) {
			if (this.drag?.moved) {
				this.drag = null
				return
			}
			/**
			 * @event row-click A bar or an unplanned record was opened. Payload: `(row, event)`.
			 */
			this.$emit('row-click', bar.row, event)
		},

		/**
		 * The arrow keys move a focused bar a day, Shift a week.
		 *
		 * @param {object} bar The bar.
		 * @param {KeyboardEvent} event The key.
		 * @return {void}
		 */
		onBarKeydown(bar, event) {
			this.clearStaleDrag()
			if (!this.canMove || !['ArrowLeft', 'ArrowRight'].includes(event.key)) {
				return
			}
			event.preventDefault()
			if (this.savingKey === bar.key) {
				return
			}
			const days = (event.shiftKey ? 7 : 1) * (event.key === 'ArrowLeft' ? -1 : 1)
			this.move(bar, days * DAY)
		},

		/**
		 * Start dragging a bar.
		 *
		 * @param {object} bar The bar.
		 * @param {PointerEvent} event The pointer.
		 * @return {void}
		 */
		onPointerDown(bar, event) {
			this.clearStaleDrag()
			if (!this.canMove || event.button !== 0 || this.savingKey === bar.key) {
				return
			}
			const track = event.currentTarget?.parentElement
			const width = track?.getBoundingClientRect?.().width || 0
			if (width <= 0) {
				return
			}
			this.drag = { bar, base: this.shown(bar), x: event.clientX, width, delta: 0, moved: false }
			window.addEventListener('pointermove', this.onPointerMove)
			window.addEventListener('pointerup', this.onPointerUp)
			window.addEventListener('pointercancel', this.onPointerCancel)
		},

		/**
		 * Follow the pointer, in whole days.
		 *
		 * @param {PointerEvent} event The pointer.
		 * @return {void}
		 */
		onPointerMove(event) {
			if (!this.drag) {
				return
			}
			const { from, to } = this.window
			const span = (to ?? 0) - (from ?? 0)
			const raw = ((event.clientX - this.drag.x) / this.drag.width) * span
			const delta = Math.round(raw / DAY) * DAY
			this.drag.delta = delta
			this.drag.moved = this.drag.moved || delta !== 0
			const { bar, base } = this.drag
			this.pending = { ...this.pending, [bar.key]: { start: base.start + delta, end: base.end + delta } }
		},

		/**
		 * Drop a bar: save the move it made.
		 *
		 * @return {Promise<void>}
		 */
		async onPointerUp() {
			const drag = this.drag
			this.stopDrag()
			if (!drag) {
				return
			}
			if (drag.delta === 0) {
				this.restore(drag.bar.key, drag.base)
				this.drag = drag.moved ? { moved: true } : null
				return
			}
			this.drag = { moved: true }
			await this.move(drag.bar, drag.delta, drag.base)
		},

		/**
		 * The browser took the pointer back (a touch drag turned into a scroll):
		 * put the bar back where it was, as a refused move does.
		 *
		 * @return {void}
		 */
		onPointerCancel() {
			const drag = this.drag
			this.stopDrag()
			if (drag?.bar) {
				this.restore(drag.bar.key, drag.base)
			}
			this.drag = null
		},

		/**
		 * Forget the "a drag just ended" mark when no click consumed it, for
		 * instance because the bar was dropped outside itself, so the next
		 * click still opens a record.
		 *
		 * @return {void}
		 */
		clearStaleDrag() {
			if (this.drag && !this.drag.bar) {
				this.drag = null
			}
		},

		/**
		 * Stop listening to the pointer.
		 *
		 * @return {void}
		 */
		stopDrag() {
			window.removeEventListener('pointermove', this.onPointerMove)
			window.removeEventListener('pointerup', this.onPointerUp)
			window.removeEventListener('pointercancel', this.onPointerCancel)
		},

		/**
		 * Put a bar back where it was before a move.
		 *
		 * @param {string} key The bar key.
		 * @param {{start: number, end: number}} base Where it was.
		 * @param {object} bar The bar, whose own dates need no pending place.
		 * @return {void}
		 */
		restore(key, base, bar = null) {
			const { [key]: _dropped, ...rest } = this.pending
			const own = bar ?? this.layout.lines.find((line) => line.bar?.key === key)?.bar
			this.pending = own && own.start === base.start && own.end === base.end
				? rest
				: { ...rest, [key]: base }
		},

		/**
		 * Move a bar by an amount and save it. The bar shows its new place
		 * while the save runs; a refusal puts it back.
		 *
		 * @param {object} bar The bar.
		 * @param {number} delta Milliseconds, whole days.
		 * @param {{start: number, end: number}} [base] Where the move starts from; where the bar is shown now by default.
		 * @return {Promise<boolean>} Whether the save was accepted.
		 */
		async move(bar, delta, base = this.shown(bar)) {
			const start = base.start + delta
			const end = base.end + delta
			const name = this.nameOf(bar.row)
			this.pending = { ...this.pending, [bar.key]: { start, end } }
			this.savingKey = bar.key
			const move = {
				row: bar.row,
				start,
				end,
				startValue: storedDateOf(bar.row?.[this.startField], start),
				endValue: storedDateOf(bar.row?.[this.endField], end),
			}
			try {
				await this.save(move)
				this.announcement = t('nextcloud-vue', '{name} now runs from {from} to {to}', {
					name,
					from: this.dayOf(start),
					to: this.dayOf(end),
				})
				/**
				 * @event moved A move was saved. Payload: `{ row, start, end, startValue, endValue }`.
				 */
				this.$emit('moved', move)
				return true
			} catch (error) {
				this.restore(bar.key, base, bar)
				this.announcement = t('nextcloud-vue', '{name} was not moved: {reason}', {
					name,
					reason: error?.message || t('nextcloud-vue', 'the change was refused'),
				})
				/**
				 * @event move-refused A move was refused and the bar put back. Payload: `{ row, error }`.
				 */
				this.$emit('move-refused', { row: bar.row, error })
				return false
			} finally {
				if (this.savingKey === bar.key) {
					this.savingKey = ''
				}
			}
		},
	},
}
</script>

<style scoped lang="scss">
.cn-gantt-view__toolbar {
	display: flex;
	justify-content: flex-end;
	margin-block-end: 8px;
}

.cn-gantt-view__zoom-button {
	border: 1px solid var(--color-border);
	background: var(--color-main-background);
	color: var(--color-main-text);
	padding: 2px 10px;
	cursor: pointer;
}

.cn-gantt-view__zoom-button--active {
	background: var(--color-primary-element-light);
}

.cn-gantt-view__chart {
	position: relative;
}

.cn-gantt-view__scale {
	position: relative;
	block-size: 20px;
	border-block-end: 1px solid var(--color-border);
	color: var(--color-text-maxcontrast);
	font-size: 0.8rem;
}

.cn-gantt-view__tick {
	position: absolute;
	white-space: nowrap;
}

.cn-gantt-view__lines {
	position: relative;
}

.cn-gantt-view__arrows {
	position: absolute;
	inset-block-start: 0;
	inset-inline-start: 0;
	inline-size: 100%;
	pointer-events: none;
}

.cn-gantt-view__arrow {
	fill: none;
	stroke: var(--color-text-maxcontrast);
	stroke-width: 1.5;
}

.cn-gantt-view__arrow--late {
	stroke: var(--color-element-error, var(--color-error));
}

.cn-gantt-view__line {
	position: relative;
	display: flex;
	align-items: center;
	min-block-size: var(--cn-gantt-line-height, 32px);
}

.cn-gantt-view__group-toggle {
	position: absolute;
	inset-inline-start: 0;
	z-index: 1;
	border: none;
	background: transparent;
	font-weight: bold;
	cursor: pointer;
}

.cn-gantt-view__bar {
	display: block;
	position: relative;
	background-color: var(--color-primary-element-light);
	color: var(--color-main-text);
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius);
	padding: 2px 6px;
	text-align: start;
	overflow: hidden;
	white-space: nowrap;
	text-overflow: ellipsis;
	cursor: pointer;
}

.cn-gantt-view__bar--summary {
	background-color: var(--color-primary-element);
	min-block-size: 10px;
}

.cn-gantt-view__bar--editable {
	cursor: grab;
	touch-action: none;
}

.cn-gantt-view__bar--saving {
	opacity: 0.6;
}

.cn-gantt-view__bar--unplanned {
	display: inline-block;
	margin: 2px;
	background-color: var(--color-background-hover);
}

.cn-gantt-view__hint,
.cn-gantt-view__empty {
	color: var(--color-text-maxcontrast);
}

.cn-gantt-view__sr,
.cn-gantt-view__announce {
	position: absolute;
	inline-size: 1px;
	block-size: 1px;
	overflow: hidden;
	clip-path: inset(50%);
	white-space: nowrap;
}

@media (prefers-reduced-motion: no-preference) {
	.cn-gantt-view__bar {
		transition: margin-inline-start 0.1s ease-out;
	}
}
</style>
