<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div class="cn-checklist-run" data-testid="cn-checklist-run">
		<p v-if="error"
			class="cn-checklist-run__error"
			role="alert"
			data-testid="cn-checklist-run-error">
			{{ error }}
		</p>
		<div v-else-if="loading" class="cn-checklist-run__loading">
			<CnWidgetPlaceholder shape="rows" :count="3" />
			<span class="hidden-visually">{{ loadingLabel }}</span>
		</div>
		<p v-else-if="questions.length === 0" class="cn-checklist-run__empty" data-testid="cn-checklist-run-empty">
			{{ emptyLabel }}
		</p>
		<form v-else
			class="cn-checklist-run__form"
			novalidate
			@submit.prevent="next">
			<div v-if="timeLeftText || savedLine || keptOffline" class="cn-checklist-run__status">
				<span v-if="timeLeftText"
					class="cn-checklist-run__time-left"
					:class="{ 'cn-checklist-run__time-left--warning': timeWarning }"
					role="timer"
					aria-live="off"
					data-testid="cn-checklist-run-time-left">
					{{ timeLeftText }}
				</span>
				<span v-if="keptOffline"
					class="cn-checklist-run__kept"
					role="status"
					data-testid="cn-checklist-run-kept-offline">
					{{ keptOfflineLine }}
				</span>
				<span v-else-if="savedLine"
					class="cn-checklist-run__saved"
					role="status"
					data-testid="cn-checklist-run-saved">
					{{ savedLine }}
				</span>
			</div>
			<p
				ref="position"
				class="cn-checklist-run__position"
				tabindex="-1"
				data-testid="cn-checklist-run-position">
				{{ positionText }}
			</p>
			<span
				class="cn-checklist-run__progress"
				role="progressbar"
				:aria-label="progressLabel"
				aria-valuemin="0"
				:aria-valuemax="questions.length"
				:aria-valuenow="answeredCount"
				data-testid="cn-checklist-run-progress">
				<span class="cn-checklist-run__progress-fill" :style="{ width: `${progressShare}%` }" />
			</span>
			<span class="cn-checklist-run__live" aria-live="polite">{{ liveText }}</span>

			<p v-if="pageGroup" class="cn-checklist-run__group" data-testid="cn-checklist-run-group">
				{{ pageGroup }}
			</p>
			<fieldset
				v-for="question in pageQuestions"
				:key="question.id"
				class="cn-checklist-run__question"
				:aria-describedby="question.help ? `${uid}-help-${question.id}` : null"
				data-testid="cn-checklist-run-question">
				<legend class="cn-checklist-run__legend">
					{{ question.text }}<span v-if="question.required" class="cn-checklist-run__required">
						<span aria-hidden="true"> *</span><span class="cn-checklist-run__sr">{{ requiredLabel }}</span>
					</span>
				</legend>
				<p v-if="question.help" :id="`${uid}-help-${question.id}`" class="cn-checklist-run__help">
					{{ question.help }}
				</p>
				<template v-if="question.choices.length">
					<label
						v-for="choice in question.choices"
						:key="choice.value"
						class="cn-checklist-run__choice">
						<input
							v-model="draft[question.id].value"
							type="radio"
							:name="`${uid}-${question.id}`"
							:value="choice.value"
							:required="question.required"
							data-testid="cn-checklist-run-choice"
							@change="markDirty(question.id)">
						{{ choice.label }}
					</label>
				</template>
				<input
					v-else-if="question.kind === 'number'"
					v-model="draft[question.id].value"
					class="cn-checklist-run__number"
					type="number"
					inputmode="decimal"
					:aria-label="question.text"
					:required="question.required"
					data-testid="cn-checklist-run-number"
					@input="markDirty(question.id)">
				<p v-else-if="question.kind === 'photo'" class="cn-checklist-run__help">
					{{ photoOnlyLabel }}
				</p>
				<textarea
					v-else
					v-model="draft[question.id].value"
					class="cn-checklist-run__text"
					rows="3"
					:aria-label="question.text"
					:required="question.required"
					data-testid="cn-checklist-run-text"
					@input="markDirty(question.id)" />
				<label v-if="allowNote && noteShown(question)" class="cn-checklist-run__note-label">
					{{ noteLabel }}
					<textarea
						v-model="draft[question.id].note"
						class="cn-checklist-run__text"
						rows="2"
						data-testid="cn-checklist-run-note"
						@input="markDirty(question.id)" />
				</label>
				<CnGeoCaptureField
					v-if="locationField && (locating[question.id] || draft[question.id].location)"
					:modelValue="draft[question.id].location || null"
					:busy="locating[question.id] === true"
					:goodAccuracy="goodAccuracy"
					data-testid="cn-checklist-run-location"
					@update:modelValue="setLocation(question.id, $event)" />
				<p
					v-if="missing.includes(question.id)"
					class="cn-checklist-run__error"
					role="alert"
					data-testid="cn-checklist-run-missing">
					{{ missingLabel }}
				</p>
			</fieldset>

			<div
				v-for="question in photoQuestions"
				:key="`photos-${question.id}`"
				class="cn-checklist-run__photos"
				data-testid="cn-checklist-run-photos">
				<strong class="cn-checklist-run__photos-title">{{ photoTitle(question) }}</strong>
				<ul v-if="photoNamesFor(question).length" class="cn-checklist-run__photo-list">
					<li v-for="name in photoNamesFor(question)" :key="name" data-testid="cn-checklist-run-photo">
						{{ name }}
					</li>
				</ul>
				<!-- A button that opens the hidden file input, so the control is
				     a button to every reader; the input stays out of the tab
				     order and the accessibility tree. -->
				<button
					type="button"
					class="cn-checklist-run__photo-button"
					:aria-describedby="missingPhoto.includes(question.id) ? `${uid}-photo-${question.id}` : null"
					data-testid="cn-checklist-run-photo-button"
					@click="openPhotoPicker">
					<CameraOutline :size="16" />
					{{ photoNamesFor(question).length || (storedPhotos[question.id] || []).length ? morePhotoLabel : addPhotoLabel }}
				</button>
				<input
					class="cn-checklist-run__photo-input"
					type="file"
					accept="image/*"
					capture="environment"
					tabindex="-1"
					aria-hidden="true"
					data-testid="cn-checklist-run-photo-input"
					@change="addPhotos($event, question.id)">
				<p
					v-if="missingPhoto.includes(question.id)"
					:id="`${uid}-photo-${question.id}`"
					class="cn-checklist-run__error"
					role="alert"
					data-testid="cn-checklist-run-missing-photo">
					{{ missingPhotoLabel }}
				</p>
			</div>

			<div v-if="confirmingFinish"
				class="cn-checklist-run__confirm"
				data-testid="cn-checklist-run-confirm">
				<p ref="confirm"
					class="cn-checklist-run__confirm-text"
					tabindex="-1"
					data-testid="cn-checklist-run-confirm-text">
					{{ confirmFinishText }}
				</p>
				<div class="cn-checklist-run__nav">
					<NcButton
						variant="secondary"
						data-testid="cn-checklist-run-confirm-cancel"
						@click="cancelFinish">
						{{ cancelFinishLabel }}
					</NcButton>
					<NcButton
						variant="primary"
						:disabled="saving || closed"
						data-testid="cn-checklist-run-confirm-finish"
						@click="confirmFinish">
						{{ confirmFinishLabel }}
					</NcButton>
				</div>
			</div>
			<div v-else class="cn-checklist-run__nav">
				<NcButton
					variant="secondary"
					:disabled="page === 0 || saving || closed"
					data-testid="cn-checklist-run-previous"
					@click="previous">
					{{ previousLabel }}
				</NcButton>
				<NcButton v-if="submitLabel"
					variant="secondary"
					:disabled="saving || closed"
					data-testid="cn-checklist-run-submit"
					@click="submit">
					{{ submitLabel }}
				</NcButton>
				<NcButton v-if="!submitLabel || !isLastPage"
					variant="primary"
					type="submit"
					:disabled="saving || closed"
					data-testid="cn-checklist-run-next">
					{{ isLastPage ? finishLabel : nextLabel }}
				</NcButton>
			</div>
			<p v-if="saveError"
				class="cn-checklist-run__error"
				role="alert"
				data-testid="cn-checklist-run-save-error">
				{{ saveError }}
			</p>
		</form>
	</div>
</template>

