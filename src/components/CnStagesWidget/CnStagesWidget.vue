<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  CnStagesWidget: the record's stages as a placeable, configurable widget,
  where clicking a stage moves the record there.

  Keep this comment OUT of the template: a comment node beside the root element
  makes the component multi-root in Vue 3.
-->
<template>
	<div
		class="cn-stages-widget"
		data-testid="cn-stages-widget"
		:aria-busy="busy ? 'true' : null">
		<!-- EVERY MESSAGE IS A NOTE CARD, the way the other 60-odd components in
		     this library say something went wrong. Loose coloured prose under a
		     strip reads as part of the record, not as a message about it, which
		     is exactly how it looked on a live case: an orange sentence floating
		     under the stages with nothing to say it was a notice. -->
		<NcNoteCard v-if="stagesError" type="error" data-testid="cn-stages-widget-load-error">
			{{ tr('Could not load the stages') }}
		</NcNoteCard>
		<div v-else-if="stagesPending && stages.length === 0" class="cn-stages-widget__loading">
			<NcLoadingIcon :size="24" :name="tr('Loading stages')" />
		</div>
		<!-- Not the same as a case type with no stages, and must not say so. -->
		<NcNoteCard
			v-else-if="stagesUnaddressable"
			type="warning"
			data-testid="cn-stages-widget-unaddressable">
			{{ tr('The stages cannot be read for this record yet') }}
		</NcNoteCard>
		<p v-else-if="stages.length === 0" class="cn-stages-widget__notice" data-testid="cn-stages-widget-empty">
			{{ tr('No stages to show') }}
		</p>
		<template v-else>
			<!-- The bars variant (`variant: "bars"`): equal columns, a thin bar
			     per step coloured by state, the label under it and an optional
			     date line. No description: eight Woo steps with their
			     descriptions crowded into five lines and clipped the first
			     label. The current step says so for a screen reader. -->
			<ol
				v-if="isBars"
				class="cn-stages-widget__bars"
				:aria-label="ariaLabel"
				data-testid="cn-stages-widget-bars">
				<li
					v-for="stage in barStages"
					:key="stage.id"
					class="cn-stages-widget__bar-step"
					:class="`cn-stages-widget__bar-step--${stage.state}`"
					:aria-current="stage.state === 'current' ? 'step' : null"
					:data-testid="`cn-stages-widget-bar-${stage.id}`">
					<span class="cn-stages-widget__bar" aria-hidden="true" />
					<component
						:is="stage.clickable ? 'button' : 'span'"
						:type="stage.clickable ? 'button' : null"
						class="cn-stages-widget__bar-label"
						:title="stage.hint || stage.label"
						:aria-disabled="stage.disabled && stage.clickable ? 'true' : null"
						:aria-busy="movingTo === stage.id ? 'true' : null"
						:data-testid="`cn-stages-widget-stage-${stage.id}`"
						@click="onBarClick(stage)">
						<NcLoadingIcon
							v-if="movingTo === stage.id"
							class="cn-stages-widget__moving"
							:size="16"
							:name="movingMessage"
							data-testid="cn-stages-widget-moving" />
						{{ stage.label }}<span v-if="stage.state === 'current'" class="cn-stages-widget__sr-only"> ({{ tr('current step') }})</span>
					</component>
					<span v-if="stage.date" class="cn-stages-widget__bar-date">{{ stage.date }}</span>
					<span
						v-if="stage.reason"
						:class="stage.reasonVisible ? 'cn-stages-widget__reason' : 'cn-stages-widget__sr-only'"
						:data-testid="`cn-stages-widget-reason-${stage.id}`">
						{{ stage.reason }}
					</span>
				</li>
			</ol>
			<!-- The list variant (`variant: "list"`, board PqOfferte "Status"):
			     one row per stage, a round marker filled on the current one,
			     "you are here" beside it and a stage's hint beside the others. -->
			<ol
				v-else-if="isList"
				class="cn-stages-widget__list"
				:aria-label="ariaLabel"
				data-testid="cn-stages-widget-list">
				<li
					v-for="stage in barStages"
					:key="stage.id"
					class="cn-stages-widget__list-step"
					:class="`cn-stages-widget__list-step--${stage.state}`"
					:aria-current="stage.state === 'current' ? 'step' : null"
					:data-testid="`cn-stages-widget-list-${stage.id}`">
					<span class="cn-stages-widget__list-marker" aria-hidden="true" />
					<component
						:is="stage.clickable ? 'button' : 'span'"
						:type="stage.clickable ? 'button' : null"
						class="cn-stages-widget__list-label"
						:title="stage.hint || null"
						:aria-disabled="stage.disabled && stage.clickable ? 'true' : null"
						:aria-busy="movingTo === stage.id ? 'true' : null"
						:data-testid="`cn-stages-widget-stage-${stage.id}`"
						@click="onBarClick(stage)">
						<NcLoadingIcon
							v-if="movingTo === stage.id"
							class="cn-stages-widget__moving"
							:size="16"
							:name="movingMessage" />
						{{ stage.label }}
					</component>
					<span v-if="stage.state === 'current'" class="cn-stages-widget__list-note">{{ tr('you are here') }}</span>
					<span v-else-if="stage.state === 'missed'" class="cn-stages-widget__list-note cn-stages-widget__list-note--missed">{{ tr('Missed') }}</span>
					<span v-else-if="stage.subtitle" class="cn-stages-widget__list-note">{{ stage.subtitle }}</span>
					<span
						v-if="stage.reason"
						:class="stage.reasonVisible ? 'cn-stages-widget__reason' : 'cn-stages-widget__sr-only'">
						{{ stage.reason }}
					</span>
				</li>
			</ol>
			<CnTimelineStages
				v-else
				:stages="timelineStages"
				:currentStage="currentStageId"
				:orientation="orientation"
				:size="size"
				:clickable="interactive"
				:aria-label="ariaLabel"
				:autoScroll="!preview"
				@stageClick="onStageClick"
				@stageBlocked="onStageBlocked">
				<template #label="{ stage }">
					<span
						class="cn-timeline-stages__label"
						:aria-busy="movingTo === stage.id ? 'true' : null"
						:data-testid="`cn-stages-widget-stage-${stage.id}`">
						<!-- The move in flight. A transition can take seconds, and
						     a strip that shows nothing until it returns reads as
						     one that never moved. -->
						<NcLoadingIcon
							v-if="movingTo === stage.id"
							class="cn-stages-widget__moving"
							:size="16"
							:name="movingMessage"
							data-testid="cn-stages-widget-moving" />
						{{ stage.label }}
					</span>
					<span v-if="stage.subtitle" class="cn-timeline-stages__subtitle">
						{{ stage.subtitle }}
					</span>
					<span
						v-if="stage.date"
						class="cn-timeline-stages__subtitle cn-stages-widget__stage-date"
						:data-testid="`cn-stages-widget-date-${stage.id}`">
						{{ stage.date }}
					</span>
					<span v-if="stage.missed" class="cn-timeline-stages__subtitle cn-timeline-stages__missed" data-testid="cn-stages-widget-missed">
						{{ tr('Missed') }}
					</span>
					<!-- What the move says about itself, or why the stage cannot be
					     chosen.
					     A note from a reachable action is SHOWN: it tells the
					     person what happens if they click, and there is nowhere
					     else for that to live.
					     A REFUSAL is not shown here. It went on screen beside
					     every stage the record could not reach, which on a real
					     case page meant the same sentence printed three times
					     over and once more under the strip. It is now reachable
					     three ways instead: the stage's `title` on hover, the
					     live region under the strip on a click or an Enter, and
					     this node, which stays in the DOM inside the stage so it
					     is part of the stage's accessible name and a screen
					     reader reads it without any interaction at all. -->
					<span
						v-if="stage.reason"
						:class="stage.reasonVisible ? 'cn-stages-widget__reason' : 'cn-stages-widget__sr-only'"
						:data-testid="`cn-stages-widget-reason-${stage.id}`">
						{{ stage.reason }}
					</span>
				</template>
			</CnTimelineStages>

			<!-- The guard could not be read at all. Said once, here, rather than
			     by every stage claiming it is not reachable.
			     AN ERROR, not a warning: nothing refused anything, a request
			     failed. It must not wear the same colour as a stage a guard
			     declined, or a broken instance and a guarded record would look
			     like the same situation. -->
			<NcNoteCard
				v-if="actionsFailed"
				type="error"
				data-testid="cn-stages-widget-actions-error">
				{{ tr('Could not check which stages can be reached') }}
			</NcNoteCard>
			<NcNoteCard
				v-if="moveError && !pendingAction"
				type="error"
				data-testid="cn-stages-widget-error">
				{{ moveError }}
			</NcNoteCard>
			<!-- What a click on a stage that cannot be chosen answered.
			     A WARNING, the level Ruben named for a move that cannot be made:
			     the same colour the refused stage itself carries, so the sentence
			     and the stage it belongs to read as one thing.
			     `role="status"` stays on it. NcNoteCard gives a warning card
			     `role="note"`, which is not announced, and this card appears in
			     answer to a click: somebody who cannot see it has to hear it. -->
			<NcNoteCard
				v-if="blockedMessage && !moveError"
				type="warning"
				role="status"
				data-testid="cn-stages-widget-blocked">
				{{ blockedMessage }}
			</NcNoteCard>
			<p class="cn-stages-widget__sr-only" aria-live="polite">
				{{ statusMessage }}
			</p>
		</template>

		<!-- The SHARED transition input dialog, the one CnLifecycleActions uses.
		     One dialog and one input vocabulary: a transition declares `inputs`
		     and the dialog collects exactly those. Cancelling POSTs nothing. -->
		<CnTransitionInputDialog
			v-if="pendingAction"
			:transition="pendingAction"
			:schema="schema"
			:error="inputError"
			:fieldErrors="inputFieldErrors"
			:busy="busy"
			@confirm="onInputConfirm"
			@close="closeInputDialog" />
	</div>
