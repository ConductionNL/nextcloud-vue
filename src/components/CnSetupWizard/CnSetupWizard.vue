<!-- SPDX-License-Identifier: EUPL-1.2 -->
<!-- SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl> -->
<template>
	<CnWizardDialog
		ref="wizard"
		:steps="wizardSteps"
		:dialogTitle="resolvedDialogTitle"
		stepHeading
		:submitLabel="submitLabel"
		:cancelLabel="cancelLabel"
		:nextLabel="nextLabel"
		:backLabel="backLabel"
		:successText="successText"
		:validate="validateStep"
		:cancellable="cancellable"
		:initialStep="dependencyBlocked ? '' : initialStepId"
		:nextDisabled="dependencyBlocked"
		:nextAction="datasetNextAction"
		@stepChange="onStepChange"
		@submit="onSubmit"
		@close="onClose">
		<!-- This `<template v-for>` defines dynamic SLOTS, not a rendered list.
		     `@vue/compiler-sfc` DISCARDS a `:key` on a slot-defining
		     `<template>` (verified against the generated `createSlots` call)
		     and honours it only on the child, so the rule's advice is inverted
		     here — moving the key up would throw it away. -->
		<!-- A required app is missing: this is the only step, and Next stays
		     disabled until the app is there. -->
		<template v-if="dependencyBlocked" #[dependencyStepSlot]>
			<div class="cn-setup-step" data-step-type="dependencies" data-testid="cn-setup-dependencies">
				<NcNoteCard type="warning">
					{{ dependencyBlockedText }}
				</NcNoteCard>
				<CnLeafDependencySettings
					:appId="appId"
					:dependencies="dependencyEntries"
					:isAdmin="isAdmin"
					:sectionName="dependencySectionName"
					sectionDescription=""
					@installed="onDependencyInstalled" />
			</div>
		</template>
		<!-- eslint-disable vue/no-v-for-template-key-on-child -->
		<template v-for="step in setupSteps" #[stepSlot(step)]="scope">
			<div :key="step.id" class="cn-setup-step" :data-step-type="step.type">
				<!-- Optional apps that are missing never block, but the admin
				     reads about them once, on the first step. -->
				<NcNoteCard
					v-if="step.id === firstStepId && missingOptional.length > 0"
					type="info"
					data-testid="cn-setup-optional-dependencies">
					{{ optionalMissingText }}
				</NcNoteCard>
				<!-- @slot step-{id} Override a step's body (for `component` steps or
				     any bespoke step). Scope: the CnWizardDialog step scope plus
				     `{ step, runAction, saveConfig }`. -->
				<slot
					v-if="hasCustomSlot(step.id)"
					:name="stepSlot(step)"
					v-bind="scope"
					:step="step"
					:runAction="() => runAction(step)"
					:saveConfig="(patch) => saveConfig(patch)" />

				<!-- info -->
				<template v-else-if="step.type === 'info'">
					<!-- No heading: the step bar already names the step (#3444 in Launchpad). -->
					<NcNoteCard type="info">
						{{ stepBody(step) }}
					</NcNoteCard>
				</template>

				<!-- choice -->
				<template v-else-if="step.type === 'choice'">
					<!-- The board sets the intro as a plain paragraph above the
					     cards (DqInstellen); the Nextcloud look keeps the note. -->
					<p v-if="step.body && isBoard" class="cn-setup-step__intro" data-testid="cn-setup-step-intro">
						{{ stepBody(step) }}
					</p>
					<NcNoteCard v-else-if="step.body" type="info">
						{{ stepBody(step) }}
					</NcNoteCard>
					<!-- In the board look the step's title is the dialog's heading,
					     so the cards' legend is kept for assistive tech only. -->
					<CnChoiceCards
						v-if="isCardChoice(step)"
						:class="{ 'cn-setup-step__choices--titled': isBoard }"
						:layout="step.display === 'rows' ? 'rows' : 'cards'"
						:label="stepTitle(step)"
						:options="optionsFor(step)"
						:multiple="isMultiChoice(step)"
						:disabled="isChoiceDisabled(step)"
						:loading="isOptionsLoading(step)"
						:modelValue="cardModel(step)"
						:descriptionLines="0"
						@update:modelValue="(v) => onChoice(step, v)">
						<!-- `loadAction`: the checked datasets load together from the
						     footer's Load button; each card shows its own progress
						     and result. -->
						<template v-if="step.loadAction" #option-actions="{ option }">
							<template v-if="isLoadableOption(step, option)">
								<p
									v-if="isDatasetLoading(step, option)"
									role="status"
									class="cn-setup-load-result cn-setup-load-result--running"
									data-testid="cn-setup-load-running">
									<NcLoadingIcon :size="16" />
									<span>{{ runningLabel }}</span>
								</p>
								<p
									v-else-if="datasetResultFor(step, option)"
									role="status"
									class="cn-setup-load-result"
									:class="datasetResultFor(step, option).success ? 'cn-setup-load-result--success' : 'cn-setup-load-result--error'"
									data-testid="cn-setup-load-result">
									{{ datasetResultFor(step, option).message }}
								</p>
							</template>
						</template>
					</CnChoiceCards>
					<NcSelect
						v-else
						:inputLabel="stepTitle(step)"
						:options="optionsFor(step)"
						:multiple="step.multiple === true"
						:disabled="isChoiceDisabled(step)"
						label="label"
						:modelValue="choiceModel[step.id]"
						@update:modelValue="(v) => onChoice(step, v)" />
					<NcNoteCard v-if="isChoiceDisabled(step)" type="warning">
						{{ dependsOnHint(step) }}
					</NcNoteCard>
					<!-- `noteStyle: "card"` sets the note as an info card (DqInstellen). -->
					<NcNoteCard
						v-if="stepNote(step) && step.noteStyle === 'card'"
						type="info"
						class="cn-setup-step__note-card"
						data-testid="cn-setup-step-note">
						{{ stepNote(step) }}
					</NcNoteCard>
					<p v-else-if="stepNote(step)" class="cn-setup-step__note" data-testid="cn-setup-step-note">
						{{ stepNote(step) }}
					</p>
				</template>

				<!-- config-fields -->
				<template v-else-if="step.type === 'config-fields'">
					<!-- The step's intro, drawn like choice and run-action steps:
					     a plain paragraph in the board look (PqInstellen). -->
					<p v-if="step.body && isBoard" class="cn-setup-step__intro" data-testid="cn-setup-step-intro">
						{{ stepBody(step) }}
					</p>
					<NcNoteCard v-else-if="step.body" type="info" data-testid="cn-setup-step-intro">
						{{ stepBody(step) }}
					</NcNoteCard>
					<div
						v-for="field in fieldsFor(step)"
						:key="field.key"
						class="cn-setup-field">
						<!-- A repeatable group (`repeatable: true` on an array of
						     objects): one row of sub-fields per entry, posted as one list. -->
						<fieldset v-if="field.repeatable"
							class="cn-setup-repeat"
							data-testid="cn-setup-repeat">
							<legend class="cn-setup-repeat__legend">
								{{ fieldLabel(step, field) }}
							</legend>
							<div v-for="(row, rowIndex) in repeatRows(field)"
								:key="rowIndex"
								class="cn-setup-repeat__row"
								data-testid="cn-setup-repeat-row">
								<NcTextField
									v-for="sub in field.repeatable.fields"
									:key="sub.key"
									:label="sub.label"
									:type="sub.widget === 'number' ? 'number' : 'text'"
									:modelValue="row[sub.key] != null ? String(row[sub.key]) : ''"
									@update:modelValue="(v) => onRepeatInput(field, rowIndex, sub, v)" />
								<NcButton variant="tertiary"
									:aria-label="t('nextcloud-vue', 'Remove row {number}', { number: rowIndex + 1 })"
									data-testid="cn-setup-repeat-remove"
									@click="removeRepeatRow(field, rowIndex)">
									{{ t('nextcloud-vue', 'Remove') }}
								</NcButton>
							</div>
							<NcButton variant="secondary"
								data-testid="cn-setup-repeat-add"
								@click="addRepeatRow(field)">
								{{ field.repeatable.addLabel || t('nextcloud-vue', 'Add row') }}
							</NcButton>
						</fieldset>
						<NcCheckboxRadioSwitch
							v-else-if="field.widget === 'checkbox'"
							:modelValue="!!configModel[field.key]"
							@update:modelValue="(v) => configModel[field.key] = v">
							{{ field.label }}
						</NcCheckboxRadioSwitch>
						<NcSelect
							v-else-if="field.widget === 'select'"
							:inputLabel="fieldLabel(step, field)"
							:options="field.enum || []"
							:modelValue="configModel[field.key]"
							@update:modelValue="(v) => configModel[field.key] = v" />
						<NcTextField
							v-else
							:label="fieldLabel(step, field)"
							:type="field.widget === 'number' ? 'number' : 'text'"
							:modelValue="configModel[field.key] != null ? String(configModel[field.key]) : ''"
							@update:modelValue="(v) => configModel[field.key] = v" />
					</div>
					<p v-if="stepNote(step)" class="cn-setup-step__note" data-testid="cn-setup-step-note">
						{{ stepNote(step) }}
					</p>
				</template>

				<!-- example-sets -->
				<template v-else-if="step.type === 'example-sets'">
					<NcNoteCard v-if="step.body" type="info">
						{{ stepBody(step) }}
					</NcNoteCard>
					<CnExampleSetStep
						:appId="appId"
						:step="step"
						@loaded="(payload) => onExampleSetsLoaded(step, payload)" />
				</template>

				<!-- run-action -->
				<template v-else-if="step.type === 'run-action'">
					<NcNoteCard v-if="step.body" type="info">
						{{ stepBody(step) }}
					</NcNoteCard>
					<!-- The action starts automatically on entering this step
					     (see `maybeAutoRunStep`), so the default state is the
					     spinner, not an idle button. -->
					<div v-if="running[step.id]" class="cn-setup-step__running">
						<NcLoadingIcon :size="20" />
						<span>{{ runningLabel }}</span>
					</div>
					<template v-else>
						<NcNoteCard
							v-if="actionResult[step.id]"
							:type="actionResult[step.id].success ? 'success' : 'error'">
							{{ actionResult[step.id].message }}
						</NcNoteCard>
						<div class="cn-setup-step__nav">
							<NcButton :variant="actionResult[step.id] ? 'secondary' : 'primary'" @click="runAction(step)">
								{{ actionResult[step.id] ? rerunLabel : runLabel }}
							</NcButton>
							<NcButton v-if="step.declineAction"
								variant="tertiary"
								data-testid="cn-setup-step-decline"
								@click="runAction(step, step.declineAction)">
								{{ declineText(step) }}
							</NcButton>
						</div>
					</template>
				</template>

				<!-- summary -->
				<template v-else-if="step.type === 'summary'">
					<p v-if="step.body && isBoard" class="cn-setup-step__intro" data-testid="cn-setup-step-intro">
						{{ stepBody(step) }}
					</p>
					<NcNoteCard v-else-if="step.body" type="info">
						{{ stepBody(step) }}
					</NcNoteCard>
					<ul v-if="readinessRows(step).length > 0"
						class="cn-setup-readiness"
						:aria-label="readinessLabel"
						data-testid="cn-setup-readiness">
						<li v-for="row in readinessRows(step)"
							:key="row.id"
							class="cn-setup-readiness__row"
							data-testid="cn-setup-readiness-row">
							<span class="cn-setup-readiness__mark"
								:class="{ 'cn-setup-readiness__mark--done': row.done }"
								aria-hidden="true">
								<Check v-if="row.done" :size="14" />
							</span>
							<span class="cn-setup-readiness__text">
								<strong class="cn-setup-readiness__title">{{ row.title }}</strong>
								<span v-if="row.detail" class="cn-setup-readiness__detail">{{ row.detail }}</span>
							</span>
							<a v-if="row.link" class="cn-setup-readiness__link" :href="row.link.href">{{ row.link.label }}</a>
							<NcButton v-else-if="step.summaryEditable === true && recapEditable(row.id)"
								variant="tertiary"
								class="cn-setup-readiness__link"
								:aria-label="t('nextcloud-vue', 'Change {step}', { step: row.title })"
								data-testid="cn-setup-summary-change"
								@click="openStep(row.id)">
								{{ t('nextcloud-vue', 'Change') }}
							</NcButton>
						</li>
					</ul>
					<ul v-else class="cn-setup-summary">
						<li
							v-for="item in summaryItems"
							:key="item.id"
							class="cn-setup-summary__item"
							:class="{ 'cn-setup-summary__item--done': item.done, 'cn-setup-summary__item--not-run': item.notRun }">
							<span class="cn-setup-summary__mark">{{ item.done ? '✓' : '○' }}</span>
							<span class="cn-setup-summary__label">{{ item.title }}</span>
							<span v-if="item.value" class="cn-setup-summary__value">{{ item.value }}</span>
							<span v-if="item.hint" class="cn-setup-summary__hint" data-testid="cn-setup-summary-hint">{{ item.hint }}</span>
							<NcButton v-if="step.summaryEditable === true && item.editable"
								variant="tertiary"
								class="cn-setup-summary__change"
								:aria-label="t('nextcloud-vue', 'Change {step}', { step: item.title })"
								data-testid="cn-setup-summary-change"
								@click="openStep(item.id)">
								{{ t('nextcloud-vue', 'Change') }}
							</NcButton>
						</li>
					</ul>
					<p v-if="healthLine(step)"
						class="cn-setup-health"
						:class="healthLine(step).ok ? 'cn-setup-health--ok' : 'cn-setup-health--problem'"
						role="status"
						data-testid="cn-setup-health">
						<span class="cn-setup-health__mark" aria-hidden="true">{{ healthLine(step).ok ? '✓' : '!' }}</span>
						<span class="cn-setup-health__text">{{ healthLine(step).text }}</span>
					</p>
					<NcNoteCard v-if="stepNote(step)"
						type="info"
						class="cn-setup-step__note-card"
						data-testid="cn-setup-step-note">
						{{ stepNote(step) }}
					</NcNoteCard>
				</template>
			</div>
		</template>
		<!-- eslint-enable vue/no-v-for-template-key-on-child -->
		<template v-if="$slots['actions-start']" #actions-start="footer">
			<!-- @slot Extra footer actions before the wizard's own buttons, passed through to CnWizardDialog. -->
			<!-- @binding {object} footer The footer state: { currentStep, stepIndex, totalSteps, isFirst, isLast, loading, close }. -->
			<slot name="actions-start" v-bind="footer" />
		</template>
	</CnWizardDialog>
</template>

<script>
import { getCurrentUser } from '@nextcloud/auth'
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcCheckboxRadioSwitch, NcLoadingIcon, NcNoteCard, NcSelect, NcTextField } from '@nextcloud/vue'
import Check from 'vue-material-design-icons/Check.vue'
import CnChoiceCards from '../CnChoiceCards/CnChoiceCards.vue'
import CnLeafDependencySettings from '../CnLeafDependencySettings/CnLeafDependencySettings.vue'
import CnWizardDialog from '../CnWizardDialog/CnWizardDialog.vue'
import CnExampleSetStep from './CnExampleSetStep.vue'
import { checkDependencies, isDependencyResolved, missingRequiredApps, readServerAppStatuses } from '../../composables/useDependencyCheck.js'
import { useLook } from '../../composables/useLook.js'
import { useSetupStatus } from '../../composables/useSetupStatus.js'
import { fieldsFromSchema } from '../../utils/schema.js'
import { translateUnescaped } from '../../utils/translateUnescaped.js'