<script>
import axios from '@nextcloud/axios'
import { translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { NcButton } from '@nextcloud/vue'
import CameraOutline from 'vue-material-design-icons/CameraOutline.vue'
import CnWidgetPlaceholder from '../CnWidgetPlaceholder/CnWidgetPlaceholder.vue'
import { uploadHeldFiles } from '../../composables/useHeldFileUpload.js'
import { widgetLoaded } from '../../mixins/widgetLoaded.js'
import { dispatchAction } from '../../utils/actionsDispatcher.js'
import { fetchReferenceObjects } from '../../utils/boardReferenceColumns.js'
import { captureLocation } from '../../utils/captureLocation.js'
import { parseDateValue } from '../../utils/dateVariant.js'
import { readPath } from '../../utils/readPath.js'
import { hasUnresolvedTokens, resolveDeepTokens, resolveFilterTokens } from '../../utils/resolveFilterTokens.js'
import { CnGeoCaptureField } from '../CnGeoCaptureField/index.js'
import { forgetPhotos, keepPhotos, readPhotos } from './keptPhotos.js'

const OBJECT_API = '/apps/openregister/api/objects'
const TICK_MS = 1000
const DEFAULT_TIME_WARNING_SECONDS = 300
const LAST_MINUTE_SECONDS = 60

let instanceCounter = 0

/**
 * The choices a question type offers, before translation.
 *
 * @type {Record<string, Array<{value: string, label: string}>>}
 */
const TYPE_CHOICES = Object.freeze({
	yes_no: [{ key: 'yes', label: 'Yes' }, { key: 'no', label: 'No' }],
	yes_no_na: [{ key: 'yes', label: 'Yes' }, { key: 'no', label: 'No' }, { key: 'na', label: 'Not applicable' }],
})

/** The kinds of question the widget draws. */
const KINDS = Object.freeze(['yes_no', 'yes_no_na', 'choice', 'text', 'number', 'photo'])

/**
 * Sort by a numeric field, lowest first, keeping the given order for ties and
 * for entries without the field.
 *
 * @param {Array<object>} list The entries.
 * @param {string} field The field.
 * @return {Array<object>} A sorted copy.
 */
function byOrder(list, field) {
	if (!field) {
		return [...list]
	}
	const rank = (entry) => {
		const n = Number(readPath(entry, field))
		return Number.isFinite(n) ? n : Infinity
	}
	return list.map((entry, index) => ({ entry, index })).sort((a, b) => (rank(a.entry) - rank(b.entry)) || (a.index - b.index)).map(({ entry }) => entry)
}

/**
 * A register or schema as the object API path takes it.
 *
 * @param {string|object} value A slug, or a register/schema object.
 * @return {string} The slug or id.
 */
function slugOf(value) {
	if (value && typeof value === 'object') {
		return String(value.slug ?? value.id ?? '')
	}
	return value ? String(value) : ''
}

/**
 * Whether a save failed for want of a connection rather than being refused.
 *
 * @param {unknown} error The error the save threw.
 * @return {boolean} True when the device is offline or the request got no answer.
 */
function isOfflineFailure(error) {
	if (typeof navigator !== 'undefined' && navigator.onLine === false) {
		return true
	}
	return Boolean(error && typeof error === 'object' && error.isAxiosError === true && !error.response)
}

/**
 * The answers a run keeps on the device, by question id.
 *
 * @param {string} key The run's device key; '' keeps nothing.
 * @return {object} The kept drafts, or an empty object.
 */
function readKept(key) {
	if (!key) {
		return {}
	}
	try {
		const parsed = JSON.parse(window.localStorage.getItem(key) || '{}')
		return parsed && typeof parsed === 'object' ? parsed : {}
	} catch {
		return {}
	}
}

/**
 * Keep a run's unsaved answers on the device, or forget them with an empty object.
 *
 * @param {string} key The run's device key; '' keeps nothing.
 * @param {object} kept The drafts to keep, by question id.
 * @return {void}
 */
function writeKept(key, kept) {
	if (!key) {
		return
	}
	try {
		if (Object.keys(kept).length === 0) {
			window.localStorage.removeItem(key)
			return
		}
		window.localStorage.setItem(key, JSON.stringify(kept))
	} catch {
		// Storage refused (private window, quota): the answers stay in this page.
	}
}

/**
 * The id of an object, wherever OpenRegister carries it.
 *
 * @param {object|null} object The object.
 * @return {string} The id, or ''.
 */
function idOf(object) {
	return String(object?.id ?? object?.['@self']?.id ?? object?.uuid ?? '')
}

/**
 * A number of seconds as a clock: "18:42", or "1:04:05" from an hour.
 *
 * @param {number} seconds The seconds.
 * @return {string} The clock.
 */
function clockOf(seconds) {
	const pad = (value) => String(value).padStart(2, '0')
	const hours = Math.floor(seconds / 3600)
	const minutes = Math.floor((seconds % 3600) / 60)
	return hours > 0
		? `${hours}:${pad(minutes)}:${pad(seconds % 60)}`
		: `${pad(minutes)}:${pad(seconds % 60)}`
}

/**
 * CnChecklistRunWidget — the `checklist-run` widget: a checklist answered a
 * page of questions at a time (board DqInspectie, the middle phone frame).
 *
 * The questions are records of a register, listed with a token-resolved
 * filter. Each page shows `pageSize` questions (one by default) as radio
 * choices or a text field, an optional note, and photos for the first
 * question of the page, then Previous and Next. The answers of a page are
 * saved when the user moves on.
 *
 * Answers are stored one record per question through the OpenRegister object
 * API, under the reader's own rights: an existing answer is updated, a new
 * one created with the `answers.create` fields. Photos go up through the
 * object's own file upload (`uploadHeldFiles`) and are attached to the
 * answer's `photosField`. An app that stores answers its own way names a
 * `saveAction` instead; it is dispatched per answer with the answer as its
 * last argument, and photos are not uploaded then.
 *
 * ```json
 * {
 *   "type": "checklist-run",
 *   "content": {
 *     "questions": { "register": "app", "schema": "question", "filter": { "checklist": "@object.checklist" }, "orderField": "position" },
 *     "fields": { "text": "text", "type": "type", "options": "options", "required": "required", "help": "help" },
 *     "answers": {
 *       "register": "app", "schema": "answer", "filter": { "run": "@objectId" },
 *       "questionField": "question", "valueField": "answer", "noteField": "note", "photosField": "photos",
 *       "create": { "run": "@objectId" }
 *     },
 *     "pageSize": 1,
 *     "caption": "{title} version {version}"
 *   }
 * }
 * ```
 *
 * The questions and answers can also live inside the open record:
 * `questionsPath` (with `itemsKey` for groups, both sorted by `orderField`)
 * reads the questions off it, and `answersPath` writes the answers into an
 * array on it, one entry per question keyed by `answerKey`, by updating the
 * record through the object API. Photos then go to the record's own files
 * (`recordPhotosField`) and their references into the answer.
 *
 * A question can require a photo: `fields.photoRequired` names its rule,
 * `photoRequiredValues` maps the stored values onto `never`, `always` or
 * `{ whenAnswer }`, and the page holds until the photo is there. On a page
 * with no bound record, `record: { register, schema, filter, sort }` picks
 * the open record: the first match, under the reader's rights.
 *
 * A timed run names the record's deadline in `deadlineField`: the time left
 * follows that moment rather than the page's start, so a reload keeps it. At
 * zero the page is saved and the run finishes. `submitLabel` adds a button
 * that finishes from any page, and `savedText` says so while nothing is unsaved.
 * `confirmFinishText` asks the user to confirm a finish they asked for (the
 * submit button, or Finish on the last page) before it happens, so a test
 * is not handed in by one click (WCAG 2.1 SC 3.3.4); `{answered}` and
 * `{total}` in it read the counts. `confirmFinishLabel` and
 * `cancelFinishLabel` name its buttons. A finish because the time ran out is
 * never asked.
 * `saveEachAnswer: true` (or a wait in ms) saves each answer a moment after
 * it is given instead of when the user moves on.
 *
 * `keepOffline: true` lets an inspector work without a connection: a save
 * that fails for want of one keeps the unsaved answers on the device (their
 * values, notes and places in the browser's local storage, held photos in its
 * IndexedDB), says so, and lets the inspector move on. When the
 * connection returns every kept answer is saved, and a finish asked for in
 * the meantime follows. A reload restores the kept answers over the record's.
 *
 * `answersOnFinish: true` holds every answer in the run until it finishes and
 * sends them all at once with `finishAction`, for a run the server keeps only
 * as a finished whole (an inspection that becomes one completed task). Nothing
 * is written while the run is open and photos are not offered. An `api-call`
 * finish carries the answers in its payload under `answersField` (default
 * `answers`) and, with `recordIdField`, the picked record's id under that key;
 * any other action gets the answers as its last argument. The finish's tokens
 * (`@objectId`, `@object.<field>`) read the page's object, not the picked
 * record; each answer is
 * `{ questionId, value, note }` (and the place, with `captureLocation`). A
 * finish the server refuses keeps the run open with the answers; with
 * `keepOffline` the held answers stay on the device across a reload, and a
 * finish without a connection is sent when it returns.
 *
 * `noteWhen: { answers: [...] }` shows a question's note field only once its
 * answer is one of those stored values (the board shows a note under "Nee"),
 * or when the question already holds a note; without it every question shows
 * one (`allowNote: false` hides them all).
 *
 * `startAt: "firstOpen"` opens a run that was started earlier at the page of
 * its first unanswered question (the last page when all are answered), once
 * per record; `startAt: "lastAnswered"` at the page of its last answered
 * question, where the inspector was; without it the run opens at the first
 * page.
 *
 * `captureLocation: { field, goodAccuracy? }` captures where each answer was
 * given, unasked, the first time it changes: the page's save waits for the
 * device, a rough fix or none says so and takes an address by hand, and the
 * place is stored in `field` of the answer.
 *
 * Question kinds: `yes_no`, `yes_no_na`, `choice` (the question's `options`,
 * a list of strings or `{ value, label }`), `number`, `photo` and `text`.
 * `typeMap` maps the app's type values onto them, `choiceValues` the stored
 * values of yes / no / not applicable.
 * Keyboard: the choices are native radio buttons in a fieldset whose legend is
 * the question; on a new page focus moves to the position line and a polite
 * live region reads it.
 */
export default {
	name: 'CnChecklistRunWidget',

	components: { CnWidgetPlaceholder, CameraOutline, CnGeoCaptureField, NcButton },

	mixins: [widgetLoaded],

	inject: {
		/** The detail page's object context (`{ objectId, object }`), for tokens. */
		cnObjectContext: { default: null },
		/** The page's workspace values, for `@workspace.<key>` tokens. */
		cnWorkspaceContext: { default: null },
		/** The host's translate, for manifest texts and question texts. */
		cnTranslate: { default: () => (key) => key },
		/** The page's pre-bound action dispatcher, for `saveAction` / `finishAction`. */
		cnDispatchAction: { default: null },
	},

	props: {
		/**
		 * The widget config: `{ questions | questionsPath, itemsKey?,
		 * groupLabelField?, orderField?, fields?, typeMap?, choiceValues?,
		 * answers | answersPath, answerKey?, answerFields?, recordPhotosField?,
		 * record?, saveAction?, finishAction?, answersOnFinish?, answersField?, recordIdField?, pageSize?, allowNote?, noteWhen?,
		 * allowPhotos?, caption?, emptyText?, deadlineField?, serverNowField?,
		 * timeLeftText?, timeWarningSeconds?, savedText?, submitLabel?,
		 * confirmFinishText?, confirmFinishLabel?, cancelFinishLabel?,
		 * saveEachAnswer?, keepOffline?, keptOfflineText? }`, as in the component
		 * description and docs/components/cn-checklist-run-widget.md.
		 *
		 * @type {object}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},

		/** The bound record's id, for `@objectId`. */
		objectId: {
			type: [String, Number],
			default: '',
		},

		/** The bound record, for `@object.<field>`, the caption and `questionsPath` / `answersPath`. */
		objectData: {
			type: Object,
			default: null,
		},

		/** The bound record's register, for writing `answersPath` (`content.record` wins). */
		register: {
			type: [String, Object],
			default: '',
		},

		/** The bound record's schema, for writing `answersPath` (`content.record` wins). */
		schema: {
			type: [String, Object],
			default: '',
		},
	},

	emits: ['finished'],

	data() {
		instanceCounter += 1
		return {
			uid: `cn-checklist-run-${instanceCounter}`,
			loading: false,
			error: '',
			saving: false,
			saveError: '',
			questions: [],
			answerIds: {},
			// Photos an answer already holds, kept when new ones are attached.
			storedPhotos: {},
			// `answersPath` mode: the answer entries as last read or written.
			recordAnswers: [],
			draft: {},
			dirty: {},
			locating: {},
			locationPending: {},
			photos: {},
			page: 0,
			// The source the page was last positioned for; `startAt` applies once per source.
			positionedFor: '',
			missing: [],
			// Questions on this page that still need their photo.
			missingPhoto: [],
			// `content.record` with a filter: the record it picked, or null.
			pickedRecord: null,
			liveText: '',
			// The deadline ticker: the moment now, its timer, and whether the run has finished.
			now: Date.now(),
			recordReadAt: Date.now(),
			deadlineTimer: null,
			// `saveEachAnswer`: the pending save, and the save that runs now.
			answerSaveTimer: null,
			pageSave: null,
			finishedRun: false,
			// `confirmFinishText`: the user asked to finish and is asked to confirm.
			confirmingFinish: false,
			// `keepOffline`: answers kept on the device, and a finish waiting for the connection.
			keptOffline: false,
			finishWhenOnline: null,
		}
	},

	computed: {
		/**
		 * The wait before an answer saves on its own (`saveEachAnswer`: `true`
		 * waits 800 ms, a number that many ms), or null to save on moving on.
		 *
		 * @return {number|null}
		 * @spec openspec/specs/checklist-run-widget/spec.md#requirement-a-run-can-save-each-answer-as-it-is-given
		 */
		answerSaveDelay() {
			const option = this.content?.saveEachAnswer
			if (option === true) {
				return 800
			}
			return typeof option === 'number' && option >= 0 ? option : null
		},

		/** @return {object} What the tokens resolve against. */
		tokenCtx() {
			const unwrap = (c) => (c && typeof c === 'object' && 'value' in c ? c.value : c)
			const injected = unwrap(this.cnObjectContext) || {}
			return {
				...injected,
				objectId: (this.pickedRecord && idOf(this.pickedRecord)) || this.objectId || injected.objectId || this.objectData?.id || null,
				object: this.pickedRecord || this.objectData || injected.object || null,
				workspace: unwrap(this.cnWorkspaceContext) || {},
			}
		},

		/**
		 * The page's own object for tokens, whatever record the run picked:
		 * an `answersOnFinish` finish is about the page (the case), not the
		 * picked template.
		 *
		 * @return {object}
		 */
		pageTokenCtx() {
			const unwrap = (c) => (c && typeof c === 'object' && 'value' in c ? c.value : c)
			const injected = unwrap(this.cnObjectContext) || {}
			return {
				...injected,
				objectId: this.objectId || injected.objectId || this.objectData?.id || null,
				object: this.objectData || injected.object || null,
				workspace: unwrap(this.cnWorkspaceContext) || {},
			}
		},

		/** @return {object} The question field paths, with their defaults. */
		fields() {
			return { id: 'id', text: 'text', type: 'type', options: 'options', required: 'required', help: 'help', ...(this.content?.fields || {}) }
		},

		/** @return {number} Questions per page, at least 1. */
		pageSize() {
			const n = Math.floor(Number(this.content?.pageSize))
			return Number.isFinite(n) && n >= 1 ? n : 1
		},

		/** @return {number} The number of pages. */
		pageCount() {
			return Math.max(1, Math.ceil(this.questions.length / this.pageSize))
		},

		/** @return {boolean} Whether this is the last page. */
		isLastPage() {
			return this.page >= this.pageCount - 1
		},

		/** @return {object[]} The questions on this page. */
		pageQuestions() {
			return this.questions.slice(this.page * this.pageSize, (this.page + 1) * this.pageSize)
		},

		/** @return {object|null} The first question on this page, the one photos belong to. */
		currentQuestion() {
			return this.pageQuestions[0] || null
		},

		/** @return {number} Questions with an answer. */
		answeredCount() {
			return this.questions.filter((q) => this.isAnswered(q)).length
		},

		/** @return {number} The share answered, 0 to 100. */
		progressShare() {
			return this.questions.length ? Math.round((this.answeredCount / this.questions.length) * 100) : 0
		},

		/** @return {string} "Question 7 of 24", with the caption after it. */
		positionText() {
			const first = this.page * this.pageSize + 1
			const position = t('nextcloud-vue', 'Question {n} of {total}', { n: first, total: this.questions.length })
			const caption = this.caption
			return caption ? `${position} · ${caption}` : position
		},

		/** @return {string} `content.caption` with `{field}` filled from the record. */
		caption() {
			const template = this.content?.caption
			if (typeof template !== 'string' || template === '') {
				return ''
			}
			const object = this.tokenCtx.object || {}
			return this.translate(template).replace(/\{([A-Za-z0-9_.]+)\}/g, (_m, path) => {
				const value = readPath(object, path)
				return value === null || value === undefined ? '' : String(value)
			}).trim()
		},

		/** @return {string} The answer field a captured place is stored in, '' when none is asked for. */
		locationField() {
			return this.content?.captureLocation?.field || ''
		},

		/** @return {number} The accuracy in metres above which a fix counts as low. */
		goodAccuracy() {
			return this.content?.captureLocation?.goodAccuracy ?? 50
		},

		/** @return {boolean} Whether a note field shows (default true). */
		allowNote() {
			return this.content?.allowNote !== false
		},

		/**
		 * Whether the answers are held until the run finishes and sent with `finishAction`.
		 *
		 * @return {boolean}
		 * @spec openspec/changes/checklist-run-sends-answers-on-finish/specs/checklist-run-widget/spec.md
		 */
		answersOnFinish() {
			return this.content?.answersOnFinish === true
		},

		/** @return {boolean} Whether the answers are written into an array on the open record. */
		inRecord() {
			return typeof this.content?.answersPath === 'string' && this.content.answersPath !== ''
		},

		/** @return {object} `answersPath` field names, with their defaults. */
		answerFields() {
			return { value: 'value', number: 'value', choice: 'value', note: 'note', photos: 'photos', ...(this.content?.answerFields || {}) }
		},

		/** @return {{register: string, schema: string}} Where the open record lives. */
		recordRef() {
			const own = this.content?.record || {}
			return { register: slugOf(own.register || this.register), schema: slugOf(own.schema || this.schema) }
		},

		/**
		 * Whether photos can be added: allowed, and somewhere to put them.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/checklist-run-widget/spec.md#requirement-questions-and-answers-can-live-inside-the-open-record
		 */
		photosEnabled() {
			if (this.content?.allowPhotos === false || this.content?.saveAction || this.answersOnFinish) {
				return false
			}
			if (this.inRecord) {
				return Boolean(this.content?.recordPhotosField && this.answerFields.photos)
			}
			return Boolean(this.content?.answers?.photosField)
		},

		/** @return {string} The group (section) of this page's first question, or ''. */
		pageGroup() {
			return this.currentQuestion?.group || ''
		},

		/**
		 * The questions of this page that get a photo control: with a
		 * `photoRequired` field, those whose rule is not never (and photo
		 * questions), less a `{ whenAnswer }` question answered otherwise that
		 * holds no photo; without one, the first question of the page.
		 *
		 * @return {object[]} The questions.
		 * @spec openspec/specs/checklist-run-photo-rule/spec.md#requirement-a-question-can-require-a-photo
		 */
		photoQuestions() {
			if (!this.photosEnabled) {
				return []
			}
			if (this.fields.photoRequired) {
				return this.pageQuestions.filter((q) => q.kind === 'photo' || (q.photoRule !== 'never' && !this.photoRuledOut(q)))
			}
			const first = this.currentQuestion
			const extra = this.pageQuestions.filter((q) => q.kind === 'photo' && q !== first)
			return first ? [first, ...extra] : extra
		},

		/**
		 * `content.record` with a `filter`: the list to pick the open record
		 * from (first match of `sort`), `'blocked'` while a token is
		 * unresolved, or null without a filter.
		 *
		 * @return {object|string|null}
		 * @spec openspec/specs/checklist-run-photo-rule/spec.md#requirement-a-checklist-run-can-pick-its-record-by-filter
		 */
		recordPicker() {
			const own = this.content?.record
			if (!own || typeof own !== 'object' || !own.filter || typeof own.filter !== 'object') {
				return null
			}
			const unwrap = (c) => (c && typeof c === 'object' && 'value' in c ? c.value : c)
			const injected = unwrap(this.cnObjectContext) || {}
			// `@context.<name>` reads a record the detail page reads beside its object (the case's type).
			const filter = resolveFilterTokens(own.filter, { objectId: this.objectId || null, object: this.objectData, context: injected.context || null, workspace: unwrap(this.cnWorkspaceContext) || {} })
			if (hasUnresolvedTokens(filter)) {
				return 'blocked'
			}
			const sort = own.sort && typeof own.sort === 'object' && own.sort.field ? { [`_order[${own.sort.field}]`]: own.sort.dir === 'asc' ? 'asc' : 'desc' } : {}
			return { register: slugOf(own.register), schema: slugOf(own.schema), filter: { ...filter, ...sort } }
		},

		/** @return {object|null} The record the run lives in: the picked one, else the bound one. */
		openRecord() {
			return this.recordPicker ? this.pickedRecord : this.tokenCtx.object
		},

		/** @return {string} The key of the source lists, to read them again when they change. */
		sourceKey() {
			const picker = this.recordPicker
			if (picker === 'blocked') {
				return ''
			}
			if (picker && typeof this.content?.questionsPath === 'string' && this.content.questionsPath !== '') {
				return JSON.stringify({ pick: picker, path: this.content.questionsPath })
			}
			if (typeof this.content?.questionsPath === 'string' && this.content.questionsPath !== '') {
				const object = this.tokenCtx.object
				return object ? JSON.stringify({ path: this.content.questionsPath, id: idOf(object), at: object['@self']?.updated ?? null }) : ''
			}
			const q = this.content?.questions
			if (!q || !q.register || !q.schema) {
				return ''
			}
			const qFilter = resolveFilterTokens(q.filter || {}, this.tokenCtx)
			const a = this.content?.answers
			const aFilter = a && a.register && a.schema ? resolveFilterTokens(a.filter || {}, this.tokenCtx) : null
			if (hasUnresolvedTokens(qFilter) || (aFilter && hasUnresolvedTokens(aFilter))) {
				return ''
			}
			return JSON.stringify({ q: [q.register, q.schema, qFilter], a: aFilter ? [a.register, a.schema, aFilter] : null })
		},

		loadingLabel: () => t('nextcloud-vue', 'Loading …'),
		progressLabel: () => t('nextcloud-vue', 'Questions answered'),
		requiredLabel: () => ` ${t('nextcloud-vue', '(required)')}`,
		missingLabel: () => t('nextcloud-vue', 'Answer this question to go on.'),
		previousLabel: () => t('nextcloud-vue', 'Previous'),
		nextLabel: () => t('nextcloud-vue', 'Next'),
		finishLabel: () => t('nextcloud-vue', 'Finish'),
		addPhotoLabel: () => t('nextcloud-vue', 'Take or add a photo'),
		missingPhotoLabel: () => t('nextcloud-vue', 'This answer needs a photo. Add one to go on.'),
		photoOnlyLabel: () => t('nextcloud-vue', 'Answer with a photo.'),
		morePhotoLabel: () => t('nextcloud-vue', 'Another photo'),

		/** @return {number|null} The deadline as read off the open record, on this device's clock; null without one. */
		deadlineAt() {
			const field = this.content?.deadlineField
			const date = field ? parseDateValue(readPath(this.openRecord, field)) : null
			return date ? date.getTime() + this.serverOffset : null
		},

		/** @return {number} How far this device's clock runs ahead of the server's, in milliseconds. */
		serverOffset() {
			const field = this.content?.serverNowField
			const serverNow = field ? parseDateValue(readPath(this.openRecord, field)) : null
			return serverNow ? this.recordReadAt - serverNow.getTime() : 0
		},

		/** @return {number|null} Whole seconds until the deadline, never below 0; null without one. */
		secondsLeft() {
			return this.deadlineAt === null ? null : Math.max(0, Math.ceil((this.deadlineAt - this.now) / 1000))
		},

		/** @return {boolean} Whether the time left is in its warning stretch. */
		timeWarning() {
			return this.secondsLeft !== null && this.secondsLeft <= (this.content?.timeWarningSeconds ?? DEFAULT_TIME_WARNING_SECONDS)
		},

		/** @return {string} The time left in words, or ''. */
		timeLeftText() {
			if (this.secondsLeft === null) {
				return ''
			}
			const time = clockOf(this.secondsLeft)
			return this.content?.timeLeftText
				? this.translate(this.content.timeLeftText).replace('{time}', time)
				: t('nextcloud-vue', 'Time left: {time}', { time })
		},

		/** @return {string} `savedText`, while nothing is unsaved and something was answered. */
		savedLine() {
			const text = this.content?.savedText
			if (!text || this.answeredCount === 0 || Object.keys(this.dirty).length > 0 || this.saveError) {
				return ''
			}
			return this.translate(text)
		},

		/** @return {boolean} A timed run finishes once: it is over, so nothing moves any more. */
		closed() {
			return this.finishedRun && this.deadlineAt !== null
		},

		/** @return {string} The label of the button that finishes from any page, or ''. */
		submitLabel() {
			return this.content?.submitLabel ? this.translate(this.content.submitLabel) : ''
		},

		/** @return {string} The question before a finish the user asked for, with its counts; empty when none is asked. */
		confirmFinishText() {
			if (!this.content?.confirmFinishText) {
				return ''
			}
			return this.translate(this.content.confirmFinishText)
				.replace('{answered}', String(this.answeredCount))
				.replace('{total}', String(this.questions.length))
		},

		/** @return {string} The button that confirms the finish. */
		confirmFinishLabel() {
			return this.content?.confirmFinishLabel ? this.translate(this.content.confirmFinishLabel) : this.finishLabel
		},

		/** @return {string} The button that goes back to the questions. */
		cancelFinishLabel() {
			return this.content?.cancelFinishLabel ? this.translate(this.content.cancelFinishLabel) : t('nextcloud-vue', 'Back to the questions')
		},

		/** @return {string} The note field's label. */
		noteLabel() {
			return this.content?.noteLabel ? this.translate(this.content.noteLabel) : t('nextcloud-vue', 'Note')
		},

		/** @return {string} The empty-state text. */
		emptyLabel() {
			return this.content?.emptyText ? this.translate(this.content.emptyText) : t('nextcloud-vue', 'This checklist has no questions.')
		},

		/** @return {string} What the run says while answers wait on the device for the connection. */
		keptOfflineLine() {
			return this.content?.keptOfflineText
				? this.translate(this.content.keptOfflineText)
				: t('nextcloud-vue', 'Kept on this device. Sent when the connection returns.')
		},

		/** @return {string} Where this run keeps its unsaved answers on the device, or '' when it cannot. */
		deviceKey() {
			const id = idOf(this.openRecord) || String(this.openRecordId || '')
			if (this.content?.keepOffline !== true || this.sourceKey === '') {
				return ''
			}
			// A held run is one per page object: the picked record (a template) is shared by many.
			const page = this.answersOnFinish ? `|${String(this.objectId || '')}` : ''
			return `cn-checklist-run|${this.sourceKey}|${id}${page}`
		},
	},

	watch: {
		sourceKey: {
			handler() {
				this.load()
			},

			immediate: true,
		},

		openRecord: {
			handler() {
				this.recordReadAt = Date.now()
			},

			immediate: true,
		},

		deadlineAt() {
			this.startDeadlineTimer()
		},

		'questions.length': function() {
			this.startDeadlineTimer()
		},
	},

	mounted() {
		this.startDeadlineTimer()
		if (this.content?.keepOffline === true && typeof window !== 'undefined') {
			window.addEventListener('online', this.onOnline)
		}
	},

	beforeUnmount() {
		if (typeof window !== 'undefined') {
			window.removeEventListener('online', this.onOnline)
		}
		clearInterval(this.deadlineTimer)
		if (this.answerSaveTimer) {
			clearTimeout(this.answerSaveTimer)
			this.answerSaveTimer = null
			this.savePage()
		}
	},

	methods: {
		/**
		 * Run the ticker while a run with questions has a deadline.
		 *
		 * @return {void}
		 */
		startDeadlineTimer() {
			clearInterval(this.deadlineTimer)
			this.deadlineTimer = null
			if (this.deadlineAt === null || this.questions.length === 0 || this.finishedRun) {
				return
			}
			this.deadlineTimer = setInterval(this.onDeadlineTick, TICK_MS)
			this.onDeadlineTick()
		},

		/**
		 * Bring the time left up to date, say the warning and the last minute
		 * once, and at zero save and finish. A failed save leaves the run open,
		 * so the user can try again and sees why. While a save runs it waits for
		 * the next tick.
		 *
		 * @return {Promise<void>}
		 */
		async onDeadlineTick() {
			const before = this.secondsLeft
			this.now = Date.now()
			const left = this.secondsLeft
			if (left === null) {
				return
			}
			const warning = this.content?.timeWarningSeconds ?? DEFAULT_TIME_WARNING_SECONDS
			if (left > 0 && before !== null && [warning, LAST_MINUTE_SECONDS].some((mark) => before > mark && left <= mark)) {
				this.liveText = this.timeLeftText
			}
			if (left > 0 || this.saving) {
				return
			}
			clearInterval(this.deadlineTimer)
			this.deadlineTimer = null
			if (await this.savePage()) {
				await this.finish('deadline')
			}
		},

		/**
		 * Whether a question shows its note field: always, unless `noteWhen`
		 * names the answers that ask for one and this question has none of
		 * them and no note yet.
		 *
		 * @param {object} question The question.
		 * @return {boolean}
		 */
		noteShown(question) {
			const answers = this.content?.noteWhen?.answers
			if (!Array.isArray(answers)) {
				return true
			}
			const draft = this.draft[question.id] || {}
			return (draft.note || '') !== '' || answers.map(String).includes(String(draft.value ?? ''))
		},

		/**
		 * The host's translate, or the text unchanged.
		 *
		 * @param {string} text The text.
		 * @return {string} The translation.
		 */
		translate(text) {
			return typeof this.cnTranslate === 'function' ? this.cnTranslate(text) : text
		},

		/**
		 * Whether a value counts as an answer.
		 *
		 * @param {unknown} value The value.
		 * @return {boolean} True for a non-empty value.
		 */
		hasValue(value) {
			return value !== null && value !== undefined && String(value).trim() !== ''
		},

		/**
		 * Whether a question has an answer: a value, or for a photo question
		 * a photo stored or held.
		 *
		 * @param {object} question The question.
		 * @return {boolean} True when answered.
		 */
		isAnswered(question) {
			if (question.kind === 'photo') {
				return this.hasPhoto(question)
			}
			return this.hasValue(this.draft[question.id]?.value)
		},

		/**
		 * A question record as the widget draws it.
		 *
		 * @param {object} record The question record.
		 * @param {string} [group] The group (section) it belongs to.
		 * @return {{id: string, text: string, kind: string, required: boolean, help: string, choices: Array<{value: string, label: string}>, group: string}} The question.
		 */
		toQuestion(record, group = '') {
			const f = this.fields
			const raw = String(readPath(record, f.type) ?? '')
			const mapped = this.content?.typeMap && typeof this.content.typeMap === 'object' ? this.content.typeMap[raw] : undefined
			const kind = KINDS.includes(mapped) ? mapped : (KINDS.includes(raw) ? raw : 'text')
			const stored = { yes: 'yes', no: 'no', na: 'na', ...(this.content?.choiceValues || {}) }
			let choices = (TYPE_CHOICES[kind] || []).map((c) => ({ value: String(stored[c.key]), label: t('nextcloud-vue', c.label) }))
			if (kind === 'choice') {
				const options = readPath(record, f.options)
				choices = (Array.isArray(options) ? options : []).map((o) => (o && typeof o === 'object'
					? { value: String(o.value ?? o.label ?? ''), label: this.translate(String(o.label ?? o.value ?? '')) }
					: { value: String(o), label: this.translate(String(o)) })).filter((c) => c.value !== '')
			}
			const help = readPath(record, f.help)
			return {
				id: String(readPath(record, f.id) ?? idOf(record)),
				text: this.translate(String(readPath(record, f.text) ?? '')),
				kind,
				required: Boolean(readPath(record, f.required)),
				help: typeof help === 'string' && help !== '' ? this.translate(help) : '',
				choices,
				group,
				photoRule: this.photoRuleOf(record),
			}
		},

		/**
		 * A question's photo rule, from its `photoRequired` field mapped
		 * through `photoRequiredValues`: `'never'`, `'always'` or
		 * `{ whenAnswer }` (a photo is needed when the answer is that value).
		 *
		 * @param {object} record The question record.
		 * @return {('never'|'always'|{whenAnswer: string})} The rule.
		 * @spec openspec/specs/checklist-run-photo-rule/spec.md#requirement-a-question-can-require-a-photo
		 */
		photoRuleOf(record) {
			const path = this.fields.photoRequired
			if (!path) {
				return 'never'
			}
			const raw = readPath(record, path)
			const map = { true: 'always', false: 'never', always: 'always', never: 'never', ...(this.content?.photoRequiredValues || {}) }
			const rule = raw === null || raw === undefined ? 'never' : map[String(raw)]
			if (rule && typeof rule === 'object' && rule.whenAnswer !== undefined) {
				return { whenAnswer: String(rule.whenAnswer) }
			}
			return rule === 'always' ? 'always' : 'never'
		},

		/**
		 * Whether a question needs a photo with its current answer.
		 *
		 * @param {object} question The question.
		 * @return {boolean} True when a photo is required now.
		 */
		needsPhoto(question) {
			const rule = question.photoRule
			if (rule === 'always') {
				return true
			}
			return Boolean(rule && typeof rule === 'object' && String(this.draft[question.id]?.value ?? '') === rule.whenAnswer)
		},

		/**
		 * Whether a question's answer rules its photo out: a `{ whenAnswer }`
		 * question answered with another value and holding no photo.
		 *
		 * @param {object} question The question.
		 * @return {boolean} True when no photo control is needed.
		 */
		photoRuledOut(question) {
			const rule = question.photoRule
			const value = String(this.draft[question.id]?.value ?? '')
			return Boolean(rule && typeof rule === 'object' && value !== '' && value !== rule.whenAnswer && !this.hasPhoto(question))
		},

		/**
		 * Whether a question has a photo, stored or held.
		 *
		 * @param {object} question The question.
		 * @return {boolean} True with at least one photo.
		 */
		hasPhoto(question) {
			return (this.storedPhotos[question.id] || []).length > 0 || (this.photos[question.id] || []).length > 0
		},

		/**
		 * The photo card title for a question: its position in the run.
		 *
		 * @param {object} question The question.
		 * @return {string} The title.
		 */
		photoTitle(question) {
			const n = this.questions.indexOf(question) + 1
			return t('nextcloud-vue', 'Photo for question {n}', { n })
		},

		/**
		 * The names of the photos held for a question.
		 *
		 * @param {object} question The question.
		 * @return {string[]} The file names.
		 */
		photoNamesFor(question) {
			return (this.photos[question.id] || []).map((file) => file.name)
		},

		/**
		 * The questions on the open record (`questionsPath`): a list of
		 * questions, or of groups whose `itemsKey` holds them, both levels
		 * sorted by `orderField`.
		 *
		 * @return {object[]} The questions.
		 * @spec openspec/specs/checklist-run-widget/spec.md#requirement-questions-and-answers-can-live-inside-the-open-record
		 */
		questionsFromRecord() {
			const c = this.content
			const list = readPath(this.openRecord, c.questionsPath)
			const orderField = c.orderField === undefined ? 'order' : c.orderField
			const top = byOrder(Array.isArray(list) ? list : [], orderField)
			if (!c.itemsKey) {
				return top.map((record) => this.toQuestion(record))
			}
			const labelField = c.groupLabelField || 'name'
			return top.flatMap((group) => {
				const items = readPath(group, c.itemsKey)
				const label = readPath(group, labelField)
				return byOrder(Array.isArray(items) ? items : [], orderField).map((record) => this.toQuestion(record, typeof label === 'string' ? this.translate(label) : ''))
			})
		},

		/**
		 * The draft of one answer entry from the open record's `answersPath`.
		 *
		 * @param {object} question The question.
		 * @param {object} entry The stored entry.
		 * @return {{value: string, note: string}} The draft.
		 */
		draftFromEntry(question, entry) {
			const af = this.answerFields
			const field = question.kind === 'number' ? af.number : (question.kind === 'choice' ? af.choice : af.value)
			const value = readPath(entry, field)
			const note = readPath(entry, af.note)
			return { value: value === null || value === undefined ? '' : String(value), note: note === null || note === undefined ? '' : String(note) }
		},

		/**
		 * Read the questions and the answers given so far.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/checklist-run-widget/spec.md#requirement-a-checklist-run-shows-a-page-of-questions-at-a-time
		 */
		async load() {
			const key = this.sourceKey
			if (key === '') {
				return
			}
			this.loading = true
			this.error = ''
			try {
				const picker = this.recordPicker
				if (picker) {
					const found = await fetchReferenceObjects({ register: picker.register, schema: picker.schema, filter: picker.filter, limit: 1 })
					if (key !== this.sourceKey) {
						return
					}
					this.pickedRecord = found[0] || null
				}
				let questions
				if (picker && !this.pickedRecord) {
					questions = []
				} else if (this.content.questionsPath) {
					questions = this.questionsFromRecord()
				} else {
					const q = this.content.questions
					const records = await fetchReferenceObjects({ register: q.register, schema: q.schema, filter: resolveFilterTokens(q.filter || {}, this.tokenCtx), limit: q.limit || 500 })
					questions = byOrder(records, q.orderField).map((r) => this.toQuestion(r))
				}
				questions = questions.filter((x) => x.id !== '' && x.text !== '')
				const a = this.inRecord ? null : this.content.answers
				const answers = a && a.register && a.schema
					? await fetchReferenceObjects({ register: a.register, schema: a.schema, filter: resolveFilterTokens(a.filter || {}, this.tokenCtx), limit: a.limit || 500 })
					: []
				if (key !== this.sourceKey) {
					return
				}
				const draft = {}
				const answerIds = {}
				const storedPhotos = {}
				for (const question of questions) {
					draft[question.id] = { value: '', note: '' }
				}
				if (this.inRecord) {
					const entries = readPath(this.openRecord, this.content.answersPath)
					this.recordAnswers = Array.isArray(entries) ? entries : []
					const key = this.content.answerKey || 'questionId'
					for (const entry of this.recordAnswers) {
						const qid = String(readPath(entry, key) ?? '')
						const question = questions.find((x) => x.id === qid)
						if (question && !answerIds[qid]) {
							draft[qid] = { ...this.draftFromEntry(question, entry), location: this.locationField ? (readPath(entry, this.locationField) ?? null) : null }
							answerIds[qid] = qid
							const photos = readPath(entry, this.answerFields.photos)
							storedPhotos[qid] = Array.isArray(photos) ? photos : []
						}
					}
				}
				for (const answer of answers) {
					const qid = String(readPath(answer, a.questionField || 'question') ?? '')
					if (draft[qid] && !answerIds[qid]) {
						draft[qid] = {
							value: String(readPath(answer, a.valueField || 'answer') ?? ''),
							note: String(readPath(answer, a.noteField || 'note') ?? ''),
							location: this.locationField ? (readPath(answer, this.locationField) ?? null) : null,
						}
						answerIds[qid] = idOf(answer)
						const stored = a.photosField ? readPath(answer, a.photosField) : null
						storedPhotos[qid] = Array.isArray(stored) ? stored : []
					}
				}
				this.questions = questions
				this.draft = draft
				this.answerIds = answerIds
				this.storedPhotos = storedPhotos
				const restored = this.restoreKept(draft)
				// Held answers are restored as answers, not as saves still owed.
				this.dirty = this.answersOnFinish ? {} : restored
				this.keptOffline = Object.keys(this.dirty).length > 0
				if (this.keptOffline) {
					const keptPhotos = await readPhotos(this.deviceKey)
					this.photos = { ...this.photos, ...Object.fromEntries(Object.entries(keptPhotos).filter(([id]) => this.dirty[id])) }
				}
				if (this.keptOffline && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
					this.$nextTick(() => this.onOnline())
				}
				const lastPage = Math.max(0, Math.ceil(questions.length / this.pageSize) - 1)
				if (this.positionedFor !== key && this.content?.startAt === 'firstOpen') {
					const open = questions.findIndex((question) => !this.isAnswered(question))
					this.page = open === -1 ? lastPage : Math.floor(open / this.pageSize)
				} else if (this.positionedFor !== key && this.content?.startAt === 'lastAnswered') {
					const last = questions.findLastIndex((question) => this.isAnswered(question))
					this.page = last === -1 ? 0 : Math.floor(last / this.pageSize)
				}
				this.positionedFor = key
				this.page = Math.min(this.page, lastPage)
			} catch {
				this.error = t('nextcloud-vue', 'The checklist could not be loaded.')
			} finally {
				this.loading = false
			}
		},

		/**
		 * Note that a question's answer changed, so the page saves it.
		 *
		 * @param {string} id The question id.
		 * @return {void}
		 */
		markDirty(id) {
			this.dirty = { ...this.dirty, [id]: true }
			this.missing = this.missing.filter((m) => m !== id)
			this.startLocating(id)
			this.scheduleAnswerSave()
		},

		/**
		 * With `saveEachAnswer`, save the page a moment after the last change,
		 * so typing saves once and a quick run of answers saves together.
		 *
		 * @return {void}
		 * @spec openspec/specs/checklist-run-widget/spec.md#requirement-a-run-can-save-each-answer-as-it-is-given
		 */
		scheduleAnswerSave() {
			const delay = this.answerSaveDelay
			if (delay === null) {
				return
			}
			clearTimeout(this.answerSaveTimer)
			this.answerSaveTimer = setTimeout(() => {
				this.answerSaveTimer = null
				this.savePage()
			}, delay)
		},

		/**
		 * Capture the place of an answer once, the first time it changes. The
		 * promise is kept so the page's save can wait for it.
		 *
		 * @param {string} id The question id.
		 * @return {void}
		 * @spec openspec/specs/checklist-run-location/spec.md#requirement-an-answer-carries-where-it-was-given
		 */
		startLocating(id) {
			if (!this.locationField || this.draft[id]?.location || this.locating[id]) {
				return
			}
			this.locating = { ...this.locating, [id]: true }
			this.locationPending[id] = captureLocation().then((fix) => {
				delete this.locationPending[id]
				this.locating = { ...this.locating, [id]: false }
				this.draft[id].location = fix ? { ...fix, low: fix.accuracy > this.goodAccuracy } : { low: true }
			})
		},

		/**
		 * The place was changed in the field: a new fix or a typed address.
		 *
		 * @param {string} id The question id.
		 * @param {object} location The place.
		 * @return {void}
		 */
		setLocation(id, location) {
			this.draft[id].location = location
			this.dirty = { ...this.dirty, [id]: true }
			this.scheduleAnswerSave()
		},

		/**
		 * Open the file picker of the photo button's own question: the hidden
		 * input that follows the button.
		 *
		 * @param {MouseEvent} event The button's click.
		 * @return {void}
		 */
		openPhotoPicker(event) {
			const input = event.currentTarget.nextElementSibling
			if (input && input.type === 'file') {
				input.click()
			}
		},

		/**
		 * Hold the photos picked for a question until the page saves.
		 *
		 * @param {Event} event The file input's change event.
		 * @param {string} [questionId] The question, else the first of the page.
		 * @return {void}
		 */
		addPhotos(event, questionId) {
			const id = questionId || this.currentQuestion?.id
			const files = Array.from(event?.target?.files || [])
			if (!id || files.length === 0) {
				return
			}
			this.photos = { ...this.photos, [id]: [...(this.photos[id] || []), ...files] }
			this.dirty = { ...this.dirty, [id]: true }
			this.scheduleAnswerSave()
			this.missingPhoto = this.missingPhoto.filter((m) => m !== id)
			if (event.target) {
				event.target.value = ''
			}
		},

		/**
		 * Save the changed answers of this page: through `saveAction` when
		 * set, else one answer record per question through the object API,
		 * then its held photos.
		 *
		 * @return {Promise<boolean>} True when everything saved.
		 * @spec openspec/specs/checklist-run-widget/spec.md#requirement-answers-are-saved-under-the-readers-own-rights
		 */
		async savePage() {
			// One save at a time, so an answer is never created twice.
			while (this.pageSave) {
				await this.pageSave
			}
			this.pageSave = this.savePageNow()
			try {
				return await this.pageSave
			} finally {
				this.pageSave = null
			}
		},

		/**
		 * Save the changed answers of this page now (see `savePage`).
		 *
		 * @param {object[]} questions The questions whose changed answers to save: this page's by default.
		 * @return {Promise<boolean>} True when everything saved.
		 */
		async savePageNow(questions = this.pageQuestions) {
			const changed = questions.filter((q) => this.dirty[q.id])
			if (changed.length === 0) {
				return true
			}
			if (this.answersOnFinish) {
				await Promise.all(Object.values(this.locationPending))
				this.holdAnswers(changed)
				return true
			}
			this.saving = true
			this.saveError = ''
			try {
				await Promise.all(Object.values(this.locationPending))
				if (this.inRecord && !this.content?.saveAction) {
					await this.saveIntoRecord(changed)
					this.dirty = Object.fromEntries(Object.entries(this.dirty).filter(([id]) => !changed.some((q) => q.id === id)))
					return true
				}
				for (const question of changed) {
					await this.saveAnswer(question)
					const { [question.id]: _done, ...rest } = this.dirty
					this.dirty = rest
				}
				return true
			} catch (e) {
				if (this.content?.keepOffline === true && isOfflineFailure(e)) {
					this.keepOnDevice()
					return true
				}
				this.saveError = t('nextcloud-vue', 'The answer could not be saved. Try again.')
				return false
			} finally {
				this.saving = false
			}
		},

		/**
		 * `answersOnFinish`: the changed answers count as given; with
		 * `keepOffline` every held answer is kept on the device, so a reload
		 * finds them.
		 *
		 * @param {object[]} changed The changed questions.
		 * @return {void}
		 * @spec openspec/changes/checklist-run-sends-answers-on-finish/specs/checklist-run-widget/spec.md
		 */
		holdAnswers(changed) {
			this.dirty = Object.fromEntries(Object.entries(this.dirty).filter(([id]) => !changed.some((q) => q.id === id)))
			if (this.deviceKey) {
				const held = {}
				for (const question of this.questions) {
					if (this.isAnswered(question) || (this.draft[question.id]?.note ?? '') !== '') {
						held[question.id] = this.draft[question.id]
					}
				}
				writeKept(this.deviceKey, held)
			}
		},

		/**
		 * The answers given so far, as `finishAction` receives them.
		 *
		 * @return {object[]} One `{ questionId, value, note, location? }` per answered question, in order.
		 */
		heldAnswers() {
			return this.questions
				.filter((question) => this.isAnswered(question) || (this.draft[question.id]?.note ?? '') !== '')
				.map((question) => {
					const entry = this.draft[question.id] || {}
					const answer = { questionId: question.id, value: entry.value ?? '', note: entry.note ?? '' }
					if (this.locationField) {
						answer.location = entry.location ?? null
					}
					return answer
				})
		},

		/**
		 * `answersOnFinish`: dispatch `finishAction` with every held answer.
		 * An `api-call` carries them in its payload, any other action as its
		 * last argument.
		 *
		 * @param {object} action The finish action, tokens resolved.
		 * @return {Promise<boolean>} True when the answers were taken.
		 * @spec openspec/changes/checklist-run-sends-answers-on-finish/specs/checklist-run-widget/spec.md
		 */
		async sendHeldAnswers(action) {
			const answers = this.heldAnswers()
			const extra = { [this.content?.answersField || 'answers']: answers }
			const recordId = idOf(this.openRecord)
			if (this.content?.recordIdField && recordId) {
				extra[this.content.recordIdField] = recordId
			}
			const wrapped = action.type === 'api-call'
				? { ...action, payload: { ...(action.payload && typeof action.payload === 'object' ? action.payload : {}), ...extra } }
				: { ...action, args: [...(Array.isArray(action.args) ? action.args : []), answers] }
			this.saving = true
			this.saveError = ''
			let outcome
			try {
				outcome = await (typeof this.cnDispatchAction === 'function' ? this.cnDispatchAction(wrapped) : dispatchAction(wrapped, { router: this.$router || null, tokenCtx: this.pageTokenCtx }))
			} catch (error) {
				outcome = { ok: false, error }
			} finally {
				this.saving = false
			}
			if (!outcome || outcome.ok !== false) {
				if (this.deviceKey) {
					writeKept(this.deviceKey, {})
				}
				return true
			}
			if (this.content?.keepOffline === true && isOfflineFailure(outcome.error)) {
				this.keptOffline = true
				this.liveText = this.keptOfflineLine
				return false
			}
			this.saveError = t('nextcloud-vue', 'The checklist could not be sent. Try again.')
			return false
		},

		/**
		 * Keep every unsaved answer on the device until the connection returns.
		 *
		 * @return {void}
		 * @spec openspec/specs/checklist-run-widget/spec.md
		 */
		keepOnDevice() {
			this.keptOffline = true
			this.liveText = this.keptOfflineLine
			const kept = {}
			for (const id of Object.keys(this.dirty)) {
				if (this.draft[id]) {
					kept[id] = this.draft[id]
				}
			}
			writeKept(this.deviceKey, kept)
			const photos = Object.fromEntries(Object.keys(this.dirty).filter((id) => (this.photos[id] || []).length > 0).map((id) => [id, this.photos[id]]))
			keepPhotos(this.deviceKey, photos).catch(() => {})
		},

		/**
		 * Put the answers kept on the device back over the record's, after a reload.
		 *
		 * @param {object} draft The drafts read from the record, by question id.
		 * @return {object} The ids of the questions whose kept answer was restored.
		 */
		restoreKept(draft) {
			const kept = readKept(this.deviceKey)
			const restored = {}
			for (const [id, value] of Object.entries(kept)) {
				if (draft[id] && value && typeof value === 'object') {
					draft[id] = { ...draft[id], ...value }
					restored[id] = true
				}
			}
			return restored
		},

		/**
		 * The connection is back: save every kept answer, then a finish that waited.
		 *
		 * @return {Promise<void>}
		 */
		async onOnline() {
			if (!this.keptOffline) {
				return
			}
			if (this.answersOnFinish) {
				this.keptOffline = false
				const reason = this.finishWhenOnline
				this.finishWhenOnline = null
				if (reason) {
					await this.finish(reason)
				}
				return
			}
			while (this.pageSave) {
				await this.pageSave
			}
			this.pageSave = this.savePageNow(this.questions)
			const saved = await this.pageSave.finally(() => {
				this.pageSave = null
			})
			if (!saved || Object.keys(this.dirty).length > 0) {
				return
			}
			this.keptOffline = false
			writeKept(this.deviceKey, {})
			await forgetPhotos(this.deviceKey)
			this.liveText = t('nextcloud-vue', 'Your answers have been sent.')
			if (this.finishWhenOnline) {
				const reason = this.finishWhenOnline
				this.finishWhenOnline = null
				await this.finish(reason)
			}
		},

		/**
		 * Write the changed answers of this page into the open record's
		 * `answersPath` array (one entry per question, keyed by `answerKey`)
		 * with one update of the record through the object API. Held photos
		 * go first to the record's own files (`recordPhotosField`), and their
		 * references (`photoRefField`, default `id`) into the answer.
		 *
		 * @param {object[]} changed The changed questions.
		 * @return {Promise<void>}
		 * @spec openspec/specs/checklist-run-widget/spec.md#requirement-questions-and-answers-can-live-inside-the-open-record
		 */
		async saveIntoRecord(changed) {
			const { register, schema } = this.recordRef
			const objectId = idOf(this.openRecord) || String(this.openRecordId || '')
			if (!register || !schema || !objectId) {
				throw new Error('no record to write to')
			}
			const c = this.content
			const af = this.answerFields
			const key = c.answerKey || 'questionId'
			const refField = c.photoRefField || 'id'
			let recordPhotos = Array.isArray(readPath(this.openRecord, c.recordPhotosField)) ? readPath(this.openRecord, c.recordPhotosField) : []
			const entries = [...this.recordAnswers]
			for (const question of changed) {
				const draft = this.draft[question.id]
				const index = entries.findIndex((entry) => String(readPath(entry, key) ?? '') === question.id)
				const entry = { ...(index >= 0 ? entries[index] : { [key]: question.id }) }
				if (question.kind === 'number') {
					entry[af.number] = draft.value === '' ? null : Number(draft.value)
				} else if (question.kind === 'choice') {
					entry[af.choice] = draft.value
				} else if (question.kind !== 'photo') {
					entry[af.value] = draft.value
				}
				if (this.allowNote) {
					entry[af.note] = draft.note
				}
				if (af.at) {
					entry[af.at] = new Date().toISOString()
				}
				if (this.locationField) {
					entry[this.locationField] = draft.location ?? null
				}
				const held = this.photos[question.id] || []
				if (this.photosEnabled && held.length) {
					const field = c.recordPhotosField
					const { failed, attached } = await uploadHeldFiles({ register, schema, objectId, held: { [field]: held }, kept: { [field]: recordPhotos } })
					if (failed.length) {
						throw new Error('photo upload failed')
					}
					const now = Array.isArray(attached[field]) ? attached[field] : recordPhotos
					const added = now.slice(recordPhotos.length).map((ref) => (ref && typeof ref === 'object' ? ref[refField] ?? ref : ref))
					recordPhotos = now
					const existing = Array.isArray(entry[af.photos]) ? entry[af.photos] : []
					entry[af.photos] = [...existing, ...added]
					this.storedPhotos = { ...this.storedPhotos, [question.id]: entry[af.photos] }
					const { [question.id]: _sent, ...rest } = this.photos
					this.photos = rest
				}
				if (index >= 0) {
					entries[index] = entry
				} else {
					entries.push(entry)
				}
			}
			const url = generateUrl(`${OBJECT_API}/${encodeURIComponent(register)}/${encodeURIComponent(schema)}/${encodeURIComponent(objectId)}`)
			await axios.patch(url, { [c.answersPath]: entries })
			this.recordAnswers = entries
		},

		/**
		 * Save one answer.
		 *
		 * @param {object} question The question.
		 * @return {Promise<void>}
		 */
		async saveAnswer(question) {
			const entry = this.draft[question.id]
			const answer = { questionId: question.id, value: entry.value, note: entry.note }
			if (this.locationField) {
				answer.location = entry.location ?? null
			}
			const action = this.content?.saveAction
			if (action && typeof action === 'object') {
				const resolved = resolveDeepTokens(action, this.tokenCtx)
				const wrapped = { ...resolved, args: [...(Array.isArray(resolved.args) ? resolved.args : []), answer] }
				const run = typeof this.cnDispatchAction === 'function' ? this.cnDispatchAction(wrapped) : dispatchAction(wrapped, { router: this.$router || null, tokenCtx: this.tokenCtx })
				await run
				return
			}
			const a = this.content?.answers
			if (!a || !a.register || !a.schema) {
				return
			}
			const body = {
				[a.questionField || 'question']: question.id,
				[a.valueField || 'answer']: entry.value,
			}
			if (this.allowNote) {
				body[a.noteField || 'note'] = entry.note
			}
			if (this.locationField) {
				body[this.locationField] = entry.location ?? null
			}
			const base = generateUrl(`${OBJECT_API}/${encodeURIComponent(a.register)}/${encodeURIComponent(a.schema)}`)
			let id = this.answerIds[question.id]
			if (id) {
				await axios.patch(`${base}/${encodeURIComponent(id)}`, body)
			} else {
				const create = resolveDeepTokens(a.create && typeof a.create === 'object' ? a.create : {}, this.tokenCtx)
				const response = await axios.post(base, { ...create, ...body })
				id = idOf(response?.data)
				this.answerIds = { ...this.answerIds, [question.id]: id }
			}
			const held = this.photos[question.id] || []
			if (this.photosEnabled && held.length && id) {
				const { failed, attached } = await uploadHeldFiles({ register: a.register, schema: a.schema, objectId: id, held: { [a.photosField]: held }, kept: { [a.photosField]: this.storedPhotos[question.id] || [] } })
				if (failed.length) {
					throw new Error('photo upload failed')
				}
				if (Array.isArray(attached[a.photosField])) {
					this.storedPhotos = { ...this.storedPhotos, [question.id]: attached[a.photosField] }
				}
				const { [question.id]: _sent, ...rest } = this.photos
				this.photos = rest
			}
		},

		/**
		 * The required questions on this page without an answer.
		 *
		 * @return {string[]} Their ids.
		 */
		unansweredRequired() {
			return this.pageQuestions.filter((q) => q.required && !this.isAnswered(q)).map((q) => q.id)
		},

		/**
		 * Save this page and go to the next one; on the last page, finish.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/checklist-run-widget/spec.md#requirement-a-checklist-run-shows-a-page-of-questions-at-a-time
		 */
		async next() {
			this.missing = this.unansweredRequired()
			this.missingPhoto = this.photosEnabled ? this.pageQuestions.filter((q) => this.needsPhoto(q) && !this.hasPhoto(q)).map((q) => q.id) : []
			if (this.missing.length || this.missingPhoto.length) {
				return
			}
			if (!(await this.savePage())) {
				return
			}
			if (this.secondsLeft === 0) {
				await this.finish('deadline')
				return
			}
			if (this.isLastPage) {
				if (!this.submitLabel) {
					await this.askFinish()
				}
				return
			}
			this.goTo(this.page + 1)
		},

		/**
		 * Finish from any page. A required question without an answer holds it
		 * back and opens that question's page.
		 *
		 * @return {Promise<void>}
		 */
		async submit() {
			const open = this.questions.findIndex((q) => q.required && !this.isAnswered(q))
			if (open >= 0) {
				if (!(await this.savePage())) {
					return
				}
				this.missing = [this.questions[open].id]
				this.goTo(Math.floor(open / this.pageSize))
				return
			}
			this.missing = []
			if (await this.savePage()) {
				await this.askFinish()
			}
		},

		/**
		 * A finish the user asked for: with `confirmFinishText`, ask first;
		 * otherwise finish.
		 *
		 * @return {Promise<void>|undefined}
		 */
		askFinish() {
			if (!this.confirmFinishText) {
				return this.finish()
			}
			this.confirmingFinish = true
			this.liveText = this.confirmFinishText
			this.$nextTick(() => this.$refs.confirm?.focus?.())
			return undefined
		},

		/**
		 * The user confirmed: finish.
		 *
		 * @return {Promise<void>}
		 */
		confirmFinish() {
			this.confirmingFinish = false
			return this.finish()
		},

		/**
		 * The user went back: show the page again, nothing finished.
		 *
		 * @return {void}
		 */
		cancelFinish() {
			this.confirmingFinish = false
			this.goTo(this.page)
		},

		/**
		 * Save this page and go back one.
		 *
		 * @return {Promise<void>}
		 */
		async previous() {
			if (this.page === 0 || !(await this.savePage())) {
				return
			}
			this.missing = []
			this.missingPhoto = []
			this.goTo(this.page - 1)
		},

		/**
		 * Show a page, move focus to its position line and announce it.
		 *
		 * @param {number} page The page.
		 * @return {void}
		 */
		goTo(page) {
			this.page = page
			this.$nextTick(() => {
				this.liveText = this.positionText
				this.$refs.position?.focus?.()
			})
		},

		/**
		 * The run is done: dispatch `finishAction` when set, and emit `finished`.
		 *
		 * @param {string} [reason] `user`, or `deadline` when the time ran out.
		 * @return {Promise<void>}
		 */
		async finish(reason = 'user') {
			if (this.closed) {
				return
			}
			if (this.keptOffline) {
				this.finishWhenOnline = reason
				this.liveText = t('nextcloud-vue', 'The checklist finishes when the connection returns.')
				return
			}
			const action = this.content?.finishAction
			if (this.answersOnFinish && action && typeof action === 'object') {
				this.confirmingFinish = false
				if (!(await this.sendHeldAnswers(resolveDeepTokens(action, this.pageTokenCtx)))) {
					if (this.keptOffline) {
						this.finishWhenOnline = reason
						this.liveText = t('nextcloud-vue', 'The checklist finishes when the connection returns.')
					}
					return
				}
				this.finishedRun = true
				clearInterval(this.deadlineTimer)
				this.deadlineTimer = null
				this.liveText = t('nextcloud-vue', 'Checklist finished.')
				this.$emit('finished', { answered: this.answeredCount, total: this.questions.length, reason })
				return
			}
			this.finishedRun = true
			this.confirmingFinish = false
			clearInterval(this.deadlineTimer)
			this.deadlineTimer = null
			if (action && typeof action === 'object') {
				const resolved = resolveDeepTokens(action, this.tokenCtx)
				const run = typeof this.cnDispatchAction === 'function' ? this.cnDispatchAction(resolved) : dispatchAction(resolved, { router: this.$router || null, tokenCtx: this.tokenCtx })
				await run
			}
			this.liveText = t('nextcloud-vue', 'Checklist finished.')
			/**
			 * @event finished The last page was saved.
			 * @type {{answered: number, total: number, reason: string}}
			 */
			this.$emit('finished', { answered: this.answeredCount, total: this.questions.length, reason })
		},
	},
}
</script>

<style scoped>
.cn-checklist-run__form {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.cn-checklist-run__position {
	color: var(--color-text-maxcontrast);
	font-size: 13px;
	line-height: 17px;
	margin: 0;
}

.cn-checklist-run__progress {
	background: var(--color-border);
	border-radius: 3px;
	display: block;
	height: 6px;
	overflow: hidden;
}

.cn-checklist-run__progress-fill {
	background: var(--color-primary-element);
	display: block;
	height: 100%;
}

.cn-checklist-run__live,
.cn-checklist-run__sr {
	clip-path: inset(50%);
	height: 1px;
	overflow: hidden;
	position: absolute;
	white-space: nowrap;
	width: 1px;
}

.cn-checklist-run__question,
.cn-checklist-run__photos {
	background: var(--color-main-background);
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large, 12px);
	display: flex;
	flex-direction: column;
	gap: 8px;
	margin: 0;
	padding: 12px 14px;
}

.cn-checklist-run__photos-title {
	font-size: 15px;
	line-height: 1.2;
}

.cn-checklist-run__legend {
	font-size: 15px;
	font-weight: 600;
	line-height: 1.2;
	padding: 0 4px;
}

.cn-checklist-run__help {
	color: var(--color-text-maxcontrast);
	font-size: 14px;
	line-height: 1.2;
	margin: 0;
}

/* An option reads as text, not as a field label (a theme makes every label
   bold with !important); 15px, 31px apart, as the board draws it (DqInspectie). */
.cn-checklist-run__choice {
	align-items: center;
	display: flex;
	font-size: 15px;
	font-weight: 400 !important;
	gap: 10px;
	min-height: 23px;
}

/* The board draws the radio with the browser's own 3px 3px 0 5px margin. */
.cn-checklist-run__choice input {
	accent-color: var(--color-primary-element);
	height: 20px;
	margin: 3px 3px 0 5px;
	width: 20px;
}

/* The board look sizes every radio 18px with a (0,4,1) rule. */
.cn-checklist-run__choice.cn-checklist-run__choice.cn-checklist-run__choice input[type="radio"] {
	height: 20px;
	min-height: 20px;
	min-width: 20px;
	width: 20px;
}

.cn-checklist-run__text,
.cn-checklist-run__number {
	box-sizing: border-box;
	width: 100%;
}

/* A note is two 15px lines on the normal line height, 8px 12px in: 54px, as
   the board draws it. A theme pads every textarea 5px 12px with !important. */
.cn-checklist-run__text.cn-checklist-run__text {
	padding: 8px 12px !important;
	line-height: normal;
	margin: 0;
}

.cn-checklist-run__group {
	font-size: 14px;
	font-weight: 600;
	line-height: normal;
	margin: 0;
}

.cn-checklist-run__note-label {
	display: flex;
	flex-direction: column;
	gap: 4px;
	font-size: 14px;
	font-weight: 600 !important;
	line-height: 1.2;
}

.cn-checklist-run__photo-list {
	margin: 0;
	padding-inline-start: 18px;
}

/* The photo button is the board's 34px secondary control across its card
   (DqInspectie, 272px), its 14px/600 label after a camera. The doubled class
   outranks Nextcloud's `button:not(.button-vue)` margin, padding and height,
   and a theme's bold label weight set with !important. */
.cn-checklist-run__photo-button.cn-checklist-run__photo-button {
	align-items: center;
	align-self: stretch;
	background: var(--color-main-background);
	border: 1px solid var(--cn-board-control-border, var(--color-border-dark));
	border-radius: var(--border-radius-element, 8px);
	box-sizing: border-box;
	color: var(--color-main-text);
	cursor: pointer;
	display: flex;
	font-size: 14px;
	font-weight: 600 !important;
	gap: 8px;
	height: 34px;
	margin: 0;
	min-height: 34px;
	padding: 0 14px;
}

.cn-checklist-run__photo-button:focus-visible {
	outline: 2px solid var(--color-primary-element);
	outline-offset: 2px;
}

.cn-checklist-run__photo-input {
	clip-path: inset(50%);
	height: 1px;
	overflow: hidden;
	position: absolute;
	width: 1px;
}

.cn-checklist-run__nav {
	display: flex;
	justify-content: space-between;
}

.cn-checklist-run__confirm-text {
	margin: 0 0 12px;
	font-weight: bold;
}

/* Previous and Next are as wide as the board draws them: the board pads the
   button 14px and the label not at all (Vorige 70.3px); NcButton's label
   padding made them 4px wider. */
.cn-checklist-run__nav :deep(.button-vue__text) {
	padding-inline: 0;
}

.cn-checklist-run__status {
	align-items: center;
	display: flex;
	flex-wrap: wrap;
	gap: 4px 16px;
	justify-content: space-between;
}

.cn-checklist-run__time-left {
	font-variant-numeric: tabular-nums;
	font-weight: 600;
}

.cn-checklist-run__time-left--warning {
	color: var(--color-error-text, var(--color-error));
}

.cn-checklist-run__saved {
	color: var(--color-text-maxcontrast);
}

.cn-checklist-run__kept {
	color: var(--color-warning-text, var(--color-text-maxcontrast));
}

.cn-checklist-run__error {
	color: var(--color-error-text, var(--color-error));
	margin: 0;
}

.cn-checklist-run__empty {
	color: var(--color-text-maxcontrast);
}
</style>