</template>

<script>
import { emit as emitBus } from '@nextcloud/event-bus'
import { translate as t } from '@nextcloud/l10n'
import { NcLoadingIcon, NcNoteCard } from '@nextcloud/vue'
import { inject, ref } from 'vue'
import CnTransitionInputDialog from '../../dialogs/CnTransitionInputDialog.vue'
import CnTimelineStages from '../CnTimelineStages/CnTimelineStages.vue'
import { getByPath, useEndpointSource } from '../../composables/useEndpointSource.js'
import {
	actionNote,
	actionsByTarget,
	declaresInputs,
	isBlockedAction,
	performTransition,
	readAvailableActions,
	transitionError,
	transitionFieldErrors,
} from '../../composables/useLifecycleTransitions.js'
import { normalizeLook } from '../../composables/useLook.js'
import { useObjectStore } from '../../store/useObjectStore.js'
import { resolveObjectOpType } from '../../utils/actionsDispatcher.js'
import { formatBoardDate } from '../../utils/boardDate.js'
import { resolveObjectTokenContext } from '../../utils/detailObjectContext.js'
import {
	dropOptionalUnresolved,
	hasUnresolvedTokens,
	resolveFilterTokens,
} from '../../utils/resolveFilterTokens.js'
import { missedWhenSkipped, stepStates } from '../../utils/stepProgress.js'
import { normalizeStages, stageSavePayload } from './stagesModel.js'

// The stepper's look lives in the global timeline stylesheet. Imported here
// so the widget renders styled without the app's global css/index.css, the
// same reason CnStatWidget imports kpi-card.css.
import '../../css/timeline-stages.css'

/** The page-level refresh channel every endpoint widget and CnDetailPage answer. */
const PAGE_REFRESH_CHANNEL = 'cn:page:refresh'

/**
 * Unwrap a value that may be a plain object or a `{ value }` holder.
 *
 * @param {unknown} v The injected value.
 * @return {unknown} The unwrapped value.
 */
function unwrap(v) {
	return (v && typeof v === 'object' && 'value' in v) ? v.value : v
}

/**
 * Flatten a register or schema reference to its slug or id.
 *
 * @param {unknown} value The reference (string, or an object with slug/id).
 * @return {string} The slug or id, or ''.
 */
function refKey(value) {
	if (value && typeof value === 'object') {
		return String(value.slug || value.id || '')
	}
	return (value === undefined || value === null) ? '' : String(value)
}

/**
 * An Error whose message is safe to show a person.
 *
 * @param {string} message The message.
 * @return {Error} The error, marked for display.
 */
function userError(message) {
	const error = new Error(message)
	error.userMessage = message
	return error
}

/**
 * CnStagesWidget: the stages a record moves through, as a placeable widget.
 * Clicking a stage moves the record to that stage.
 *
 * Registered as the `stages` widget type for the detail page. It reads the
 * current stage off the bound record, draws the stage list with
 * `CnTimelineStages`, and moves the record through OpenRegister's lifecycle
 * when a reachable stage is clicked. Nothing about the record type is
 * hard-coded.
 *
 * It is the same contract `CnLifecycleActions` speaks, rendered differently:
 * that component draws the allowed moves as buttons, this one draws them as a
 * timeline. Both go through `useLifecycleTransitions`, so there is one place
 * that knows what a transition is.
 *
 * ## The stage list
 *
 * The lifecycle says what is reachable NOW. It does not say what the whole
 * process looks like, and a timeline that only showed the next step would not
 * be a timeline. So the list of stages is configured, and it is display only:
 * it grants nothing.
 *
 * One of three sources:
 *
 * - `stages`: `[{ id, label, hint?, final? }]`, a fixed list declared in the
 *   manifest (labels and hints through the host translate). It wins over the
 *   other two and reads nothing.
 * - `stagesEndpoint`: `{ url, method?, path, params?, idField?, labelField?,
 *   descriptionField?, orderField?, finalField? }`. The url and params take
 *   the shared token grammar (`@objectId`, `@object.<field>`), so
 *   `/apps/myapp/api/types/@object.type/stages` names the record's own type.
 *   `path` points at the array in the response.
 * - `stagesSource`: `{ register, schema, filter?, orderBy?, idField?,
 *   labelField?, descriptionField?, finalField?, limit? }`, an OpenRegister
 *   query whose filter takes the same tokens.
 *
 * Both take `offPathField`: a stage whose row holds true there is a side
 * status, left off the strip unless the record is in it.
 *
 * `datesSource`: `{ url, method?, params?, path?, idField?, dateField? }`, an
 * endpoint (same token grammar) answering the date the record reached each
 * stage, when the stage list does not carry it: the case type's statuses list
 * the steps, `/blueprint?case=@objectId` says when this case reached them.
 * Read once, merged into the steps by `idField` (default `id`) with the value
 * at `dateField` (default `reachedAt`); a date it does not give falls back to
 * the stage list's own `dateField`. The bars variant draws it.
 *
 * `finalField` marks the stages that close the record, which the timeline
 * draws differently. It grants nothing either.
 *
 * ## Which stages can be reached
 *
 * `GET /apps/openregister/api/objects/{id}/available-actions`, the same
 * endpoint `CnLifecycleActions` reads. It answers
 * `{ actions: [{ action, to, requires, description, inputs?, blocked? }] }`
 * already filtered to the record's current state, so a stage is reachable
 * exactly when an action leads to it.
 *
 * That is why there is no `allowed` flag to read, no field mapping to get
 * backwards and no config that can remove the guard: a stage no action
 * reaches is disabled because nothing said it was reachable. It fails closed
 * by construction rather than by a check somebody has to remember to write.
 *
 * `description` becomes the note beside the stage. `requires` does NOT: it is
 * the guard class's dependency-injection tag, an identifier for OpenRegister
 * and not a sentence for a person, and it used to be printed on screen.
 *
 * An action may also answer `blocked: true`, which is the third case: the move
 * exists but a guard refuses it right now, and `description` says why. The
 * stage renders disabled with that reason on screen, which reads differently
 * from "no action reaches this stage" and differently again from "the
 * availability read failed".
 *
 * ## Moving
 *
 * `POST /apps/openregister/api/objects/{id}/transition` with `{ action }`, or
 * `{ action, data }` when the action declares `inputs: [{ field, required }]`,
 * mirroring `x-openregister-lifecycle.transitions.<action>.inputs`. An action
 * with inputs opens the shared `CnTransitionInputDialog` first, and cancelling
 * it sends nothing. OpenRegister re-validates the move, and a 403 or 422 is
 * shown where the click happened.
 *
 * `transition` selects the mode:
 *
 * - absent: read only. The stages render and nothing is clickable.
 * - `{ kind: 'lifecycle' }` (the registry default): the contract above.
 * - `{ kind: 'field' }`: an EXPLICIT opt-in for a record whose schema has no
 *   lifecycle. It writes `currentField` on the record through the object
 *   store, sending the stage change and the record's own properties, and it
 *   REFUSES when it cannot prove it is updating rather than creating. There is
 *   no server-side validation on this path, which is why it is not the
 *   default: whatever the timeline offers is what happens.
 *
 * After a successful move the widget shows the new stage at once, fires
 * `cn:page:refresh` so the page re-reads the record, and re-reads the allowed
 * actions for the stage the record is now on.
 *
 * ```js
 * content: {
 *   currentField: 'status',
 *   stagesEndpoint: {
 *     url: '/apps/myapp/api/case-types/@object.caseType/blueprint',
 *     path: 'statusTypes',
 *     orderField: 'order',
 *     finalField: 'isFinal',
 *   },
 *   transition: { kind: 'lifecycle' },
 *   unreachableReason: 'Not possible from the current stage',
 * }
 * ```
 */
