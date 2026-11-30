<!--
  CnTimeCapture — a Start / Pause / Stop timer that books the time on an
  OpenRegister object through the time-tracker leaf, also without a
  connection.

  Stop sends one capture, `{ start, durationMinutes, note?, project? }`, to
  `POST {apiBase}/objects/{register}/{schema}/{objectId}/time-tracker/time`
  (OpenRegister change time-entry-capture-on-an-object) through
  `useOfflineQueue(queue)`: the capture is kept in IndexedDB under an
  idempotency key and sent once there is a connection, so a resend never
  books the same time twice. While captures wait, the widget says how many.

  A running or paused timer survives a reload: its state is kept in
  localStorage under the queue's name (when storage is there; without it the
  timer still runs, it is only forgotten on a reload).

  SPDX-License-Identifier: EUPL-1.2
  SPDX-FileCopyrightText: 2026 Conduction B.V.
-->
<template>
	<section class="cn-time-capture" data-testid="cn-time-capture">
		<p class="cn-time-capture__clock" role="timer" data-testid="cn-time-capture-clock">
			{{ clock }}
		</p>
		<p class="cn-time-capture__state" data-testid="cn-time-capture-state">
			{{ stateLabel }}
		</p>

		<div class="cn-time-capture__buttons">
			<NcButton
				v-if="state !== 'running'"
				class="cn-time-capture__button"
				variant="primary"
				data-testid="cn-time-capture-start"
				@click="startTimer">
				{{ state === 'paused' ? t('nextcloud-vue', 'Resume') : t('nextcloud-vue', 'Start') }}
			</NcButton>
			<NcButton
				v-else
				class="cn-time-capture__button"
				data-testid="cn-time-capture-pause"
				@click="pauseTimer">
				{{ t('nextcloud-vue', 'Pause') }}
			</NcButton>
			<NcButton
				class="cn-time-capture__button"
				:disabled="!canStop"
				data-testid="cn-time-capture-stop"
				@click="stopTimer">
				{{ t('nextcloud-vue', 'Stop') }}
			</NcButton>
		</div>

		<p
			v-if="!hasTarget && state !== 'idle'"
			class="cn-time-capture__hint"
			data-testid="cn-time-capture-no-target">
			{{ t('nextcloud-vue', 'Choose what to book the time on before you stop.') }}
		</p>

		<p
			v-if="pendingCount > 0"
			class="cn-time-capture__pending"
			role="status"
			data-testid="cn-time-capture-pending">
			{{ pendingLabel }}
		</p>

		<NcNoteCard v-if="error" type="error" data-testid="cn-time-capture-error">
			{{ error }}
		</NcNoteCard>
	</section>
</template>

<script>
/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * CnTimeCapture — the time-tracker leaf's capture widget.
 *
 * @spec openspec/changes/time-capture-widget/specs/time-capture-widget/spec.md
 */
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcNoteCard } from '@nextcloud/vue'
import { useOfflineQueue } from '../../composables/useOfflineQueue.js'

const MINUTE = 60000
const MAX_MINUTES = 1440

/**
 * The browser's localStorage, or null where there is none or it refuses.
 *
 * @return {Storage|null}
 */
function storage() {
	try {
		return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null
	} catch {
		return null
	}
}

/**
 * The whole minutes a capture books: at least 1, at most a day.
 *
 * @param {number} ms The time the timer ran, in milliseconds.
 * @return {number}
 * @spec openspec/changes/time-capture-widget/specs/time-capture-widget/spec.md#requirement-stop-books-the-time-once-also-without-a-connection
 */
export function minutesOf(ms) {
	return Math.min(MAX_MINUTES, Math.max(1, Math.round(ms / MINUTE)))
}

/**
 * A duration as h:mm:ss.
 *
 * @param {number} ms Milliseconds.
 * @return {string}
 */
export function clockOf(ms) {
	const seconds = Math.max(0, Math.floor(ms / 1000))
	const pad = (v) => String(v).padStart(2, '0')
	return `${Math.floor(seconds / 3600)}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`
}

