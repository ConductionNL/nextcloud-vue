<!--
  CnFlowStepOutcomes: a step's own tally, by named bucket.

  A messaging step (send email, send notification, post to Talk) writes its
  per-recipient outcome onto its run-log entry as `report.messaging`: one
  bucket per outcome, each `{count, sample}`. Nothing rendered it, so the run
  log could not show that a person was skipped because they opted out, or
  because the opt-out check did not answer. A sync pipeline's steps write the
  same shape for their own counts (`report.fetch`, `report.contract`,
  `report.write`, `report.sweep` — objects fetched, create/update/skip/invalid,
  created/updated, swept).

  Only buckets with someone in them are listed, UNLESS `hideZero` is false.
  Messaging wants zero-suppression: "delivered: 0, optedOut: 0, failed: 0" on
  every ordinary send is noise nobody reads. A count step does not: "swept: 0"
  is the answer, not a blank where a row should be, and hiding it would read
  as "this step reported nothing" when it reported zero. A bucket this
  component does not know is still shown, under its own key made readable, so
  a new outcome on the server is never hidden by an older library.

  SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
  SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div v-if="rows.length" class="cn-flow-step-outcomes" data-testid="flow-step-outcomes">
		<p v-if="label"
			class="cn-flow-step-outcomes__title"
			data-testid="flow-step-outcomes-title">
			{{ label }}
		</p>
		<dl class="cn-flow-step-outcomes__list" :aria-label="label || t('nextcloud-vue', 'Who this step reached')">
			<div v-for="row in rows"
				:key="row.key"
				class="cn-flow-step-outcomes__row"
				:class="`cn-flow-step-outcomes__row--${row.tone}`"
				:data-testid="`flow-step-outcome-${row.key}`">
				<dt class="cn-flow-step-outcomes__name">
					{{ row.label }}
				</dt>
				<dd class="cn-flow-step-outcomes__value">
					<span class="cn-flow-step-outcomes__count">{{ row.count }}</span>
					<span v-if="row.sample.length" class="cn-flow-step-outcomes__sample"> · {{ row.sample.join(', ') }}</span>
				</dd>
			</div>
		</dl>
		<p v-if="report && report.truncated"
			class="cn-flow-step-outcomes__truncated"
			data-testid="flow-step-outcomes-truncated">
			{{ t('nextcloud-vue', 'Each list shows its first entries only.') }}
		</p>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'

/**
 * The buckets a messaging report carries, in reading order: who got it first,
 * then each reason someone did not. `tone` marks the row for styling only.
 */
const KNOWN_BUCKETS = [
	{ key: 'delivered', tone: 'success' },
	{ key: 'optedOut', tone: 'neutral' },
	{ key: 'authorityUnavailable', tone: 'warning' },
	{ key: 'skippedByPreference', tone: 'neutral' },
	{ key: 'skippedByKillSwitch', tone: 'neutral' },
	{ key: 'rateLimited', tone: 'warning' },
	{ key: 'refusedRecipients', tone: 'warning' },
	{ key: 'unknownRecipients', tone: 'warning' },
	{ key: 'failed', tone: 'error' },
	// A sync step's own tally (`report.fetch`/`contract`/`write`/`sweep`):
	// create/update/skip/invalid per item, then created/updated/swept counts.
	{ key: 'fetched', tone: 'neutral' },
	{ key: 'created', tone: 'success' },
	{ key: 'updated', tone: 'success' },
	{ key: 'skipped', tone: 'neutral' },
	{ key: 'invalid', tone: 'warning' },
	{ key: 'swept', tone: 'neutral' },
]

/** Report keys that are facts about the send, not outcome buckets. */
const NOT_BUCKETS = ['channel', 'actor', 'recipients', 'truncated']

