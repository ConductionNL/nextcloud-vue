<template>
	<CnDialog
		:look="look"
		:width="width"
		defaultWidth="wizard"
		:eyebrow="boardEyebrow"
		:subtitle="subtitle"
		:name="shownTitle"
		size="large"
		:open="dialogOpen"
		:noClose="loading || !cancellable"
		:hideClose="!cancellable"
		data-testid="cn-modal"
		data-testid-modal="cn-wizard-dialog"
		@update:open="dialogOpen = $event"
		@closing="onClose">
		<!-- Result phase: rendered after a successful `submit()`. -->
		<div v-if="result !== null"
			class="cn-wizard-dialog__result"
			data-testid-phase="result">
			<NcNoteCard v-if="result.success" type="success">
				{{ result.message || successText }}
			</NcNoteCard>
			<NcNoteCard v-else-if="result.error" type="error">
				{{ result.error }}
			</NcNoteCard>
			<!-- @slot result-extra Optional extra content (e.g. batch
			     progress poller, summary table) rendered below the
			     success/error banner. Scope: { result }. -->
			<slot name="result-extra" :result="result" />
		</div>

		<!-- Wizard phase: progress bar + current step body. -->
		<div v-else
			class="cn-wizard-dialog__wizard"
			data-testid-phase="form">
			<!-- Progress indicator: an ordered list with the current step marked.
			     A finished step is a button when allowJumpBack is true. -->
			<CnStepper
				:steps="steps"
				:currentIndex="currentIndex"
				:allowJumpBack="allowJumpBack"
				:look="look"
				@jump="jumpTo" />

			<!-- Validation error from the current step's validate() result. -->
			<NcNoteCard v-if="validationError" type="error">
				{{ validationError }}
			</NcNoteCard>

			<!-- Current step body — a dynamic slot named by step id. -->
			<div class="cn-wizard-dialog__step-body" :data-step-id="currentStep.id">
				<!-- @slot step-{id} Per-step body. Scope: { next,
				     back, jumpTo, submit, currentStep, stepIndex,
				     totalSteps, stepData, setStepData, isFirst,
				     isLast }. -->
				<slot
					:name="'step-' + currentStep.id"
					:next="next"
					:back="back"
					:jumpTo="jumpTo"
					:submit="submit"
					:currentStep="currentStep"
					:stepIndex="currentIndex"
					:totalSteps="steps.length"
					:stepData="stepData"
					:setStepData="setStepData"
					:isFirst="isFirst"
					:isLast="isLast" />
			</div>
		</div>

		<template #actions>
			<!-- Result phase actions: just Close. -->
			<NcButton v-if="result !== null" @click="onClose">
				{{ closeLabel }}
			</NcButton>

			<!-- Wizard phase actions: Cancel + Back + Next/Submit.
			     The testids exist because these buttons are the only way
			     through a wizard and their LABELS are translated: an e2e that
			     clicks "Next" passes on an English instance and times out on a
			     Dutch one, reporting a broken dialog rather than a missing
			     string. -->
			<template v-else>
				<!-- @slot actions-start Extra footer actions before Skip, Cancel,
				     Back and Next, for a host whose board draws more ways out of
				     the wizard (e.g. "Skip, keep Nextcloud as it is", which ends
				     the whole setup). Scope: { currentStep, stepIndex, totalSteps,
				     isFirst, isLast, loading, close }. -->
				<slot name="actions-start"
					:currentStep="currentStep"
					:stepIndex="currentIndex"
					:totalSteps="steps.length"
					:isFirst="isFirst"
					:isLast="isLast"
					:loading="loading"
					:close="onClose" />
				<!-- A step marked `skippable` moves on without validating or
				     saving (PqInstellen "Deze stap overslaan"). -->
				<NcButton v-if="currentStep && currentStep.skippable === true && !isLast"
					variant="tertiary"
					data-testid="cn-wizard-skip"
					:disabled="loading"
					@click="skip">
					{{ skipLabel }}
				</NcButton>
				<NcButton v-if="cancellable" data-testid="cn-wizard-cancel" @click="onClose">
					{{ (currentStep && currentStep.cancelLabel) || cancelLabel }}
				</NcButton>
				<NcButton v-if="!isFirst"
					data-testid="cn-wizard-back"
					:disabled="loading"
					@click="back">
					<template v-if="isBoardLook" #icon>
						<ChevronLeft :size="20" />
					</template>
					{{ backLabel }}
				</NcButton>
				<!-- A step that must act before the wizard goes on (a dataset
				     step's Load) puts its action in Next's place. -->
				<NcButton v-if="nextAction"
					variant="primary"
					data-testid="cn-wizard-next-action"
					:disabled="loading || nextAction.busy === true || nextAction.disabled === true"
					@click="runNextAction">
					<template v-if="nextAction.busy === true" #icon>
						<NcLoadingIcon :size="20" />
					</template>
					{{ nextAction.label }}
				</NcButton>
				<NcButton v-else
					variant="primary"
					data-testid="cn-wizard-next"
					:alignment="isBoardLook && !isLast ? 'center-reverse' : 'center'"
					:disabled="loading || nextDisabled"
					@click="isLast ? submit() : next()">
					<template #icon>
						<NcLoadingIcon v-if="loading" :size="20" />
						<template v-else-if="isBoardLook">
							<ChevronRight v-if="!isLast" :size="20" />
							<component :is="submitIcon || Check" v-else :size="20" />
						</template>
					</template>
					{{ isLast ? (currentStep && currentStep.submitLabel) || submitLabel : nextLabel }}
				</NcButton>
			</template>
		</template>
	</CnDialog>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcLoadingIcon, NcNoteCard } from '@nextcloud/vue'