export default {
	name: 'CnTimeCapture',

	components: { NcButton, NcNoteCard },

	props: {
		/** Register id or slug of the object the time is booked on. */
		register: { type: String, default: '' },
		/** Schema id or slug of the object the time is booked on. */
		schema: { type: String, default: '' },
		/** Uuid of the object the time is booked on (a client, a lead, a case). Stop waits until there is one. */
		objectId: { type: String, default: '' },
		/** Base API URL for OpenRegister. */
		apiBase: { type: String, default: '/apps/openregister/api' },
		/** Name of the offline queue (and of the kept timer state); queues of different names never mix. */
		queue: { type: String, default: 'time-tracker' },
		/** Note sent with the capture (the TimeManager entry's note). */
		note: { type: String, default: '' },
		/** TimeManager project a new task is made under when the object has no task yet; empty leaves OpenRegister's default. */
		project: { type: String, default: '' },
	},

	emits: ['captured', 'state'],

	setup(props) {
		const { pendingCount, enqueue } = useOfflineQueue(props.queue)
		return { pendingCount, enqueue }
	},

	data() {
		return {
			state: 'idle',
			startedAt: null,
			elapsedMs: 0,
			segmentStartedAt: null,
			now: Date.now(),
			ticker: null,
			error: '',
		}
	},

	computed: {
		hasTarget() {
			return this.register !== '' && this.schema !== '' && this.objectId !== ''
		},

		canStop() {
			return this.state !== 'idle' && this.hasTarget
		},

		runMs() {
			const segment = this.state === 'running' && this.segmentStartedAt !== null ? Math.max(0, this.now - this.segmentStartedAt) : 0
			return this.elapsedMs + segment
		},

		clock() {
			return clockOf(this.runMs)
		},

		stateLabel() {
			if (this.state === 'running') {
				return t('nextcloud-vue', 'Running')
			}
			if (this.state === 'paused') {
				return t('nextcloud-vue', 'Paused')
			}
			return t('nextcloud-vue', 'Not running')
		},

		pendingLabel() {
			if (this.pendingCount === 1) {
				return t('nextcloud-vue', '1 entry waiting to be sent')
			}
			return t('nextcloud-vue', '{count} entries waiting to be sent', { count: this.pendingCount })
		},

		storageKey() {
			return `cn-time-capture:${this.queue}`
		},
	},

	mounted() {
		this.restore()
	},

	beforeUnmount() {
		this.stopTicker()
	},

	methods: {
		t,

		/**
		 * Start the timer, or resume a paused one.
		 *
		 * @return {void}
		 * @spec openspec/changes/time-capture-widget/specs/time-capture-widget/spec.md#requirement-start-pause-and-stop-run-one-timer
		 */
		startTimer() {
			const now = Date.now()
			if (this.state === 'idle') {
				this.startedAt = new Date(now).toISOString()
				this.elapsedMs = 0
			}
			this.segmentStartedAt = now
			this.setState('running')
		},

		/**
		 * Pause: the time run so far is kept, the clock stops.
		 *
		 * @return {void}
		 * @spec openspec/changes/time-capture-widget/specs/time-capture-widget/spec.md#requirement-start-pause-and-stop-run-one-timer
		 */
		pauseTimer() {
			if (this.state !== 'running') {
				return
			}
			this.elapsedMs += Math.max(0, Date.now() - this.segmentStartedAt)
			this.segmentStartedAt = null
			this.setState('paused')
		},

		/**
		 * Stop: book the time run on the object, through the offline queue, and reset.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/changes/time-capture-widget/specs/time-capture-widget/spec.md#requirement-stop-books-the-time-once-also-without-a-connection
		 */
		async stopTimer() {
			if (!this.canStop) {
				return
			}
			this.pauseTimer()
			const capture = { start: this.startedAt, durationMinutes: minutesOf(this.elapsedMs) }
			if (this.note.trim() !== '') {
				capture.note = this.note.trim()
			}
			if (this.project.trim() !== '') {
				capture.project = this.project.trim()
			}
			const url = `${this.apiBase}/objects/${encodeURIComponent(this.register)}/${encodeURIComponent(this.schema)}/${encodeURIComponent(this.objectId)}/time-tracker/time`
			this.error = ''
			try {
				const key = await this.enqueue({ method: 'POST', url, body: capture })
				this.reset()
				/**
				 * @event captured The capture is kept (and sent when online). Payload: `{ key, start, durationMinutes, objectId }`.
				 */
				this.$emit('captured', { key, start: capture.start, durationMinutes: capture.durationMinutes, objectId: this.objectId })
			} catch {
				this.error = t('nextcloud-vue', 'The time could not be kept on this device. The timer is paused; try Stop again.')
			}
		},

		reset() {
			this.startedAt = null
			this.elapsedMs = 0
			this.segmentStartedAt = null
			this.setState('idle')
		},

		setState(state) {
			this.state = state
			this.now = Date.now()
			if (state === 'running') {
				this.startTicker()
			} else {
				this.stopTicker()
			}
			this.persist()
			/**
			 * @event state The timer's state changed. Payload: `'idle' | 'running' | 'paused'`.
			 */
			this.$emit('state', state)
		},

		startTicker() {
			if (this.ticker === null) {
				this.ticker = setInterval(() => {
					this.now = Date.now()
				}, 1000)
			}
		},

		stopTicker() {
			if (this.ticker !== null) {
				clearInterval(this.ticker)
				this.ticker = null
			}
		},

		persist() {
			const store = storage()
			if (store === null) {
				return
			}
			try {
				if (this.state === 'idle') {
					store.removeItem(this.storageKey)
					return
				}
				store.setItem(this.storageKey, JSON.stringify({ state: this.state, startedAt: this.startedAt, elapsedMs: this.elapsedMs, segmentStartedAt: this.segmentStartedAt }))
			} catch {
				// Storage full or refused: the timer runs on, it is only not kept over a reload.
			}
		},

		/**
		 * The timer state kept for this queue, or null.
		 *
		 * @return {object|null}
		 */
		readKept() {
			const store = storage()
			if (store === null) {
				return null
			}
			try {
				return JSON.parse(store.getItem(this.storageKey) || 'null')
			} catch {
				return null
			}
		},

		/**
		 * Pick up a timer that was running or paused before the page was reloaded.
		 *
		 * @return {void}
		 * @spec openspec/changes/time-capture-widget/specs/time-capture-widget/spec.md#requirement-a-running-timer-survives-a-reload
		 */
		restore() {
			const kept = this.readKept()
			if (!kept || (kept.state !== 'running' && kept.state !== 'paused') || typeof kept.startedAt !== 'string') {
				return
			}
			this.startedAt = kept.startedAt
			this.elapsedMs = Number(kept.elapsedMs) || 0
			this.segmentStartedAt = kept.state === 'running' ? (Number(kept.segmentStartedAt) || Date.now()) : null
			this.setState(kept.state)
		},
	},
}
</script>

<style scoped>
.cn-time-capture {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 12px;
	padding: 16px;
	max-width: 100%;
	box-sizing: border-box;
}

.cn-time-capture__clock {
	font-size: 2.5rem;
	font-variant-numeric: tabular-nums;
	margin: 0;
}

.cn-time-capture__state,
.cn-time-capture__hint,
.cn-time-capture__pending {
	margin: 0;
	color: var(--color-text-maxcontrast);
	text-align: center;
}

.cn-time-capture__pending {
	font-weight: bold;
	color: var(--color-main-text);
}

.cn-time-capture__buttons {
	display: flex;
	flex-wrap: wrap;
	justify-content: center;
	gap: 12px;
}

/*
 * Touch targets of at least 48 x 48 px on a phone. Nested under the root:
 * NcButton's own `.button-vue` rule has the same specificity as a lone class,
 * loads later and set the button back to 34 px high (found live in pipelinq's
 * mobile timer at 375 px).
 */
.cn-time-capture .cn-time-capture__button {
	min-width: 96px;
	min-height: 48px;
}
</style>