export default {
	name: 'CnFlowStepOutcomes',

	props: {
		/**
		 * One named block of a step's run-log report, e.g. `report.messaging`
		 * or a sync step's `report.write`. Each outcome bucket is
		 * `{count, sample}`; a `refusedRecipients` sample entry is
		 * `{recipient, reason}`. `null` renders nothing.
		 */
		report: {
			type: Object,
			default: null,
		},

		/**
		 * Names to use instead of the built-in ones, keyed by bucket
		 * (`{ optedOut: 'Unsubscribed' }`). Pass already-translated text.
		 */
		labels: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Drop a bucket whose count is zero. True for messaging (a long,
		 * mostly-zero outcome list is noise); false for a step whose buckets
		 * are the whole point of reading it, where zero is itself the answer.
		 */
		hideZero: {
			type: Boolean,
			default: true,
		},

		/**
		 * What this list is a tally of, e.g. "Write" for a `report.write`
		 * block. Used as the visible caption above the list AND the list's
		 * accessible name, replacing the default "Who this step reached" —
		 * which is wrong for anything that is not a send, and leaves two
		 * adjacent blocks on one step (`fetch` + `write`) unlabelled and
		 * indistinguishable to a screen reader. `null` (the default, and what
		 * a messaging block passes) keeps the original behaviour: no caption,
		 * the send-specific accessible name.
		 */
		label: {
			type: String,
			default: null,
		},
	},

	computed: {
		/**
		 * The non-empty buckets, known ones first in reading order, then any
		 * bucket the server added that this component does not know.
		 *
		 * @return {Array<object>} One row per bucket: key, label, count, sample, tone.
		 */
		rows() {
			const report = this.report
			if (!report || typeof report !== 'object') {
				return []
			}

			const known = KNOWN_BUCKETS.map((bucket) => bucket.key)
			const extra = Object.keys(report).filter((key) => !known.includes(key) && !NOT_BUCKETS.includes(key))
			const ordered = [
				...KNOWN_BUCKETS,
				...extra.map((key) => ({ key, tone: 'neutral' })),
			]

			return ordered
				.map(({ key, tone }) => ({ key, tone, bucket: report[key] }))
				.filter(({ bucket }) => bucket && typeof bucket === 'object' && (this.hideZero === false || Number(bucket.count) > 0))
				.map(({ key, tone, bucket }) => ({
					key,
					tone,
					label: this.labelFor(key),
					count: Number(bucket.count) || 0,
					sample: (Array.isArray(bucket.sample) ? bucket.sample : []).map((entry) => this.describeEntry(entry)),
				}))
		},
	},

	methods: {
		t,

		/**
		 * The readable name of a bucket: the host's, then the built-in one,
		 * then the key itself (`heldForReview` reads "Held for review").
		 *
		 * @param {string} key The bucket key.
		 * @return {string} The name.
		 */
		labelFor(key) {
			if (this.labels && this.labels[key]) {
				return String(this.labels[key])
			}

			const builtIn = {
				delivered: t('nextcloud-vue', 'Delivered'),
				optedOut: t('nextcloud-vue', 'Opted out'),
				authorityUnavailable: t('nextcloud-vue', 'Not sent, the opt-out check did not answer'),
				skippedByPreference: t('nextcloud-vue', 'Skipped by their notification settings'),
				skippedByKillSwitch: t('nextcloud-vue', 'Skipped, sending is switched off'),
				rateLimited: t('nextcloud-vue', 'Held back by the send limit'),
				refusedRecipients: t('nextcloud-vue', 'Refused by the step’s address rule'),
				unknownRecipients: t('nextcloud-vue', 'Not a known user or group'),
				failed: t('nextcloud-vue', 'Failed'),
				fetched: t('nextcloud-vue', 'Fetched'),
				created: t('nextcloud-vue', 'Created'),
				updated: t('nextcloud-vue', 'Updated'),
				skipped: t('nextcloud-vue', 'Skipped'),
				invalid: t('nextcloud-vue', 'Invalid'),
				swept: t('nextcloud-vue', 'Swept'),
			}
			if (builtIn[key]) {
				return builtIn[key]
			}

			const words = String(key).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[-_]+/g, ' ').trim().toLowerCase()

			return words.charAt(0).toUpperCase() + words.slice(1)
		},

		/**
		 * One sample entry as text. A refused address carries its reason.
		 *
		 * @param {string|object} entry The sample entry.
		 * @return {string} The text.
		 */
		describeEntry(entry) {
			if (entry && typeof entry === 'object') {
				const who = String(entry.recipient ?? entry.id ?? '')
				const reason = this.reasonFor(entry.reason)

				return reason ? `${who} (${reason})` : who
			}

			return String(entry)
		},

		/**
		 * Why the step's address rule refused an address, in words.
		 *
		 * @param {string} [code] The refusal code.
		 * @return {string} The reason, or the code when it is not known.
		 */
		reasonFor(code) {
			const reasons = {
				'external-recipients-off': t('nextcloud-vue', 'external recipients are off'),
				'not-on-item': t('nextcloud-vue', 'not on the item'),
				'invalid-address': t('nextcloud-vue', 'not a valid address'),
			}

			return code ? (reasons[code] || String(code)) : ''
		},
	},
}
</script>

<style scoped>
.cn-flow-step-outcomes {
	margin: 4px 0 0;
	font-size: 0.9em;
}

.cn-flow-step-outcomes__title {
	margin: 4px 0 0;
	font-weight: bold;
	text-transform: uppercase;
	font-size: 0.85em;
	color: var(--color-text-maxcontrast);
}

.cn-flow-step-outcomes__list {
	margin: 0;
	padding: 0;
}

/* Stacked, name over value: the run sidebar is narrow, and a side-by-side
   row wrapped mid-list. The host's dt/dd margins and alignment are reset. */
.cn-flow-step-outcomes__row {
	display: block;
	margin-block: 4px;
	padding-block: 2px;
	padding-inline-start: 8px;
	border-inline-start: 3px solid var(--color-border);
	text-align: start;
}

.cn-flow-step-outcomes__row--success {
	border-inline-start-color: var(--color-success);
}

.cn-flow-step-outcomes__row--warning {
	border-inline-start-color: var(--color-warning);
}

.cn-flow-step-outcomes__row--error {
	border-inline-start-color: var(--color-element-error, var(--color-error));
}

.cn-flow-step-outcomes__name {
	display: block;
	white-space: normal;
	overflow-wrap: anywhere;
	margin: 0;
	padding: 0;
	font-weight: bold;
	text-align: start;
}

.cn-flow-step-outcomes__value {
	display: block;
	white-space: normal;
	margin: 0;
	padding: 0;
	text-align: start;
	color: var(--color-main-text);
	overflow-wrap: anywhere;
}

.cn-flow-step-outcomes__truncated {
	margin: 4px 0 0;
	color: var(--color-text-maxcontrast);
}
</style>