export default {
	name: 'CnStagesWidget',

	components: {
		CnTimelineStages,
		CnTransitionInputDialog,
		NcLoadingIcon,
		NcNoteCard,
	},

	// The detail host spreads `content` onto the widget as attributes. They are
	// config, not DOM attributes, so they must not land on the root element.
	inheritAttrs: false,

	props: {
		/**
		 * The widget's config. See the component description for every key:
		 * `currentField`, `stagesEndpoint` or `stagesSource`, `transition`
		 * (`{ kind: 'lifecycle' }` by default, or `{ kind: 'field' }`, or
		 * absent for a read-only strip), `unreachableReason`, `orientation`,
		 * `size`, `ariaLabel`, `label` and `variant` (`"bars"` draws a thin
		 * coloured bar per step with the label under it and no description;
		 * the source's `dateField` adds a date line).
		 *
		 * `ariaLabel` names the strip for a screen reader. It falls back to
		 * `label`, the placement's own title, so a titled card does not have to
		 * repeat itself, and then to "Stages".
		 *
		 * @type {{currentField?: string, stagesEndpoint?: object, stagesSource?: object, transition?: object, unreachableReason?: string, orientation?: ('horizontal'|'vertical'), size?: ('medium'|'small'), ariaLabel?: string, label?: string, variant?: ('dots'|'bars'|'list'), stages?: Array<{id: string, label: string, hint?: string, final?: boolean}>, datesSource?: {url: string, method?: string, params?: object, path?: string, idField?: string, dateField?: string}}}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * The widget is a miniature in a widget picker: it draws the declared
		 * `content.stages` at `content.sampleRecord`'s stage, read-only, and
		 * sends no request.
		 */
		preview: {
			type: Boolean,
			default: false,
		},

		/**
		 * The bound record, when the surface passes it. Falls back to the
		 * detail page's injected object context.
		 *
		 * @type {object|null}
		 */
		objectData: {
			type: Object,
			default: null,
		},

		/**
		 * The bound record's id, when the surface passes it. Falls back to the
		 * injected object context.
		 */
		objectId: {
			type: [String, Number],
			default: '',
		},

		/**
		 * The object-store type slug of the bound record, used by the `field`
		 * transition. Falls back to the context, then to the register and
		 * schema of the page.
		 */
		objectType: {
			type: String,
			default: '',
		},

		/**
		 * The object store to save through. Falls back to the context's store,
		 * then to the shared `useObjectStore()`.
		 *
		 * @type {object|null}
		 */
		store: {
			type: Object,
			default: null,
		},

		/**
		 * The record's JSON Schema, forwarded to `CnTransitionInputDialog` so a
		 * transition's declared inputs render with the property's title and
		 * type instead of a bare text box. Optional, exactly as on
		 * `CnLifecycleActions`.
		 *
		 * @type {object|null}
		 */
		schema: {
			type: Object,
			default: null,
		},

		/**
		 * Translate function for the manifest-authored strings. Falls back to
		 * the injected `cnTranslate`, an identity function by default.
		 *
		 * @type {((key: string) => string)|null}
		 */
		translate: {
			type: Function,
			default: null,
		},
	},

	emits: ['moved'],

	setup(props) {
		const objectCtxRaw = inject('cnObjectContext', null)
		const detailCtxRaw = inject('cnDetailObjectContext', null)
		const workspaceRaw = inject('cnWorkspaceContext', ref({}))
		const appConfigRaw = inject('cnAppConfig', ref({}))
		const cnTranslate = inject('cnTranslate', (key) => key)
		// The app's look (`nextcloud` or `board`), provided by CnAppRoot or CnPageRenderer.
		const cnLook = inject('cnLook', 'nextcloud')

		/**
		 * The token context: the bound record, its id, and the page context.
		 * Explicit props win over the injected detail context.
		 *
		 * @return {object} The context.
		 */
		const tokenCtx = () => {
			const base = resolveObjectTokenContext(objectCtxRaw, detailCtxRaw) || {}
			return {
				...base,
				object: props.objectData || base.object || null,
				objectId: (props.objectId !== '' && props.objectId !== null && props.objectId !== undefined) ? props.objectId : (base.objectId ?? null),
				workspace: unwrap(workspaceRaw) || {},
				config: unwrap(appConfigRaw) || {},
			}
		}

		// Both reads go through the shared endpoint engine: tokens, request
		// dedup, a short cache, and the cn:page:refresh subscription.
		const stagesRead = useEndpointSource(() => {
			const cfg = props.preview ? null : props.content?.stagesEndpoint
			return (cfg && cfg.url) ? { url: cfg.url, method: cfg.method, params: cfg.params } : null
		}, { ctx: tokenCtx })

		// The dates the record reached each stage, when they live apart from
		// the stage list (`datesSource`): one read, merged into the steps by id.
		const datesRead = useEndpointSource(() => {
			const cfg = props.preview ? null : props.content?.datesSource
			return (cfg && cfg.url) ? { url: cfg.url, method: cfg.method, params: cfg.params } : null
		}, { ctx: tokenCtx })

		return {
			detailCtxRaw,
			objectCtxRaw,
			cnTranslate,
			cnLook,
			tokenCtx,
			stagesBody: stagesRead.data,
			stagesBodyLoading: stagesRead.loading,
			stagesBodyError: stagesRead.error,
			stagesBodyBlocked: stagesRead.blocked,
			datesBody: datesRead.data,
		}
	},

	data() {
		return {
			/** @type {Array<object>} Stage rows read from `stagesSource`. */
			sourceRows: [],
			/** @type {boolean} Whether the `stagesSource` read is in flight. */
			sourceLoading: false,
			/** @type {string} Why the `stagesSource` read failed, or ''. */
			sourceError: '',
			/**
			 * @type {string|null} The stage a successful move went to, shown until
			 * the re-read record catches up.
			 */
			movedTo: null,
			/**
			 * @type {Array<object>} The moves OpenRegister allows from the
			 * record's current state, as `/available-actions` answered them.
			 */
			actions: [],
			/**
			 * @type {boolean} Whether the allowed moves have been read at all
			 * yet. Nothing is clickable before they have: an empty list and an
			 * unread list look identical, and only one of them means "no move
			 * is allowed".
			 */
			actionsLoaded: false,
			/**
			 * @type {boolean} The read failed, as opposed to answering that
			 * there is nothing to do. A failure is reported as one rather than
			 * dressed up as a policy decision about every stage.
			 */
			actionsFailed: false,
			/**
			 * @type {object|null} The action whose declared inputs are being
			 * collected. Non-null mounts CnTransitionInputDialog, and the POST
			 * waits for its confirm.
			 */
			pendingAction: null,
			/** @type {boolean} Whether a move is running. */
			busy: false,
			/**
			 * @type {string} The stage a running move leads to, or ''. Drives
			 * the loading indicator on that one stage.
			 */
			movingTo: '',
			/** @type {string} A refusal shown inside the open input dialog. */
			inputError: '',
			/** @type {string[]} The input keys that refusal named. */
			inputFieldErrors: [],
			/** @type {string[]} The input keys the last refused move named. */
			lastFieldErrors: [],
			/** @type {string} Why the last move failed, or ''. */
			moveError: '',
			/**
			 * @type {string} What a click on a stage that cannot be chosen said,
			 * shown until the next click. A refusal the person can see, rather
			 * than a control that does nothing.
			 */
			blockedMessage: '',
			/** @type {string} The last outcome, for the polite live region. */
			statusMessage: '',
		}
	},

	computed: {
		/**
		 * The bound record, or null while it is still loading.
		 *
		 * @return {object|null} The record.
		 */
		record() {
			if (this.preview) {
				return this.content.sampleRecord || null
			}
			return this.tokenCtx().object || null
		},

		/**
		 * The bound record's id, from every shape it can arrive in.
		 *
		 * The token context first, then the record's own `id`, then the
		 * OpenRegister `@self.id` envelope. The context alone was not enough:
		 * `resolveObjectTokenContext` has no `@self` fallback, so a record
		 * shaped `{'@self': {id}}` reaching a surface that passes no explicit
		 * `objectId` resolved to nothing.
		 *
		 * @return {string} The id, or '' when the record has none.
		 */
		recordId() {
			const fromCtx = this.tokenCtx().objectId
			if (fromCtx !== null && fromCtx !== undefined && fromCtx !== '') {
				return String(fromCtx)
			}
			const record = this.record
			if (!record) {
				return ''
			}
			const own = record.id ?? record['@self']?.id ?? record.uuid
			return (own === undefined || own === null) ? '' : String(own)
		},

		/**
		 * The stage id the record holds in `currentField`, or null.
		 *
		 * @return {string|null} The stage id.
		 */
		recordStageId() {
			const field = this.content.currentField
			if (!field || !this.record) {
				return null
			}
			const raw = getByPath(this.record, field)
			return (raw === undefined || raw === null || raw === '') ? null : String(raw)
		},

		/**
		 * The stage to mark as current: a just-made move until the record
		 * catches up, else the record's own.
		 *
		 * @return {string|null} The stage id.
		 */
		currentStageId() {
			return this.movedTo ?? this.recordStageId
		},

		/**
		 * The stages the manifest declares (`content.stages`: `[{ id, label,
		 * hint? }]`), labels and hints through the host translate; null when
		 * the stages are read from an endpoint or a source. They win over both:
		 * a fixed process needs no read.
		 *
		 * @return {Array<{id: string, label: string, subtitle: string, date: string, final: boolean}>|null} The stages.
		 * @spec openspec/specs/stages-widget/spec.md#requirement-stages-can-be-declared-in-the-manifest
		 */
		declaredStages() {
			if (!Array.isArray(this.content.stages)) {
				return null
			}
			return this.content.stages
				.filter((stage) => stage && stage.id !== undefined && stage.id !== null && stage.id !== '')
				.map((stage) => ({
					id: String(stage.id),
					label: this.effectiveTranslate(String(stage.label || stage.id)),
					subtitle: stage.hint ? this.effectiveTranslate(String(stage.hint)) : '',
					date: '',
					final: Boolean(stage.final),
				}))
		},

		/**
		 * Whether the stages come from an endpoint (it wins over a source).
		 *
		 * @return {boolean} True for `stagesEndpoint`.
		 */
		endpointStages() {
			return Boolean(this.content.stagesEndpoint && this.content.stagesEndpoint.url)
		},

		/**
		 * The field mapping of the active stage source.
		 *
		 * @return {object} The config.
		 */
		stageConfig() {
			return (this.endpointStages ? this.content.stagesEndpoint : this.content.stagesSource) || {}
		},

		/**
		 * The ordered, normalised stages.
		 *
		 * @return {Array<{id: string, label: string, subtitle: string, final: boolean}>} The stages.
		 */
		stages() {
			if (this.declaredStages) {
				return this.declaredStages
			}
			const cfg = this.stageConfig
			const rows = this.endpointStages ? getByPath(this.stagesBody, cfg.path) : this.sourceRows
			const orderField = cfg.orderField || (this.endpointStages ? '' : cfg.orderBy)
			return normalizeStages(rows, { ...cfg, orderField, currentId: this.currentStageId })
		},

		/**
		 * The reached dates by stage id, from `datesSource`: the rows at its
		 * `path` (or the response itself when it is a list), keyed by
		 * `idField` (default `id`), the value at `dateField` (default
		 * `reachedAt`). Empty without the option, while it loads, or when it
		 * failed: the steps then show the stage list's own dates.
		 *
		 * @return {{[id: string]: string}} Date by stage id.
		 * @spec openspec/changes/screens-stage-dates-source/specs/stage-dates-source/spec.md#requirement-the-reached-dates-can-come-from-their-own-endpoint
		 */
		stageDates() {
			const cfg = this.content.datesSource
			const body = this.datesBody
			if (!cfg || !cfg.url || body === null || body === undefined) {
				return {}
			}
			const rows = Array.isArray(body) ? body : getByPath(body, cfg.path || '')
			if (!Array.isArray(rows)) {
				return {}
			}
			const idField = cfg.idField || 'id'
			const dateField = cfg.dateField || 'reachedAt'
			const out = {}
			for (const row of rows) {
				if (!row || typeof row !== 'object') {
					continue
				}
				const id = getByPath(row, idField)
				const date = getByPath(row, dateField)
				if (id !== null && id !== undefined && id !== '' && typeof date === 'string' && date !== '') {
					out[String(id)] = date
				}
			}
			return out
		},

		/**
		 * Whether the stage list is still on its way.
		 *
		 * @return {boolean} True while loading.
		 */
		stagesPending() {
			if (this.declaredStages) {
				return false
			}
			if (!this.endpointStages) {
				return this.sourceLoading
			}
			if (this.stagesBodyLoading) {
				return true
			}
			// Blocked means the url has an unset token, so nothing was asked.
			// Wait only while the record that token reads from is still coming;
			// once it is here the endpoint will never resolve.
			if (this.stagesBodyBlocked) {
				return this.record === null
			}
			return this.stagesBody === null
		},

		/**
		 * Whether the endpoint names a token the record does not carry, so the
		 * stages can never be read. Kept apart from the empty state: they need
		 * different fixes.
		 *
		 * @return {boolean}
		 */
		stagesUnaddressable() {
			return Boolean(this.endpointStages && this.stagesBodyBlocked && this.record !== null)
		},

		/**
		 * Whether the stage list could not be read.
		 *
		 * @return {boolean} True on a failed read.
		 */
		stagesError() {
			if (this.declaredStages) {
				return false
			}
			return Boolean(this.endpointStages ? this.stagesBodyError : this.sourceError)
		},

		/**
		 * The configured transition, or null when the widget is read-only.
		 *
		 * An unrecognised `kind` reads as read-only rather than as lifecycle: a
		 * typo must not silently pick a mode nobody asked for, and a strip that
		 * does nothing is the safe end of that mistake.
		 *
		 * @return {object|null} The transition.
		 */
		transition() {
			const tr = this.content.transition
			if (this.preview || !tr || typeof tr !== 'object') {
				return null
			}
			if (tr.kind === 'field' || tr.kind === 'lifecycle') {
				return tr
			}
			return null
		},

		/**
		 * Whether moves go through OpenRegister's lifecycle.
		 *
		 * @return {boolean} True on the lifecycle path.
		 */
		lifecycleMode() {
			return Boolean(this.transition) && this.transition.kind !== 'field'
		},

		/**
		 * Whether the strip is interactive at all: a transition is configured
		 * and there is a property to write the stage to.
		 *
		 * This deliberately does NOT fall to false while a move runs.
		 * `clickable` drives the roving tabindex in CnTimelineStages, so
		 * flipping it mid-move took every stage's focus stop away and dropped
		 * a keyboard user's focus to `body` with nothing to restore it to. A
		 * busy strip keeps its stops and disables its stages instead.
		 *
		 * @return {boolean} True when the widget is interactive.
		 */
		interactive() {
			return Boolean(this.transition) && Boolean(this.content.currentField)
		},

		/**
		 * Whether the widget may move the record right now.
		 *
		 * @return {boolean} True when it is interactive and idle.
		 */
		canMove() {
			return this.interactive && !this.busy
		},

		/**
		 * What the stage a move is running to says while it runs: the
		 * loading indicator's name and the live region's sentence.
		 *
		 * @return {string} The sentence, or '' when nothing is moving.
		 */
		movingMessage() {
			if (!this.movingTo) {
				return ''
			}
			const stage = this.stages.find((s) => s.id === this.movingTo)
			return this.tr('Moving to {stage}', { stage: stage ? stage.label : this.movingTo })
		},

		/**
		 * The allowed moves by the stage they lead to, or null while they are
		 * unknown.
		 *
		 * Null is not the same as an empty map. Before `/available-actions` has
		 * answered, nothing is known about any stage; after it has, an absent
		 * stage is a stage no move reaches. Collapsing the two would make a
		 * strip clickable for the length of one request.
		 *
		 * @return {Map<string, object>|null} The moves.
		 */
		moves() {
			if (!this.lifecycleMode) {
				return null
			}
			if (!this.actionsLoaded) {
				return null
			}
			return actionsByTarget(this.actions)
		},

		/**
		 * The stages as CnTimelineStages renders them, each carrying whether it
		 * can be chosen and, when not, why.
		 *
		 * @return {Array<object>} The timeline stages.
		 */
		timelineStages() {
			const states = this.stageStateList
			return this.stages.map((stage, index) => {
				const access = this.stageAccess(stage)
				// The day a passed or current stage was reached, under its label;
				// a stage still ahead has none.
				const reached = (states[index] === 'done' || states[index] === 'current')
					? this.barDate(this.stageDates[stage.id] || stage.date || '', states[index])
					: ''
				return {
					id: stage.id,
					label: stage.label,
					subtitle: stage.subtitle,
					date: reached,
					missed: states[index] === 'missed',
					...access,
					// The hover route to a reason that is no longer printed
					// beside the stage. Only where the stage cannot be chosen: a
					// reachable move's note is already on screen, and a tooltip
					// repeating visible text is noise.
					hint: access.disabled ? access.reason : '',
				}
			})
		},

		/**
		 * The accessible name of the stage list.
		 *
		 * @return {string} The name.
		 */
		ariaLabel() {
			const label = this.content.ariaLabel || this.content.label
			return label ? this.effectiveTranslate(label) : this.tr('Stages')
		},

		/**
		 * Whether the bars variant is on (`content.variant: "bars"`). Off by
		 * default: the dot strip renders as it always has.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-stages-widget-draws-bars
		 * @return {boolean}
		 */
		isBars() {
			return this.content.variant === 'bars'
		},

		/**
		 * Whether the list variant is on (`content.variant: "list"`).
		 *
		 * @spec openspec/specs/stages-widget/spec.md#requirement-stages-can-be-drawn-as-a-list
		 * @return {boolean}
		 */
		isList() {
			return this.content.variant === 'list'
		},

		/**
		 * The stages for the bars variant: each with its `state` (`done`
		 * before the current stage, `current`, `todo` after it, every stage
		 * `todo` when none is current), its `date`, and whether it is a
		 * button (the strip is interactive and the stage is not the current
		 * one).
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-stages-widget-draws-bars
		 * @return {Array<object>}
		 */
		barStages() {
			const states = this.stageStateList
			return this.timelineStages.map((stage, index) => {
				const state = states[index]
				const date = this.barDate(this.stageDates[stage.id] || this.stages[index]?.date || '', state)
				return {
					...stage,
					date: date || (state === 'missed' ? this.tr('Missed') : ''),
					state,
					clickable: this.interactive && state !== 'current',
				}
			})
		},

		/**
		 * Each stage's state, in stage order: `done`, `current`, `missed` or
		 * `todo` (utils/stepProgress). A stage is missed when its row says so
		 * (`missedField`), when its `deadlineField` passed before it was
		 * reached, or, with `content.missedWhenSkipped`, when it lies before
		 * the current stage without a reached date.
		 *
		 * @spec openspec/specs/step-progress/spec.md#requirement-the-stages-widget-shows-a-missed-step
		 * @return {Array<'done'|'current'|'missed'|'todo'>}
		 */
		stageStateList() {
			const stages = this.stages.map((stage) => ({ ...stage, date: this.stageDates[stage.id] || stage.date || '' }))
			return stepStates(stages, this.currentStageId, { missedWhenSkipped: this.skippedIsMissed })
				.map((stage) => stage.state)
		},

		/**
		 * Whether a skipped stage reads as missed: `content.missedWhenSkipped`
		 * is `true`, or a dot path into the `stagesEndpoint` response whose value
		 * is true (`caseType.stepProgress`), so the record's own type decides.
		 *
		 * @spec openspec/specs/step-progress/spec.md#requirement-the-stages-widget-shows-a-missed-step
		 * @return {boolean}
		 */
		skippedIsMissed() {
			return missedWhenSkipped(this.content.missedWhenSkipped, this.stagesBody)
		},

		/** @return {'horizontal'|'vertical'} The layout direction. */
		orientation() {
			return this.content.orientation === 'vertical' ? 'vertical' : 'horizontal'
		},

		/** @return {'medium'|'small'} The indicator size. */
		size() {
			return this.content.size === 'small' ? 'small' : 'medium'
		},

		/**
		 * Effective translate function for manifest-authored strings.
		 *
		 * @return {(key: string) => string} The function.
		 */
		effectiveTranslate() {
			return this.translate || this.cnTranslate || ((key) => key)
		},

		/**
		 * A stable signature of the `stagesSource` query, so it refetches only
		 * on a real change.
		 *
		 * @return {string} The signature.
		 */
		sourceKey() {
			const cfg = this.content.stagesSource
			if (this.preview || this.endpointStages || !cfg || !cfg.register || !cfg.schema) {
				return ''
			}
			return JSON.stringify({ cfg, filter: resolveFilterTokens(cfg.filter || {}, this.tokenCtx()) })
		},

		/**
		 * What the allowed-moves read depends on: the record it is about, and
		 * whether the lifecycle is in use at all.
		 *
		 * @return {string} The signature.
		 */
		actionsKey() {
			return this.lifecycleMode ? String(this.recordId) : ''
		},
	},

	watch: {
		sourceKey: {
			immediate: true,
			handler() {
				this.fetchSourceStages()
			},
		},

		record(next, previous) {
			if (next === previous) {
				return
			}
			// A RE-READ RECORD IS AUTHORITATIVE, whatever it says.
			//
			// `movedTo` is the optimistic stage, shown so a move looks
			// immediate. It used to be cleared only when `recordStageId`
			// CHANGED, so a 200 that did not actually move the record (a guard
			// the server enforced silently, a no-op transition) left the strip
			// claiming a stage the record never reached, permanently, while the
			// availability answer described the real one. The arrival of a
			// fresh record ends the optimism either way.
			this.movedTo = null
		},

		recordStageId(next, previous) {
			if (next === previous) {
				return
			}
			// The record moved without us, so the list in hand describes a stage
			// it has left. Our OWN move refetches inside `performMove`, while
			// `busy` still holds, so this does not double-request it.
			if (previous !== null && !this.busy) {
				this.loadActions()
			}
		},

		actionsKey: {
			immediate: true,
			handler() {
				this.loadActions()
			},
		},
	},

	methods: {
		/**
		 * A bar's date line. Under the board look a date value reads in the
		 * board's short form ("3 okt"), and the current step's reads "sinds
		 * 4 okt", as DqZaak draws it. Any other value, and every value outside
		 * the board look, shows as written.
		 *
		 * @param {string} value The `dateField` value of the stage row.
		 * @param {string} state The bar state (`done`, `current`, `todo`).
		 * @return {string} The date line, or ''.
		 * @spec openspec/specs/stage-bar-dates/spec.md#requirement-a-bar-date-reads-as-the-board-draws-it
		 */
		barDate(value, state) {
			if (!value || normalizeLook(this.cnLook) !== 'board') {
				return value
			}
			const short = formatBoardDate(value)
			if (short === '') {
				return value
			}
			return state === 'current' ? t('nextcloud-vue', 'since {date}', { date: short }) : short
		},

		/**
		 * Translate a library string.
		 *
		 * @param {string} text The source string.
		 * @param {object} [vars] Placeholder values.
		 * @return {string} The translated string.
		 */
		tr(text, vars) {
			return t('nextcloud-vue', text, vars)
		},

		/**
		 * Whether a stage can be chosen and, when not, why.
		 *
		 * On the lifecycle path there is nothing to decide: OpenRegister has
		 * already filtered the actions to the record's current state, so a
		 * stage is reachable exactly when an action leads to it. There is no
		 * flag to read and no way to configure the guard away.
		 *
		 * Three refusals live here and they must not read alike, because they
		 * are not the same claim. NO ACTION REACHES THE STAGE is a policy
		 * answer about the process. A BLOCKED action is a policy answer about
		 * this record right now, and it comes with the app's own reason. A
		 * FAILED READ is not an answer at all, and says so. Collapsing any two
		 * of them tells somebody something nobody checked.
		 *
		 * Only ONE of the three earns colour, and `blocked` in the returned shape
		 * is what carries it: the guard that refused THIS record. The other two
		 * stay grey. A strip where every stage is orange says nothing, and the
		 * failed read is not a refusal at all.
		 *
		 * @param {{id: string}} stage The stage.
		 * @return {{disabled: boolean, reason: string, reasonVisible: boolean, blocked: boolean}} The access.
		 */
		stageAccess(stage) {
			const open = { disabled: false, reason: '', reasonVisible: false, blocked: false }
			if (!this.transition) {
				return open
			}
			// You cannot move to where you already are. That is NOT the same as
			// blocked, so it is not announced as blocked: the stage carries
			// `aria-current="step"` and nothing else. Marking it
			// `aria-disabled` on top said "you may not go here" about the place
			// the record already is. `onStageClick` refuses it explicitly.
			if (stage.id === this.currentStageId) {
				return open
			}
			// A move is running, or the action list in hand is the one for the
			// stage the record has just LEFT. Everything is disabled until the
			// fresh list lands, and the focus stops stay.
			if (!this.canMove) {
				return { disabled: true, reason: '', reasonVisible: false, blocked: false }
			}
			// The field path has no server to ask, which is exactly why it is an
			// explicit opt-in: every stage is offered and the write decides.
			if (!this.lifecycleMode) {
				return open
			}
			// A FAILED READ IS NOT A POLICY DECISION. Saying "not reachable from
			// the current stage" about every stage would state, confidently and
			// wrongly, something nobody has checked.
			// NOT `blocked` either: nothing refused this move, the question was
			// never answered. Colouring it would dress a broken request up as a
			// policy decision.
			if (this.actionsFailed) {
				return {
					disabled: true,
					// Nothing is claimed about a stage the record has already
					// left: the card above says the read failed, once, and a
					// sentence about reaching somewhere the record has been
					// would be a third claim nobody made.
					reason: this.isPastStage(stage) ? '' : this.tr('Could not check whether this stage can be reached'),
					reasonVisible: false,
					blocked: false,
				}
			}
			// Not read yet. Not "no moves allowed", which is why this is not the
			// same branch as an empty list.
			if (this.moves === null) {
				return { disabled: true, reason: '', reasonVisible: false, blocked: false }
			}
			const move = this.moves.get(stage.id)
			if (!move) {
				// A STAGE THE RECORD HAS ALREADY PASSED IS NOT A REFUSAL. On a
				// live case the first stage carried "Not possible from the
				// current status" beside a green, completed circle, which reads
				// as something having gone wrong with something that already
				// happened. History needs no excuse: it says nothing at all.
				// A past stage an action DOES reach, a reopen, never gets here:
				// it has a move, so it stays clickable with its own note.
				if (this.isPastStage(stage)) {
					return { disabled: true, reason: '', reasonVisible: false, blocked: false }
				}
				const reason = this.content.unreachableReason
					? this.effectiveTranslate(this.content.unreachableReason)
					: this.tr('Not reachable from the current stage')
				// NOT printed beside the stage. This is the generic sentence, and
				// it lands on EVERY stage no action reaches, so on a case with
				// three stages ahead of it the strip printed one sentence three
				// times over. It is still reachable: `title` on hover, the live
				// region under the strip on a click or an Enter, and the
				// screen-reader node inside the stage, which puts it in the
				// stage's accessible name with no interaction at all.
				// NOT `blocked`: nothing refused this record, the process simply
				// does not lead here from where it stands. Colouring it would
				// make a normal timeline look like a wall of refusals.
				return { disabled: true, reason, reasonVisible: false, blocked: false }
			}
			// OFFERED AND REFUSED. The move exists, so the stage keeps its place
			// in the process, but a guard says not now. The app's own reason is
			// the point of this branch, so it is carried rather than replaced by
			// wording of ours; the fallback is only for a guard that gave none.
			// THE ONE CASE THAT IS COLOURED. This is a refusal about this record,
			// so the stage reads as refused at a glance instead of looking like
			// one that is merely further down the process, and the reason is one
			// hover or one click away rather than printed beside it.
			if (isBlockedAction(move)) {
				return {
					disabled: true,
					reason: actionNote(move) || this.tr('This move is not possible right now'),
					reasonVisible: false,
					blocked: true,
				}
			}
			// What the move says about itself. It is not a refusal, so it is
			// shown rather than hidden: it tells the person what happens next.
			return { ...open, reason: actionNote(move), reasonVisible: Boolean(actionNote(move)) }
		},

		/**
		 * Whether the record has already passed a stage.
		 *
		 * Position in the configured list, which is the same thing
		 * `CnTimelineStages` draws as "completed", so the two cannot disagree
		 * about what is history.
		 *
		 * @param {{id: string}} stage The stage.
		 * @return {boolean} Whether it sits behind the record's current stage.
		 */
		isPastStage(stage) {
			const current = this.stages.findIndex((s) => s.id === this.currentStageId)
			// -1: the record is on no stage we know, so nothing is behind it.
			// 0: it is on the first one, and there is nothing behind that either.
			if (current <= 0) {
				return false
			}
			const index = this.stages.findIndex((s) => s.id === stage.id)
			return index !== -1 && index < current
		},

		/**
		 * A stage was clicked: move there, collecting the action's declared
		 * inputs first when it has any.
		 *
		 * @param {{stage: {id: string}}} payload The CnTimelineStages event.
		 * @return {void}
		 */
		/**
		 * A click on a bar-variant step: a disabled step reports why (as
		 * CnTimelineStages does through `stage-blocked`), any other goes
		 * through the shared move path.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-stages-widget-draws-bars
		 * @param {object} stage The bar step.
		 * @return {void}
		 */
		onBarClick(stage) {
			if (!stage.clickable) {
				return
			}
			if (stage.disabled) {
				this.onStageBlocked({ stage })
				return
			}
			this.onStageClick({ stage })
		},

		onStageClick({ stage }) {
			if (!this.canMove || !stage) {
				return
			}
			// The current stage is no longer marked disabled, so refuse it here.
			// You cannot move to where you already are, and re-firing the move
			// that just landed is exactly what a stray click would do.
			if (stage.id === this.currentStageId) {
				return
			}
			// No `target.disabled` check: CnTimelineStages emits `stage-blocked`
			// for those and never `stage-click`, so a second check here was a
			// branch nothing could reach and nothing could test.
			const target = this.timelineStages.find((s) => s.id === stage.id)
			if (!target) {
				return
			}
			this.blockedMessage = ''
			this.moveError = ''
			const move = this.moves ? this.moves.get(stage.id) : null
			// No move, or a move a guard has refused. Both fail closed here as
			// well as in `stageAccess`, so the POST cannot happen even if a
			// caller reaches this method some other way than a click on a stage
			// the strip already disabled.
			if (this.lifecycleMode && (!move || isBlockedAction(move))) {
				return
			}
			const request = {
				stage: { id: stage.id, label: target.label },
				action: move ? move.action : stage.id,
				inputs: (move && Array.isArray(move.inputs)) ? move.inputs : [],
			}
			// A transition that declares inputs collects them first, and
			// cancelling the dialog sends nothing. `CnTransitionInputDialog`
			// reads `transition.inputs` and `transition.label`, so the request
			// carries the shape that dialog already understands.
			if (this.lifecycleMode && declaresInputs(move)) {
				this.pendingAction = {
					action: move.action,
					to: move.to,
					label: this.tr('Move to {stage}', { stage: target.label }),
					inputs: move.inputs,
					__request: request,
				}
				return
			}
			this.performMove(request)
		},

		/**
		 * A stage that cannot be chosen was clicked: say why.
		 *
		 * SAY SOMETHING. This used to be silence. The reason was rendered as
		 * screen-reader-only text, so a pointer user clicked, nothing moved,
		 * nothing appeared, and nothing explained it. The sentence now goes on
		 * screen in a polite live region, so both kinds of user get the same
		 * answer from the same click.
		 *
		 * @param {{stage: {id: string}}} payload The CnTimelineStages event.
		 * @return {void}
		 */
		onStageBlocked({ stage }) {
			if (!stage) {
				return
			}
			const target = this.timelineStages.find((s) => s.id === stage.id)
			this.blockedMessage = (target && target.reason)
				|| (this.busy
					? this.tr('Just a moment, the last move is still running')
					: this.tr('This stage cannot be chosen right now'))
		},

		/**
		 * The input dialog confirmed: send the move with what it collected.
		 *
		 * @param {object} data The collected input values.
		 * @return {void}
		 */
		async onInputConfirm(data) {
			const pending = this.pendingAction
			if (!pending || !pending.__request) {
				this.closeInputDialog()
				return
			}
			this.inputError = ''
			this.inputFieldErrors = []
			// THE DIALOG STAYS OPEN WHILE THE MOVE RUNS, with its confirm
			// button busy. Closing it first left the person looking at an
			// unchanged strip for as long as the transition took, which on a
			// live case was long enough to reload the page thinking it had
			// not been sent.
			const moved = await this.performMove(pending.__request, data)
			if (this.pendingAction !== pending) {
				// Closed while the move ran; nothing left to update.
				return
			}
			if (moved) {
				this.closeInputDialog()
				return
			}
			// Refused. The sentence goes into the dialog the person is looking
			// at, with what they typed still in it.
			this.inputError = this.moveError
			this.inputFieldErrors = this.lastFieldErrors
			this.moveError = ''
		},

		/**
		 * Close the input dialog and forget the refusal it was showing.
		 *
		 * @return {void}
		 */
		closeInputDialog() {
			this.pendingAction = null
			this.inputError = ''
			this.inputFieldErrors = []
		},

		/**
		 * Perform a move.
		 *
		 * @param {{stage: {id: string, label: string}, action: string}} request The move.
		 * @param {object} [data] The collected transition inputs, when any.
		 * @return {Promise<boolean>} Whether the move was made.
		 */
		async performMove(request, data) {
			this.busy = true
			this.movingTo = request.stage.id
			this.moveError = ''
			this.lastFieldErrors = []
			// Said as the move starts, not only when it lands: a screen reader
			// user otherwise hears nothing for as long as the server takes.
			this.statusMessage = this.movingMessage
			let moved = false
			try {
				if (this.lifecycleMode) {
					await performTransition(this.recordId, request.action, data)
				} else {
					await this.moveViaField(request)
				}
				this.movedTo = request.stage.id
				this.statusMessage = this.tr('Moved to {stage}', { stage: request.stage.label })
				/**
				 * @event moved The record moved to another stage.
				 * @type {{stage: string, action: string}}
				 */
				this.$emit('moved', { stage: request.stage.id, action: request.action })
				// The page re-reads the record and every endpoint widget
				// refetches.
				emitBus(PAGE_REFRESH_CHANNEL, {})
				this.refreshContextRecord()
				// A MOVE INVALIDATES THE LIST THAT MADE IT. Awaiting the fresh
				// list here, inside the try, is what keeps `busy` true across
				// the whole window: until it lands, the list in hand describes
				// the stage the record has just LEFT, and a click against it
				// would POST a move the server has already closed. Fails
				// closed, because `busy` only clears in the finally below.
				if (this.lifecycleMode) {
					await this.loadActions()
				}
				moved = true
			} catch (error) {
				this.moveError = transitionError(error, this.tr('The move could not be made'))
				this.lastFieldErrors = transitionFieldErrors(error)
				this.statusMessage = this.moveError
			} finally {
				this.busy = false
				this.movingTo = ''
			}
			return moved
		},

		/**
		 * Read the moves OpenRegister allows from the record's current state.
		 *
		 * @return {Promise<void>}
		 */
		async loadActions() {
			// THE LIST IN HAND IS ALREADY WRONG. Whatever prompted this read,
			// the answer we are holding describes a state the record may have
			// left, so it stops being authoritative NOW rather than when the
			// replacement arrives. Without this the `recordStageId` watcher
			// path refetched with `busy` false and the old list still driving
			// the strip, so a stage the record had left stayed clickable and a
			// click POSTed a move out of a state that no longer existed.
			this.actions = []
			this.actionsLoaded = false
			this.actionsFailed = false
			if (!this.lifecycleMode || !this.recordId) {
				return
			}
			const id = this.recordId
			const read = await readAvailableActions(id)
			// The record may have moved on while the read was in flight; the
			// newer read owns the state.
			if (String(this.recordId) !== String(id)) {
				return
			}
			this.actions = read.actions
			this.actionsFailed = read.failed
			// A FAILED READ IS NOT AN ANSWER. Leaving `actionsLoaded` false
			// keeps every stage disabled, and `actionsFailed` is what makes the
			// widget say the guard could not be checked rather than let each
			// stage claim it is not reachable.
			this.actionsLoaded = !read.failed
		},

		/**
		 * Save the bound record with the stage field set to the target stage.
		 *
		 * The `{ kind: 'field' }` opt-in, for a record whose schema declares no
		 * lifecycle. Nothing validates this move but the schema itself, which
		 * is why it is not the default.
		 *
		 * @param {{stage: {id: string}}} request The move request.
		 * @return {Promise<void>}
		 */
		async moveViaField(request) {
			const record = this.record
			if (!record) {
				throw userError(this.tr('The record is not loaded yet'))
			}
			const store = this.resolveStore()
			if (!store) {
				throw userError(this.tr('The move could not be made'))
			}
			const type = this.resolveType(store)
			if (!type) {
				throw userError(this.tr('The move could not be made'))
			}
			// REFUSE rather than save without an id. `saveObject` picks PUT over
			// POST purely on the presence of `id`, and an OpenRegister record
			// carries its id in `@self`, not at the top level, so a record whose
			// context id happened to be empty was POSTed as A BRAND NEW OBJECT
			// and the widget then announced a successful move. The record the
			// person was looking at never changed, and an orphan row was left
			// behind. `CnDetailPage.onEditFormConfirm` refuses the same case for
			// the same reason.
			const id = this.recordId
			if (id === '') {
				throw userError(this.tr('Cannot move: this record has no id, so the move would create a duplicate instead of updating it.'))
			}
			const payload = stageSavePayload(record, id, this.content.currentField, request.stage.id)
			const saved = await store.saveObject(type, payload)
			if (!saved) {
				const error = typeof store.getError === 'function' ? store.getError(type) : null
				throw userError((error && error.message) || this.tr('The move could not be made'))
			}
		},

		/**
		 * The object store to save through: the prop, the context's, or the
		 * shared one.
		 *
		 * @return {object|null} The store.
		 */
		resolveStore() {
			if (this.store) {
				return this.store
			}
			const holder = unwrap(this.detailCtxRaw)
			if (holder && holder.store) {
				return holder.store
			}
			try {
				return useObjectStore()
			} catch {
				// No active Pinia: there is no store to save through.
				return null
			}
		},

		/**
		 * The object-store type of the bound record.
		 *
		 * @param {object} store The store.
		 * @return {string} The type slug, or ''.
		 */
		resolveType(store) {
			if (this.objectType) {
				return this.objectType
			}
			const holder = unwrap(this.detailCtxRaw)
			if (holder && holder.objectType) {
				return holder.objectType
			}
			const ctx = this.tokenCtx()
			const register = refKey(ctx.register)
			const schema = refKey(ctx.schema)
			if (!register || !schema) {
				return ''
			}
			return resolveObjectOpType(store, { register, schema })
		},

		/**
		 * Re-read the record on a surface where no page listens for the
		 * refresh signal: the v2 slot grid, whose record lives in the store
		 * cache. On a CnDetailPage the page re-reads it itself.
		 *
		 * @return {void}
		 */
		refreshContextRecord() {
			if (unwrap(this.objectCtxRaw)) {
				return
			}
			const holder = unwrap(this.detailCtxRaw)
			if (!holder || !holder.store || typeof holder.store.fetchObject !== 'function') {
				return
			}
			if (!holder.objectType || holder.objectId === undefined || holder.objectId === null) {
				return
			}
			holder.store.fetchObject(holder.objectType, holder.objectId).catch(() => {})
		},

		/**
		 * Read the stage rows from the `stagesSource` OpenRegister query.
		 *
		 * @return {Promise<void>}
		 */
		async fetchSourceStages() {
			const cfg = this.content.stagesSource
			if (!this.sourceKey) {
				this.sourceRows = []
				this.sourceLoading = false
				this.sourceError = ''
				return
			}
			const filter = dropOptionalUnresolved(resolveFilterTokens(cfg.filter || {}, this.tokenCtx()))
			if (hasUnresolvedTokens(filter)) {
				// The record the filter names has not arrived yet: wait.
				this.sourceRows = []
				this.sourceLoading = true
				this.sourceError = ''
				return
			}
			const store = this.resolveStore()
			if (!store) {
				this.sourceError = 'no store'
				return
			}
			const key = this.sourceKey
			this.sourceLoading = true
			this.sourceError = ''
			try {
				const type = resolveObjectOpType(store, { register: String(cfg.register), schema: String(cfg.schema) })
				const params = { ...filter, _limit: cfg.limit || 100 }
				if (cfg.orderBy) {
					params[`_order[${cfg.orderBy}]`] = 'asc'
				}
				const rows = await store.fetchCollection(type, params)
				if (key !== this.sourceKey) {
					return
				}
				const error = typeof store.getError === 'function' ? store.getError(type) : null
				if (error) {
					this.sourceError = (error && error.message) || 'error'
					this.sourceRows = []
				} else {
					this.sourceRows = Array.isArray(rows) ? rows : []
				}
			} catch (e) {
				if (key !== this.sourceKey) {
					return
				}
				this.sourceError = (e && e.message) || 'error'
				this.sourceRows = []
			} finally {
				if (key === this.sourceKey) {
					this.sourceLoading = false
				}
			}
		},
	},
}
</script>

