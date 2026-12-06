<!--
  CnCalendarEventCreate — modal that creates a new VEVENT and links it
  to an OpenRegister object.

  Emits `created` with the new event payload after a successful POST to
  `/api/objects/{register}/{schema}/{id}/events` (Tier-2: this writes
  both the X-OPENREGISTER-* properties on the VEVENT AND a link-table
  row). Emits `close` when cancelled.

  ADR-004 modal isolation: lives in its own .vue file under
  `src/components/CnCalendarEventCreate/`. Hosted by CnCalendarTab
  via `<NcModal>`.
-->
<template>
	<CnDialog
		size="normal"
		:name="title"
		@closing="onClose">
		<div class="cn-calendar-event-create">
			<form class="cn-calendar-event-create__form" @submit.prevent="submit">
				<NcTextField
					v-model="form.summary"
					:label="summaryLabel"
					required />

				<div class="cn-calendar-event-create__grid">
					<!--
						`datetime-local`, not `datetime`. NcDateTimePickerNative
						recognises date / datetime-local / month / time and passes the
						value straight to `<input type>`. `datetime` is not an HTML
						input type, so the browser silently rendered a plain text box:
						no picker, and nothing bound back to the model. See the note on
						`hasValidStart` below for what that cost.
					-->
					<NcDateTimePickerNative
						id="cn-cec-start"
						v-model="form.dtstart"
						:label="startLabel"
						type="datetime-local" />
					<NcDateTimePickerNative
						id="cn-cec-end"
						v-model="form.dtend"
						:label="endLabel"
						type="datetime-local" />
				</div>

				<NcTextField
					v-model="form.location"
					:label="locationLabel" />

				<NcTextArea
					v-model="form.description"
					:label="descriptionLabel"
					rows="3" />

				<div v-if="error" class="cn-calendar-event-create__banner cn-calendar-event-create__banner--error" role="alert">
					{{ error }}
				</div>

				<!--
				  Keyboard bridge: the primary button lives in NcDialog's #actions,
				  which teleports to a footer OUTSIDE this <form>, so Enter no longer
				  implicitly submits. This visually-hidden in-form submit button
				  restores implicit submission from the single-line inputs while
				  leaving Enter-in-textarea as a newline (textareas never trigger it).
				  aria-hidden + tabindex=-1 keep it out of the a11y tree and tab order.
				-->
				<button
					type="submit"
					class="cn-calendar-event-create__submit-bridge"
					aria-hidden="true"
					tabindex="-1" />
			</form>
		</div>

		<template #actions>
			<NcButton variant="tertiary" @click="onClose">
				{{ cancelLabel }}
			</NcButton>
			<NcButton
				variant="primary"
				:disabled="!canSubmit || saving"
				@click="submit">
				<template v-if="saving" #icon>
					<NcLoadingIcon :size="20" :name="t('nextcloud-vue', 'Loading …')" />
				</template>
				{{ confirmLabel }}
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcDateTimePickerNative, NcLoadingIcon, NcTextArea, NcTextField } from '@nextcloud/vue'
import CnDialog from '../CnDialog/CnDialog.vue'
import { buildHeaders, prefixUrl } from '../../utils/index.js'

/**
 * Build a default start time at the next round hour.
 *
 * @return {Date} The next round hour.
 */
function nextRoundHour() {
	const d = new Date()
	d.setMinutes(0, 0, 0)
	d.setHours(d.getHours() + 1)
	return d
}