/** Id of the synthetic step shown while a required app is missing. */
const DEPENDENCY_STEP_ID = 'cn-setup-dependencies'

/** The dataset value that means "seed nothing"; it never gets a Load button. */
const NONE_DATASET = 'none'

/**
 * CnSetupWizard — abstract, manifest-driven first-time setup wizard (ADR-042).
 *
 * Wraps {@link CnWizardDialog} and renders a `manifest.setup.steps[]` array by
 * each step's `type`: `info` (note), `config-fields` (fields from a JSON Schema
 * via `fieldsFromSchema`, the same field shapes the admin pages use), `choice`
 * (`NcSelect` persisting to an app-config key), `run-action` (POST a privileged
 * server action), `summary` (recap), and `component` (a parent-provided
 * `#step-<id>` slot). It NEVER writes OpenRegister objects from the browser —
 * all persistence goes through the per-app setup contract
 * (`POST /apps/{appId}/api/setup/config` and `/api/setup/action/{actionId}`).
 *
 * Mount it gated by `CnAppRoot`'s setup phase, or open it on demand from
 * `CnAdminSettingsShell`.
 *
 * ```vue
 * <CnSetupWizard
 *   :app-id="'procest'"
 *   :steps="manifest.setup.steps"
 *   @complete="onSetupComplete"
 *   @close="showWizard = false" />
 * ```
 */