<style scoped>
.cn-stages-widget {
	display: flex;
	flex-direction: column;
	gap: 8px;
	min-width: 0;
	width: 100%;
	/* On top of the surface's own content padding, which is sized for a KPI
	   tile rather than a strip of 32px circles. */
	padding: 4px;
}

.cn-stages-widget__loading {
	display: flex;
	justify-content: center;
	padding: 8px 0;
}

/* The stage a running move leads to: a small spinner before its label. */
.cn-stages-widget__moving {
	display: inline-flex;
	vertical-align: middle;
	margin-inline-end: 4px;
}

.cn-stages-widget__notice {
	margin: 0;
	color: var(--color-text-maxcontrast);
}

/* What a reachable move says it will do, beside the stage it leads to. The
   REFUSALS no longer come through here: they are a tooltip, a note card and a
   screen-reader node, which is why there is no colour variant of this rule.
   The rules for the two coloured states are NcNoteCard's own. */
.cn-stages-widget__reason {
	display: block;
	margin-top: 2px;
	font-size: 0.8em;
	line-height: 1.3;
	color: var(--color-text-maxcontrast);
}

/* The list variant (board PqOfferte "Status"): one row per stage, 10px
   apart; a 14px round marker, filled with a light ring on the current stage
   and outlined on the others; the current label bold, a 13px muted note. */
