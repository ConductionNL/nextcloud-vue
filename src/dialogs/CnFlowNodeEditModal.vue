<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
  SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<CnDialog size="normal"
		:name="typeLabel"
		@closing="cancel">
		<div class="cn-flow-node-edit">
			<!-- What this step IS, in the engine's own words. -->
			<p v-if="entry && entry.description" class="cn-flow-node-edit__description">
				{{ entry.description }}
			</p>
			<p class="cn-flow-node-edit__id">
				{{ node.type }}
			</p>

			<!-- An incoming-webhook trigger the last save gave a new key: its
			     address and the key, shown once (OrFlowTriggerWebhook board). -->
			<NcNoteCard v-if="issuedHook"
				type="warning"
				data-testid="flow-node-webhook-secret">
				<p>{{ t('nextcloud-vue', 'Save the key now. After you close this, it is not shown again; it is stored encrypted.') }}</p>
				<dl class="cn-flow-node-edit__webhook">
					<dt>{{ t('nextcloud-vue', 'Address') }}</dt>
					<dd><code>{{ issuedHook.address }}</code></dd>
					<dt>{{ t('nextcloud-vue', 'Key') }}</dt>
					<dd><code>{{ issuedHook.secret }}</code></dd>
				</dl>
			</NcNoteCard>

			<NcTextField :modelValue="draft.name"
				:label="t('nextcloud-vue', 'Step name')"
				:placeholder="typeLabel"
				:helperText="t('nextcloud-vue', 'Shown on the card. Leave empty to show the step type.')"
				@update:modelValue="draft.name = $event" />

			<!-- Two or more paths come in: the author says whether the step
			     waits for all of them (`join: true`) or goes on with the first. -->
			<div v-if="incomingCount >= 2" class="cn-flow-node-edit__field" data-testid="flow-node-join">
				<NcCheckboxRadioSwitch :modelValue="draft.join"
					type="switch"
					@update:modelValue="draft.join = $event === true">
					{{ t('nextcloud-vue', 'Wait for all paths') }}
				</NcCheckboxRadioSwitch>
				<p class="cn-flow-node-edit__field-help">
					{{ draft.join
						? t('nextcloud-vue', 'This step runs once every incoming path has reached it.')
						: t('nextcloud-vue', 'This step runs as soon as one incoming path reaches it.') }}
				</p>
			</div>

			<!-- Which items the step acts on: a step-level condition beside
			     onError, applied by the engine for every step type
			     (openregister#14528). The run log counts the items left out. -->
			<fieldset class="cn-flow-node-edit__field cn-flow-node-edit__condition" data-testid="flow-node-condition">
				<legend class="cn-flow-node-edit__legend">
					{{ t('nextcloud-vue', 'Which items') }}
				</legend>
				<NcCheckboxRadioSwitch v-for="option in conditionModes"
					:key="option.value"
					:modelValue="draft.conditionMode"
					:value="option.value"
					type="radio"
					name="cn-flow-node-condition-mode"
					@update:modelValue="draft.conditionMode = $event">
					{{ option.label }}
				</NcCheckboxRadioSwitch>
				<template v-if="draft.conditionMode !== ''">
					<NcTextArea :modelValue="draft.conditionText"
						:label="t('nextcloud-vue', 'Condition (JSON)')"
						:error="conditionError !== null"
						:helperText="conditionError || t('nextcloud-vue', 'A flow expression, checked for each item. The run log counts the items it leaves out.')"
						rows="4"
						data-testid="flow-node-condition-text"
						@update:modelValue="draft.conditionText = $event" />
					<p class="cn-flow-node-edit__field-help">
						{{ t('nextcloud-vue', 'For example:') }} <code>{"==": [{"var": "json.status"}, "new"]}</code>
					</p>
				</template>
			</fieldset>

			<!-- One field per option the ENGINE declares for this step
			     (`configKeys`), plus any key already set on the node. The
			     widget follows the value: switches for booleans, a number
			     field for numbers, a JSON area for structured values. -->
			<div v-for="key in formKeys" :key="key" class="cn-flow-node-edit__field">
				<NcCheckboxRadioSwitch v-if="widgetFor(key) === 'switch'"
					:modelValue="draft.config[key] === true"
					type="switch"
					@update:modelValue="setKey(key, $event)">
					{{ labelFor(key) }}
				</NcCheckboxRadioSwitch>

				<NcSelect v-else-if="widgetFor(key) === 'method'"
					:modelValue="draft.config[key] || null"
					:options="HTTP_METHODS"
					:inputLabel="labelFor(key)"
					:placeholder="t('nextcloud-vue', 'GET')"
					@update:modelValue="setKey(key, $event)" />

				<!-- A `select` field renders as a picker, never a bare text box.
				     Its choices come from the URL the OWNING APP declared
				     (`optionsFrom`) or from the form itself (`options`), for a
				     short fixed vocabulary with no endpoint of its own. -->
				<template v-else-if="widgetFor(key) === 'select'">
					<NcSelect :modelValue="selectedOption(key)"
						class="cn-flow-node-edit__select"
						:options="selectOptions[key] || []"
						:inputLabel="labelFor(key)"
						:loading="selectLoading[key] === true"
						:placeholder="t('nextcloud-vue', 'Pick one…')"
						@update:modelValue="setKey(key, $event ? $event.id : '')" />
					<!-- NcSelect has no helper text of its own, so the help
					     follows the control, the next thing a screen reader
					     reads after it. -->
					<p v-if="hintFor(key)"
						class="cn-flow-node-edit__field-help"
						:data-testid="`flow-node-help-${key}`">
						{{ hintFor(key) }}
					</p>
				</template>

				<NcTextArea v-else-if="widgetFor(key) === 'textarea'"
					:modelValue="String(draft.config[key] ?? '')"
					:label="labelFor(key)"
					:helperText="hintFor(key)"
					rows="4"
					@update:modelValue="setKey(key, $event)" />

				<NcTextField v-else-if="widgetFor(key) === 'number'"
					:modelValue="String(draft.config[key] ?? '')"
					type="number"
					:label="labelFor(key)"
					@update:modelValue="setNumberKey(key, $event)" />

				<NcTextArea v-else-if="widgetFor(key) === 'json'"
					:modelValue="jsonDraftFor(key)"
					:label="labelFor(key)"
					:error="jsonErrors[key] !== undefined"
					:helperText="jsonErrors[key] || t('nextcloud-vue', 'A structured value, as JSON.')"
					rows="4"
					@update:modelValue="setJsonKey(key, $event)" />

				<!-- A `list` field is a list of names: type one, press Enter,
				     and it becomes a chip. Removing the last one removes the
				     key, because an empty list and a missing one mean
				     different things to the engine. -->
				<template v-else-if="widgetFor(key) === 'list'">
					<NcSelect :modelValue="listValue(key)"
						class="cn-flow-node-edit__select"
						:options="[]"
						:inputLabel="labelFor(key)"
						:multiple="true"
						:taggable="true"
						:noDrop="true"
						:placeholder="t('nextcloud-vue', 'Type a name and press Enter…')"
						:data-testid="`flow-node-list-${key}`"
						@update:modelValue="setListKey(key, $event)" />
					<p v-if="hintFor(key)"
						class="cn-flow-node-edit__field-help"
						:data-testid="`flow-node-help-${key}`">
						{{ hintFor(key) }}
					</p>
				</template>

				<CnCronField v-else-if="widgetFor(key) === 'cron'"
					:modelValue="String(draft.config[key] ?? '')"
					:label="labelFor(key)"
					@update:modelValue="setKey(key, $event)" />

				<!-- `runAs` is a Nextcloud user id, and the SERVER decides
				     whether this saver may act as that user — see
				     FlowTriggerValidator::validateDelegation(). The picker
				     defaults to the current user, which asserts no delegation
				     at all; naming anyone else is a request the save may
				     refuse, and refusing it here would only hide the reason. -->
				<!-- WHO the step asks. Users AND groups, because the step has
				     always been able to ask either and the field could only ever
				     say one word. Each option carries its own TYPE, so
				     `{type: 'group', id: 'bezwaar'}` is stored as a group and
				     nothing has to guess later. -->
				<NcSelect v-else-if="widgetFor(key) === 'principal'"
					:modelValue="principalOptions(key)"
					:options="principalChoicesFor(key)"
					:inputLabel="labelFor(key)"
					:loading="principalsLoading"
					:multiple="true"
					keepOpen
					:placeholder="t('nextcloud-vue', 'Search people and groups…')"
					:data-testid="`flow-node-principal-${key}`"
					@search="searchPrincipals"
					@update:modelValue="setPrincipals(key, $event)" />

				<NcSelect v-else-if="widgetFor(key) === 'user'"
					:modelValue="userOption(key)"
					:options="userOptions"
					:inputLabel="labelFor(key)"
					:loading="usersLoading"
					:placeholder="t('nextcloud-vue', 'Pick a user…')"
					@update:modelValue="setKey(key, $event ? $event.id : '')" />

				<NcTextField v-else
					:modelValue="String(draft.config[key] ?? '')"
					:label="labelFor(key)"
					:helperText="hintFor(key)"
					@update:modelValue="setKey(key, $event)" />

				<!-- Who declared the identity this trigger runs as. The server
				     writes `runAsDeclaredBy` at save time, so it is shown, never
				     edited. -->
				<p v-if="key === 'runAs' && runAsDeclaration"
					class="cn-flow-node-edit__field-help"
					data-testid="flow-node-runas-declarer">
					{{ runAsDeclaration }}
				</p>
				<NcButton v-if="key === 'runAs' && canTakeOverDeclaration"
					variant="secondary"
					:disabled="takingOver"
					data-testid="flow-node-runas-takeover"
					@click="takeOverDeclaration">
					{{ t('nextcloud-vue', 'Take over declaration') }}
				</NcButton>
				<p v-if="key === 'runAs' && takeOverMessage"
					class="cn-flow-node-edit__field-help"
					role="status"
					data-testid="flow-node-runas-takeover-result">
					{{ takeOverMessage }}
				</p>
			</div>

			<p v-if="!formKeys.length" class="cn-flow-node-edit__hint">
				{{ t('nextcloud-vue', 'This step has no options.') }}
			</p>

			<!-- The whole document, for anything the fields above cannot say.
			     Collapsed: the fields ARE the interface; this is the escape
			     hatch that keeps every present and future key reachable.

			     HIDDEN when it can reach nothing. A step the engine declares no
			     options for, carrying no config, was showing "This step has no
			     options" and then — as the only thing on the dialog you could
			     actually touch — a JSON editor containing `{}`. That reads as
			     "configuring this needs JSON", which is both wrong and the
			     opposite of what the form is for. An escape hatch with nothing
			     to escape to is not an advanced feature; it is noise on the
			     simplest step in the editor. -->
			<details v-if="canEditAsJson" class="cn-flow-node-edit__advanced">
				<summary>{{ t('nextcloud-vue', 'Advanced: edit as JSON') }}</summary>
				<NcTextArea :modelValue="advancedJson"
					:label="t('nextcloud-vue', 'Configuration (JSON)')"
					:error="advancedError !== null"
					:helperText="advancedError || t('nextcloud-vue', 'The full configuration document. The fields above update along.')"
					rows="8"
					@update:modelValue="onAdvancedInput" />
			</details>
		</div>

		<template #actions>
			<!-- Shell footer order (REQ-DG-025): the destructive action is tertiary, at the start. -->
			<div class="cn-dialog__tertiary">
				<NcButton variant="error" @click="removeStep">
					{{ t('nextcloud-vue', 'Remove step') }}
				</NcButton>
			</div>
			<NcButton data-cn-dialog-cancel @click="cancel">
				{{ t('nextcloud-vue', 'Cancel') }}
			</NcButton>
			<NcButton variant="primary" :disabled="hasErrors" @click="done">
				{{ t('nextcloud-vue', 'Done') }}
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import { getCurrentUser } from '@nextcloud/auth'
import axios from '@nextcloud/axios'
import { generateOcsUrl, generateUrl } from '@nextcloud/router'
import {
	NcButton,
	NcCheckboxRadioSwitch,
	NcNoteCard,
	NcSelect,
	NcTextArea,
	NcTextField,
} from '@nextcloud/vue'
import CnCronField from '../components/CnCronField/CnCronField.vue'
import CnDialog from '../components/CnDialog/CnDialog.vue'
import { useFlowStore } from '../composables/useFlowStore.js'
import { hasStaticOptions, normaliseSelectOptions } from '../utils/selectOptions.js'

/** The verbs an HTTP-shaped `method` option can take. */
/**
 * The config keys that name WHO a step asks.
 *
 * These are the fields that carried a bare name and meant a user OR a group.
 * `runAs` is deliberately NOT here: it names the identity the step runs as,
 * which is a different question with a different answer type.
 */
const PRINCIPAL_KEYS = [
	'assignee',
	'candidates',
	'candidateUsers',
	'candidateGroups',
	'candidateRole',
	'routingFallback',
]

const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']

// Written by OpenRegister's FlowTriggerValidator at save time: who declared the trigger's `runAs`.
const RUN_AS_DECLARED_BY = 'runAsDeclaredBy'

/**
 * CnFlowNodeEditModal — edit one flow step through a real form.
 *
 * One field per option the ENGINE declares for the step (the catalogue's
 * `configKeys`), plus any key already present on the node, each rendered with
 * a widget that follows the value: switches for booleans, a number field for
 * numbers, a JSON area for structured values, a method picker for `method`.
 * The catalogue publishes no per-key schema, so the widgets are derived — and
 * an Advanced section keeps the whole document editable, which is what keeps
 * every present and future key reachable without this dialog knowing it.
 *
 * Edits land on a DRAFT: Done commits it to `useFlowStore`, Cancel discards
 * it. Opened by setting `useFlowStore().editingNodeId`; hosted by
 * CnFlowDetail so it exists wherever the canvas does.
 */
export default {
	name: 'CnFlowNodeEditModal',

	components: {
		CnCronField,
		NcButton,
		NcCheckboxRadioSwitch,
		NcNoteCard,
		CnDialog,
		NcSelect,
		NcTextArea,
		NcTextField,
	},

	setup() {
		return { store: useFlowStore() }
	},

	data() {
		const node = useFlowStore().editingNode || { config: {} }

		return {
			HTTP_METHODS,

			// Everybody a step could ask, and whether that lookup is in
			// flight. Empty is a legitimate resting state: a stored reference
			// still shows, because it is synthesised rather than looked up.
			principals: [],
			principalsLoading: false,
			principalQuery: '',

			// Users for a `runAs`-shaped field, and whether that request is in
			// flight. Empty is a legitimate resting state: the picker still
			// offers the current user, so a schedule is authorable even when
			// the user list cannot be read.
			users: [],
			usersLoading: false,

			// The draft the form edits. Committed on Done, discarded on Cancel.
			draft: {
				join: node.join === true,
				name: node.name || node.label || '',
				conditionMode: ['skip', 'drop'].includes(node.conditionMode) ? node.conditionMode : '',
				conditionText: node.condition === undefined || node.condition === null ? '' : JSON.stringify(node.condition, null, 2),
				config: JSON.parse(JSON.stringify(node.config || {})),
			},

			// Per-key raw text while a JSON-valued field is mid-edit, so typing
			// is not reformatted under the cursor.
			jsonDrafts: {},
			jsonErrors: {},

			// Options per select field, loaded from the `optionsFrom` URL the
			// OWNING APP declares for it in the node's configForm.
			selectOptions: {},
			selectLoading: {},

			advancedDraft: null,
			advancedError: null,

			// "Take over declaration": in flight, and what the server answered.
			takingOver: false,
			takeOverMessage: '',
		}
	},

	computed: {
		/**
		 * The address and key the last save issued for this step, when it is
		 * an incoming-webhook trigger that got a new key; else null.
		 *
		 * @spec openspec/changes/flow-calendar-and-webhook-triggers/specs/flow-engine/spec.md#requirement-an-incoming-webhook-trigger-starts-a-flow-from-a-signed-call-by-another-system
		 * @return {{address: string, secret: string}|null} The issued hook.
		 */
		issuedHook() {
			const hook = (this.store.issuedWebhookSecrets || {})[this.store.editingNodeId]
			return hook && typeof hook.secret === 'string' ? hook : null
		},

		/**
		 * @return {object} The node being edited. Falls back to an empty shape
		 *   so a dialog outliving its node cannot throw mid-render.
		 */
		node() {
			return this.store.editingNode || { type: '', config: {} }
		},

		/**
		 * @return {object|null} The catalogue entry for this node's type.
		 */
		entry() {
			return this.store.catalogEntry(this.node.type)
		},

		/**
		 * @return {number} How many connections end at this step.
		 */
		incomingCount() {
			const id = this.node.id
			if (id === undefined || id === null) {
				return 0
			}

			return (this.store.edges || []).filter((edge) => (edge.target ?? edge.to) === id).length
		},

		/**
		 * @return {string} The dialog title: the step's human name.
		 */
		typeLabel() {
			return this.entry ? (this.entry.displayName || this.entry.id) : (this.node.type || '—')
		},

		/**
		 * The node's per-field declarations from the catalogue's `configForm`
		 * ({key, label, type, help, required, optionsFrom, options}), keyed by config
		 * key. `configKeys` is the degraded form. Either way the node's OWNER
		 * declares the vocabulary — this dialog never invents fields.
		 *
		 * @return {object} key → field declaration.
		 */
		fieldSpecs() {
			const specs = {}
			for (const field of (this.entry?.configForm || [])) {
				if (field && field.key) {
					specs[field.key] = field
				}
			}

			return specs
		},

		/**
		 * The keys the form renders: the declared vocabulary first, in its
		 * order — `configForm` beats `configKeys` where both exist, keys only
		 * one names are still rendered — then any key already set that neither
		 * declares. `$`-prefixed keys are authoring annotations and stay in
		 * Advanced.
		 *
		 * @return {Array<string>} The keys.
		 */
		/**
		 * Whether the raw-JSON escape hatch has anything to reach.
		 *
		 * True when the step declares options, or when the node already carries
		 * config the form does not render. False for a step with neither, where
		 * the hatch would only ever show an empty document.
		 *
		 * @return {boolean} Whether to offer the JSON editor.
		 */
		canEditAsJson() {
			if (this.formKeys.length > 0) {
				return true
			}

			return Object.keys(this.draft.config || {}).length > 0
		},

		/**
		 * The signed-in user's id, or '' when there is no session.
		 *
		 * @return {string} The uid.
		 */
		currentUid() {
			return String(getCurrentUser()?.uid || '')
		},

		/**
		 * The users offered for a `runAs` field.
		 *
		 * The current user is always present, and first. Naming yourself asserts
		 * no delegation at all, so it is the one choice the server can never
		 * refuse — which makes it both the right default and the right fallback
		 * when the user list could not be read.
		 *
		 * @return {Array<object>} The options.
		 */
		userOptions() {
			const me = this.currentUid
			const mine = me === '' ? [] : [{ id: me, label: t('nextcloud-vue', '{uid} (you)', { uid: me }) }]

			return [...mine, ...this.users.filter((user) => user.id !== me)]
		},

		/**
		 * Everybody the picker can currently offer, users and groups together.
		 *
		 * @return {Array<object>} The options.
		 */
		principalChoices() {
			return this.principals
		},

		/**
		 * The line under the `runAs` picker naming who declared it, or '' when the server recorded no declarer.
		 *
		 * @return {string} The line.
		 */
		runAsDeclaration() {
			const runAs = String(this.draft.config.runAs ?? '')
			const declaredBy = String(this.draft.config[RUN_AS_DECLARED_BY] ?? '')
			if (runAs === '' || declaredBy === '') {
				return ''
			}

			return this.t('nextcloud-vue', 'Runs as {user}, declared by {declarer}', { user: runAs, declarer: declaredBy })
		},

		/**
		 * Whether the signed-in user may try to take over the runAs declaration:
		 * the stored flow has one and someone else made it.
		 *
		 * @return {boolean} True when the action is offered.
		 */
		canTakeOverDeclaration() {
			const declaredBy = String(this.draft.config[RUN_AS_DECLARED_BY] ?? '')
			const flowId = this.store.flow?.uuid || this.store.flow?.id
			return Boolean(flowId) && this.runAsDeclaration !== '' && declaredBy !== this.currentUid
		},

		formKeys() {
			const fromForm = (this.entry?.configForm || []).map((f) => f.key).filter(Boolean)
			const declared = [
				...fromForm,
				...(this.entry?.configKeys || []).filter((k) => !fromForm.includes(k)),
			]
			// `runAsDeclaredBy` is written by the server, not the author: it shows under `runAs`, not as a field.
			const present = Object.keys(this.draft.config).filter((k) => !k.startsWith('$') && k !== RUN_AS_DECLARED_BY && !declared.includes(k))

			return [...declared, ...present]
		},

		/**
		 * @return {string} The draft config as pretty JSON, for Advanced.
		 */
		advancedJson() {
			if (this.advancedDraft !== null) {
				return this.advancedDraft
			}

			return JSON.stringify(this.draft.config, null, 2)
		},

		/**
		 * @return {boolean} Whether any field holds unparseable JSON.
		 */
		hasErrors() {
			return this.advancedError !== null || Object.keys(this.jsonErrors).length > 0 || this.conditionError !== null
		},

		/**
		 * @return {Array<{value: string, label: string}>} The three answers to "which items".
		 */
		conditionModes() {
			return [
				{ value: '', label: this.t('nextcloud-vue', 'Every item') },
				{ value: 'skip', label: this.t('nextcloud-vue', 'Only items that match, the others pass on unchanged') },
				{ value: 'drop', label: this.t('nextcloud-vue', 'Only items that match, the others are dropped') },
			]
		},

		/**
		 * @return {string|null} Why the condition cannot be saved, or null.
		 */
		conditionError() {
			if (this.draft.conditionMode === '') {
				return null
			}

			const text = this.draft.conditionText.trim()
			if (text === '') {
				return this.t('nextcloud-vue', 'Write the condition the items must meet.')
			}

			let parsed
			try {
				parsed = JSON.parse(text)
			} catch {
				return this.t('nextcloud-vue', 'The condition is not valid JSON.')
			}

			if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
				return this.t('nextcloud-vue', 'The condition must be an expression object, not a list or a single value.')
			}

			return null
		},
	},

	created() {
		// Select fields need their options; everything else is local.
		for (const [key, spec] of Object.entries(this.fieldSpecs)) {
			if (hasStaticOptions(spec)) {
				this.selectOptions = { ...this.selectOptions, [key]: normaliseSelectOptions(spec.options) }
			} else if (spec?.type === 'select' && spec?.optionsFrom) {
				this.loadSelectOptions(key, spec)
			}
		}

		if (this.formKeys.some((key) => this.widgetFor(key) === 'principal')) {
			// An empty search returns the first page, so the picker opens with
			// something in it rather than an empty box the author has to guess
			// how to fill.
			this.searchPrincipals('')
		}

		if (this.formKeys.some((key) => this.widgetFor(key) === 'user')) {
			this.loadUsers()
		}
	},

	methods: {
		/**
		 * Take over the flow's runAs declaration through the server, then show
		 * the new declarer under the picker, or why the server refused.
		 *
		 * @spec openspec/changes/flow-runas-takeover/specs/flow-node-editor/spec.md#requirement-a-runas-declaration-can-be-taken-over-from-the-editor-and-the-flow-list
		 * @return {Promise<void>}
		 */
		async takeOverDeclaration() {
			const flowId = String(this.store.flow?.uuid || this.store.flow?.id || '')
			const caller = this.currentUid
			this.takingOver = true
			try {
				const [result] = await this.store.redeclareRunAs([flowId], caller)
				if (result?.status !== 'ok') {
					this.takeOverMessage = this.t('nextcloud-vue', 'Not taken over: {reason}', { reason: result?.detail || result?.reason || '' })
					return
				}

				if (String(this.draft.config.runAs ?? '') === caller) {
					delete this.draft.config[RUN_AS_DECLARED_BY]
					this.takeOverMessage = this.t('nextcloud-vue', 'The declaration is dropped: this flow now runs as you.')
					return
				}

				this.draft.config[RUN_AS_DECLARED_BY] = caller
				this.takeOverMessage = this.t('nextcloud-vue', 'You now declare this flow\'s runAs.')
			} finally {
				this.takingOver = false
			}
		},

		/**
		 * Load the users a `runAs` field can name.
		 *
		 * Failure is not surfaced. The picker always offers the current user —
		 * see `userOptions` — so a failed lookup costs the author the ability to
		 * DELEGATE, not the ability to author a schedule at all. Blocking the
		 * dialog on it would be a worse trade.
		 *
		 * @return {Promise<void>}
		 */
		/**
		 * The stored references on a field, as options the select can show.
		 *
		 * 🔴 A REFERENCE THE CURRENT USER CANNOT SEE MUST STILL SHOW. The
		 * autocomplete endpoint answers with what THIS author may look up, and
		 * a delegation is routinely to somebody they cannot. If an unmatched
		 * reference rendered as nothing, opening a step and pressing Done would
		 * silently clear it — a save that deletes the assignment while
		 * appearing to change nothing.
		 *
		 * So every stored reference is synthesised into an option whether or
		 * not the lookup found it, exactly as the single-user picker already
		 * does for an unseen uid.
		 *
		 * @param {string} key The config key.
		 * @return {Array<object>} The selected options.
		 */
		/**
		 * The principal types the server declares for a field
		 * (`principalTypes`, the resolver registry's types). A field that
		 * declares none keeps people and groups.
		 *
		 * @param {string} key The config key.
		 * @return {string[]} The types.
		 * @spec openspec/changes/flow-typed-principals/tasks.md#task-5.3
		 */
		principalTypesFor(key) {
			const declared = this.fieldSpecs[key]?.principalTypes
			if (!Array.isArray(declared)) {
				return ['user', 'group']
			}

			return declared.map((type) => String(type)).filter((type) => type !== '')
		},

		/**
		 * What the picker offers for one field: the people and groups the
		 * lookup found, kept to the types the server declares for the field,
		 * and for every other declared type (a position, a function, a case
		 * role, contributed by an app) the typed text as a reference of that
		 * type. The server's resolver registry is the option source; this
		 * editor does not keep its own list of types.
		 *
		 * @param {string} key The config key.
		 * @return {Array<object>} The options.
		 * @spec openspec/changes/flow-typed-principals/tasks.md#task-5.3
		 */
		principalChoicesFor(key) {
			const types = this.principalTypesFor(key)
			const found = this.principalChoices.filter((option) => types.includes(option.type))
			const query = String(this.principalQuery || '').trim()
			if (query === '') {
				return found
			}

			const typed = types
				.filter((type) => type !== 'user' && type !== 'group')
				.map((type) => ({ id: `${type}:${query}`, type, value: query, label: `${query} (${type})` }))

			return [...found, ...typed]
		},

		principalOptions(key) {
			return this.storedPrincipals(key).map((reference) => {
				const id = `${reference.type}:${reference.id}`
				const known = this.principals.find((option) => option.id === id)

				return known || {
					id,
					type: reference.type,
					value: reference.id,
					label: reference.id,
				}
			})
		},

		/**
		 * What a performer field currently holds, as `{type, id}` references.
		 *
		 * Reads both spellings, because both are stored across the fleet: a
		 * bare string (which has always meant a user or a group of that name),
		 * and a typed reference. A bare one is shown under the type the FIELD
		 * NAME implies, so a `candidateGroups` entry does not appear as a
		 * person.
		 *
		 * @param {string} key The config key.
		 * @return {Array<object>} The references.
		 */
		storedPrincipals(key) {
			const raw = this.draft.config[key]
			const bareType = key === 'candidateGroups' || key === 'candidateRole' ? 'group' : 'user'
			const list = Array.isArray(raw) ? raw : (raw === null || raw === undefined || raw === '' ? [] : [raw])

			return list
				.map((entry) => {
					if (typeof entry === 'string') {
						return entry.trim() === '' ? null : { type: bareType, id: entry.trim() }
					}
					if (entry && typeof entry === 'object') {
						const id = String(entry.id ?? entry.value ?? '').trim()

						return id === '' ? null : { type: String(entry.type || bareType), id }
					}

					return null
				})
				.filter(Boolean)
		},

		/**
		 * Write the picked references back onto the field.
		 *
		 * Always as typed references, never as bare strings: the whole point is
		 * that the document records which kind of thing was meant, so a save
		 * from this picker is never ambiguous again.
		 *
		 * @param {string} key The config key.
		 * @param {Array<object>} picked What the select handed back.
		 * @return {void}
		 */
		setPrincipals(key, picked) {
			const references = (picked || []).map((option) => ({
				type: option.type || 'user',
				id: option.value || String(option.id || '').split(':').slice(1).join(':'),
			})).filter((reference) => reference.id !== '')

			// A single-valued field keeps its shape: `assignee` is one
			// performer, and turning it into a list would change what the
			// engine reads.
			if (key === 'assignee' || key === 'routingFallback' || key === 'candidateRole') {
				this.setKey(key, references[0] || '')

				return
			}

			this.setKey(key, references)
		},

		/**
		 * Look people and groups up as the author types.
		 *
		 * 🔑 THE SAME ENDPOINT THE MENTION PICKER USES, with `shareTypes[]` 0
		 * AND 1 — users and groups. OpenRegister publishes no user list and the
		 * OCS user-listing API is admin-only, so this is the only source a
		 * non-admin author can read.
		 *
		 * ⚠️ IT DOES NOT DECIDE WHAT IS VALID. A type this editor cannot search
		 * — a position, a function, a case role — is still a legal reference,
		 * and the server's resolver registry is what says so. That is why a
		 * stored reference is synthesised rather than filtered against these
		 * results.
		 *
		 * @param {string} query What the author typed.
		 * @return {Promise<void>} When the lookup has settled.
		 */
		async searchPrincipals(query) {
			this.principalQuery = String(query || '')
			this.principalsLoading = true
			try {
				const response = await axios.get(
					generateOcsUrl('core/autocomplete/get'),
					{
						params: {
							search: String(query || ''),
							itemType: '',
							itemId: '',
							'shareTypes[]': [0, 1],
							limit: 50,
						},
						headers: { 'OCS-APIRequest': 'true', Accept: 'application/json' },
					},
				)

				const rows = response?.data?.ocs?.data || []
				this.principals = (Array.isArray(rows) ? rows : [])
					.map((row) => {
						const type = row.source === 'groups' ? 'group' : 'user'
						const id = String(row.id ?? '')

						return {
							id: `${type}:${id}`,
							type,
							value: id,
							label: `${String(row.label ?? id)}${type === 'group' ? this.t('nextcloud-vue', ' (group)') : ''}`,
						}
					})
					.filter((option) => option.value !== '')
			} catch {
				// A failed lookup must not clear what is already picked: the
				// selected options are synthesised from the document, not from
				// this list.
				this.principals = []
			} finally {
				this.principalsLoading = false
			}
		},

		async loadUsers() {
			this.usersLoading = true
			try {
				// Nextcloud's OWN autocomplete endpoint — the one the mention
				// picker uses. OpenRegister publishes no user list, and the OCS
				// user-listing API is admin-only, so this is the only source a
				// non-admin author can read. `shareTypes[]=0` restricts it to
				// users, keeping groups and circles out of a field that takes a
				// single uid.
				const response = await axios.get(
					generateOcsUrl('core/autocomplete/get'),
					{
						params: { search: '', itemType: '', itemId: '', 'shareTypes[]': 0, limit: 50 },
						headers: { 'OCS-APIRequest': 'true', Accept: 'application/json' },
					},
				)

				const rows = response?.data?.ocs?.data || []
				this.users = (Array.isArray(rows) ? rows : [])
					.filter((row) => row.source === 'users')
					.map((row) => ({ id: String(row.id ?? ''), label: String(row.label ?? row.id ?? '') }))
					.filter((row) => row.id !== '')
			} catch {
				this.users = []
			} finally {
				this.usersLoading = false
			}
		},

		/**
		 * The selected user for a key, synthesised when it is not in the list.
		 *
		 * A stored uid the current user cannot see must still SHOW. Dropping it
		 * would make the field look empty and a save would then clear a
		 * delegation the author never touched.
		 *
		 * @param {string} key The config key.
		 * @return {object|null} The option.
		 */
		userOption(key) {
			const value = String(this.draft.config[key] ?? '')
			if (value === '') {
				return null
			}

			return this.userOptions.find((option) => option.id === value) || { id: value, label: value }
		},

		/**
		 * Which widget a key gets: the owner's declaration first, the VALUE
		 * second, the key's name last.
		 *
		 * @param {string} key The config key.
		 * @return {string} 'select' | 'switch' | 'number' | 'textarea' | 'list' | 'json' | 'method' | 'text'
		 */
		widgetFor(key) {
			const spec = this.fieldSpecs[key]
			if (spec?.type === 'select' && (spec?.optionsFrom || hasStaticOptions(spec))) {
				return 'select'
			}
			if (spec?.type === 'boolean') {
				return 'switch'
			}
			if (spec?.type === 'number') {
				return 'number'
			}
			if (spec?.type === 'textarea') {
				return 'textarea'
			}
			// A list of names and a keyed structure: declared by the owner so
			// an UNSET key gets the right widget, not a text box whose string
			// the engine then refuses.
			if (spec?.type === 'list') {
				return 'list'
			}
			if (spec?.type === 'object') {
				return 'json'
			}

			// Keyed on the engine's own declaration where it makes one, and on
			// the key name otherwise. `cron` and `runAs` are the schedule
			// trigger's required vocabulary — a bare text box for either is a
			// schedule that fails at 03:00, with nobody watching.
			if (spec?.type === 'cron' || spec?.format === 'cron' || key === 'cron') {
				return 'cron'
			}
			// 🔴 `runAs` KEEPS THE SINGLE-USER PICKER. It is not a performer:
			// it names the identity the step RUNS AS, the server decides
			// whether this author may delegate to it, and a group cannot be
			// one. Checked BEFORE the principal branch so a step that declares
			// `runAs` as a principal cannot widen it.
			if (key === 'runAs') {
				return 'user'
			}

			// Who the step ASKS. Keyed on the engine's own declaration where it
			// makes one, and on the performer key names otherwise — those are
			// the fields that carried a bare name and meant a user OR a group.
			if (spec?.type === 'principal' || PRINCIPAL_KEYS.includes(key)) {
				return 'principal'
			}

			if (spec?.type === 'user') {
				return 'user'
			}

			const value = this.draft.config[key]
			if (typeof value === 'boolean') {
				return 'switch'
			}
			if (typeof value === 'number') {
				return 'number'
			}
			if (value !== null && value !== undefined && typeof value === 'object') {
				return 'json'
			}
			if (key === 'method') {
				return 'method'
			}

			return 'text'
		},

		/**
		 * The picker option matching a select field's stored value —
		 * synthesised from the raw value when it is not in the loaded options,
		 * so an existing configuration is never blanked.
		 *
		 * @param {string} key The config key.
		 * @return {object|null} The selected option.
		 */
		selectedOption(key) {
			const value = this.draft.config[key]
			if (value === undefined || value === null || value === '') {
				return null
			}

			const options = this.selectOptions[key] || []
			return options.find((o) => o.id === value) || { id: value, label: String(value) }
		},

		/**
		 * Load the pickable choices for one select field, from the URL its
		 * owning app declared (`optionsFrom`).
		 *
		 * Accepts `{results: [...]}` or a bare array; items as `{id, label}`,
		 * `{value, label}`, or OpenRegister objects (uuid from `@self`, label
		 * from name/title) — the app owns the endpoint, this dialog only has
		 * to read it.
		 *
		 * @param {string} key  The config key.
		 * @param {object} spec The field declaration carrying `optionsFrom`.
		 * @return {Promise<void>}
		 */
		async loadSelectOptions(key, spec) {
			this.selectLoading = { ...this.selectLoading, [key]: true }
			try {
				const url = String(spec.optionsFrom)
				const response = await axios.get(url.startsWith('/') && !url.startsWith('/apps') && !url.startsWith('/index.php')
					? generateUrl(url)
					: url)
				const rows = Array.isArray(response.data) ? response.data : (response.data?.results || [])
				const options = normaliseSelectOptions(rows)
				this.selectOptions = { ...this.selectOptions, [key]: options }
			} catch (error) {
				// A picker that could not load degrades to showing the stored
				// value; the Advanced editor still reaches everything.
				// eslint-disable-next-line no-console -- diagnostic for a failure this code already degrades from
				console.error(`cn-flow: could not load options for "${key}"`, error)
			} finally {
				this.selectLoading = { ...this.selectLoading, [key]: false }
			}
		},

		/**
		 * A key as a field label: the owner's translated `label` when the
		 * configForm declares one, else `sourceId` → `Source id`.
		 *
		 * @param {string} key The config key.
		 * @return {string} The label.
		 */
		labelFor(key) {
			const declared = this.fieldSpecs[key]?.label
			if (declared) {
				return declared
			}

			const spaced = key
				.replace(/[_-]+/g, ' ')
				.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
				.toLowerCase()

			return spaced.charAt(0).toUpperCase() + spaced.slice(1)
		},

		/**
		 * The helper line under a field: the owner's `help` (prefixed when the
		 * field is required), else the built-in hints for keys that earn one.
		 *
		 * @param {string} key The config key.
		 * @return {string|undefined} The helper line.
		 */
		hintFor(key) {
			const spec = this.fieldSpecs[key]
			if (spec?.help) {
				return spec.required === true
					? `${this.t('nextcloud-vue', 'Required.')} ${spec.help}`
					: spec.help
			}
			if (spec?.required === true) {
				return this.t('nextcloud-vue', 'Required.')
			}
			if (key === 'cron') {
				return this.t('nextcloud-vue', 'For example 0 9 * * 1: 09:00 every Monday.')
			}

			return undefined
		},

		/**
		 * @param {string} key   The config key.
		 * @param {unknown}      value The new value.
		 * @return {void}
		 */
		setKey(key, value) {
			this.draft.config = { ...this.draft.config, [key]: value }
			this.advancedDraft = null
			this.advancedError = null
		},

		/**
		 * Remove a key from the step's config, for a field emptied on purpose.
		 *
		 * @param {string} key The config key.
		 * @return {void}
		 */
		unsetKey(key) {
			const rest = { ...this.draft.config }
			delete rest[key]
			this.draft.config = rest
			this.advancedDraft = null
			this.advancedError = null
		},

		/**
		 * A list field's stored names, whatever shape the value has today.
		 *
		 * @param {string} key The config key.
		 * @return {string[]} The names.
		 */
		listValue(key) {
			const value = this.draft.config[key]
			if (Array.isArray(value)) {
				return value.map((name) => String(name))
			}

			return value === undefined || value === null || value === '' ? [] : [String(value)]
		},

		/**
		 * Store a list field's names; an empty list removes the key.
		 *
		 * @param {string} key    The config key.
		 * @param {Array} picked The chips, as strings or `{ label }` options.
		 * @return {void}
		 */
		setListKey(key, picked) {
			const names = (picked || [])
				.map((entry) => String(entry && typeof entry === 'object' ? (entry.label ?? entry.id ?? '') : entry).trim())
				.filter((name, index, all) => name !== '' && all.indexOf(name) === index)
			if (names.length === 0) {
				this.unsetKey(key)
				return
			}

			this.setKey(key, names)
		},

		/**
		 * @param {string} key  The config key.
		 * @param {string} text The number field's text.
		 * @return {void}
		 */
		setNumberKey(key, text) {
			const parsed = Number(text)
			this.setKey(key, Number.isFinite(parsed) ? parsed : text)
		},

		/**
		 * @param {string} key The config key.
		 * @return {string} The key's value as JSON text, or its mid-edit draft.
		 */
		jsonDraftFor(key) {
			if (this.jsonDrafts[key] !== undefined) {
				return this.jsonDrafts[key]
			}

			return JSON.stringify(this.draft.config[key], null, 2)
		},

		/**
		 * Parse one JSON-valued field, keeping the last valid value on error.
		 *
		 * @param {string} key  The config key.
		 * @param {string} text The raw JSON text.
		 * @return {void}
		 */
		setJsonKey(key, text) {
			this.jsonDrafts = { ...this.jsonDrafts, [key]: text }
			if (this.fieldSpecs[key]?.type === 'object' && String(text ?? '').trim() === '') {
				const rest = { ...this.jsonErrors }
				delete rest[key]
				this.jsonErrors = rest
				this.unsetKey(key)
				return
			}
			try {
				const parsed = JSON.parse(text)
				const rest = { ...this.jsonErrors }
				delete rest[key]
				this.jsonErrors = rest
				this.setKey(key, parsed)
			} catch {
				this.jsonErrors = {
					...this.jsonErrors,
					[key]: this.t('nextcloud-vue', 'Not valid JSON, so this option keeps its previous value.'),
				}
			}
		},

		/**
		 * Parse the whole document, keeping the last valid draft on error.
		 *
		 * @param {string} text The raw JSON text.
		 * @return {void}
		 */
		onAdvancedInput(text) {
			this.advancedDraft = text
			try {
				const parsed = JSON.parse(text || '{}')
				if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
					this.advancedError = this.t('nextcloud-vue', 'A step configuration must be a JSON object.')
					return
				}

				this.advancedError = null
				this.draft.config = parsed
				this.jsonDrafts = {}
				this.jsonErrors = {}
			} catch (error) {
				// Name the parse error, so the author can find the broken spot.
				this.advancedError = this.t('nextcloud-vue', 'Not valid JSON ({error}), so the configuration keeps its previous value.', { error: error.message })
			}
		},

		/**
		 * Commit the draft and close.
		 *
		 * @return {void}
		 */
		done() {
			const id = this.store.editingNodeId
			if (id !== null) {
				this.store.setNodeConfigById(id, this.draft.config)
				this.store.setNodeName(id, this.draft.name)
				this.store.setNodeCondition(
					id,
					this.draft.conditionMode === '' ? null : JSON.parse(this.draft.conditionText),
					this.draft.conditionMode === '' ? null : this.draft.conditionMode,
				)
				if (this.incomingCount >= 2) {
					this.store.setNodeJoin(id, this.draft.join)
				}
			}
			this.store.editingNodeId = null
		},

		/**
		 * Discard the draft and close.
		 *
		 * @return {void}
		 */
		cancel() {
			this.store.editingNodeId = null
		},

		/**
		 * Remove the step entirely and close.
		 *
		 * @return {void}
		 */
		removeStep() {
			const id = this.store.editingNodeId
			this.store.editingNodeId = null
			if (id !== null) {
				this.store.removeNode(id)
			}
		},
	},
}
</script>