import Check from 'vue-material-design-icons/Check.vue'
import ChevronLeft from 'vue-material-design-icons/ChevronLeft.vue'
import ChevronRight from 'vue-material-design-icons/ChevronRight.vue'
import CnDialog from '../CnDialog/CnDialog.vue'
import CnStepper from '../CnStepper/CnStepper.vue'
import { dialogBoardMixin } from '../../mixins/dialogBoard.js'

/**
 * CnWizardDialog — Multi-step modal with per-step slots,
 * back/next navigation, optional per-step validation, and a single
 * result phase.
 *
 * Each step is declared in the `steps[]` prop (`{ id, label,
 * optional?, icon? }`) and rendered via a `#step-{id}` named slot
 * with the navigation API exposed through the slot scope. The
 * wizard owns the progress indicator, the back/next chrome, the
 * loading lifecycle, and the result-phase banner — the consumer
 * owns the per-step body + the data collection logic.
 *
 * Per-step validation is opt-in via the `validate` prop:
 *
 * ```js
 * async function validate(stepId, stepData) {
 *   if (stepId === 'audience' && !stepData.cohort) {
 *     return 'Pick a cohort first.'
 *   }
 *   return true
 * }
 * ```
 *
 * Returning `true` (or any truthy non-string) advances; returning a
 * string surfaces it as an error banner above the step body and
 * blocks the navigation.
 *
 * The result phase is entered by the consumer calling
 * `setResult({ success?, message?, error? })` after `@submit` fires.
 *
 * Use [`CnFormDialog`](../CnFormDialog/) for single-step forms.
 * Use [`CnExportWizard`](../CnExportWizard/) for the specific
 * scope+format+delivery export-trigger shape.
 *
 * ```vue
 * <CnWizardDialog
 *   ref="wizard"
 *   dialog-title="Bulk enrol"
 *   :steps="[
 *     { id: 'audience', label: 'Audience' },
 *     { id: 'course',   label: 'Course'   },
 *     { id: 'confirm',  label: 'Confirm'  },
 *   ]"
 *   :validate="validateStep"
 *   @submit="onSubmit"
 *   @close="show = false">
 *   <template #step-audience="{ next, stepData, setStepData }">
 *     <CohortPicker :value="stepData.cohort" @input="v => setStepData({ cohort: v })" />
 *   </template>
 *   <template #step-course="{ next, back, stepData, setStepData }">
 *     <CoursePicker :value="stepData.course" @input="v => setStepData({ course: v })" />
 *   </template>
 *   <template #step-confirm="{ back, submit, stepData }">
 *     <p>Enrol {{ stepData.audience.cohort.size }} learners into {{ stepData.course.course.name }}?</p>
 *   </template>
 * </CnWizardDialog>
 * ```
 */