export default {
	name: 'CnSetupWizard',

	components: {
		CnExampleSetStep,
		Check,
		CnWizardDialog,
		CnChoiceCards,
		CnLeafDependencySettings,
		NcButton,
		NcNoteCard,
		NcSelect,
		NcTextField,
		NcCheckboxRadioSwitch,
		NcLoadingIcon,
	},

	inject: {
		/**
		 * Consumer translation function, provided by CnAppRoot as
		 * `cnTranslate: this.translate` (bound to the host app's id). Step field
		 * labels come from schema property titles, authored in English as the
		 * canonical source; the visible label is resolved through this function
		 * so it follows the user's language. Defaults to identity when used
		 * standalone (no CnAppRoot ancestor).
		 */
		cnTranslate: { default: () => (key) => key },
		/**
		 * The app manifest, provided by CnAppRoot. Read only for its
		 * `dependencies` when the `dependencies` prop is empty.
		 */
		cnManifest: { default: null },
	},

	props: {
		/** The Nextcloud app id; used to build the `/apps/{appId}/api/setup/*` URLs. */
		appId: {
			type: String,
			required: true,
		},

		/** The `manifest.setup.steps` array to render. */
		steps: {
			type: Array,
			default: () => [],
		},

		/** Dialog title. Overridden by `appName` when that prop is set. */
		dialogTitle: {
			type: String,
			default: () => t('nextcloud-vue', 'Set up this app'),
		},

		/**
		 * The app's human-readable display name. When set, the dialog title
		 * becomes "Set up {appName}" instead of the generic `dialogTitle`
		 * default — pass the same display name CnAppRoot already resolves
		 * (`appDisplayName || manifest.name || appId`).
		 */
		appName: {
			type: String,
			default: '',
		},

		/** Final-step submit button label. */
		submitLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Finish'),
		},

		/** Cancel button label. */
		cancelLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Cancel'),
		},

		/** Next button label. */
		nextLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Next'),
		},

		/** Back button label. */
		backLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Back'),
		},

		/** Run-action button label (shown before the first automatic run). */
		runLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Run'),
		},

		/** Run-action button label offered after a run already finished. */
		rerunLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Run again'),
		},

		/** Label shown next to the spinner while a run-action step is running. */
		runningLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Loading…'),
		},

		/** Result-phase success text. */
		successText: {
			type: String,
			default: () => t('nextcloud-vue', 'Setup complete.'),
		},

		/**
		 * Whether the wizard can be dismissed before finishing (Cancel
		 * button, ESC, backdrop click). Pass `false` when a REQUIRED step
		 * is unmet and the host is gating its shell behind this wizard
		 * (ADR-042) — an offered-but-non-functional Cancel would be
		 * misleading. Optional-only setup stays cancellable (default).
		 *
		 * @type {boolean}
		 */
		cancellable: {
			type: Boolean,
			default: true,
		},

		/**
		 * Ids of steps the SERVER already reports as done (e.g.
		 * `useSetupStatus(...).steps` filtered to `done === true`), passed by
		 * the host so a freshly (re)mounted wizard doesn't re-ask something
		 * already persisted in an earlier session — this component's own
		 * `localDone`/`choiceModel` only track the CURRENT session and reset
		 * blank on every mount. Drives both the initial step (`initialStepId`)
		 * and the summary page's done markers.
		 *
		 * @type {Array<string>}
		 */
		completedStepIds: {
			type: Array,
			default: () => [],
		},

		/**
		 * The id of a step to open on, for a link that asks for one step
		 * (`?setup=<stepId>`, e.g. "Connect a catalogue" opening at `store`).
		 * Wins over resuming; ignored when no step has that id.
		 *
		 * @type {string}
		 * @spec openspec/specs/setup-wizard/spec.md#requirement-the-address-can-open-the-setup-wizard-at-a-step
		 */
		startStep: {
			type: String,
			default: '',
		},

		/**
		 * The app's dependencies, in the manifest's own shape (app-id strings
		 * or `{ id, name?, required? }`). Falls back to the injected manifest's
		 * `dependencies`. A missing REQUIRED one replaces every step with the
		 * dependency list and disables Next; a missing optional one is listed
		 * on the first step and does not block.
		 *
		 * @type {Array<string|object>}
		 * @spec openspec/specs/cn-setup-wizard/spec.md#requirement-the-wizard-checks-dependencies-before-any-step
		 */
		dependencies: {
			type: Array,
			default: () => [],
		},

		/** Label of the footer's primary Load on a dataset step (`loadAction`); it loads every checked dataset. */
		loadLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Load'),
		},

		/**
		 * Deprecated: the per-card Load button it labelled is gone; the footer
		 * Load loads the checked datasets. Kept so callers that pass it do not break.
		 */
		reloadLabel: { // eslint-disable-line vue/no-unused-properties -- deprecated, kept for backwards compatibility.
			type: String,
			default: () => t('nextcloud-vue', 'Load again'),
		},
	},

	emits: ['complete', 'close', 'step-change', 'action-result'],

	/**
	 * Live option lists come from the app's own setup status document, so a
	 * step that offers a choice of things the SERVER ships never has to
	 * restate them in the manifest. `useSetupStatus` caches per app id, so the
	 * host's own status fetch (CnAppRoot's setup gate) is the one that runs —
	 * this reads the same refs rather than asking again.
	 *
	 * Only called when a step actually declares `optionsSource`, `visibleWhen`
	 * or `healthCheck`: a wizard with none must not start making requests it
	 * never made before.
	 *
	 * @param {object} props The component props.
	 * @return {object} `setupStatus` / `setupStatusLoading` for the option resolver.
	 */
	setup(props) {
		const { isBoard } = useLook()
		const wantsSource = (props.steps || []).some((s) => s && (s.optionsSource || s.visibleWhen || s.healthCheck === true))
		if (!wantsSource) {
			return { isBoard }
		}
		const { status, loading } = useSetupStatus(props.appId, { setup: { steps: props.steps } })
		return { isBoard, setupStatus: status, setupStatusLoading: loading }
	},

	data() {
		return {
			choiceModel: {},
			choiceValues: {},
			configModel: {},
			running: {},
			actionResult: {},
			localDone: {},
			userTouched: {},
			// Steps the reader moved past with Next, by id.
			passedSteps: {},
			// Per-card load state for `loadAction` steps, keyed by `loadKey()`.
			datasetRunning: {},
			datasetResult: {},
			// A dataset step whose checked sets are loading from the footer, by id.
			datasetBatch: {},
			// The step the wizard shows, for the footer's dataset Load.
			currentStepId: '',
		}
	},

	computed: {
		/**
		 * The footer action of a dataset step: while a checked dataset is not
		 * loaded, a primary Load takes Next's place, so the reader cannot go on
		 * without the data they picked. With "none", or once every checked set
		 * loaded, the footer shows Next again.
		 *
		 * @return {{label: string, run: function(): Promise<void>, busy: boolean}|null}
		 * @spec openspec/specs/cn-setup-wizard/spec.md#requirement-a-dataset-card-loads-itself
		 */
		datasetNextAction() {
			const step = this.setupSteps.find((s) => s.id === this.currentStepId)
			if (!this.isDatasetStep(step)) {
				return null
			}
			const busy = this.datasetBatch[step.id] === true
			if (!busy && this.pendingDatasets(step).length === 0) {
				return null
			}
			return {
				label: busy ? this.runningLabel : this.loadLabel,
				busy,
				run: () => this.loadSelectedDatasets(step),
			}
		},

		/**
		 * The title actually rendered by CnWizardDialog: "Set up {appName}"
		 * when a display name was passed (the name through the host's
		 * translate), otherwise whatever `dialogTitle` resolves to (a caller
		 * override, or its own generic default). In the board look it is the
		 * eyebrow's context and the current step's title is the heading.
		 *
		 * @return {string}
		 */
		resolvedDialogTitle() {
			return this.appName
				? t('nextcloud-vue', 'Set up {app}', { app: this.cnTranslate(this.appName) })
				: this.dialogTitle
		},

		/**
		 * Every well-formed step, before `requires` is applied.
		 *
		 * @return {Array<object>}
		 */
		declaredSteps() {
			return (this.steps || []).filter((s) => s && s.id && s.type)
		},

		/**
		 * Steps that declare `requires` on an app that is not installed and
		 * enabled. They are not offered; the summary names them as skipped.
		 *
		 * @return {Array<{ step: object, missing: Array<string> }>}
		 * @spec openspec/specs/cn-setup-wizard/spec.md#requirement-the-wizard-checks-dependencies-before-any-step
		 * @spec openspec/specs/cn-setup-wizard/spec.md#requirement-a-step-whose-required-apps-are-absent-is-not-applicable
		 */
		skippedSteps() {
			return this.declaredSteps
				.filter((s) => Array.isArray(s.requires) && s.requires.length > 0)
				.map((step) => {
					const known = Object.fromEntries(this.dependencyRows.map((d) => [d.id, d]))
					const missing = missingRequiredApps(step.requires, this.serverAppStatuses)
						.map((row) => (known[row.id] || row).name || row.id)
					return { step, missing }
				})
				.filter((entry) => entry.missing.length > 0)
		},

		setupSteps() {
			const skipped = new Set(this.skippedSteps.map((entry) => entry.step.id))
			return this.declaredSteps.filter((s) => !skipped.has(s.id) && this.stepConditionHolds(s))
		},

		/**
		 * Id of the first offered step: where the optional-apps note shows.
		 *
		 * @return {string}
		 */
		firstStepId() {
			return this.setupSteps.length > 0 ? this.setupSteps[0].id : ''
		},

		/**
		 * The dependency declarations to check: the prop, else the manifest's.
		 *
		 * @return {Array<string|object>}
		 */
		dependencyEntries() {
			if (Array.isArray(this.dependencies) && this.dependencies.length > 0) {
				return this.dependencies
			}
			const fromManifest = this.cnManifest && this.cnManifest.dependencies
			return Array.isArray(fromManifest) ? fromManifest : []
		},

		/**
		 * The `dependency_statuses` initial state an app may inject from PHP.
		 * Same source CnAppRoot reads; `{}` when the app injects none.
		 *
		 * @return {object}
		 */
		serverAppStatuses() {
			return readServerAppStatuses(this.appId)
		},

		/**
		 * The declared dependencies with their live status.
		 *
		 * @return {Array<object>}
		 */
		dependencyRows() {
			return checkDependencies(this.dependencyEntries, this.serverAppStatuses)
		},

		/** @return {Array<object>} Required dependencies that are missing or disabled. */
		missingRequired() {
			return this.dependencyRows.filter((d) => d.required && !isDependencyResolved(d))
		},

		/** @return {Array<object>} Optional dependencies that are missing or disabled. */
		missingOptional() {
			return this.dependencyRows.filter((d) => !d.required && !isDependencyResolved(d))
		},

		/**
		 * Whether a required app is missing, so the wizard shows the
		 * dependency list instead of its steps and refuses to continue.
		 *
		 * @return {boolean}
		 * @spec openspec/specs/cn-setup-wizard/spec.md#requirement-the-wizard-checks-dependencies-before-any-step
		 */
		dependencyBlocked() {
			return this.missingRequired.length > 0
		},

		dependencyStepSlot() {
			return 'step-' + DEPENDENCY_STEP_ID
		},

		dependencySectionName() {
			return t('nextcloud-vue', 'Apps this app needs')
		},

		dependencyBlockedText() {
			return t('nextcloud-vue', 'Setup can start once these apps are installed and enabled: {apps}.', {
				apps: this.missingRequired.map((d) => d.name).join(', '),
			})
		},

		optionalMissingText() {
			return t('nextcloud-vue', 'Optional, not installed: {apps}. You can add them later.', {
				apps: this.missingOptional.map((d) => d.name).join(', '),
			})
		},

		/**
		 * Whether the current user is a Nextcloud admin; only admins get the
		 * install and enable buttons.
		 *
		 * @return {boolean}
		 */
		isAdmin() {
			try {
				const user = getCurrentUser()
				return !!(user && user.isAdmin)
			} catch {
				return false
			}
		},

		/** @spec openspec/specs/setup-summary-readiness-rows/spec.md#requirement-the-closing-step-lists-what-is-ready-and-where-to-change-it */
		wizardSteps() {
			if (this.dependencyBlocked) {
				return [{
					id: DEPENDENCY_STEP_ID,
					label: t('nextcloud-vue', 'Required apps'),
					optional: false,
				}]
			}
			return this.setupSteps.map((s) => ({
				id: s.id,
				label: this.stepTitle(s),
				optional: s.required !== true,
				skippable: s.skippable === true,
				cancelLabel: s.cancelLabel ? this.cnTranslate(s.cancelLabel) : undefined,
				submitLabel: s.submitLabel ? this.cnTranslate(s.submitLabel) : undefined,
			}))
		},

		/**
		 * The accessible name of the readiness list.
		 *
		 * @return {string} The label.
		 * @spec openspec/specs/setup-summary-readiness-rows/spec.md#requirement-the-closing-step-lists-what-is-ready-and-where-to-change-it
		 */
		readinessLabel() {
			return t('nextcloud-vue', 'Readiness')
		},

		/**
		 * Recap rows for the `summary` step — one per non-summary step, with
		 * the value the user selected (choice label / config field values) and
		 * a done marker (info steps always done; choice steps done when picked;
		 * run-action steps done when the action succeeded).
		 *
		 * An on-demand step (`onDemand: true`) is the exception: it is done
		 * only when its action succeeded in THIS session. Apps report such a
		 * step as `done` on purpose so it never auto-runs (learniq's "Remove
		 * the example data"), and reading that flag here ticked a removal
		 * nobody ran. When it did not run it gets `notRun: true` and the value
		 * "Not run" instead.
		 *
		 * @return {Array<{ id: string, title: string, value: string, done: boolean, notRun: boolean }>}
		 */
		summaryItems() {
			const skipped = this.skippedSteps
				.filter((entry) => entry.step.type !== 'summary' && entry.step.type !== 'info')
				.map((entry) => ({
					id: entry.step.id,
					title: this.stepTitle(entry.step),
					value: t('nextcloud-vue', 'Skipped, needs {apps}', { apps: entry.missing.join(', ') }),
					hint: '',
					editable: false,
					done: false,
					notRun: true,
				}))
			return this.setupSteps
				.filter((s) => s.type !== 'summary')
				.map((step) => {
					let value = ''
					if (step.type === 'choice') {
						const raw = this.choiceModel[step.id]
						if (Array.isArray(raw)) {
							value = raw.map((o) => this.choiceLabel(step, o)).join(', ')
						} else if (raw !== null && raw !== undefined && raw !== '') {
							value = this.choiceLabel(step, raw)
						}
					} else if (step.type === 'config-fields') {
						// Only the fields the reader filled in: a row of empty
						// "Name: , KvK: ," reads as broken, not as "not set".
						value = this.fieldsFor(step)
							.map((f) => ({ f, v: f.repeatable ? this.repeatSummary(f) : this.configModel[f.key] }))
							.filter(({ v }) => v !== null && v !== undefined && String(v).trim() !== '')
							.map(({ f, v }) => `${f.label}: ${v}`)
							.join(', ') || t('nextcloud-vue', 'Not set')
					}
					const hint = step.summaryHint ? this.cnTranslate(step.summaryHint) : ''
					const editable = step.type !== 'info'
					if (this.isOnDemand(step)) {
						const ran = this.ranThisSession(step.id)
						return {
							id: step.id,
							title: this.stepTitle(step),
							value: ran ? '' : t('nextcloud-vue', 'Not run'),
							hint,
							editable,
							done: ran,
							notRun: !ran,
						}
					}
					let done
					if (step.type === 'info') {
						done = true
					} else if (step.type === 'choice') {
						// A choice step the reader passed with Next is done, as the step
						// bar already shows it, even with nothing picked (#2805).
						done = this.hasChoice(step) || this.isServerDone(step.id) || this.passedSteps[step.id] === true
						if (value === '' && this.passedSteps[step.id] === true) {
							value = t('nextcloud-vue', 'Not set')
						}
					} else {
						done = this.isStepDone(step.id)
					}
					return { id: step.id, title: this.stepTitle(step), value, hint, editable, done, notRun: false }
				})
				.concat(skipped)
		},

		/**
		 * Id of the step the wizard should open on when RESUMING: the first
		 * non-`info`/`summary` step not already done, per the CURRENT session's
		 * local state OR the server-reported `completedStepIds` (a prior
		 * session). Falls back to `''` (CnWizardDialog's own first-step default)
		 * on a fresh setup and when every actionable step is already done.
		 *
		 * @return {string}
		 */
		initialStepId() {
			// A link that names a step opens on it.
			if (this.startStep && this.setupSteps.some((s) => s && s.id === this.startStep)) {
				return this.startStep
			}
			// Fresh setup — nothing done anywhere yet, so there is nothing to
			// resume past. Start at step one so a leading `info`/welcome step is
			// actually seen; resuming is only for returning sessions.
			if (this.completedStepIds.length === 0) {
				return ''
			}
			// An on-demand step is never outstanding work, so it is never the
			// step to resume on.
			const actionable = this.setupSteps.filter((s) => s.type !== 'info' && s.type !== 'summary' && !this.isOnDemand(s))
			const firstUnmetIndex = actionable.findIndex((s) => {
				if (s.type === 'choice') {
					return !(this.hasChoice(s) || this.isServerDone(s.id))
				}
				return !this.isStepDone(s.id)
			})
			// Done is not the same as seen: an app that pre-satisfies a step at
			// install time (buildiq seeds templates from a repair step) reports it
			// done before anyone opens the wizard. Only finished work BEFORE the
			// outstanding step means there is something to resume past.
			if (firstUnmetIndex <= 0) {
				return ''
			}
			return actionable[firstUnmetIndex].id
		},
	},

	created() {
		for (const step of this.setupSteps) {
			this.applyDefault(step)
		}
	},

	mounted() {
		// Covers a RESUMED wizard opening straight onto its run-action step
		// (`initialStepId`) — `onStepChange` only fires on later navigation,
		// so a step already active at mount time needs its own trigger.
		this.currentStepId = this.initialStepId || (this.wizardSteps[0] && this.wizardSteps[0].id) || ''
		this.maybeAutoRunStep(this.initialStepId || (this.setupSteps[0] && this.setupSteps[0].id))
	},

	methods: {
		/**
		 * Start a `run-action` step's action automatically the moment it
		 * becomes current, instead of waiting for a manual "Run" click —
		 * the step has nothing else for the user to decide by then (the
		 * choice it acts on was already made on an earlier step), so
		 * requiring a click before showing progress just adds a stall.
		 * No-ops for any other step type, or one already run/running, and
		 * never fires an on-demand step (`onDemand: true`) or a step that offers
		 * a decline (`declineAction`): those run only when the user clicks Run.
		 *
		 * @param {string} stepId The step id becoming current.
		 * @return {void}
		 */
		maybeAutoRunStep(stepId) {
			// Nothing runs while a required app is missing: every action
			// would fail with an error that does not name the app.
			if (this.dependencyBlocked) {
				return
			}
			const step = this.setupSteps.find((s) => s.id === stepId)
			if (step && step.type === 'run-action' && !this.isOnDemand(step) && !step.declineAction && !this.isStepDone(step.id) && !this.running[step.id]) {
				this.runAction(step)
			}
		},

		/**
		 * The visible title for a step, resolved through the host app's
		 * translation function.
		 *
		 * `manifest.setup.steps[].title` is authored in English as the
		 * canonical source, exactly like the schema property titles this
		 * component already routes through `cnTranslate` for field labels
		 * (see `fieldsFromSchema` below). The step titles were the one
		 * remaining place rendering the manifest string verbatim, so an
		 * nl-locale user saw a wizard whose field labels were translated and
		 * whose step headings were not.
		 *
		 * Falls back to the step id when a step declares no title, which is
		 * the same fallback the raw bindings used.
		 *
		 * @param {object} step A `manifest.setup.steps[]` entry.
		 * @return {string} The translated title, or the step id.
		 */
		stepTitle(step) {
			const raw = (step && step.title) || (step && step.id) || ''
			return raw === '' ? '' : this.cnTranslate(raw)
		},

		/**
		 * The visible body for a step, resolved through the host app's
		 * translation function.
		 *
		 * 🔴 THIS USED TO RENDER THE MANIFEST STRING VERBATIM, IN FOUR PLACES.
		 * `stepTitle()` was routed through `cnTranslate` and the body was not,
		 * so a wizard on a Dutch instance showed a translated heading over an
		 * English paragraph, with translated Cancel/Next buttons underneath.
		 * That reads as a bug rather than as a missing string, and the app could
		 * not fix it: decidiq shipped correct Dutch for its setup copy in
		 * `l10n/nl.json`, and the component never asked for it.
		 *
		 * @param {object} step The step declaration.
		 * @return {string} The translated body, or ''.
		 */
		stepBody(step) {
			const raw = (step && step.body) || ''
			return raw === '' ? '' : this.cnTranslate(raw)
		},

		/**
		 * The footnote under a choice step's options, from the step's `note`
		 * (or `footnote`), translated like the body.
		 *
		 * @param {object} step The step declaration.
		 * @return {string} The translated footnote, or ''.
		 */
		stepNote(step) {
			const raw = (step && (step.note || step.footnote)) || ''
			return raw === '' ? '' : this.cnTranslate(raw)
		},

		/**
		 * A config field's label; with the step's `optionalLabels`, a field
		 * the step's schema does not require reads "(optional)" after it.
		 *
		 * @param {object} step The step.
		 * @param {object} field The field.
		 * @return {string} The label.
		 * @spec openspec/specs/setup-wizard/spec.md#requirement-a-setup-step-can-mark-its-fields-optional
		 */
		/**
		 * The rows of a repeatable group: what was entered, else one empty row.
		 *
		 * @param {object} field The repeatable field.
		 * @return {Array<object>} The rows.
		 * @spec openspec/specs/setup-wizard/spec.md#requirement-a-config-fields-step-can-hold-a-repeatable-group
		 */
		repeatRows(field) {
			const rows = this.configModel[field.key]
			return Array.isArray(rows) && rows.length > 0 ? rows : [{}]
		},

		/**
		 * Write one sub-field of one row of a repeatable group.
		 *
		 * @param {object} field The repeatable field.
		 * @param {number} rowIndex The row.
		 * @param {object} sub The sub-field.
		 * @param {string} value The typed value.
		 */
		onRepeatInput(field, rowIndex, sub, value) {
			const rows = this.repeatRows(field).map((row) => ({ ...row }))
			rows[rowIndex] = { ...rows[rowIndex], [sub.key]: sub.widget === 'number' && value !== '' ? Number(value) : value }
			this.configModel[field.key] = rows
		},

		/**
		 * Add an empty row to a repeatable group.
		 *
		 * @param {object} field The repeatable field.
		 */
		addRepeatRow(field) {
			this.configModel[field.key] = [...this.repeatRows(field), {}]
		},

		/**
		 * Remove one row of a repeatable group.
		 *
		 * @param {object} field The repeatable field.
		 * @param {number} rowIndex The row.
		 */
		removeRepeatRow(field, rowIndex) {
			this.configModel[field.key] = this.repeatRows(field).filter((row, index) => index !== rowIndex)
		},

		/**
		 * The rows of a repeatable group that hold a value, without the empty ones.
		 *
		 * @param {object} field The repeatable field.
		 * @return {Array<object>} The filled rows.
		 */
		filledRepeatRows(field) {
			return (Array.isArray(this.configModel[field.key]) ? this.configModel[field.key] : [])
				.filter((row) => row && Object.values(row).some((v) => v !== null && v !== undefined && String(v).trim() !== ''))
		},

		/**
		 * A repeatable group in the recap: each filled row's first value.
		 *
		 * @param {object} field The repeatable field.
		 * @return {string|null} The recap, or null when nothing was entered.
		 */
		repeatSummary(field) {
			const rows = this.filledRepeatRows(field)
			const first = field.repeatable.fields[0]
			return rows.length === 0 ? null : rows.map((row) => (first ? row[first.key] : '') || '').filter(Boolean).join('; ')
		},

		/**
		 * Whether the recap row of a step can open that step again.
		 *
		 * @param {string} stepId The step.
		 * @return {boolean}
		 */
		recapEditable(stepId) {
			const recap = this.summaryItems.find((item) => item.id === stepId)
			return Boolean(recap && recap.editable)
		},

		/**
		 * Open a step from the recap (`summaryEditable`), without validating.
		 *
		 * @param {string} stepId The step.
		 * @spec openspec/specs/setup-wizard/spec.md#requirement-the-recap-can-say-why-and-open-a-step-again
		 */
		openStep(stepId) {
			if (this.$refs.wizard && typeof this.$refs.wizard.jumpTo === 'function') {
				this.$refs.wizard.jumpTo(stepId)
			}
		},

		fieldLabel(step, field) {
			const required = Array.isArray(step?.schema?.required) && step.schema.required.includes(field.key)
			return step?.optionalLabels === true && !required
				? t('nextcloud-vue', '{label} (optional)', { label: field.label })
				: field.label
		},

		stepSlot(step) {
			return 'step-' + step.id
		},

		hasCustomSlot(id) {
			return !!this.$slots['step-' + id] || !!this.$slots['step-' + id]
		},

		fieldsFor(step) {
			if (step.schema && typeof step.schema === 'object') {
				const props = step.schema.properties || {}
				return fieldsFromSchema(step.schema, { translate: this.cnTranslate }).map((field) => {
					const prop = props[field.key]
					const items = prop && prop.type === 'array' && prop.repeatable === true ? prop.items : null
					if (!items || items.type !== 'object') {
						return field
					}
					return {
						...field,
						repeatable: {
							// In the order the items declare their properties: the first names the row in the recap.
							fields: fieldsFromSchema(items, { translate: this.cnTranslate })
								.sort((a, b) => Object.keys(items.properties || {}).indexOf(a.key) - Object.keys(items.properties || {}).indexOf(b.key)),
							addLabel: prop.addLabel ? this.cnTranslate(prop.addLabel) : '',
						},
					}
				})
			}
			// Fallback: a plain text field per declared config key.
			return (step.configKeys || []).map((key) => ({ key, label: key, widget: 'text' }))
		},

		/**
		 * Options for a `choice` step. When the step declares `dependsOn`
		 * (a parent step's configKey) + `optionsByParent`, the option list
		 * is the entry keyed by the parent's currently-selected value — this
		 * is the country → organisation-type cascade. Otherwise the static
		 * `options` array.
		 *
		 * @param {object} step The choice step definition.
		 * @return {Array} The option list to render.
		 */
		optionsFor(step) {
			let options = step.options || []
			if (step.optionsSource) {
				options = this.sourcedOptions(step)
			} else if (step.dependsOn && step.optionsByParent) {
				const parentValue = this.choiceValues[step.dependsOn]
				options = (parentValue === null || parentValue === undefined || parentValue === '')
					? []
					: (step.optionsByParent[parentValue] || [])
			}
			// The LABEL is translated, the VALUE never is. `scalarChoice()` reads
			// `.value` and that is what reaches `POST /api/setup/config`, so a
			// translated label cannot change what gets stored — while an
			// untranslated one leaves the choice itself in English on a
			// localised instance, which is the half-translated screen this fix
			// exists to remove.
			return options.map((option) => {
				if (!option || typeof option !== 'object' || !option.label) {
					return option
				}
				const translated = { ...option, label: this.cnTranslate(option.label) }
				if (option.description) {
					translated.description = this.cnTranslate(option.description)
				}
				return translated
			})
		},

		/**
		 * Whether a step's `visibleWhen` holds: the value at that path in the
		 * setup status (`"flags.hasPayouts"`, dots walk into objects) is truthy,
		 * or equals `equals` when the step gives `{ path, equals }`. A step
		 * without `visibleWhen` always shows; one with it stays hidden until the
		 * status says so, also while the status loads (DqInstellen: the dwangsom
		 * step only when the app pays penalties).
		 *
		 * @param {object} step The step declaration.
		 * @return {boolean}
		 */
		stepConditionHolds(step) {
			const when = step && step.visibleWhen
			if (when === undefined || when === null || when === '') {
				return true
			}
			const path = typeof when === 'string' ? when : when.path
			if (typeof path !== 'string' || path === '') {
				return true
			}
			let node = this.setupStatus
			for (const key of path.split('.')) {
				if (node === null || node === undefined || typeof node !== 'object') {
					return false
				}
				node = node[key]
			}
			if (typeof when === 'object' && Object.hasOwn(when, 'equals')) {
				return node === when.equals
			}
			return Boolean(node)
		},

		/**
		 * The health line under a `summary` step that sets `healthCheck`: the
		 * `health` block of the app's setup status, `{ ok, checks: [{ label, ok }] }`.
		 * When every check passes it names them all; otherwise it names only the
		 * checks that failed. Labels go through the app's translate. Without a
		 * `health` block the step draws no line, so an app that does not report
		 * health keeps the recap it had.
		 *
		 * @param {object} step The summary step.
		 * @return {{ ok: boolean, text: string }|null} The line, or null when none is drawn.
		 * @spec openspec/specs/setup-summary-health-line/spec.md#requirement-the-closing-step-says-whether-the-installation-checks-passed
		 */
		healthLine(step) {
			if (!step || step.healthCheck !== true) {
				return null
			}
			const health = this.setupStatus && this.setupStatus.health
			if (!health || typeof health !== 'object') {
				return null
			}
			const checks = Array.isArray(health.checks)
				? health.checks.filter((c) => c && typeof c.label === 'string' && c.label !== '')
				: []
			const failing = checks.filter((c) => c.ok !== true)
			const ok = typeof health.ok === 'boolean' ? health.ok && failing.length === 0 : failing.length === 0
			const named = (ok ? checks : failing).map((c) => this.cnTranslate(c.label)).join(', ')
			if (ok) {
				return { ok, text: named !== '' ? translateUnescaped('nextcloud-vue', 'Check passed: {checks}.', { checks: named }) : t('nextcloud-vue', 'Check passed.') }
			}
			return { ok, text: named !== '' ? translateUnescaped('nextcloud-vue', 'Check found a problem: {checks}.', { checks: named }) : t('nextcloud-vue', 'Check found a problem.') }
		},

		/**
		 * The readiness rows of a `summary` step under the board look: its
		 * declared `rows` in order. A row naming a `step` takes the recap of that
		 * step; any other row is done when `doneWhen` holds in the setup status.
		 *
		 * @param {object} step The summary step.
		 * @return {Array<{ id: string, title: string, detail: string, done: boolean, link: (object|null) }>}
		 * @spec openspec/specs/setup-summary-readiness-rows/spec.md#requirement-the-closing-step-lists-what-is-ready-and-where-to-change-it
		 */
		readinessRows(step) {
			if (!this.isBoard || !Array.isArray(step.rows)) {
				return []
			}
			return step.rows.map((row) => {
				const recap = this.summaryItems.find((item) => item.id === row.step)
				const done = recap ? recap.done : this.readinessRowDone(row)
				const detail = (!done && row.detailWhenOpen) || row.detail
				const fallback = recap ? recap.value : ''
				return {
					id: row.step || row.id,
					title: row.title ? this.cnTranslate(row.title) : (recap ? recap.title : ''),
					detail: detail ? this.cnTranslate(detail) : fallback,
					done,
					link: row.link ? { label: this.cnTranslate(row.link.label), href: row.link.href } : null,
				}
			})
		},

		/**
		 * Whether a row without a step is done: the setup status `readiness`
		 * item it names, else its `doneWhen`. A row naming neither stays open.
		 *
		 * @param {object} row The row.
		 * @return {boolean}
		 * @spec openspec/specs/setup-summary-readiness-rows/spec.md#requirement-the-closing-step-lists-what-is-ready-and-where-to-change-it
		 */
		readinessRowDone(row) {
			if (row.readinessItem) {
				const items = (this.setupStatus && this.setupStatus.readiness) || []
				const item = Array.isArray(items) ? items.find((entry) => entry.id === row.readinessItem) : null
				return Boolean(item && item.done)
			}
			return row.doneWhen !== undefined && this.stepConditionHolds({ visibleWhen: row.doneWhen })
		},

		/**
		 * The option list a `choice` step declares `optionsSource` for, read
		 * from the setup status document the app already serves.
		 *
		 * `optionsSource` names a key in that document (dots walk into nested
		 * objects), and the entries are normalised to the option shape: `id` is
		 * accepted for `value`, `name` for `label`, and a bare `objectCount`
		 * becomes the one stat a card shows. A server that already sends
		 * `stats` keeps them.
		 *
		 * @param {object} step The choice step declaring `optionsSource`.
		 * @return {Array<object>} The options, or [] while the status is loading.
		 */
		sourcedOptions(step) {
			let node = this.setupStatus
			for (const key of String(step.optionsSource).split('.')) {
				if (node === null || node === undefined || typeof node !== 'object') {
					return []
				}
				node = node[key]
			}
			if (!Array.isArray(node)) {
				return []
			}
			return node
				.filter((entry) => entry && typeof entry === 'object')
				.map((entry) => {
					const value = entry.value !== undefined ? entry.value : entry.id
					const option = {
						...entry,
						value,
						label: entry.label || entry.name || String(value),
					}
					if (!option.stats && typeof entry.objectCount === 'number' && entry.objectCount > 0) {
						option.stats = [{ label: t('nextcloud-vue', 'Objects'), value: entry.objectCount }]
					}
					return option
				})
				.filter((option) => option.value !== undefined)
		},

		/**
		 * Whether a choice step renders as CnChoiceCards (a card grid, or radio
		 * rows with `display: "rows"`) rather than a dropdown.
		 *
		 * @param {object} step The choice step.
		 * @return {boolean} True for `display: "cards"` and `display: "rows"`.
		 */
		isCardChoice(step) {
			return step.display === 'cards' || step.display === 'rows'
		},

		/**
		 * Whether this step is still waiting for its live option list.
		 *
		 * @param {object} step The choice step.
		 * @return {boolean} True while the status document is in flight.
		 */
		isOptionsLoading(step) {
			return !!step.optionsSource && this.setupStatusLoading === true
		},

		/**
		 * Whether a choice step is a dataset step: a card grid whose options
		 * load through `loadAction`. Its datasets are checkboxes, with "none"
		 * as the way to skip.
		 *
		 * @param {object} step The manifest step.
		 * @return {boolean}
		 * @spec openspec/specs/cn-setup-wizard/spec.md#requirement-a-dataset-card-loads-itself
		 */
		isDatasetStep(step) {
			return !!step && step.type === 'choice' && !!step.loadAction && this.isCardChoice(step)
		},

		/**
		 * Whether a choice step holds several values: declared `multiple`, or
		 * a dataset step.
		 *
		 * @param {object} step The choice step.
		 * @return {boolean}
		 */
		isMultiChoice(step) {
			return !!step && (step.multiple === true || this.isDatasetStep(step))
		},

		/**
		 * Keep "none" exclusive on a dataset step: checking a dataset unchecks
		 * "none", and checking "none" clears the datasets.
		 *
		 * @param {object} step The dataset step.
		 * @param {unknown} value The new selection from the cards.
		 * @return {Array} The selection to keep.
		 */
		exclusiveNone(step, value) {
			const next = [].concat(value === null || value === undefined ? [] : value)
			const isNone = (v) => String(v) === NONE_DATASET
			if (!next.some(isNone)) {
				return next
			}
			const before = this.cardModel(step)
			if (!before.some(isNone)) {
				return next.filter(isNone).slice(0, 1)
			}
			const datasets = next.filter((v) => !isNone(v))
			return datasets.length > 0 ? datasets : next.filter(isNone).slice(0, 1)
		},

		/**
		 * The value written to the step's `configKey`. A dataset step the
		 * manifest does not declare `multiple` keeps a single string, the
		 * checked datasets joined by commas, so its stored shape stays what
		 * it was with one dataset.
		 *
		 * @param {object} step The choice step.
		 * @return {unknown}
		 */
		storedChoice(step) {
			const value = this.scalarChoice(step)
			if (this.isDatasetStep(step) && step.multiple !== true && Array.isArray(value)) {
				return value.map(String).join(',')
			}
			return value
		},

		/**
		 * The checked datasets of a step that have not loaded successfully.
		 *
		 * @param {object} step The dataset step.
		 * @return {object[]} Their options.
		 */
		pendingDatasets(step) {
			const checked = this.cardModel(step).map(String)
			return this.optionsFor(step).filter((option) => this.isLoadableOption(step, option)
				&& checked.includes(String(option.value))
				&& !(this.datasetResultFor(step, option) && this.datasetResultFor(step, option).success))
		},

		/**
		 * Load every checked dataset that is not loaded yet, one after the
		 * other, so each card shows its own progress. A failed set keeps its
		 * error and stays pending, so Load can retry it.
		 *
		 * @param {object} step The dataset step.
		 * @return {Promise<void>}
		 * @spec openspec/specs/cn-setup-wizard/spec.md#requirement-a-dataset-card-loads-itself
		 */
		async loadSelectedDatasets(step) {
			if (this.datasetBatch[step.id] === true) {
				return
			}
			this.datasetBatch[step.id] = true
			try {
				for (const option of this.pendingDatasets(step)) {
					await this.loadDataset(step, option)
				}
			} finally {
				this.datasetBatch[step.id] = false
			}
		},

		/**
		 * The card grid's model: plain values, not the option objects NcSelect
		 * binds. `scalarChoice` already reduces either shape to values, so both
		 * renderers can share one `choiceModel` entry.
		 *
		 * @param {object} step The choice step.
		 * @return {unknown} The selected value, or [] / null when nothing is picked.
		 */
		cardModel(step) {
			const value = this.scalarChoice(step)
			if (this.isMultiChoice(step)) {
				return Array.isArray(value) ? value : []
			}
			return value === undefined ? null : value
		},

		isChoiceDisabled(step) {
			if (!step.dependsOn) {
				return false
			}
			const parentValue = this.choiceValues[step.dependsOn]
			return parentValue === null || parentValue === undefined || parentValue === ''
		},

		dependsOnHint(step) {
			const parent = this.setupSteps.find((s) => s.configKey === step.dependsOn)
			const label = parent ? (parent.title || parent.id) : step.dependsOn
			return t('nextcloud-vue', 'Select "{step}" first.', { step: label })
		},

		/**
		 * The visible label for one selected choice entry.
		 *
		 * A card grid stores plain VALUES where NcSelect stores option objects,
		 * so the recap looked one up and printed the other: the summary read
		 * "municipality" instead of "Municipality". Resolves a bare value back
		 * to its option, and falls back to the value when the option list is
		 * not (yet) available.
		 *
		 * @param {object} step  The choice step.
		 * @param {unknown}      entry One selected entry: an option object or a value.
		 * @return {string} The label to show.
		 */
		choiceLabel(step, entry) {
			if (entry && typeof entry === 'object' && entry.label) {
				return entry.label
			}
			const match = this.optionsFor(step).find((o) => o && String(o.value) === String(entry))
			return (match && match.label) ? match.label : String(entry)
		},

		hasChoice(step) {
			const v = this.choiceModel[step.id]
			if (this.isMultiChoice(step)) {
				return Array.isArray(v) && v.length > 0
			}
			return v !== null && v !== undefined && v !== ''
		},

		scalarChoice(step) {
			const raw = this.choiceModel[step.id]
			if (this.isMultiChoice(step)) {
				return (raw || []).map((o) => (o && o.value !== undefined ? o.value : o))
			}
			return raw && raw.value !== undefined ? raw.value : raw
		},

		onChoice(step, value) {
			this.userTouched[step.id] = true
			this.choiceModel[step.id] = this.isDatasetStep(step) ? this.exclusiveNone(step, value) : value
			if (step.configKey) {
				this.choiceValues[step.configKey] = this.storedChoice(step)
			}
			// Reset any dependent child choices when the parent changes.
			for (const child of this.setupSteps) {
				if (child.dependsOn && child.dependsOn === step.configKey) {
					this.choiceModel[child.id] = this.isMultiChoice(child) ? [] : null
					this.userTouched[child.id] = false
					if (child.configKey) {
						this.choiceValues[child.configKey] = ''
					}
				}
			}
			// Re-apply auto-suggestions for steps that derive a default from this one.
			for (const dep of this.setupSteps) {
				if (dep.suggestFrom && dep.suggestFrom === step.configKey) {
					this.applySuggestion(dep)
				}
			}
		},

		/**
		 * Preselect a `choice` step's `default` option. Skipped once the user
		 * picked here, when a value is already chosen, and for a step the
		 * server already completed (its stored value must not be overwritten
		 * by a Next). A card step holds the plain value; a dropdown holds the
		 * option object, or the value while the options are still loading.
		 *
		 * @param {object} step The choice step.
		 * @return {void}
		 */
		applyDefault(step) {
			if (!step || step.type !== 'choice' || step.default === undefined || step.default === null) {
				return
			}
			if (this.userTouched[step.id] === true || this.hasChoice(step) || this.isServerDone(step.id)) {
				return
			}
			const wanted = this.isMultiChoice(step) ? [].concat(step.default) : step.default
			if (this.isCardChoice(step)) {
				this.choiceModel[step.id] = wanted
			} else {
				const options = this.optionsFor(step)
				const pick = (value) => options.find((o) => o.value === value) || value
				this.choiceModel[step.id] = Array.isArray(wanted) ? wanted.map(pick) : pick(wanted)
			}
			if (step.configKey) {
				this.choiceValues[step.configKey] = this.storedChoice(step)
			}
		},

		/**
		 * Auto-fill a `choice` step's suggested default from an earlier choice
		 * (its `suggestFrom` configKey → `suggestMap[parentValue]`). No-op once
		 * the user has manually picked here, so a suggestion never clobbers an
		 * explicit choice.
		 *
		 * @param {object} step The dependent choice step.
		 * @return {void}
		 */
		applySuggestion(step) {
			if (this.userTouched[step.id] === true) {
				return
			}
			const parentValue = this.choiceValues[step.suggestFrom]
			if (parentValue === null || parentValue === undefined || parentValue === '') {
				return
			}
			const wanted = (step.suggestMap || {})[parentValue]
			if (wanted === null || wanted === undefined) {
				return
			}
			const opt = this.optionsFor(step).find((o) => o.value === wanted) || { value: wanted, label: String(wanted) }
			this.choiceModel[step.id] = opt
			if (step.configKey) {
				this.choiceValues[step.configKey] = wanted
			}
		},

		/**
		 * CnWizardDialog `validate` hook — intercepts Next/Submit to persist
		 * the active step before advancing. `choice`/`config-fields` steps
		 * POST their value via the setup contract (a `config-fields` step only
		 * the fields the person filled in, and nothing when they filled in
		 * none); required `choice` steps
		 * block advance until a value is picked; required `run-action` steps
		 * block until the action has succeeded. Returns `true` to advance or
		 * an error string to surface above the step and block navigation.
		 *
		 * @param {string} stepId The active step id.
		 * @return {Promise<boolean|string>} True to advance, or an error message.
		 */
		async validateStep(stepId) {
			const step = this.setupSteps.find((s) => s.id === stepId)
			if (!step) {
				return true
			}
			if (step.type === 'choice') {
				if (!this.hasChoice(step)) {
					// Already persisted server-side and the user only back-navigated
					// onto it — `choiceModel` is blank because it's session-local, not
					// because nothing is set. Don't force a re-pick, and don't re-POST.
					if (this.isServerDone(step.id)) {
						return true
					}
					return step.required === true
						? t('nextcloud-vue', 'Please make a selection to continue.')
						: true
				}
				try {
					await this.saveConfig({ [step.configKey]: this.storedChoice(step) })
					this.localDone[step.id] = true
					return true
				} catch (err) {
					return this.errorMessage(err)
				}
			}
			if (step.type === 'config-fields') {
				// Only what the person filled in is written: a field left alone
				// keeps what is stored, and a step left alone writes nothing.
				const patch = {}
				for (const field of this.fieldsFor(step)) {
					if (Object.hasOwn(this.configModel, field.key)) {
						patch[field.key] = field.repeatable ? this.filledRepeatRows(field) : this.configModel[field.key]
					}
				}
				if (Object.keys(patch).length === 0) {
					return true
				}
				try {
					if (step.action) {
						// A config-fields step with an `action` posts its values to that action, not to the config.
						const [{ default: axios }, { generateUrl }] = await Promise.all([import('@nextcloud/axios'), import('@nextcloud/router')])
						const { data } = await axios.post(generateUrl(`/apps/${this.appId}/api/setup/action/${step.action}`), patch)
						if (data && data.success === false) {
							return data.message || t('nextcloud-vue', 'The step could not be saved.')
						}
						this.localDone[step.id] = true
						return true
					}
					await this.saveConfig(patch)
					this.localDone[step.id] = true
					return true
				} catch (err) {
					return this.errorMessage(err)
				}
			}
			if (step.type === 'run-action' && step.required === true && !this.isStepDone(step.id)) {
				return t('nextcloud-vue', 'Please run this step before continuing.')
			}
			return true
		},

		/**
		 * Persist one or more app-config values via the setup contract.
		 *
		 * @param {object} patch `{ <configKey>: value }` to write.
		 * @return {Promise<void>}
		 */
		async saveConfig(patch) {
			const [{ default: axios }, { generateUrl }] = await Promise.all([
				import('@nextcloud/axios'),
				import('@nextcloud/router'),
			])
			await axios.post(generateUrl(`/apps/${this.appId}/api/setup/config`), patch)
		},

		/**
		 * An `example-sets` step counts as done after a successful load.
		 *
		 * @param {object} step The example-sets step.
		 * @param {object} payload The step's `loaded` payload.
		 * @return {void}
		 */
		onExampleSetsLoaded(step, payload) {
			if (payload && payload.success) {
				this.localDone[step.id] = true
			}
			this.$emit('action-result', { stepId: step.id, action: step.loadAction || 'load-example-set', ...payload })
		},

		/**
		 * The decline button's text: the step's `declineLabel` through the
		 * app's translate, else the library's own "Skip".
		 *
		 * @param {object} step The run-action step.
		 * @return {string}
		 */
		declineText(step) {
			return step.declineLabel ? this.cnTranslate(step.declineLabel) : t('nextcloud-vue', 'Skip')
		},

		async runAction(step, action = step.action) {
			this.running[step.id] = true
			this.actionResult[step.id] = null
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([
					import('@nextcloud/axios'),
					import('@nextcloud/router'),
				])
				const { data } = await axios.post(generateUrl(`/apps/${this.appId}/api/setup/action/${action}`))
				const result = {
					success: data && data.success !== false,
					message: (data && data.message) || t('nextcloud-vue', 'Done.'),
				}
				this.actionResult[step.id] = result
				if (result.success) {
					this.localDone[step.id] = true
				}
				/**
				 * @event action-result Emitted when a `run-action` step finishes.
				 * @type {{ stepId: string, action: string, success: boolean, message: string }}
				 */
				this.$emit('action-result', { stepId: step.id, action, ...result })
			} catch (err) {
				this.actionResult[step.id] = { success: false, message: this.errorMessage(err) }
				this.$emit('action-result', { stepId: step.id, action, success: false, message: this.errorMessage(err) })
			} finally {
				this.running[step.id] = false
			}
		},

		/**
		 * Key for one card's load state.
		 *
		 * @param {object} step The choice step.
		 * @param {object} option The card's option.
		 * @return {string}
		 */
		loadKey(step, option) {
			return step.id + '::' + String(option && option.value)
		},

		/**
		 * Whether a card gets a Load button: the step declares `loadAction`
		 * and the option is not the "seed nothing" answer.
		 *
		 * @param {object} step The choice step.
		 * @param {object} option The card's option.
		 * @return {boolean}
		 * @spec openspec/specs/cn-setup-wizard/spec.md#requirement-a-dataset-card-loads-itself
		 */
		isLoadableOption(step, option) {
			return !!(step && step.loadAction) && !!option && String(option.value) !== NONE_DATASET
		},

		isDatasetLoading(step, option) {
			return this.datasetRunning[this.loadKey(step, option)] === true
		},

		datasetResultFor(step, option) {
			return this.datasetResult[this.loadKey(step, option)] || null
		},

		/**
		 * Load one dataset from its card: POST `{ dataset }` to the step's
		 * `loadAction`, spinner on the button while it runs, the result on the
		 * card after. A successful load also selects the card, so the summary
		 * and the stored choice name what was loaded.
		 *
		 * @param {object} step The choice step declaring `loadAction`.
		 * @param {object} option The card's option.
		 * @return {Promise<void>}
		 * @spec openspec/specs/cn-setup-wizard/spec.md#requirement-a-dataset-card-loads-itself
		 */
		async loadDataset(step, option) {
			if (!this.isLoadableOption(step, option) || this.isDatasetLoading(step, option)) {
				return
			}
			const key = this.loadKey(step, option)
			this.datasetRunning[key] = true
			this.datasetResult[key] = null
			let result
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([
					import('@nextcloud/axios'),
					import('@nextcloud/router'),
				])
				const { data } = await axios.post(
					generateUrl(`/apps/${this.appId}/api/setup/action/${step.loadAction}`),
					{ dataset: option.value },
				)
				result = {
					success: !!data && data.success !== false,
					message: (data && data.message) || t('nextcloud-vue', 'Loaded.'),
				}
			} catch (err) {
				result = { success: false, message: this.errorMessage(err) }
			} finally {
				this.datasetRunning[key] = false
			}
			this.datasetResult[key] = result
			if (result.success) {
				this.selectLoadedOption(step, option)
				this.localDone[step.id] = true
			}
			this.$emit('action-result', {
				stepId: step.id,
				action: step.loadAction,
				dataset: option.value,
				...result,
			})
		},

		/**
		 * Select a card that just loaded, adding to (never replacing) the
		 * selection of a `multiple` step.
		 *
		 * @param {object} step The choice step.
		 * @param {object} option The loaded option.
		 * @return {void}
		 */
		selectLoadedOption(step, option) {
			if (this.isMultiChoice(step)) {
				const current = this.cardModel(step)
				if (current.some((v) => String(v) === String(option.value))) {
					return
				}
				this.onChoice(step, current.concat([option.value]))
				return
			}
			this.onChoice(step, option.value)
		},

		/**
		 * A required app was installed from the dependency list. A new app's
		 * scripts and its `OC.appswebroots` entry exist only after a full page
		 * load, and `useAppStatus` caches per page, so reload.
		 *
		 * @return {void}
		 */
		onDependencyInstalled() {
			window.location.reload()
		},

		/**
		 * Whether a step is marked on-demand (`onDemand: true`): it runs only
		 * when the user asks, never automatically, and the summary ticks it
		 * only when it ran in this session.
		 *
		 * @param {object} step The manifest step.
		 * @return {boolean}
		 */
		isOnDemand(step) {
			return !!step && step.onDemand === true
		},

		/**
		 * Whether a step's action succeeded in the CURRENT session, ignoring
		 * whatever the server reports.
		 *
		 * @param {string} id Step id.
		 * @return {boolean}
		 */
		ranThisSession(id) {
			return !!(this.actionResult[id] && this.actionResult[id].success)
		},

		isStepDone(id) {
			return this.isServerDone(id) || this.localDone[id] === true || (this.actionResult[id] && this.actionResult[id].success)
		},

		/**
		 * Whether the server already reported this step done in a prior
		 * session, via the `completedStepIds` prop.
		 *
		 * @param {string} id Step id.
		 * @return {boolean}
		 */
		isServerDone(id) {
			return this.completedStepIds.includes(id)
		},

		onSubmit() {
			if (this.$refs.wizard && this.$refs.wizard.setResult) {
				this.$refs.wizard.setResult({ success: true, message: this.successText })
			}
			/**
			 * @event complete Emitted when the last step is submitted (setup finished).
			 */
			this.$emit('complete')
		},

		onStepChange(payload) {
			this.currentStepId = (payload && payload.stepId) || ''
			if (payload && payload.direction === 'next' && Number.isInteger(payload.stepIndex) && payload.stepIndex > 0) {
				const left = (this.wizardSteps || [])[payload.stepIndex - 1]
				if (left && left.id) {
					this.passedSteps = { ...this.passedSteps, [left.id]: true }
				}
			}
			// Pre-fill a suggested default when entering a step that derives one.
			const step = this.setupSteps.find((s) => s.id === payload.stepId)
			if (step && step.suggestFrom) {
				this.applySuggestion(step)
			}
			// A default seeded before a dropdown's options arrived is a bare
			// value; swap in its option object now the step opens.
			if (step && step.default !== undefined && this.userTouched[step.id] !== true && !this.isCardChoice(step)) {
				const held = this.choiceModel[step.id]
				const option = this.optionsFor(step).find((o) => o.value === held)
				if (option && held !== null && typeof held !== 'object') {
					this.choiceModel[step.id] = option
				}
			}
			this.maybeAutoRunStep(payload.stepId)
			/**
			 * @event step-change Emitted when the active step changes.
			 * @type {{ stepId: string, stepIndex: number, direction: string }}
			 */
			this.$emit('step-change', payload)
		},

		onClose() {
			/**
			 * @event close Emitted when the dialog should close.
			 */
			this.$emit('close')
		},

		errorMessage(err) {
			const data = err && err.response && err.response.data
			if (data && (data.message || data.error)) {
				return data.message || data.error
			}
			return (err && err.message) || t('nextcloud-vue', 'Something went wrong.')
		},
	},
}
</script>