.cn-stages-widget__list {
	display: flex;
	flex-direction: column;
	gap: 10px;
	margin: 0;
	padding: 0;
	list-style: none;
}

.cn-stages-widget__list-step {
	display: flex;
	align-items: center;
	gap: 10px;
	font-size: 15px;
}

.cn-stages-widget__list-marker {
	flex: none;
	box-sizing: border-box;
	width: 14px;
	height: 14px;
	border: 2px solid var(--color-border-maxcontrast);
	border-radius: 50%;
	background: var(--color-main-background);
}

.cn-stages-widget__list-step--current .cn-stages-widget__list-marker {
	border: 0;
	background: var(--color-primary-element);
	box-shadow: 0 0 0 3px var(--color-primary-element-light);
}

.cn-stages-widget__list-step--missed .cn-stages-widget__list-marker {
	border-color: var(--cn-stages-missed, var(--color-element-error, var(--color-error)));
	background: var(--cn-stages-missed, var(--color-element-error, var(--color-error)));
}

.cn-stages-widget__list-note--missed {
	color: var(--color-error-text, var(--color-error));
}

.cn-stages-widget__list-label {
	padding: 0;
	border: 0;
	background: none;
	font: inherit;
	color: color-mix(in srgb, var(--color-main-text) 80%, var(--color-text-maxcontrast));
	text-align: start;
}