export default {
	name: 'CnWizardDialog',
	components: { CnDialog, CnStepper, ChevronLeft, ChevronRight, NcButton, NcNoteCard, NcLoadingIcon },

	mixins: [dialogBoardMixin],
	props: {
		/**
		 * Step declarations. Order is significant — the wizard
		 * navigates linearly between adjacent steps unless the
		 * consumer calls `jumpTo()` from a slot scope.
		 *
		 * @type {Array<{ id: string, label: string, optional?: boolean, icon?: string, skippable?: boolean }>}
		 */
		steps: {
			type: Array,
			required: true,
			validator: (v) => Array.isArray(v) && v.length > 0
				&& v.every((s) => s && typeof s.id === 'string' && typeof s.label === 'string'),
		},

		/**
		 * Dialog title shown in the NcDialog header.
		 *
		 * @type {string}
		 */
		dialogTitle: {
			type: String,
			default: () => t('nextcloud-vue', 'Wizard'),
		},

		/**
		 * Step id to start on. Defaults to the first step in `steps[]`.
		 *
		 * @type {string}
		 */
		initialStep: {
			type: String,
			default: '',
		},

		/**
		 * Per-step validator. Async function returning `true` to
		 * advance, a string to surface as an error banner + block
		 * navigation, or `false` to block silently. Called from
		 * `next()` and `submit()`. When omitted, navigation always
		 * proceeds.
		 *
		 * @type {(stepId: string, stepData: object) => Promise<boolean|string>}
		 */
		validate: {
			type: Function,
			default: null,
		},

		/**
		 * Whether the progress indicator allows jumping back to a
		 * completed step via click. Forward jumps are NEVER allowed
		 * via the progress indicator (consumer-side `jumpTo` is
		 * unrestricted).
		 *
		 * @type {boolean}
		 */
		allowJumpBack: {
			type: Boolean,
			default: true,
		},

		/**
		 * Seed values for `stepData` (the cross-step object passed
		 * to every slot scope). Useful for prefilling on edit-style
		 * wizards.
		 *
		 * @type {object}
		 */
		defaults: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * The context in the board look's eyebrow ("<context>, step N of M").
		 * Empty uses the dialog title.
		 */
		eyebrowContext: { type: String, default: '' },
		/**
		 * Board look: head the dialog with the current step's label, the
		 * dialog title moving to the eyebrow's context. The result phase and
		 * the Nextcloud look keep `dialogTitle`.
		 */
		stepHeading: { type: Boolean, default: false },
		/**
		 * The eyebrow sentence, with `{context}`, `{step}` and `{total}`
		 * placeholders, so it can be translated.
		 */
		stepEyebrow: { type: String, default: () => t('nextcloud-vue', '{context}, step {step} of {total}') },
		/**
		 * Icon component on the finishing button of the last step (board look).
		 * Empty draws a check.
		 *
		 * @type {object|Function|null}
		 */
		submitIcon: { type: [Object, Function], default: null },

		/** Cancel-button label (wizard phase). */
		cancelLabel: { type: String, default: () => t('nextcloud-vue', 'Cancel') },
		/** Back-button label. */
		backLabel: { type: String, default: () => t('nextcloud-vue', 'Back') },
		/** Skip-button label, on a step marked `skippable`. */
		skipLabel: { type: String, default: () => t('nextcloud-vue', 'Skip this step') },
		/** Next-button label (intermediate steps). */
		nextLabel: { type: String, default: () => t('nextcloud-vue', 'Next') },
		/** Submit-button label (last step). */
		submitLabel: { type: String, default: () => t('nextcloud-vue', 'Submit') },
		/** Close-button label (result phase). */
		closeLabel: { type: String, default: () => t('nextcloud-vue', 'Close') },
		/** Success banner default text when result.message is empty. */
		successText: { type: String, default: () => t('nextcloud-vue', 'Done.') },
		/**
		 * Whether the dialog can be dismissed (Cancel button, ESC, backdrop
		 * click) before reaching the result phase. `false` hides Cancel and
		 * disables all other close affordances — use for a step that must
		 * be completed, not merely skipped. The result-phase Close button is
		 * unaffected (a completed wizard is always dismissible).
		 *
		 * @type {boolean}
		 */
		cancellable: {
			type: Boolean,
			default: true,
		},

		/**
		 * Disable the Next / Submit button, whatever the step's `validate`
		 * would say. For a host that knows the wizard cannot go on yet, such as
		 * `CnSetupWizard` while a required app is missing.
		 *
		 * @type {boolean}
		 * @spec openspec/specs/cn-setup-wizard/spec.md#requirement-the-wizard-checks-dependencies-before-any-step
		 */
		nextDisabled: {
			type: Boolean,
			default: false,
		},

		/**
		 * A primary action that takes the place of Next (or Submit) on the
		 * current step: `{ label, run, busy?, disabled? }`. Clicking it calls
		 * `run()` instead of moving on; `busy` draws a loading icon and
		 * disables it. `CnSetupWizard` sets it on a dataset step while a
		 * checked dataset is not loaded yet, so the reader loads before going
		 * on. `null` (the default) draws Next as usual.
		 *
		 * @type {{label: string, run: function(): (void|Promise<void>), busy?: boolean, disabled?: boolean}|null}
		 */
		nextAction: {
			type: Object,
			default: null,
		},
	},

	emits: ['close', 'step-change', 'submit'],
	data() {
		const initialIndex = this.resolveInitialIndex()
		return {
			currentIndex: initialIndex,
			stepData: { ...this.defaults },
			loading: false,
			result: null,
			validationError: '',
			/**
			 * Drives NcDialog's `open` prop directly. NcDialog's own `open`
			 * prop defaults to `true` and is NOT self-managing on close — its
			 * internal `showModal` flag resets back to `true` ~300ms after
			 * any close (animation bookkeeping for next time it's reopened
			 * via the prop), so without an explicit `false` here the dialog
			 * reopens itself right after Cancel/ESC/backdrop-click.
			 */
			dialogOpen: true,
		}
	},

	computed: {
		/**
		 * The board look's eyebrow, "<context>, step N of M", updated on every step
		 * change. Empty in the Nextcloud look and in the result phase.
		 *
		 * @return {string} The eyebrow.
		 */
		boardEyebrow() {
			if (!this.isBoardLook || this.result !== null) {
				return ''
			}
			return this.stepEyebrow
				.replace('{context}', this.eyebrowContext || this.eyebrow || this.dialogTitle)
				.replace('{step}', String(this.currentIndex + 1))
				.replace('{total}', String(this.steps.length))
		},

		/**
		 * The dialog's heading: the current step's label with `stepHeading`
		 * in the board look, otherwise `dialogTitle`.
		 *
		 * @return {string} The heading.
		 */
		shownTitle() {
			if (this.stepHeading && this.isBoardLook && this.result === null && this.currentStep && this.currentStep.label) {
				return this.currentStep.label
			}
			return this.dialogTitle
		},

		/** @return {object} The check icon, the default finishing icon. */
		Check() {
			return Check
		},

		/**
		 * The currently-active step object from `steps[]`.
		 *
		 * @return {object} The current step definition.
		 */
		currentStep() {
			return this.steps[this.currentIndex] || this.steps[0]
		},

		/**
		 * Whether the current step is the first one.
		 *
		 * @return {boolean} True when on the first step.
		 */
		isFirst() {
			return this.currentIndex === 0
		},

		/**
		 * Whether the current step is the last one (drives the
		 * Next → Submit label flip).
		 *
		 * @return {boolean} True when on the last step.
		 */
		isLast() {
			return this.currentIndex === this.steps.length - 1
		},
	},

	methods: {
		/**
		 * Resolve the index of `initialStep` (falling back to 0 when
		 * unset / not found).
		 *
		 * @return {number} Step index in the range [0, steps.length).
		 */
		resolveInitialIndex() {
			if (!this.initialStep) {
				return 0
			}
			const idx = this.steps.findIndex((s) => s.id === this.initialStep)
			return idx >= 0 ? idx : 0
		},

		/**
		 * Merge a partial step-data object onto the shared state.
		 * Each slot scope receives this so consumers can write their
		 * step's data without owning a `data()` block in their slot
		 * component.
		 *
		 * @param {object} partial Fields to merge.
		 * @return {void}
		 */
		setStepData(partial) {
			this.stepData = { ...this.stepData, ...partial }
		},

		/**
		 * Run the consumer's `validate` prop (if provided) for the
		 * current step. Returns true on pass; sets `validationError`
		 * and returns false on fail.
		 *
		 * @return {Promise<boolean>} Whether validation passed.
		 */
		async runValidation() {
			this.validationError = ''
			if (typeof this.validate !== 'function') {
				return true
			}
			try {
				const outcome = await this.validate(this.currentStep.id, this.stepData)
				if (outcome === true) {
					return true
				}
				if (typeof outcome === 'string') {
					this.validationError = outcome
					return false
				}
				return Boolean(outcome)
			} catch (e) {
				this.validationError = e && e.message ? e.message : 'Validation failed.'
				return false
			}
		},

		/**
		 * Run the step's `nextAction` in place of Next.
		 *
		 * @return {unknown} What `run()` returns.
		 */
		runNextAction() {
			const action = this.nextAction
			if (!action || typeof action.run !== 'function' || action.busy === true || action.disabled === true || this.loading) {
				return undefined
			}
			return action.run()
		},

		/**
		 * Advance to the next step after validation. Emits
		 * `@step-change` with the new step id.
		 *
		 * @return {Promise<void>}
		 */
		async next() {
			if (this.nextDisabled) {
				return
			}
			if (this.isLast) {
				return this.submit()
			}
			const ok = await this.runValidation()
			if (!ok) {
				return
			}
			this.currentIndex += 1
			/**
			 * @event step-change Emitted on every step navigation
			 *   (next / back / jumpTo / submit).
			 * @type {{ stepId: string, stepIndex: number, direction: 'next'|'back'|'jump' }}
			 */
			this.$emit('step-change', {
				stepId: this.currentStep.id,
				stepIndex: this.currentIndex,
				direction: 'next',
			})
		},

		/**
		 * Move past a `skippable` step without validating it, so nothing
		 * of it is saved.
		 *
		 * @return {void}
		 * @spec openspec/specs/setup-wizard/spec.md#requirement-a-setup-step-can-be-skipped
		 */
		skip() {
			if (this.isLast || this.currentStep?.skippable !== true) {
				return
			}
			this.validationError = ''
			this.currentIndex += 1
			this.$emit('step-change', {
				stepId: this.currentStep.id,
				stepIndex: this.currentIndex,
				direction: 'next',
			})
		},

		/**
		 * Step back to the previous step. No validation runs on
		 * back navigation — consumers can reach back without
		 * losing the current step's draft.
		 *
		 * @return {void}
		 */
		back() {
			if (this.isFirst) {
				return
			}
			this.validationError = ''
			this.currentIndex -= 1
			this.$emit('step-change', {
				stepId: this.currentStep.id,
				stepIndex: this.currentIndex,
				direction: 'back',
			})
		},

		/**
		 * Jump to an arbitrary step by id. Validation is skipped
		 * (the consumer is responsible for re-running it before
		 * `submit()` if it matters).
		 *
		 * @param {string} stepId Target step id.
		 * @return {void}
		 */
		jumpTo(stepId) {
			const idx = this.steps.findIndex((s) => s.id === stepId)
			if (idx < 0) {
				return
			}
			this.validationError = ''
			this.currentIndex = idx
			this.$emit('step-change', {
				stepId: this.currentStep.id,
				stepIndex: this.currentIndex,
				direction: 'jump',
			})
		},

		/**
		 * Submit the wizard. Runs the current step's validation;
		 * on pass flips `loading` on and emits `@submit` with the
		 * accumulated `stepData`. The parent is responsible for
		 * calling `setResult()` to flip into the result phase.
		 *
		 * @return {Promise<void>}
		 */
		async submit() {
			if (this.nextDisabled) {
				return
			}
			const ok = await this.runValidation()
			if (!ok) {
				return
			}
			this.loading = true
			/**
			 * @event submit Emitted when the user reaches the final
			 *   step and clicks Submit (or `submit()` is called
			 *   programmatically from a slot scope). Payload is the
			 *   accumulated `stepData`.
			 * @type {object}
			 */
			this.$emit('submit', { ...this.stepData })
		},

		/**
		 * Public method called by the parent to switch the wizard
		 * into the result phase.
		 *
		 * @param {object} result `{ success?, message?, error? }`.
		 * @return {void}
		 */
		setResult(result) {
			this.result = result || { success: true }
			this.loading = false
		},

		/**
		 * Public method for a NON-terminal submit failure: stops the
		 * loading spinner and surfaces `message` as the error banner above
		 * the (still-editable) current step, WITHOUT entering the result
		 * phase — so the user can correct the input and resubmit. Use this
		 * instead of `setResult({ error })` when the failure is recoverable
		 * (e.g. a taken slug, a validation conflict).
		 *
		 * @param {string} message The error to show above the step body.
		 * @return {void}
		 */
		setError(message) {
			this.loading = false
			this.validationError = message || ''
		},

		/**
		 * Close-button handler. Resets local state so the next open
		 * starts fresh and emits `@close`.
		 *
		 * @return {void}
		 */
		onClose() {
			this.result = null
			this.loading = false
			this.validationError = ''
			this.currentIndex = this.resolveInitialIndex()
			this.stepData = { ...this.defaults }
			this.dialogOpen = false
			/**
			 * @event close Emitted when the dialog should close.
			 */
			this.$emit('close')
		},
	},
}
</script>

<style scoped>
.cn-wizard-dialog__result {
	display: flex;
	flex-direction: column;
	gap: 12px;
}
</style>