export default {
	name: 'CnCalendarEventCreate',

	components: {
		CnDialog,
		NcButton,
		NcTextField,
		NcTextArea,
		NcLoadingIcon,
		NcDateTimePickerNative,
	},

	props: {
		/** OpenRegister register id (slug or uuid). */
		register: { type: String, default: '' },
		/** OpenRegister schema id (slug or uuid). */
		schema: { type: String, default: '' },
		/** Parent object id. */
		objectId: { type: String, required: true },
		/** Base API URL for OpenRegister. */
		apiBase: { type: String, default: '/apps/openregister/api' },
		/**
		 * The record's events address, for a record that is not an object
		 * (`…/flow-tasks/{id}/events`). Without it the form posts to the
		 * object's (`register`, `schema`, `objectId`).
		 */
		eventsUrl: { type: String, default: '' },

		// --- Pre-translated labels (ADR-007) ---
		/** Pre-translated dialog title. */
		title: { type: String, default: () => t('nextcloud-vue', 'New meeting') },
		/** Pre-translated label for the summary field. */
		summaryLabel: { type: String, default: () => t('nextcloud-vue', 'Summary') },
		/** Pre-translated label for the start date-time field. */
		startLabel: { type: String, default: () => t('nextcloud-vue', 'Start') },
		/** Pre-translated label for the end date-time field. */
		endLabel: { type: String, default: () => t('nextcloud-vue', 'End') },
		/** Pre-translated label for the location field. */
		locationLabel: { type: String, default: () => t('nextcloud-vue', 'Location') },
		/** Pre-translated label for the description field. */
		descriptionLabel: { type: String, default: () => t('nextcloud-vue', 'Description') },
		/** Pre-translated label for the Cancel button. */
		cancelLabel: { type: String, default: () => t('nextcloud-vue', 'Cancel') },
		/** Pre-translated label for the confirm (Create) button. */
		confirmLabel: { type: String, default: () => t('nextcloud-vue', 'Create meeting') },
	},

	emits: ['created', 'close'],

	data() {
		const start = nextRoundHour()
		const end = new Date(start.getTime() + (60 * 60 * 1000))
		return {
			form: {
				summary: '',
				dtstart: start,
				dtend: end,
				location: '',
				description: '',
			},

			error: '',
			saving: false,
		}
	},

	computed: {
		/**
		 * Whether the form holds a start time that will produce a valid VEVENT.
		 *
		 * This guard is not defensive tidiness. A VEVENT written without DTSTART
		 * is not merely incomplete, it is unreachable: its `firstoccurence` is
		 * NULL so it matches no time-range query and no calendar view can show
		 * it, and Sabre's ITip plugin rejects both DELETE and PUT on it with
		 * "An event MUST have a DTSTART property". Nothing can remove it but a
		 * SQL delete.
		 *
		 * `type="datetime"` on the pickers above produced exactly that, silently,
		 * on every meeting this dialog created. The type is fixed, and this stops
		 * the same class of mistake reaching the calendar if it ever regresses.
		 *
		 * (VTODOs are a different matter and are not affected: a task legitimately
		 * carries DUE and no DTSTART.)
		 *
		 * @return {boolean} true when dtstart parses to a real date
		 */
		hasValidStart() {
			if (!this.form.dtstart) {
				return false
			}
			return !Number.isNaN(new Date(this.form.dtstart).getTime())
		},

		canSubmit() {
			return this.form.summary.trim().length > 0 && this.hasValidStart
		},
	},

	methods: {
		async submit() {
			if (!this.canSubmit || this.saving) {
				return
			}
			this.saving = true
			this.error = ''
			try {
				const payload = {
					summary: this.form.summary.trim(),
				}
				if (this.form.dtstart) {
					const start = new Date(this.form.dtstart)
					if (!Number.isNaN(start.getTime())) {
						payload.dtstart = start.toISOString()
					}
				}
				if (this.form.dtend) {
					const end = new Date(this.form.dtend)
					if (!Number.isNaN(end.getTime())) {
						payload.dtend = end.toISOString()
					}
				}
				if (this.form.location.trim()) {
					payload.location = this.form.location.trim()
				}
				if (this.form.description.trim()) {
					payload.description = this.form.description.trim()
				}

				const response = await fetch(
					prefixUrl(this.eventsUrl || `${this.apiBase}/objects/${this.register}/${this.schema}/${this.objectId}/events`),
					{
						method: 'POST',
						headers: buildHeaders(),
						body: JSON.stringify(payload),
					},
				)
				if (response.ok) {
					const created = await response.json().catch(() => ({}))
					/**
					 * @event created
					 *   Emitted after a successful POST. Payload: the new event row.
					 */
					this.$emit('created', created)
				} else {
					let message = t('nextcloud-vue', 'Could not create the meeting.')
					try {
						const body = await response.json()
						if (body && typeof body.error === 'string') {
							message = body.error
						}
					} catch { /* ignore */ }
					this.error = message
				}
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('[CnCalendarEventCreate] failed to create event', err)
				this.error = t('nextcloud-vue', 'Could not create the meeting.')
			} finally {
				this.saving = false
			}
		},

		onClose() {
			/** @event close Emitted when the dialog should be closed (cancel or close button). */
			this.$emit('close')
		},
	},
}
</script>

<style scoped>
.cn-calendar-event-create {
	padding: 20px;
	min-width: 480px;
}

.cn-calendar-event-create__form {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.cn-calendar-event-create__grid {
	display: grid;
	grid-template-columns: 1fr 1fr;
	gap: 8px;
}

.cn-calendar-event-create__banner {
	padding: 8px 12px;
	border-radius: var(--border-radius);
	background: var(--color-element-warning, var(--color-warning, #e9a40f));
	color: var(--color-main-background);
}

.cn-calendar-event-create__banner--error {
	background: var(--color-error, #e9322d);
}

/* Visually-hidden in-form submit button — Enter-to-submit keyboard bridge. */
.cn-calendar-event-create__submit-bridge {
	position: absolute;
	width: 1px;
	height: 1px;
	padding: 0;
	margin: -1px;
	border: 0;
	overflow: hidden;
	clip-path: inset(50%);
	white-space: nowrap;
}
</style>