<style scoped>
.cn-setup-step {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.cn-setup-step__intro {
	margin: 0;
	font-size: 15px;
	line-height: 1.5;
}

.cn-setup-step__choices--titled :deep(.cn-choice-cards__legend) {
	position: absolute;
	width: 1px;
	height: 1px;
	margin: -1px;
	padding: 0;
	overflow: hidden;
	clip-path: inset(50%);
	white-space: nowrap;
	border: 0;
}

.cn-setup-step__note {
	margin: 0;
	font-size: 13px;
	color: var(--color-text-maxcontrast);
}

.cn-setup-step__nav {
	display: flex;
	justify-content: flex-end;
	gap: 8px;
	margin-top: 8px;
}

.cn-setup-step__running {
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 8px;
	padding: 24px 0;
	color: var(--color-text-maxcontrast);
}

.cn-setup-load-result {
	margin: 0;
	font-size: var(--font-size-small, 13px);
}

.cn-setup-load-result--success {
	color: var(--color-success-text, var(--color-success));
}

.cn-setup-load-result--error {
	color: var(--color-error-text, var(--color-error));
}

.cn-setup-field {
	display: flex;
	flex-direction: column;
}

/* The recap is a table of aligned columns, as the boards draw it (humaniq
   HuInrichten): mark, step, answer, explanation, Change. Every row takes the
   list's columns through subgrid, so answers line up and an answer wraps at
   a word, never inside one ("Niet ingestel d" when each row sized itself). */
.cn-setup-summary {
	list-style: none;
	padding: 0;
	margin: 0;
	display: grid;
	grid-template-columns: auto max-content fit-content(16em) minmax(0, 1fr) auto;
	column-gap: 12px;
}

.cn-setup-summary__item {
	display: grid;
	grid-column: 1 / -1;
	grid-template-columns: subgrid;
	align-items: center;
	padding: 4px 0;
	color: var(--color-text-maxcontrast);
}

.cn-setup-summary__item--done {
	color: var(--color-main-text);
}

.cn-setup-summary__mark {
	grid-column: 1;
	font-weight: bold;
	/* The text tone of success: the plain one is a fill and too light on white (#2804). */
	color: var(--color-success-text, var(--color-success));
}

.cn-setup-summary__label {
	grid-column: 2;
}

.cn-setup-summary__hint {
	grid-column: 4;
	color: var(--color-text-maxcontrast);
	font-size: var(--font-size-small, 13px);
}

.cn-setup-repeat {
	display: flex;
	flex-direction: column;
	gap: 8px;
	margin: 0;
	padding: 0;
	border: none;
}

.cn-setup-repeat__legend {
	font-weight: 600;
	margin-bottom: 4px;
}

.cn-setup-repeat__row {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-end;
	gap: 8px;
}

.cn-setup-summary__value {
	grid-column: 3;
	min-width: 0;
	font-weight: 600;
	color: var(--color-main-text);
	overflow-wrap: break-word;
}

/* The Change button keeps its full label in the last column
   (humaniq HuInrichten rendered "Wi…" for Wijzigen). */
.cn-setup-summary__change {
	grid-column: 5;
	justify-self: end;
}

/* Narrow dialog: three columns (mark, step, Change); the answer and then the
   explanation take their own lines under the step. */
@media (width <= 600px) {
	.cn-setup-summary {
		grid-template-columns: auto minmax(0, 1fr) auto;
	}

	.cn-setup-summary__value {
		grid-column: 2 / -1;
		grid-row: 2;
	}

	.cn-setup-summary__hint {
		grid-column: 2 / -1;
		grid-row: 3;
	}

	.cn-setup-summary__change {
		grid-column: 3;
		grid-row: 1;
	}
}

.cn-setup-health {
	display: flex;
	align-items: baseline;
	gap: 8px;
	margin: 12px 0 0;
}

.cn-setup-health__mark {
	flex: none;
	font-weight: bold;
}

.cn-setup-health--ok .cn-setup-health__mark {
	color: var(--color-success-text, var(--color-success));
}

.cn-setup-health--problem .cn-setup-health__mark {
	color: var(--color-warning-text, var(--color-warning));
}

/* The closing step under the board look: one bordered row per item, with a
   mark, what was set and the screen to change it on. */
.cn-setup-readiness {
	display: flex;
	flex-direction: column;
	gap: 8px;
	margin: 0;
	padding: 0;
	list-style: none;
}

.cn-setup-readiness__row {
	display: flex;
	align-items: flex-start;
	gap: 12px;
	padding: 12px 14px;
	border: 1px solid var(--color-border);
	border-radius: 10px;
}

.cn-setup-readiness__mark {
	display: inline-flex;
	flex: none;
	align-items: center;
	justify-content: center;
	box-sizing: border-box;
	width: 24px;
	height: 24px;
	border: 2px solid var(--color-warning-text);
	border-radius: 12px;
}

.cn-setup-readiness__mark--done {
	border: 0;
	background: var(--color-success-light, var(--color-background-hover));
	color: var(--color-success-text);
}

.cn-setup-readiness__text {
	display: flex;
	flex: 1 1 auto;
	flex-direction: column;
	gap: 2px;
	min-width: 0;
}

.cn-setup-readiness__title {
	font-size: 15px;
}

.cn-setup-readiness__detail {
	color: var(--color-text-maxcontrast);
	font-size: 14px;
}

.cn-setup-readiness__link {
	flex: none;
	color: var(--color-primary-element);
	font-size: 14px;
	font-weight: 600;
	text-decoration: underline;
	white-space: nowrap;
}

/* An on-demand step that did not run says so quietly: it is a choice the
   user did not make, not a failure. */
.cn-setup-summary__item--not-run .cn-setup-summary__value {
	font-weight: normal;
	color: var(--color-text-maxcontrast);
}
</style>