button.cn-stages-widget__list-label {
	cursor: pointer;
}

.cn-stages-widget__list-step--current .cn-stages-widget__list-label {
	font-weight: 700;
	color: var(--color-main-text);
}

.cn-stages-widget__list-note {
	font-size: 13px;
	color: var(--color-text-maxcontrast);
}

/* The bars variant: equal columns, a thin bar per step. Theme hooks:
   --cn-stages-bar-height, --cn-stages-bar-radius, --cn-stages-bar-done,
   --cn-stages-bar-current, --cn-stages-bar-todo. */
.cn-stages-widget__bars {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
	grid-auto-flow: column;
	gap: 8px;
	margin: 0;
	padding: 0;
	list-style: none;
}

.cn-stages-widget__bar-step {
	display: flex;
	flex-direction: column;
	gap: 8px;
	min-width: 0;
}

.cn-stages-widget__bar {
	display: block;
	height: var(--cn-stages-bar-height, 6px);
	border-radius: var(--cn-stages-bar-radius, 3px);
	background: var(--cn-stages-bar-todo, var(--color-border));
}

.cn-stages-widget__bar-step--done .cn-stages-widget__bar {
	background: var(--cn-stages-bar-done, var(--color-primary-element));
}

.cn-stages-widget__bar-step--current .cn-stages-widget__bar {
	background: var(--cn-stages-bar-current, var(--color-element-error, var(--color-error)));
}