<style scoped>
.cn-flow-node-edit__webhook {
	display: grid;
	grid-template-columns: max-content 1fr;
	gap: 2px 12px;
	margin: 8px 0 0;
}

.cn-flow-node-edit__webhook dd {
	margin: 0;
	word-break: break-all;
}

.cn-flow-node-edit {
	display: flex;
	flex-direction: column;
	gap: 12px;
	padding-block-end: 8px;
}

.cn-flow-node-edit__description {
	color: var(--color-text-maxcontrast);
}

.cn-flow-node-edit__id,
.cn-flow-node-edit__hint {
	font-size: 0.85em;
	color: var(--color-text-maxcontrast);
}

/* Full width, like the text fields around it: at its natural width the
   picker cut every option label in half. */
.cn-flow-node-edit__select {
	width: 100%;
}

.cn-flow-node-edit__condition {
	border: none;
	padding: 0;
	margin-inline: 0;
}

.cn-flow-node-edit__legend {
	font-weight: bold;
	padding: 0;
}

.cn-flow-node-edit__field-help {
	margin: 4px 0 0;
	padding-inline-start: 8px;
	font-size: 0.85em;
	color: var(--color-text-maxcontrast);
}

.cn-flow-node-edit__advanced summary {
	cursor: pointer;
	color: var(--color-text-maxcontrast);
	margin-block-end: 8px;
}
</style>