.cn-stages-widget__bar-step--missed .cn-stages-widget__bar {
	background: var(--cn-stages-bar-missed, var(--color-element-error, var(--color-error)));
}

.cn-stages-widget__bar-step--missed .cn-stages-widget__bar-label {
	color: var(--color-main-text);
}

.cn-stages-widget__bar-step--missed .cn-stages-widget__bar-date {
	color: var(--color-error-text, var(--color-error));
}

.cn-stages-widget__bar-label {
	display: block;
	margin: 0;
	padding: 0;
	border: 0;
	background: none;
	color: var(--color-text-maxcontrast);
	font: inherit;
	font-size: 14px;
	text-align: start;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

/* A clickable label is a <button>, and Nextcloud's core stylesheet gives
   every `button:not(.button-vue)` a min-height of the clickable area (34 to
   44px) with the text centred in it. That pushed each reachable stage's label
   about 12px below the current one, which is a <span>. Zeroed here so all
   labels sit 8px under their bar, as the board draws them. The visually
   hidden "(current step)" is absolutely positioned and takes no space. */
button.cn-stages-widget__bar-label {
	min-height: 0;
	height: auto;
	line-height: inherit;
	cursor: pointer;
}

/* The same label under a theme that restyles every button with !important
   (thematiq's nldesign sheet: `button:not(.action-button)` gets 8px 16px
   padding, `min-width: max-content` and `overflow: visible`), and under core's
   `margin: 3px 3px 3px 0`, which outranks the scoped base rule. Together they
   put each clickable label about 10px below the current step's <span> and let
   a long label run over its neighbours, so eight Woo steps overlapped instead
   of ending in an ellipsis. Only !important beats !important; this selector is
   the more specific of the two. Without such a theme nothing changes: these
   are the values the base rule already sets. */
button.cn-stages-widget__bar-label.cn-stages-widget__bar-label {
	min-width: 0 !important;
	margin: 0 !important;
	padding: 0 !important;
	border-width: 0 !important;
	overflow: hidden !important;
	text-overflow: ellipsis !important;
	white-space: nowrap !important;
}

button.cn-stages-widget__bar-label[aria-disabled="true"] {
	cursor: not-allowed;
}

button.cn-stages-widget__bar-label:focus-visible {
	outline: 2px solid var(--color-primary-element);
	outline-offset: 2px;
	border-radius: var(--border-radius-small, 4px);
}

.cn-stages-widget__bar-step--done .cn-stages-widget__bar-label {
	color: var(--color-main-text);
	font-weight: 600;
}

.cn-stages-widget__bar-step--current .cn-stages-widget__bar-label {
	color: var(--color-main-text);
	font-weight: 700;
}

.cn-stages-widget__bar-date {
	font-size: 12px;
	color: var(--color-text-maxcontrast);
}

/* Text for screen readers only. */
.cn-stages-widget__sr-only {
	position: absolute;
	width: 1px;
	height: 1px;
	padding: 0;
	margin: -1px;
	overflow: hidden;
	clip-path: inset(50%);
	white-space: nowrap;
	border: 0;
}
</style>
