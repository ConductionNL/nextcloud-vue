<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div
		class="cn-action-buttons"
		:class="{ 'cn-action-buttons--menu': display === 'menu' }"
		data-testid="cn-action-buttons">
		<!-- `display: "menu"` keeps every dialog below but renders no buttons of
		     its own: the host draws the entries as NcActionButtons inside an
		     overflow menu instead, driven by the `entries` event. NcActions
		     keeps only NcAction* vnodes out of its default slot, so this
		     component cannot be placed in the menu itself.
		     That mode is enforced in `barActions` / `overflowActions`, which
		     both answer empty for it — so `inline` only means anything while
		     this component is the one drawing. -->
		<template v-for="entry in barActions">
			<!-- Toggle: a stateful two-way state button (GET on mount, write on
			     click, optimistic + revert). Rendered inline, never dispatched. -->
			<NcButton
				v-if="entry.type === 'toggle'"
				:key="entry.id"
				:variant="toggleState[entry.id] ? 'primary' : 'secondary'"
				:disabled="Boolean(togglePending[entry.id])"
				:data-testid="`cn-action-toggle-${entry.id}`"
				:aria-pressed="String(Boolean(toggleState[entry.id]))"
				@click="onToggleClick(entry)">
				<template v-if="entry.icon" #icon>
					<CnIcon v-if="isMdiIconName(entry.icon)" :name="entry.icon" :size="20" />
					<span v-else :class="entry.icon" />
				</template>
				{{ tr(toggleState[entry.id] ? (entry.labelOn || entry.label) : (entry.labelOff || entry.label)) }}
			</NcButton>
			<!-- An entry that goes to a URL is a LINK, not a button that calls
			     the browser. NcButton renders an anchor when given `href`, so it
			     keeps the cluster's styling while the browser supplies the
			     pointer, the focus ring, middle-click and "open in new tab" —
			     none of which a click handler can offer. -->
			<NcButton
				v-else-if="entry.href"
				:key="entry.id"
				:variant="buttonVariant(entry)"
				:class="buttonClass(entry)"
				:href="entry.href"
				:target="linkTargetOf(entry)"
				:data-testid="`cn-action-${entry.id}`"
				@click="onLinkClick(entry, $event)">
				<template v-if="entry.icon" #icon>
					<CnIcon v-if="isMdiIconName(entry.icon)" :name="entry.icon" :size="20" />
					<span v-else :class="entry.icon" />
				</template>
				{{ labelOf(entry) }}
			</NcButton>
			<!-- Everything else: a plain action button routed through the shared
			     dispatcher (api-call / open-form / navigate / open-modal / refresh),
			     confirm-gated first when the action asks for it. -->
			<!-- `variant`, NOT `type`. NcButton carries both: `type` is the
			     native button type (default "button") and `variant` is the
			     styling. Binding the descriptor's variant to `type` set an
			     invalid native type and left `variant` at its "secondary"
			     default, so `variant: "primary"` / `"error"` had never once
			     rendered — silently, since an unknown native type is ignored. -->
			<NcButton
				v-else
				:key="entry.id"
				:variant="buttonVariant(entry)"
				:class="buttonClass(entry)"
				:disabled="isDisabled(entry)"
				:title="disabledReason(entry) || undefined"
				:data-testid="`cn-action-${entry.id}`"
				@click="onActionClick(entry)">
				<template v-if="entry.icon" #icon>
					<CnIcon v-if="isMdiIconName(entry.icon)" :name="entry.icon" :size="20" />
					<span v-else :class="entry.icon" />
				</template>
				{{ labelOf(entry) }}
			</NcButton>
			<!-- Sub-actions. Its OWN chevron rather than entries folded into the
			     overflow below, because NcActions cannot nest — and a grouped
			     dropdown is the point of declaring children (a version list
			     flattened into the page's one menu grows without bound). The
			     parent's own button above still renders alongside this chevron —
			     a parent meant only to group children needs a real `handler` (or
			     `href`/other type) of its own, or its button dispatches nothing. -->
			<NcActions
				v-if="hasChildren(entry)"
				:key="`${entry.id}-children`"
				:menuName="childMenuName(entry)"
				:data-testid="`cn-action-children-${entry.id}`">
				<template v-for="child in visibleChildren(entry)">
					<NcActionLink
						v-if="child.href"
						:key="`${child.id}-link`"
						:href="child.href"
						:target="linkTargetOf(child)"
						:data-testid="`cn-action-${child.id}`"
						@click="onLinkClick(child, $event)">
						<template v-if="child.icon" #icon>
							<CnIcon v-if="isMdiIconName(child.icon)" :name="child.icon" :size="20" />
							<span v-else :class="child.icon" />
						</template>
						{{ labelOf(child) }}
					</NcActionLink>
					<NcActionButton
						v-else
						:key="child.id"
						:disabled="isDisabled(child)"
						:description="disabledReason(child) || undefined"
						:data-testid="`cn-action-${child.id}`"
						@click="onActionClick(child)">
						<template v-if="child.icon" #icon>
							<CnIcon v-if="isMdiIconName(child.icon)" :name="child.icon" :size="20" />
							<span v-else :class="child.icon" />
						</template>
						{{ labelOf(child) }}
					</NcActionButton>
				</template>
			</NcActions>
		</template>

		<!-- Overflow. Only ever rendered when `inline` is set, so a consumer
		     that never asked for a limit keeps every action as a button. -->
		<NcActions
			v-if="overflowActions.length > 0"
			:menuName="overflowOnly ? undefined : overflowMenuName"
			:aria-label="overflowOnly ? overflowTriggerLabel : undefined"
			:forceMenu="true"
			data-testid="cn-action-buttons-overflow">
			<template v-for="entry in overflowActions">
				<NcActionLink
					v-if="entry.href"
					:key="`${entry.id}-link`"
					:href="entry.href"
					:target="linkTargetOf(entry)"
					:data-testid="`cn-action-${entry.id}`"
					@click="onLinkClick(entry, $event)">
					<template v-if="entry.icon" #icon>
						<CnIcon v-if="isMdiIconName(entry.icon)" :name="entry.icon" :size="20" />
						<span v-else :class="entry.icon" />
					</template>
					{{ labelOf(entry) }}
				</NcActionLink>
				<NcActionButton
					v-else
					:key="entry.id"
					:disabled="isDisabled(entry)"
					:description="disabledReason(entry) || undefined"
					:data-testid="`cn-action-${entry.id}`"
					@click="onActionClick(entry)">
					<template v-if="entry.icon" #icon>
						<CnIcon v-if="isMdiIconName(entry.icon)" :name="entry.icon" :size="20" />
						<span v-else :class="entry.icon" />
					</template>
					{{ labelOf(entry) }}
				</NcActionButton>
			</template>
		</NcActions>

		<!-- Confirm gate for a confirm:true action (reuses CnConfirmDialog). -->
		<CnConfirmDialog
			v-if="confirmEntry"
			ref="confirmDialog"
			:dialogTitle="tr(confirmEntry.confirmTitle || confirmEntry.label)"
			:message="confirmMessageText"
			:variant="confirmEntry.variant === 'error' ? 'error' : 'primary'"
			v-bind="confirmButtonProps"
			@confirm="onConfirmProceed"
			@close="confirmEntry = null">
			<pre v-if="apiCallPreview" class="cn-action-buttons__preview" data-testid="cn-action-buttons-preview">{{ apiCallPreview.text }}</pre>
		</CnConfirmDialog>

		<!-- Schema-driven create dialog for an open-form action. The plain
		     form is the default: the properties/JSON table is a power-user
		     surface, and a header button that says "New case" is aimed at
		     someone filing one, not at someone inspecting the schema. Set
		     `advanced: true` on the action to get the table back. -->
		<CnFormDialog
			v-if="formEntry && formSchema && !formEntry.advanced"
			ref="formDialog"
			:schema="formSchema"
			:item="formItem"
			:register="formRegister"
			:initialData="formInitialValues || {}"
			:dialogTitle="tr(formEntry.formTitle) || ''"
			:eyebrow="tr(formEntry.formEyebrow) || ''"
			:subtitle="tr(formEntry.formSubtitle) || ''"
			:confirmLabel="tr(formEntry.formConfirmLabel) || ''"
			:includeFields="formEntry.includeFields || null"
			:excludeFields="formEntry.excludeFields || []"
			:fieldOverrides="formEntry.fieldOverrides || {}"
			:layoutFrom="formEntry.layoutFrom || null"
			:draftFrom="formEntry.draftFrom || null"
			:allowDraft="formEntry.allowDraft === true"
			:draftField="formEntry.draftField || 'isDraft'"
			:preloadedDefinitions="formEntry.preloadedDefinitions || {}"
			:size="formEntry.size || 'normal'"
			:columns="formEntry.columns || 1"
			@confirm="onFormConfirm"
			@draftSaved="onFormConfirm"
			@close="closeForm" />
		<CnAdvancedFormDialog
			v-if="formEntry && formSchema && formEntry.advanced"
			ref="formDialog"
			:schema="formSchema"
			:item="null"
			:initialValues="formInitialValues"
			:confirmLabel="tr(formEntry.formConfirmLabel) || ''"
			@confirm="onFormConfirm"
			@close="closeForm" />

		<!-- An object action with inputs (object-actions-declared-and-run): a
		     dialog over the action's input schema, then the run. -->
		<CnFormDialog
			v-if="objectActionEntry"
			ref="objectActionDialog"
			:schema="objectActionEntry.inputsSchema"
			:item="null"
			:dialogTitle="tr(objectActionEntry.label) || ''"
			:confirmLabel="tr(objectActionEntry.label) || ''"
			data-testid="cn-object-action-dialog"
			@confirm="onObjectActionConfirm"
			@close="objectActionEntry = null" />

		<!-- run-node's config dialog (manifest-run-node-action): only mounted
		     when the target node declared at least one field AND that
		     describe call succeeded — an empty/no form runs immediately with
		     no dialog at all (openRunNode below), and a describe FAILURE also
		     skips the dialog (toasts instead) rather than showing an empty,
		     confusing one. -->
		<CnRunNodeDialog
			v-if="runNodeEntry && runNodeFields.length"
			:title="tr(runNodeEntry.formTitle) || tr(runNodeEntry.label)"
			:fields="runNodeFields"
			:loading="Boolean(actionPending[runNodeEntry.id])"
			:translate="effectiveTranslate"
			@confirm="onRunNodeConfirm"
			@close="closeRunNode" />

		<!-- A transition action's inputs (the move's own, then the reason it
		     asks for): the shared transition dialog a stage click opens. -->
		<CnTransitionInputDialog
			v-if="transitionEntry"
			:transition="transitionEntry"
			:error="transitionInputError"
			:fieldErrors="transitionInputFieldErrors"
			:busy="Boolean(actionPending[transitionEntry.id])"
			data-testid="cn-transition-action-dialog"
			@confirm="onTransitionConfirm"
			@close="closeTransition" />
	</div>
</template>

<script>
import { emit as emitBus } from '@nextcloud/event-bus'
import { translate as t } from '@nextcloud/l10n'
import { NcActionButton, NcActionLink, NcActions, NcButton } from '@nextcloud/vue'
import { defineAsyncComponent, inject } from 'vue'
import { fetchEndpointSource } from '../../composables/useEndpointSource.js'
import { actionNote, isBlockedAction, performTransition, pickTransitionMove, readAvailableActions, transitionActionInputs, transitionError, transitionFieldErrors } from '../../composables/useLifecycleTransitions.js'
import { useObjectStore } from '../../store/useObjectStore.js'
import { actionRequirement, checkActionPermission } from '../../utils/actionPermission.js'
import { actionNeedsResolve, fillResolvedLabel, resolveActionRecord } from '../../utils/actionResolve.js'
import { actionLink, buildOnSuccessRoute, dispatchAction, fetchApiCallPreview, interpolateActionTarget, isExternalActionTarget, postRunNode, resolveCreateOverrideHandler, resolveObjectOpType } from '../../utils/actionsDispatcher.js'
import { asksBeforeRunning } from '../../utils/asksBeforeRunning.js'
import { fetchConfirmCounts, fillConfirmMessage } from '../../utils/confirmCounts.js'
import { resolveObjectTokenContext } from '../../utils/detailObjectContext.js'
import { answersByArrayKey, mergeValueArray, usesArrayValues, valueRecordsFor } from '../../utils/dynamicProperties.js'
import { followLinkClick } from '../../utils/linkNavigation.js'
import { resolveFilterTokens } from '../../utils/resolveFilterTokens.js'
import { evaluateVisibleWhen } from '../../utils/visibleWhen.js'
import { CnIcon } from '../CnIcon/index.js'

const CnConfirmDialog = defineAsyncComponent(() => import('../../dialogs/CnConfirmDialog.vue').then((m) => m.default))
const CnRunNodeDialog = defineAsyncComponent(() => import('../../dialogs/CnRunNodeDialog.vue').then((m) => m.default))
const CnAdvancedFormDialog = defineAsyncComponent(() => import('../CnAdvancedFormDialog/CnAdvancedFormDialog.vue').then((m) => m.default))
const CnFormDialog = defineAsyncComponent(() => import('../CnFormDialog/CnFormDialog.vue').then((m) => m.default))
const CnTransitionInputDialog = defineAsyncComponent(() => import('../../dialogs/CnTransitionInputDialog.vue').then((m) => m.default))
/** The page-level refresh signal every endpoint-bound widget listens to. */
const PAGE_REFRESH_CHANNEL = 'cn:page:refresh'

/**
 * CnActionButtons — declarative header-actions surface (#91 Wave 3).
 *
 * Renders a page's `headerActions[]` as buttons and owns the two action
 * behaviours that need STATE or a DIALOG the one-shot `dispatchAction`
 * can't provide on its own:
 *
 *  - **`open-form`** — mounts the shared `CnAdvancedFormDialog` for the
 *    action's `schema` (fetched through the object store), saves on
 *    confirm, toasts, refreshes the page, and optionally navigates to
 *    `onSuccessRoute`. Two optional keys cover the schemas a bare create
 *    cannot satisfy: `props` seeds fixed field values into the create form
 *    (so one schema can back several buttons, each fixing its own
 *    discriminator), and `createOverride` names a registry handler that owns
 *    the persist instead of `objectStore.saveObject` (for a schema requiring
 *    a server-minted field the form cannot supply; the handler returns
 *    `{ cancelled: true }` when the user called it off, and the form stays
 *    open without an error). `includeFields` /
 *    `excludeFields` / `fieldOverrides` narrow what the button asks for, which
 *    is how one schema serves both a full editor and a quick-create button.
 *    `advanced: true` swaps in the properties/JSON table for a power user.
 *    With `endpoint: { url, method?, loadUrl?, responsePath? }` and
 *    `formProperties` (JSON-schema properties) it edits a record that is not a
 *    register object instead: it reads the record from the endpoint, shows the
 *    declared fields filled in, and sends them back with PATCH (or PUT). With
 *    `method: "POST"` it creates one: an empty form, posted to the endpoint.
 *  - **`toggle`** — a two-way state button: `GET`s `stateSource` on mount,
 *    renders `labelOn` / `labelOff`, and on click `writes` the flipped
 *    value OPTIMISTICALLY, reverting on failure.
 *  - **`run-node`** (manifest-run-node-action) — GETs the target flow node's
 *    describe endpoint (OpenRegister's `or-flow-run-node`); a node with
 *    declared fields mounts `CnRunNodeDialog` (its own small field renderer —
 *    see that component's docblock for why it is not `CnFlowNodeEditModal`'s),
 *    a node with none runs immediately. Either way `postRunNode()`
 *    (`actionsDispatcher.js`) makes the actual call, subject-token-resolved
 *    exactly like `agent`.
 *
 * Every other type (`api-call`, `navigate`, `open-modal`, `open-page`,
 * `refresh`, `handler`) routes through the shared `dispatchAction` — with
 * a `CnConfirmDialog` gate first when the action sets `confirm: true`
 * (the object-op precedent: the dispatcher runs AFTER confirmation).
 *
 * Each action may carry a `visibleWhen` predicate (the shared banner
 * shape — `{ endpoint | source | field, op, value }`) evaluated against
 * the page / object context; a hidden action simply doesn't render.
 *
 * Placement: CnDashboardPage / CnDetailPage / CnPageRenderer mount this in
 * their header-actions area, passing the page's `headerActions[]`. The
 * object context (`{ objectId, object, register, schema }`) and the page
 * workspace / app-config bags are injected so tokens + local `visibleWhen`
 * resolve against the current record and page state.
 *
 * ```json
 * "headerActions": [
 *   { "id": "new-lead", "label": "New lead", "type": "open-form",
 *     "register": "crm", "schema": "lead", "onSuccessRoute": "Leads", "variant": "primary" },
 *   { "id": "approve", "label": "Approve", "type": "api-call",
 *     "url": "/apps/shillinq/api/payment-runs/@objectId/approve", "confirm": true,
 *     "visibleWhen": { "field": "state", "op": "eq", "value": "pending" } },
 *   { "id": "toggle-open", "type": "toggle", "labelOn": "Open", "labelOff": "Closed",
 *     "stateSource": { "url": "/apps/pipelinq/api/werkplek/@objectId/state", "responsePath": "open" },
 *     "field": "open", "writeUrl": "/apps/pipelinq/api/werkplek/@objectId/state", "method": "PUT" }
 * ]
 * ```
 */

/**
 * Whether an object action's input schema asks for anything.
 *
 * @param {unknown} inputs The JSON Schema of the inputs.
 * @return {boolean}
 */
function hasInputFields(inputs) {
	return Boolean(inputs && typeof inputs === 'object' && inputs.properties && Object.keys(inputs.properties).length > 0)
}

/**
 * What a remote condition's answer depends on: the record, without the
 * record's lock (taken and dropped around an edit) and without the page's
 * visibility rows. The action list is no part of it: a condition is asked by
 * url, so two bars on one record share an answer.
 *
 * @param {object} objectCtx The merged object token context.
 * @return {string} The key.
 * @spec openspec/specs/action-buttons/spec.md#requirement-a-header-actions-remote-conditions-are-read-once-per-record
 */
function recordReadKey(objectCtx) {
	const object = objectCtx && objectCtx.object && typeof objectCtx.object === 'object' ? { ...objectCtx.object } : null
	if (object) {
		delete object.locked
		if (object['@self'] && typeof object['@self'] === 'object') {
			object['@self'] = { ...object['@self'] }
			delete object['@self'].locked
		}
	}
	try {
		return JSON.stringify([objectCtx?.objectId ?? null, objectCtx?.register ?? '', objectCtx?.schema ?? '', object])
	} catch {
		// A record that cannot be written out (a cycle) is never reused.
		return String(Math.random())
	}
}

/**
 * The remote reads of each record's conditions, shared by every action bar on
 * that record while one is mounted (a detail page mounts one in its header and one in a widget, and
 * each used to ask `/api/rebind/permission` itself).
 *
 * @type {Map<string, {memo: Map<string, Promise<unknown>>, users: number}>}
 */
const SHARED_REMOTE_READS = new Map()

/**
 * The shared read memo of a record, created on first use.
 *
 * @param {string} key The record key.
 * @return {Map<string, Promise<unknown>>} The memo.
 */
function sharedReadsFor(key) {
	let entry = SHARED_REMOTE_READS.get(key)
	if (!entry) {
		entry = { memo: new Map(), users: 0 }
		SHARED_REMOTE_READS.set(key, entry)
	}
	return entry
}

/**
 * The reads of conditions whose url names no record (`/api/rebind/permission`),
 * shared by every mounted action bar. Their answer does not depend on the
 * record, so the pass a detail page runs before its record loads and the pass
 * after it share one read (a dossiq case asked `/api/rebind/permission` twice
 * per open). Cleared by any action and when the last bar unmounts.
 *
 * @type {{memo: Map<string, Promise<unknown>>, users: number}}
 * @spec openspec/specs/action-buttons/spec.md#requirement-a-header-actions-remote-conditions-are-read-once-per-record
 */
const RECORD_FREE_READS = { memo: new Map(), users: 0 }

/**
 * Let go of a record's memo; the last bar on a record drops it, so a record
 * visited again is read afresh.
 *
 * @param {string|null} key The record key.
 */
function releaseSharedReads(key) {
	const entry = key === null ? null : SHARED_REMOTE_READS.get(key)
	if (entry && --entry.users <= 0) {
		SHARED_REMOTE_READS.delete(key)
	}
}

export default {
	name: 'CnActionButtons',

	components: { NcActions, NcActionButton, NcActionLink, NcButton, CnIcon, CnConfirmDialog, CnFormDialog, CnAdvancedFormDialog, CnRunNodeDialog, CnTransitionInputDialog },

	inject: {
		/** Detail-page object context (`{ objectId, object, register, schema }`). */
		cnObjectContext: { default: null },
		/** v2 slot-grid detail context holder (CnPageRenderer). */
		cnDetailObjectContext: { default: null },
		/** Page-level workspace context bag (reactive). */
		cnWorkspaceContext: { default: () => ({}) },
		/** Page-level app config bag (reactive). */
		cnAppConfig: { default: () => ({}) },
		/** Pre-bound dispatchAction from CnPageRenderer (router/registry/handlers/openModal wired). */
		cnDispatchAction: { default: null },
		/**
		 * Host translate function provided by CnAppRoot as
		 * `cnTranslate: this.translate` (bound to the host app's id). The
		 * manifest-authored action labels, confirm copy and api-call toasts
		 * are run through it. Defaults to an identity function so an
		 * untranslated key renders as itself.
		 */
		cnTranslate: { default: () => (key) => key },
		/** v2 component registry, for resolving an `open-form` createOverride and an `open-modal` target. */
		cnRegistry: { default: () => ({}) },
		/**
		 * Modal opener provided by CnAppRoot (`cnOpenModal(key, props)`). Used
		 * by the fallback dispatch, so an `open-modal` action outside a page
		 * (the navigation's primary action) opens its registered modal.
		 */
		cnOpenModal: { default: null },
		/** Legacy customComponents map, same resolution fallback. */
		cnCustomComponents: { default: () => ({}) },
	},

	props: {
		/**
		 * The page's declarative header actions. Each entry is a typed action
		 * (`open-form` | `toggle` | `api-call` | `navigate` | `open-modal` |
		 * `refresh` | `handler`) plus `id` / `label` and an optional
		 * `visibleWhen` predicate, `icon`, `variant`, and `confirm`.
		 *
		 * An entry carrying `href` (with optional `target`) renders as a real
		 * link instead — an anchor in the bar, an NcActionLink in a menu — and
		 * is never dispatched. Use it for anything that ends in a URL, so the
		 * browser keeps middle-click, "open in new tab" and the link semantics
		 * assistive tech announces.
		 *
		 * `href` is used as given, so it must be a finished URL. A manifest
		 * `headerActions[]` entry may carry `href` too: the page (CnDetailPage,
		 * CnDashboardPage) resolves an instance path through `generateUrl()`
		 * and sets `target` before the entry reaches this component.
		 *
		 * @type {Array<object>}
		 */
		actions: {
			type: Array,
			default: () => [],
		},

		/**
		 * How many collapsible actions stay as buttons; the rest fall into a
		 * single `···` overflow menu.
		 *
		 * `0` (the default) renders EVERY action as a button, which is what
		 * every existing consumer already gets — the overflow only ever
		 * appears once a host asks for a limit.
		 *
		 * A `variant: "primary"` action, an action carrying `children`, and a
		 * `toggle` are never collapsed and never consume one of the N slots:
		 * NcActions paints all of its inline actions with one shared variant
		 * (so a lone primary among them is not expressible), it cannot nest
		 * another NcActions, and a toggle's state lives in its button.
		 *
		 * @type {number}
		 */
		inline: {
			type: Number,
			default: 0,
		},

		/**
		 * Name for the overflow menu. Empty falls back to a translated
		 * "Actions".
		 *
		 * @type {string}
		 */
		overflowLabel: {
			type: String,
			default: '',
		},

		/**
		 * Every collapsible action in the `···` menu, none as a button: the
		 * trigger is icon only and named by `overflowAriaLabel` (a card's
		 * "Actions for Volledigheid toetsen").
		 *
		 * @type {boolean}
		 */
		overflowOnly: {
			type: Boolean,
			default: false,
		},

		/**
		 * The accessible name of the icon-only trigger under `overflowOnly`.
		 * Empty falls back to the overflow label.
		 *
		 * @type {string}
		 */
		overflowAriaLabel: {
			type: String,
			default: '',
		},

		/**
		 * Explicit Vue Router instance for `navigate` / `open-page` /
		 * `onSuccessRoute`. Falls back to `this.$router`. Only needed for
		 * standalone mounts outside a router tree.
		 *
		 * @type {object|null}
		 */
		router: {
			type: Object,
			default: null,
		},

		/**
		 * Where the actions are drawn. `buttons` (the default) puts one
		 * NcButton per action in the host's header. `menu` draws none and
		 * emits `entries` instead, so the host can render them inside an
		 * overflow menu while this component keeps owning the dialogs.
		 *
		 * @type {'buttons'|'menu'}
		 */
		display: {
			type: String,
			default: 'buttons',
			validator: (v) => ['buttons', 'menu'].includes(v),
		},
	},

	emits: ['created', 'entries'],

	setup() {
		// Read the two detail-surface injects once so the object token context
		// resolves identically to the endpoint-bound widgets (Wave 3).
		const objectCtxRaw = inject('cnObjectContext', null)
		const detailCtxRaw = inject('cnDetailObjectContext', null)
		const workspaceRaw = inject('cnWorkspaceContext', null)
		const appConfigRaw = inject('cnAppConfig', null)
		return { objectCtxRaw, detailCtxRaw, workspaceRaw, appConfigRaw }
	},

	data() {
		return {
			/** Evaluated visibleWhen outcome per action id (true when no predicate). */
			visibility: {},
			// Whether an action's `disabledWhen` holds, by id.
			disabledByCondition: {},
			// Action id to the reason it cannot run: its `resolve` block found no record.
			unresolved: {},
			// Action id to the record its `resolve` block found, for its link.
			resolvedRecords: {},
			// Why an action is refused by its `requires` check, by id.
			denied: {},
			/** Current boolean state per toggle action id. */
			toggleState: {},
			/** In-flight flag per toggle action id (disables the button). */
			togglePending: {},
			/** In-flight flag per non-toggle action id. */
			actionPending: {},
			/** The action awaiting confirmation (null = no dialog). */
			confirmEntry: null,
			/** The reason the confirm dialog collected for the api-call it confirms, or undefined. */
			confirmReason: undefined,
			/** What the confirmed api-call's preview answered (`{ text }`), or null. */
			apiCallPreview: null,
			/** What the pending confirmation's `confirmCounts` counted, key to number. */
			confirmCounts: {},
			/** The open-form action currently showing its dialog (null = closed). */
			formEntry: null,
			/** The object action whose inputs dialog is open, or null. */
			objectActionEntry: null,
			/** The fetched schema object for the open-form dialog (null until loaded). */
			formSchema: null,
			/** The record an endpoint form edits (null for a create form). */
			formItem: null,
			/** The run-node action currently in flight / showing its dialog (null = closed). */
			runNodeEntry: null,
			/** The target node's declared config-form fields, from the describe GET. */
			runNodeFields: [],
			/** Transition action id to the move it stands for now. */
			transitionMoves: {},
			/** The transition action whose inputs dialog is open, or null. */
			transitionEntry: null,
			/** The refusal the open transition dialog shows. */
			transitionInputError: '',
			/** The input fields that refusal names. */
			transitionInputFieldErrors: [],
			/** Default confirm-dialog message. */
			defaultConfirmMessage: t('nextcloud-vue', 'Are you sure you want to continue?'),
		}
	},

	computed: {
		/**
		 * The pending confirmation's message: translated, then `{count.<key>}`
		 * and `{object.<path>}` filled; a missing count shows
		 * `confirmMessageWithoutCounts` instead.
		 *
		 * @return {string}
		 */
		confirmMessageText() {
			const entry = this.confirmEntry || {}
			const message = this.tr(entry.confirmMessage)
			if (!message) {
				return this.defaultConfirmMessage
			}
			return fillConfirmMessage(message, this.confirmCounts, this.tokenCtx, this.tr(entry.confirmMessageWithoutCounts) || '')
		},

		/**
		 * The confirm button's words and icon from the action
		 * (`confirmLabel`, `confirmIcon`); none set leaves the dialog's own.
		 *
		 * @return {object}
		 */
		confirmButtonProps() {
			const entry = this.confirmEntry || {}
			const reason = entry.type === 'api-call' ? entry.reason : null
			const hasPreview = entry.type === 'api-call' && entry.preview && typeof entry.preview === 'object' && entry.preview.url
			return {
				...(reason === true || (reason && typeof reason === 'object')
					? { reasonLabel: reason.label ? this.tr(reason.label) : t('nextcloud-vue', 'Reason'), reasonRequired: reason !== true && reason.required === true }
					: {}),

				...(hasPreview && !(typeof entry.confirmLabel === 'string' && entry.confirmLabel !== '')
					? { confirmLabel: entry.preview.commitLabel ? this.tr(entry.preview.commitLabel) : t('nextcloud-vue', 'Commit') }
					: {}),

				...(typeof entry.confirmLabel === 'string' && entry.confirmLabel !== '' ? { confirmLabel: this.tr(entry.confirmLabel) } : {}),
				...(typeof entry.confirmIcon === 'string' && entry.confirmIcon !== '' ? { confirmIcon: entry.confirmIcon } : {}),
			}
		},

		/**
		 * Effective translate function: the injected `cnTranslate` (the host
		 * app's bound `t()`), identity by default.
		 *
		 * @return {(key: string) => string}
		 */
		effectiveTranslate() {
			return typeof this.cnTranslate === 'function' ? this.cnTranslate : (key) => key
		},

		/**
		 * Create-form seed values for the open `open-form` action. An action
		 * declares them as `props`, which is how a single schema backs several
		 * buttons — "New request" and "New complaint" both open the `ticket`
		 * form, each fixing its own `ticketType`.
		 *
		 * @return {object|null}
		 */
		formInitialValues() {
			const props = this.formEntry && this.formEntry.props
			if (!props || typeof props !== 'object' || Array.isArray(props)) {
				return null
			}
			// Seed values go through the SAME token grammar as filters, so an
			// action on a detail page can stamp the record it belongs to:
			// `{ "domainObjectRef": "@objectId" }`. Without this the literal
			// string "@objectId" is saved, and a foreign key pointing at nothing
			// is a defect that only shows up in whatever reads it later.
			const resolved = this.resolvedRecords[this.formEntry.id]
			return resolveFilterTokens(props, resolved ? { ...this.tokenCtx, resolved } : this.tokenCtx)
		},

		/**
		 * The register the open dialog reads and writes against. The plain
		 * form needs it to resolve `$ref` pickers into real dropdowns; without
		 * one a reference field renders as an empty select and the action is
		 * unusable for exactly the schemas that need it most.
		 *
		 * @return {string} The register slug, '' when none is resolvable.
		 */
		formRegister() {
			return (this.formEntry && this.formEntry.register) || this.objectCtx.register || ''
		},

		/**
		 * The actions whose visibleWhen evaluated true (or carry no predicate).
		 *
		 * A `navigate` action whose target leaves the app is turned into a link
		 * entry here, so it takes the `href` branch above instead of being
		 * dispatched. An absolute URL is not a route: pushing one at the router
		 * matched nothing and landed on the fallback page, carrying the URL's
		 * own query string with it. The action's `target` (the URL) is replaced
		 * by the anchor's `target`, since the two fields share a name and the
		 * URL now lives in `href`. An author's explicit `href` still wins.
		 *
		 * An in-app `navigate` or `open-page` becomes a link too (see
		 * `toLinkEntry`), keeping its own `target` so a fallback dispatch works.
		 */
		visibleActions() {
			return (this.actions || [])
				.filter((a) => a && a.id && this.visibility[a.id] !== false)
				.map((a) => this.toLinkEntry(a))
		},

		/**
		 * The actions rendered in the bar itself: every non-collapsible one,
		 * plus the first `inline` collapsible ones. Declaration order is kept,
		 * so promoting an action never reshuffles the row.
		 *
		 * Empty in `display: "menu"` — the host draws the entries itself there,
		 * so this component renders no buttons and has nothing to cap.
		 *
		 * @return {Array<object>} Actions to render as buttons / chevrons.
		 */
		barActions() {
			if (this.display === 'menu') {
				return []
			}
			if (this.overflowOnly) {
				return this.visibleActions.filter((a) => !this.isCollapsible(a))
			}
			if (!(this.inline > 0)) {
				return this.visibleActions
			}
			const promoted = new Set(this.visibleActions
				.filter((a) => this.isCollapsible(a))
				.slice(0, this.inline)
				.map((a) => a.id))
			return this.visibleActions.filter((a) => !this.isCollapsible(a) || promoted.has(a.id))
		},

		/**
		 * The actions that did not fit, for the `···` menu. Always empty while
		 * `inline` is 0, and in `display: "menu"` where the host owns the menu.
		 *
		 * @return {Array<object>} Actions to render as menu items.
		 */
		overflowActions() {
			if (this.display === 'menu' || !(this.inline > 0 || this.overflowOnly)) {
				return []
			}
			const shown = new Set(this.barActions.map((a) => a.id))
			return this.visibleActions.filter((a) => !shown.has(a.id))
		},

		/**
		 * Name for the overflow trigger.
		 *
		 * @return {string} The label.
		 */
		overflowMenuName() {
			return this.tr(this.overflowLabel) || t('nextcloud-vue', 'Actions')
		},

		/**
		 * Name of the icon-only trigger under `overflowOnly`.
		 *
		 * @return {string} The label.
		 */
		overflowTriggerLabel() {
			return this.overflowAriaLabel || this.overflowMenuName
		},

		/**
		 * The visible actions flattened for a host that draws them as menu
		 * items. Everything the item needs to render is resolved here — the
		 * translated label a toggle currently shows, its pressed state, its
		 * pending flag, and which of the two icon shapes applies — so the host
		 * template stays a plain v-for and needs none of this component's
		 * state. `run()` is pre-bound, the way CnIndexPage pre-binds a header
		 * action's handler for the index bar, so the host dispatches without
		 * reaching back through a ref.
		 *
		 * @return {Array<object>} One menu-ready descriptor per visible action.
		 */
		menuEntries() {
			return this.visibleActions.map((entry) => {
				const isToggle = entry.type === 'toggle'
				const on = Boolean(this.toggleState[entry.id])
				const label = isToggle
					? (on ? (entry.labelOn || entry.label) : (entry.labelOff || entry.label))
					: entry.label
				return {
					id: entry.id,
					label: isToggle ? this.tr(label) : this.labelOf(entry),
					// An mdi name goes to CnIcon; a legacy `icon-*` class goes
					// on a bare span. Deciding it here keeps isMdiIconName from
					// having to be duplicated into every host.
					iconName: this.isMdiIconName(entry.icon) ? entry.icon : '',
					iconClass: (entry.icon && !this.isMdiIconName(entry.icon)) ? entry.icon : '',
					disabled: Boolean(isToggle ? this.togglePending[entry.id] : this.isDisabled(entry)),
					disabledReason: this.disabledReason(entry),
					// null, not false: a non-toggle carries no pressed state at
					// all, and `aria-pressed="false"` would announce every
					// action as an un-pressed toggle button.
					pressed: isToggle ? on : null,
					testid: isToggle ? `cn-action-toggle-${entry.id}` : `cn-action-${entry.id}`,
					// A link entry, for a host to render as an anchor rather
					// than a button with a click handler. Named `linkTarget`
					// because an action's own `target` is its destination. An in-app
					// link (`linkTo`) is left to `run()`: a host anchor has no router.
					href: (!entry.linkTo && entry.href) || '',
					linkTarget: (!entry.linkTo && entry.href) ? (entry.target || '_blank') : '',
					run: () => (isToggle ? this.onToggleClick(entry) : this.onActionClick(entry)),
				}
			})
		},

		/** Unwrapped page workspace bag. */
		workspaceCtx() {
			const c = this.workspaceRaw
			const v = (c && typeof c === 'object' && 'value' in c) ? c.value : c
			return (v && typeof v === 'object') ? v : {}
		},

		/** Unwrapped app-config bag. */
		configCtx() {
			const c = this.appConfigRaw
			const v = (c && typeof c === 'object' && 'value' in c) ? c.value : c
			return (v && typeof v === 'object') ? v : {}
		},

		/** The merged object token context (both detail-surface injects). */
		objectCtx() {
			return resolveObjectTokenContext(this.objectCtxRaw, this.detailCtxRaw) || {}
		},

		/** The full token context for url/param interpolation + local visibleWhen. */
		tokenCtx() {
			return {
				...this.objectCtx,
				workspace: this.workspaceCtx,
				config: this.configCtx,
			}
		},

		/** The effective router (explicit prop wins, else this.$router). */
		effectiveRouter() {
			return this.router || this.$router || null
		},
	},

	watch: {
		actions: {
			immediate: true,
			handler() {
				this.evaluateVisibility()
				this.initToggles()
			},
		},

		// Re-evaluate local (object-context) visibleWhen when the record loads.
		objectCtx: {
			deep: true,
			handler() { this.evaluateVisibility() },
		},

		// A workspace condition (`{ workspace: "callActive" }`) follows the
		// page's workspace, which a page control or a call may change after mount.
		workspaceCtx: {
			deep: true,
			handler() { this.evaluateVisibility() },
		},

		// Push the menu-ready descriptors at a `display: "menu"` host. It fires
		// immediately so the host has the list on first paint, and again on
		// every change of visibility, toggle state or pending flag — the three
		// things that would otherwise leave a stale item in an open menu.
		menuEntries: {
			immediate: true,
			handler(entries) {
				if (this.display === 'menu') {
					/**
					 * @event entries Emitted in `display: "menu"` only, whenever the visible actions, their toggle state or their pending flags change. Payload: one menu-ready descriptor per visible action, each carrying `id`, `label`, `iconName`, `iconClass`, `disabled`, `pressed`, `testid` and a pre-bound `run()`.
					 */
					this.$emit('entries', entries)
				}
			},
		},
	},

	beforeUnmount() {
		releaseSharedReads(this._sharedReadsKey ?? null)
		if (this._recordFreeHeld && --RECORD_FREE_READS.users <= 0) {
			RECORD_FREE_READS.users = 0
			RECORD_FREE_READS.memo.clear()
		}
	},

	methods: {
		/**
		 * The inputs dialog of an object action was confirmed: run it with
		 * the typed inputs, then close the dialog.
		 *
		 * @param {object} inputs The form values.
		 * @return {Promise<void>}
		 * @spec openspec/specs/object-actions/spec.md#requirement-a-page-offers-the-actions-openregister-lists-for-an-object
		 */
		async onObjectActionConfirm(inputs) {
			const entry = this.objectActionEntry
			if (!entry) {
				return
			}
			this.actionPending[entry.id] = true
			await this.dispatch({ ...entry, inputs: { ...(entry.inputs || {}), ...(inputs || {}) } })
			this.actionPending[entry.id] = false
			this.objectActionEntry = null
		},

		/**
		 * The NcButton variant of an entry. `error-outline` and `tonal` are
		 * not NcButton variants: `error-outline` is a secondary button that
		 * `buttonClass` outlines in red, `tonal` a tertiary one that
		 * `buttonClass` draws as the tonal pill.
		 *
		 * @param {object} entry The action entry.
		 * @return {string} The variant.
		 * @spec openspec/specs/action-buttons/spec.md#requirement-an-action-can-be-an-outlined-red-button
		 */
		buttonVariant(entry) {
			if (!entry.variant || entry.variant === 'error-outline' || entry.variant === 'outline') {
				return 'secondary'
			}
			if (entry.variant === 'tonal') {
				return 'tertiary'
			}
			return entry.variant
		},

		/**
		 * The extra class of an entry's button: the red outline for
		 * `variant: "error-outline"`, the tonal pill for `variant: "tonal"`,
		 * the primary-coloured outline for `variant: "outline"`.
		 *
		 * @param {object} entry The action entry.
		 * @return {object} The class map.
		 * @spec openspec/specs/action-buttons/spec.md#requirement-an-action-can-be-an-outlined-red-button
		 */
		buttonClass(entry) {
			return {
				'cn-action-buttons__button--error-outline': entry.variant === 'error-outline',
				'cn-button--tonal': entry.variant === 'tonal',
				'cn-button--outline': entry.variant === 'outline',
			}
		},

		/**
		 * Heuristic MDI-name check (an `icon-`-prefixed string is a CSS class).
		 *
		 * @param {string} name The icon string.
		 * @return {boolean} True when it should render via CnIcon.
		 */
		isMdiIconName(name) {
			return typeof name === 'string' && name !== '' && !name.startsWith('icon-')
		},

		/**
		 * The remote reads of this record's conditions: one map per record, so a
		 * condition's endpoint or source is asked once however often the page
		 * refreshes its object context. A detail page replaces that context when
		 * the record loads, when its visibility rows arrive and when a lock is
		 * taken for an edit, and each used to ask every endpoint again (a dossiq
		 * case read `/lifecycle` three times while its Edit dialog opened). A
		 * change of the record itself starts a new map; the record's lock and the
		 * page's visibility rows do not. Shared by every bar on the record.
		 *
		 * @return {Map<string, Promise<unknown>>}
		 * @spec openspec/specs/action-buttons/spec.md#requirement-a-header-actions-remote-conditions-are-read-once-per-record
		 */
		remoteReadsForRecord() {
			const key = recordReadKey(this.objectCtx)
			if (this._sharedReadsKey !== key) {
				releaseSharedReads(this._sharedReadsKey ?? null)
				sharedReadsFor(key).users++
				this._sharedReadsKey = key
			}
			if (!this._recordFreeHeld) {
				RECORD_FREE_READS.users++
				this._recordFreeHeld = true
			}
			return sharedReadsFor(key).memo
		},

		/**
		 * Forget this record's remote reads, for every bar on it: an action ran
		 * and may have changed what the endpoints answer.
		 */
		dropRemoteReads() {
			const entry = SHARED_REMOTE_READS.get(recordReadKey(this.objectCtx))
			if (entry) {
				entry.memo.clear()
			}
			RECORD_FREE_READS.memo.clear()
		},

		/**
		 * Evaluate every action's `visibleWhen` against the current context.
		 * Fail-safe (a broken predicate hides its action); actions without a
		 * predicate are always visible.
		 *
		 * @return {Promise<void>}
		 */
		async evaluateVisibility() {
			// Children are walked too: a sub-action whose predicate was never
			// evaluated would read as visible and render regardless.
			const flat = []
			for (const action of this.actions || []) {
				if (!action || !action.id) {
					continue
				}
				flat.push(action)
				if (Array.isArray(action.children)) {
					flat.push(...action.children.filter((c) => c && c.id))
				}
			}
			const ctx = { ...this.tokenCtx, remoteReads: this.remoteReadsForRecord(), recordFreeReads: RECORD_FREE_READS.memo }
			for (const action of flat) {
				// An object action OpenRegister lists as not available now is
				// drawn disabled with the server's reason.
				if (action.type === 'object-action' && action.available === false) {
					this.disabledByCondition[action.id] = true
				}
				if (action.disabledWhen) {
					this.disabledByCondition[action.id] = await evaluateVisibleWhen(action.disabledWhen, ctx)
				}
				if (action.type === 'transition' && !(await this.offersTransition(action, ctx.remoteReads))) {
					this.visibility[action.id] = false
					continue
				}
				const ok = action.visibleWhen ? await evaluateVisibleWhen(action.visibleWhen, ctx) : true
				this.visibility[action.id] = ok && await this.resolveFor(action) && await this.permitFor(action)
			}
		},

		/**
		 * Whether an action is disabled now: while it runs, or while its
		 * `disabledWhen` holds (a payment adapter that is dormant).
		 *
		 * @param {object} entry The action.
		 * @return {boolean}
		 * @spec openspec/specs/action-disabled-when/spec.md#requirement-an-action-can-be-disabled-with-the-reason-why
		 */
		isDisabled(entry) {
			return Boolean(this.actionPending[entry.id]) || this.disabledByCondition[entry.id] === true
				|| Boolean(this.unresolved[entry.id]) || Boolean(this.denied[entry.id])
		},

		/**
		 * Why an action is disabled: its `disabledReason`, translated, while
		 * its `disabledWhen` holds; else why its `resolve` block found no
		 * record; '' otherwise.
		 *
		 * @param {object} entry The action.
		 * @return {string}
		 * @spec openspec/specs/action-disabled-when/spec.md#requirement-an-action-can-be-disabled-with-the-reason-why
		 */
		disabledReason(entry) {
			if (this.denied[entry.id]) {
				return this.denied[entry.id]
			}
			if (this.disabledByCondition[entry.id] === true && typeof entry.disabledReason === 'string' && entry.disabledReason !== '') {
				return this.tr(entry.disabledReason)
			}
			const move = entry.type === 'transition' ? this.transitionMoves[entry.id] : null
			if (move && isBlockedAction(move)) {
				return actionNote(move) || t('nextcloud-vue', 'This step cannot be taken right now.')
			}
			return this.unresolved[entry.id] || ''
		},

		/**
		 * Whether the record offers the move a transition action stands for,
		 * read off OpenRegister's `/available-actions` (once per record). A
		 * move offered but refused (`blocked`) keeps the action, disabled with
		 * the guard's sentence; a move not offered from here hides it.
		 *
		 * @param {object} action The transition action.
		 * @param {Map<string, Promise<unknown>>} reads The record's remote reads.
		 * @return {Promise<boolean>} Whether the action is offered.
		 * @spec openspec/specs/transition-header-action/spec.md#requirement-a-header-action-can-move-the-record-through-its-lifecycle
		 */
		async offersTransition(action, reads) {
			const objectId = this.objectCtx.objectId
			if (objectId === undefined || objectId === null || objectId === '') {
				return false
			}
			const key = `cn:available-actions:${objectId}`
			if (!reads.has(key)) {
				reads.set(key, readAvailableActions(objectId))
			}
			const { actions } = await reads.get(key)
			const move = pickTransitionMove(actions, action)
			this.transitionMoves[action.id] = move
			if (!move) {
				return false
			}
			if (isBlockedAction(move)) {
				this.disabledByCondition[action.id] = true
			}
			return true
		},

		/**
		 * Take a transition action: collect the inputs its move and its reason
		 * ask for first, else move at once.
		 *
		 * @param {object} entry The transition action.
		 * @return {Promise<{ok: boolean}|undefined>} The outcome, or undefined while the dialog is open.
		 * @spec openspec/specs/transition-header-action/spec.md#requirement-a-transition-action-can-ask-for-a-reason
		 */
		async startTransition(entry) {
			const move = this.transitionMoves[entry.id]
			if (!move || isBlockedAction(move)) {
				// Say why rather than do nothing: a press that silently returns
				// reads as a broken button.
				const reason = move
					? (actionNote(move) || t('nextcloud-vue', 'This step cannot be taken right now.'))
					: t('nextcloud-vue', 'This step is not available for this record right now.')
				const { showError } = await import('@nextcloud/dialogs')
				if (typeof showError === 'function') {
					showError(reason)
				}
				return { ok: false }
			}
			const inputs = transitionActionInputs(move, entry.reason, t('nextcloud-vue', 'Reason'))
				.map((input) => ({ ...input, label: this.tr(input.label) }))
			if (inputs.length > 0) {
				this.transitionInputError = ''
				this.transitionInputFieldErrors = []
				this.transitionEntry = { id: entry.id, label: this.tr(entry.label), inputs, __entry: entry, __move: move }
				return undefined
			}
			return this.runTransition(entry, move)
		},

		/**
		 * Move the record through OpenRegister's transition endpoint, the
		 * path a stage click takes, so the same guards decide. Toasts, then
		 * refreshes the page and reads the moves again.
		 *
		 * @param {object} entry The transition action.
		 * @param {object} move The move.
		 * @param {object} [data] The collected inputs.
		 * @return {Promise<{ok: boolean, error?: unknown}>} The outcome.
		 * @spec openspec/specs/transition-header-action/spec.md#requirement-a-header-action-can-move-the-record-through-its-lifecycle
		 */
		async runTransition(entry, move, data) {
			this.actionPending[entry.id] = true
			const dialogs = await import('@nextcloud/dialogs')
			try {
				await performTransition(this.objectCtx.objectId, move.action, data)
				if (typeof dialogs.showSuccess === 'function') {
					dialogs.showSuccess(this.tr(entry.successMessage) || t('nextcloud-vue', 'Done.'))
				}
				this.dropRemoteReads()
				emitBus(PAGE_REFRESH_CHANNEL, {})
				this.evaluateVisibility()
				return { ok: true }
			} catch (error) {
				if (!this.transitionEntry && typeof dialogs.showError === 'function') {
					dialogs.showError(transitionError(error, t('nextcloud-vue', 'The step could not be taken.')))
				}
				return { ok: false, error }
			} finally {
				this.actionPending[entry.id] = false
			}
		},

		/**
		 * The transition dialog confirmed: move with what it collected. The
		 * dialog stays open while the move runs, and shows a refusal with
		 * what was typed still in it.
		 *
		 * @param {object} data The collected inputs.
		 * @return {Promise<void>}
		 */
		async onTransitionConfirm(data) {
			const pending = this.transitionEntry
			if (!pending) {
				return
			}
			this.transitionInputError = ''
			this.transitionInputFieldErrors = []
			const result = await this.runTransition(pending.__entry, pending.__move, data)
			if (this.transitionEntry !== pending) {
				return
			}
			if (result.ok) {
				this.closeTransition()
				return
			}
			this.transitionInputError = transitionError(result.error, t('nextcloud-vue', 'The step could not be taken.'))
			this.transitionInputFieldErrors = transitionFieldErrors(result.error)
		},

		/**
		 * Close the transition dialog and forget its refusal.
		 *
		 * @return {void}
		 */
		closeTransition() {
			this.transitionEntry = null
			this.transitionInputError = ''
			this.transitionInputFieldErrors = []
		},

		/**
		 * Seed each toggle action's state from its `stateSource` endpoint
		 * (fetched through the shared endpoint engine so `@objectId` etc.
		 * resolve). No-op for non-toggle actions.
		 *
		 * @return {Promise<void>}
		 */
		async initToggles() {
			for (const action of this.actions || []) {
				if (!action || action.type !== 'toggle' || !action.id) {
					continue
				}
				this.toggleState[action.id] = false
				if (!action.stateSource || !action.stateSource.url) {
					continue
				}
				try {
					const payload = await fetchEndpointSource(action.stateSource, this.tokenCtx)
					const value = action.field ? this.readField(payload, action.field) : payload
					this.toggleState[action.id] = Boolean(value)
				} catch {
					// Leave the default (off); a failed state read never breaks the bar.
				}
			}
		},

		/**
		 * Whether an action may be pushed into the overflow menu. See the
		 * `inline` prop for why these three shapes never can be.
		 *
		 * @param {object} entry The action descriptor.
		 * @return {boolean} True when it can collapse.
		 */
		isCollapsible(entry) {
			return !this.hasChildren(entry)
				&& entry.variant !== 'primary'
				&& entry.type !== 'toggle'
		},

		/**
		 * Whether an action declares sub-actions worth a chevron.
		 *
		 * @param {object} entry The action descriptor.
		 * @return {boolean} True when it has at least one visible child.
		 */
		hasChildren(entry) {
			return this.visibleChildren(entry).length > 0
		},

		/**
		 * An action's sub-actions, minus any hidden by `visibleWhen`.
		 *
		 * @param {object} entry The action descriptor.
		 * @return {Array<object>} The renderable children.
		 */
		visibleChildren(entry) {
			if (!Array.isArray(entry?.children)) {
				return []
			}
			return entry.children
				.filter((c) => c && c.id && this.visibility[c.id] !== false)
				.map((c) => this.toLinkEntry(c))
		},

		/**
		 * Give a navigating action the `href` it renders as. An external
		 * `navigate` target becomes the href with a `_blank` anchor target. An
		 * in-app `navigate` / `open-page` gets the router-resolved href plus
		 * `linkTo`, the location a plain click routes to; one with `confirm`,
		 * an `onSelect` function, or an unresolvable route stays a button.
		 *
		 * @param {object} a The action descriptor.
		 * @return {object} The descriptor, possibly with `href` / `linkTo` added.
		 */
		toLinkEntry(a) {
			if (a.href || (a.type !== 'navigate' && a.type !== 'open-page')) {
				return a
			}
			// A link to a looked-up record waits for the record; until then (or
			// without one) it stays a button, which the dispatcher resolves.
			if (actionNeedsResolve(a) && !this.resolvedRecords[a.id]) {
				return a
			}
			let entry = a
			if (a.type === 'navigate') {
				// Interpolated BEFORE the external test and before it becomes an
				// href, so the anchor carries the record's id rather than the token.
				const ctx = actionNeedsResolve(a) ? { ...this.tokenCtx, resolved: this.resolvedRecords[a.id] } : this.tokenCtx
				const target = interpolateActionTarget(a.target, ctx)
				if (isExternalActionTarget(target)) {
					return { ...a, href: target, target: '_blank' }
				}
				entry = target === a.target ? a : { ...a, target }
			}
			if (typeof entry.onSelect === 'function') {
				return entry
			}
			const link = actionLink(entry, { router: this.effectiveRouter })
			if (link && link.pageLoad) {
				// A page of the instance: a plain link, same tab, no anchor target.
				return { ...entry, href: link.href, linkTo: null, target: undefined }
			}
			return link ? { ...entry, href: link.href, linkTo: link.to } : entry
		},

		/**
		 * The anchor `target` of a link entry. An in-app link opens in place;
		 * its own `target` is the destination, not an anchor target.
		 *
		 * @param {object} entry The link entry.
		 * @return {string|undefined} The anchor target.
		 */
		linkTargetOf(entry) {
			return entry.linkTo ? undefined : (entry.target || undefined)
		},

		/**
		 * Click on a link entry: a plain click on an in-app link routes in
		 * place; a URL or a modified click is left to the browser.
		 *
		 * @param {object} entry The link entry.
		 * @param {MouseEvent} event The click event.
		 * @return {void}
		 */
		onLinkClick(entry, event) {
			if (entry.linkTo) {
				followLinkClick(event, entry.linkTo, this.effectiveRouter)
			}
		},

		/**
		 * Name for a sub-action chevron. `childrenLabel` when set, else the
		 * parent's own label, so the dropdown is never announced unlabelled.
		 *
		 * @param {object} entry The action descriptor.
		 * @return {string} The menu name.
		 */
		childMenuName(entry) {
			return this.tr(entry.childrenLabel) || this.tr(entry.label) || ''
		},

		/**
		 * Read a dot-path off a payload (the toggle state field).
		 *
		 * @param {unknown} data The payload.
		 * @param {string} field The dot-path.
		 * @return {unknown} The value at the path.
		 */
		readField(data, field) {
			if (!field) {
				return data
			}
			return String(field).split('.').reduce((o, k) => (o === null || o === undefined ? o : o[k]), data)
		},

		/**
		 * Toggle click: flip the state OPTIMISTICALLY, write it, and revert on
		 * failure. Success/error toast via the api-call dispatch path (which
		 * also refreshes the page unless `refresh: false`).
		 *
		 * @param {object} entry The toggle action.
		 * @return {Promise<void>}
		 */
		async onToggleClick(entry) {
			if (this.togglePending[entry.id]) {
				return
			}
			const previous = Boolean(this.toggleState[entry.id])
			const next = !previous
			this.toggleState[entry.id] = next
			this.togglePending[entry.id] = true
			const writeParams = { ...(entry.params || {}) }
			if (entry.field) {
				writeParams[entry.field] = next
			}
			const result = await this.dispatch({
				type: 'api-call',
				url: entry.writeUrl,
				method: entry.method || 'PUT',
				params: writeParams,
				successMessage: entry.successMessage,
				errorMessage: entry.errorMessage,
				refresh: entry.refresh,
			})
			if (!result || result.ok === false) {
				// Revert the optimistic flip.
				this.toggleState[entry.id] = previous
			}
			this.togglePending[entry.id] = false
		},

		/**
		 * Non-toggle action click: gate on `confirm` first, else run.
		 *
		 * @param {object} entry The action.
		 * @return {void}
		 */
		async onActionClick(entry) {
			if (this.disabledByCondition[entry.id] === true) {
				return
			}
			// Asked again, uncached: a right withdrawn since the page drew
			// refuses here rather than after the form is filled in.
			if (!(await this.permitFor(entry, { force: true, onPress: true }))) {
				return
			}
			// An action may change what the conditions read (a request for
			// information makes the case wait) without changing the record, so
			// the next evaluation asks again.
			this.dropRemoteReads()
			if (asksBeforeRunning(entry)) {
				// Counted afresh on every press, so the numbers are today's.
				this.confirmCounts = entry.confirmCounts && typeof entry.confirmCounts === 'object'
					? await fetchConfirmCounts(entry.confirmCounts, this.tokenCtx)
					: {}
				this.confirmReason = undefined
				this.confirmEntry = entry
				this.loadApiCallPreview(entry)
				return
			}
			this.runAction(entry)
		},

		/**
		 * Read an api-call's preview into the open confirm dialog; nothing for
		 * an action without `preview.url`.
		 *
		 * @param {object} entry The confirmed action.
		 * @return {Promise<void>}
		 * @spec openspec/changes/endpoint-verb-actions/specs/manifest-actions/spec.md#requirement-an-api-call-action-can-show-a-preview-before-it-commits
		 */
		async loadApiCallPreview(entry) {
			this.apiCallPreview = null
			if (entry.type !== 'api-call' || !entry.preview || typeof entry.preview !== 'object' || !entry.preview.url) {
				return
			}
			this.apiCallPreview = { text: t('nextcloud-vue', 'Loading preview …') }
			const outcome = await fetchApiCallPreview(entry, { tokenCtx: this.tokenCtx })
			const data = outcome.data
			this.apiCallPreview = {
				text: !outcome.ok
					? t('nextcloud-vue', 'The preview could not be loaded.')
					: (typeof data === 'string' ? data : JSON.stringify(data, null, 2)),
			}
		},

		/**
		 * The confirm dialog's proceed handler: run the pending action, then
		 * report the outcome back to the dialog's result phase.
		 *
		 * @param {{ reason?: string }} [confirmed] What the confirm dialog collected (a reason).
		 * @return {Promise<void>}
		 */
		async onConfirmProceed(confirmed) {
			const entry = this.confirmEntry
			if (!entry) {
				return
			}
			this.confirmReason = confirmed && typeof confirmed.reason === 'string' ? confirmed.reason : undefined
			const result = await this.runAction(entry)
			const dialog = this.$refs.confirmDialog
			if (dialog && typeof dialog.setResult === 'function') {
				const ok = result === undefined || (result && result.ok !== false)
				dialog.setResult(ok ? { success: true } : { error: t('nextcloud-vue', 'Action failed.') })
			} else {
				this.confirmEntry = null
			}
		},

		/**
		 * Run an action (post-confirmation). `open-form` opens the schema
		 * dialog; everything else dispatches. Returns the dispatch result so
		 * the confirm dialog can report success/failure.
		 *
		 * @param {object} entry The action.
		 * @return {Promise<unknown>} The dispatch result (undefined for open-form).
		 */
		async runAction(entry) {
			// A function on the descriptor, for a PARENT COMPONENT composing
			// entries in JS (CnDetailPage folds its own Edit in this way).
			// Manifest JSON cannot carry one, so the declarative path is
			// untouched — and it runs after the confirm gate, like every
			// dispatched type.
			if (typeof entry.onSelect === 'function') {
				entry.onSelect(entry)
				return undefined
			}
			if (entry.type === 'open-form') {
				await this.openForm(entry)
				return undefined
			}
			if (entry.type === 'run-node') {
				await this.openRunNode(entry)
				return undefined
			}
			if (entry.type === 'object-action' && hasInputFields(entry.inputsSchema)) {
				this.objectActionEntry = entry
				return undefined
			}
			if (entry.type === 'transition') {
				return this.startTransition(entry)
			}
			this.actionPending[entry.id] = true
			const result = await this.dispatch(entry)
			this.actionPending[entry.id] = false
			if (entry.type === 'object-op' && this.isRecordObjectOp(entry)) {
				return this.afterRecordObjectOp(entry, result)
			}
			return result
		},

		/**
		 * Whether an `object-op` patch/delete has the page's own record to act
		 * on: a detail page provides it as the object context.
		 *
		 * @param {object} entry The action.
		 * @return {boolean} True when the record, its register and schema are known.
		 */
		isRecordObjectOp(entry) {
			const ctx = this.objectCtx
			return (entry.op === 'patch' || entry.op === 'delete')
				&& !!(ctx.object || ctx.objectId)
				&& !!(entry.register || ctx.register)
				&& !!(entry.schema || ctx.schema)
		},

		/**
		 * Dispatch context for an `object-op` on the page's record: the shared
		 * store, the record's register/schema and the record as the row.
		 *
		 * @param {object} entry The action.
		 * @return {object} Extra dispatch context, `{}` when not a record op.
		 */
		recordObjectOpContext(entry) {
			if (!entry || entry.type !== 'object-op' || !this.isRecordObjectOp(entry)) {
				return {}
			}
			const ctx = this.objectCtx
			let objectStore
			try {
				objectStore = useObjectStore()
			} catch {
				objectStore = null
			}
			const object = ctx.object && typeof ctx.object === 'object' ? ctx.object : {}
			return {
				objectStore,
				source: { register: entry.register || ctx.register, schema: entry.schema || ctx.schema },
				row: { ...object, id: ctx.objectId ?? object.id ?? (object['@self'] || {}).id },
			}
		},

		/**
		 * Report an `object-op` on the page's record: a failed write toasts and
		 * keeps the confirm dialog's error; a delete leaves for `onSuccessRoute`
		 * (the record is gone), a patch refreshes the page.
		 *
		 * @param {object} entry The action.
		 * @param {unknown} result What the store answered (false on failure).
		 * @return {Promise<{ok: boolean}>} The outcome for the confirm dialog.
		 */
		async afterRecordObjectOp(entry, result) {
			const dialogs = await import('@nextcloud/dialogs')
			if (result === false || result === undefined) {
				const text = this.tr(entry.errorMessage) || t('nextcloud-vue', 'Action failed.')
				if (typeof dialogs.showError === 'function') {
					dialogs.showError(text)
				}
				return { ok: false }
			}
			const text = this.tr(entry.successMessage)
				|| (entry.op === 'delete' ? t('nextcloud-vue', 'Deleted') : t('nextcloud-vue', 'Action completed.'))
			if (typeof dialogs.showSuccess === 'function') {
				dialogs.showSuccess(text)
			}
			const leaveTo = entry.onSuccessRoute ? buildOnSuccessRoute(entry.onSuccessRoute, null) : null
			const router = this.effectiveRouter
			if (leaveTo && router && typeof router.push === 'function') {
				router.push(leaveTo)
			} else if (entry.op === 'delete' && router && typeof router.back === 'function') {
				router.back()
			} else {
				this.$emit('created', result)
			}
			return { ok: true }
		},

		/**
		 * Resolve a manifest-authored UI string through the host translate
		 * function. A pure pass-through: an empty value, or a catalogue that
		 * lacks the key, returns the input unchanged.
		 *
		 * @param {string} [value] The English source string.
		 * @return {string|undefined} The translated (or source) string.
		 */
		tr(value) {
			return value ? this.effectiveTranslate(value) : value
		},

		/**
		 * Look up the record of an action with a `resolve` block. Without one
		 * the action is hidden (`resolve.unresolved: "hide"`) or disabled with
		 * `resolve.reason` as its title.
		 *
		 * @param {object} action The action.
		 * @return {Promise<boolean>} False when the action should be hidden.
		 * @spec openspec/specs/manifest-actions/spec.md#requirement-an-action-can-name-a-looked-up-record
		 */
		/**
		 * Check an action's `requires` block. Refused, the action is hidden
		 * (`whenDenied: "hide"`) or disabled with the reason; on a press the
		 * reason shows as an error and nothing runs.
		 *
		 * @param {object} action The action.
		 * @param {{force?: boolean, onPress?: boolean}} [options] `force` skips the cache; `onPress` reports a refusal.
		 * @return {Promise<boolean>} False when the action should be hidden, or, on a press, must not run.
		 * @spec openspec/specs/manifest-actions/spec.md#requirement-an-action-can-require-a-permission-before-it-writes
		 */
		async permitFor(action, { force = false, onPress = false } = {}) {
			const declared = actionRequirement(action)
			if (!declared) {
				return true
			}
			// `@config.<key>` / `@object.<field>` name a register the app only
			// knows at runtime (where its cases live); unresolved, nothing is held.
			const requirement = {
				...declared,
				register: interpolateActionTarget(declared.register, this.tokenCtx),
				schema: interpolateActionTarget(declared.schema, this.tokenCtx),
			}
			const held = requirement.register !== '' && requirement.schema !== ''
				&& await checkActionPermission(requirement, { force })
			if (held) {
				delete this.denied[action.id]
				return true
			}
			const reason = this.tr(action.requiresReason) || t('nextcloud-vue', 'You do not have permission to do this.')
			if (onPress) {
				this.denied[action.id] = reason
				const { showError } = await import('@nextcloud/dialogs')
				if (typeof showError === 'function') {
					showError(reason)
				}
				return false
			}
			if (requirement.whenDenied === 'hide') {
				return false
			}
			this.denied[action.id] = reason
			return true
		},

		/**
		 * The label an entry shows: translated, then `{resolved.<path>}` filled
		 * from the record its `resolve` block looked up.
		 *
		 * @param {object} entry The action.
		 * @return {string} The label.
		 * @spec openspec/specs/manifest-actions/spec.md#requirement-an-action-label-can-name-the-looked-up-record
		 */
		labelOf(entry) {
			const label = this.tr(entry.label)
			return actionNeedsResolve(entry) ? fillResolvedLabel(label, this.resolvedRecords[entry.id] || null) : label
		},

		async resolveFor(action) {
			if (!actionNeedsResolve(action)) {
				return true
			}
			const record = await resolveActionRecord(action.resolve, this.tokenCtx)
			if (record) {
				delete this.unresolved[action.id]
				this.resolvedRecords[action.id] = record
				return true
			}
			delete this.resolvedRecords[action.id]
			if (action.resolve.unresolved === 'hide') {
				return false
			}
			this.unresolved[action.id] = this.tr(action.resolve.reason) || t('nextcloud-vue', 'Nothing to act on.')
			return true
		},

		/**
		 * Route an action through the shared dispatcher — the pre-bound
		 * `cnDispatchAction` (router/registry/handlers/openModal already
		 * wired) when available, else a direct call with the router, the
		 * registry and CnAppRoot's modal opener, so `open-modal` also works
		 * outside a page (the navigation's primary action).
		 * The token context and the host translate function are always
		 * merged in (the latter localises `api-call` success/error toasts).
		 *
		 * @param {object} action The action to dispatch.
		 * @return {Promise<unknown>} The dispatch result.
		 */
		dispatch(action) {
			const extra = {
				tokenCtx: this.tokenCtx,
				translate: this.effectiveTranslate,
				...(action.type === 'api-call' && this.confirmEntry === action && typeof this.confirmReason === 'string' ? { reason: this.confirmReason } : {}),
				...this.recordObjectOpContext(action),
			}
			if (typeof this.cnDispatchAction === 'function') {
				return this.cnDispatchAction(action, extra)
			}
			return dispatchAction(action, {
				router: this.effectiveRouter,
				registry: this.cnRegistry,
				openModal: typeof this.cnOpenModal === 'function' ? this.cnOpenModal : null,
				openForm: (a) => this.openForm(a),
				openRunNode: (a) => this.openRunNode(a),
				...extra,
			})
		},

		/**
		 * Open the schema-driven create dialog for an `open-form` action:
		 * fetch the schema object through the shared object store, then mount
		 * CnAdvancedFormDialog. A failed schema load toasts and no-ops.
		 *
		 * @param {object} entry The open-form action (`register`, `schema`).
		 * @return {Promise<void>}
		 */
		async openForm(entry) {
			// A form seeded from a looked-up record looks it up again now, so
			// it never seeds from a record that closed since the page drew.
			if (actionNeedsResolve(entry)) {
				const record = await resolveActionRecord(entry.resolve, this.tokenCtx)
				if (!record) {
					delete this.resolvedRecords[entry.id]
					const { showError } = await import('@nextcloud/dialogs')
					if (typeof showError === 'function') {
						showError(this.tr(entry.resolve.reason) || t('nextcloud-vue', 'Nothing to act on.'))
					}
					return
				}
				this.resolvedRecords[entry.id] = record
			}
			this.formEntry = entry
			this.formSchema = null
			this.formItem = null
			if (entry.endpoint && typeof entry.endpoint.url === 'string' && entry.endpoint.url !== '') {
				await this.openEndpointForm(entry)
				return
			}
			const register = entry.register || this.objectCtx.register || ''
			const schema = entry.schema || ''
			if (!schema) {
				this.formEntry = null
				return
			}
			try {
				const store = useObjectStore()
				const type = resolveObjectOpType(store, { register, schema })
				this.formSchema = await store.fetchSchema(type)
			} catch {
				this.formSchema = null
			}
			if (!this.formSchema) {
				const { showError } = await import('@nextcloud/dialogs')
				if (typeof showError === 'function') {
					showError(t('nextcloud-vue', 'Could not open the form.'))
				}
				this.formEntry = null
			}
		},

		/**
		 * Open an `open-form` action with an `endpoint` as an edit form over a
		 * record that is not a register object (an OpenRegister organisation):
		 * the fields are the action's `formProperties`, the values are read from
		 * `endpoint.loadUrl` (else `endpoint.url`) at `endpoint.responsePath`,
		 * and the save sends the changed fields to `endpoint.url`. A failed
		 * read toasts and opens nothing.
		 *
		 * @param {object} entry The open-form action with `endpoint` and `formProperties`.
		 * @return {Promise<void>}
		 * @spec openspec/specs/open-form-endpoint/spec.md#requirement-an-open-form-action-can-edit-a-record-through-an-endpoint
		 */
		async openEndpointForm(entry) {
			const properties = entry.formProperties && typeof entry.formProperties === 'object' && !Array.isArray(entry.formProperties) ? entry.formProperties : {}
			if (String(entry.endpoint.method || '').toUpperCase() === 'POST') {
				this.formSchema = { type: 'object', properties }
				return
			}
			const loadUrl = entry.endpoint.loadUrl || entry.endpoint.url
			const record = await fetchEndpointSource({ url: loadUrl, responsePath: entry.endpoint.responsePath || '' }, this.tokenCtx, { force: true })
				.catch(() => null)
			if (!record || typeof record !== 'object') {
				const { showError } = await import('@nextcloud/dialogs')
				if (typeof showError === 'function') {
					showError(t('nextcloud-vue', 'Could not open the form.'))
				}
				this.formEntry = null
				return
			}
			this.formItem = record
			this.formSchema = { type: 'object', properties }
		},

		/**
		 * Save an endpoint form: send the declared fields to `endpoint.url`
		 * with `endpoint.method` (`PATCH` by default, or `PUT`), then toast and
		 * refresh the page as an object save does.
		 *
		 * @param {object} entry The open-form action.
		 * @param {object} formData The form's values.
		 * @return {Promise<void>}
		 * @spec openspec/specs/open-form-endpoint/spec.md#requirement-an-open-form-action-can-edit-a-record-through-an-endpoint
		 */
		async saveEndpointForm(entry, formData) {
			const dialog = this.$refs.formDialog
			const keys = Object.keys(this.formSchema?.properties || {})
			const body = Object.fromEntries(keys.filter((key) => key in formData).map((key) => [key, formData[key]]))
			const verb = String(entry.endpoint.method || 'PATCH').toUpperCase()
			const method = verb === 'PUT' ? 'put' : (verb === 'POST' ? 'post' : 'patch')
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([
					import('@nextcloud/axios'),
					import('@nextcloud/router'),
				])
				const url = interpolateActionTarget(entry.endpoint.url, this.tokenCtx)
				const response = await axios[method](/^https?:\/\//i.test(url) ? url : generateUrl(url), body)
				if (dialog && typeof dialog.setResult === 'function') {
					dialog.setResult({ success: true })
				}
				const { showSuccess } = await import('@nextcloud/dialogs')
				if (typeof showSuccess === 'function') {
					showSuccess(this.tr(entry.successMessage) || t('nextcloud-vue', 'Saved.'))
				}
				const { emit } = await import('@nextcloud/event-bus')
				emit('cn:page:refresh', {})
				this.$emit('created', response && response.data)
			} catch (error) {
				const serverMessage = error && error.response && error.response.data
					&& (error.response.data.error || error.response.data.message)
				if (dialog && typeof dialog.setResult === 'function') {
					dialog.setResult({ error: serverMessage || this.tr(entry.errorMessage) || t('nextcloud-vue', 'Save failed.') })
				}
			}
		},

		/**
		 * Open (or skip) the `run-node` config dialog: GET the target node's
		 * describe endpoint (`or-flow-run-node`'s `GET .../{flowId}/{nodeId}/run`),
		 * and either mount `CnRunNodeDialog` with its declared fields, or —
		 * for a node with none — run immediately with an empty config. A
		 * failed describe call toasts and does neither (RN-4: this resolves
		 * as soon as the decision is made, never waiting on the person).
		 *
		 * @param {object} entry The run-node action (`flowId`, `nodeId`, ...).
		 * @return {Promise<void>}
		 *
		 * @spec openspec/specs/manifest-run-node-action/spec.md#requirement-the-nodes-own-config-form-drives-the-dialog-not-a-new-token
		 */
		async openRunNode(entry) {
			const flowId = entry.flowId
			const nodeId = entry.nodeId
			if (!flowId || !nodeId) {
				// eslint-disable-next-line no-console
				console.warn('[CnActionButtons] run-node requires flowId and nodeId.', entry)
				return
			}

			// The try assigns it and the catch returns, so an initialiser here
			// would never be read.
			let fields
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([
					import('@nextcloud/axios'),
					import('@nextcloud/router'),
				])
				const url = generateUrl(`/apps/openregister/api/flows/${encodeURIComponent(flowId)}/nodes/${encodeURIComponent(nodeId)}/run`)
				const response = await axios.get(url)
				fields = Array.isArray(response.data && response.data.configForm) ? response.data.configForm : []
			} catch (error) {
				const { showError } = await import('@nextcloud/dialogs')
				const serverMessage = error && error.response && error.response.data
					&& (error.response.data.error || error.response.data.message)
				if (typeof showError === 'function') {
					showError(serverMessage || t('nextcloud-vue', 'Could not open this action.'))
				}
				return
			}

			if (!fields.length) {
				// Empty (or undeclared) form: the "empty form is itself
				// information" rule flow-node-config-forms already established
				// for the editor — run immediately, no dialog.
				this.actionPending[entry.id] = true
				await this.runNodePost(entry, {})
				this.actionPending[entry.id] = false
				return
			}

			this.runNodeFields = fields
			this.runNodeEntry = entry
		},

		/**
		 * The run-node dialog's confirm: POST the collected config, close the
		 * dialog either way (success or failure both end the interaction —
		 * a failure already toasted its own message).
		 *
		 * @param {object} config The dialog's collected field values.
		 * @return {Promise<void>}
		 *
		 * @spec openspec/specs/manifest-run-node-action/spec.md#requirement-a-run-node-action-invokes-one-flow-node-against-the-page-object
		 */
		async onRunNodeConfirm(config) {
			const entry = this.runNodeEntry
			if (!entry) {
				return
			}
			this.actionPending[entry.id] = true
			await this.runNodePost(entry, config)
			this.actionPending[entry.id] = false
			this.closeRunNode()
		},

		/**
		 * POST the run-node call through the shared dispatcher's `postRunNode`
		 * (subject/register/schema resolution, fail-closed, toast + refresh —
		 * see its own docblock in actionsDispatcher.js).
		 *
		 * @param {object} entry The run-node action.
		 * @param {object} config The node's collected config.
		 * @return {Promise<{ok: boolean}>}
		 */
		runNodePost(entry, config) {
			return postRunNode(entry, { tokenCtx: this.tokenCtx, translate: this.effectiveTranslate }, config)
		},

		/** Close the run-node dialog without running anything. */
		closeRunNode() {
			this.runNodeEntry = null
			this.runNodeFields = []
		},

		/**
		 * The create dialog's confirm: save the new object through the shared
		 * object store, report the result phase, toast, refresh the page, and
		 * navigate to `onSuccessRoute` when set — merging the saved object's id
		 * into the route params (via `buildOnSuccessRoute`) so the navigation
		 * can deep-link to the created object's detail page.
		 *
		 * @param {object} formData The dialog's form payload.
		 * @param {object|null} [dynamic] The answers to the schema's data-driven questions (`{ answers, declarations }`), when it has any.
		 * @return {Promise<void>}
		 */
		async onFormConfirm(formData, dynamic = null) {
			const entry = this.formEntry
			if (entry && entry.endpoint) {
				await this.saveEndpointForm(entry, formData)
				return
			}
			const dialog = this.$refs.formDialog
			const register = this.formRegister
			const schema = (entry && entry.schema) || ''
			try {
				const store = useObjectStore()
				const type = resolveObjectOpType(store, { register, schema })
				// A schema can require a field the form cannot supply — a
				// server-minted foreign key, say — in which case a straight
				// saveObject 400s. `createOverride` names a registry handler
				// that owns the persist instead (the CnIndexPage precedent).
				const override = resolveCreateOverrideHandler(
					entry && entry.createOverride,
					this.cnRegistry,
					this.cnCustomComponents,
				)
				const payload = { ...formData }
				// Array-mode declarations fold their answers into the parent's
				// own payload, so the whole record saves in ONE write. The
				// child-record mode below cannot do that (the rows need the
				// parent's id), which is why it writes afterwards and can leave
				// answers behind if that second write fails.
				this.foldArrayAnswers(payload, dynamic)
				const saved = override
					? await override(payload, { register, schema, type })
					: await store.saveObject(type, payload)
				// The handler's own step was dismissed: keep the form open, say nothing.
				if (override && saved && saved.cancelled === true) {
					if (dialog && typeof dialog.setResult === 'function') {
						dialog.setResult({ cancelled: true })
					}
					return
				}
				if (!saved) {
					throw new Error('save rejected')
				}
				await this.saveDynamicAnswers(store, register, dynamic, saved)
				if (dialog && typeof dialog.setResult === 'function') {
					dialog.setResult({ success: true })
				}
				const { showSuccess } = await import('@nextcloud/dialogs')
				if (typeof showSuccess === 'function') {
					showSuccess((entry && entry.successMessage) || t('nextcloud-vue', 'Saved.'))
				}
				const { emit } = await import('@nextcloud/event-bus')
				emit('cn:page:refresh', {})
				/**
				 * @event created Emitted after an open-form action saves. Payload: the created object.
				 */
				this.$emit('created', saved)
				if (entry && entry.onSuccessRoute && this.effectiveRouter) {
					const location = buildOnSuccessRoute(entry.onSuccessRoute, saved)
					if (location) {
						this.effectiveRouter.push(location).catch(() => {})
					}
				}
			} catch (e) {
				if (dialog && typeof dialog.setResult === 'function') {
					dialog.setResult({ error: (e && e.message) || t('nextcloud-vue', 'Save failed.') })
				}
			}
		},

		/**
		 * Write the answers to a schema's data-driven questions, once the
		 * object they belong to exists.
		 *
		 * This runs AFTER the parent save and deliberately does not roll it
		 * back on failure: a case that exists without one of its custom values
		 * is recoverable by editing it, whereas discarding a case the user
		 * believes they filed is not. A failure here surfaces as the dialog's
		 * error so it is never silent.
		 *
		 * @param {object} store The object store.
		 * @param {string} register The register the object was saved in.
		 * @param {object|null} dynamic The `{ answers, declarations }` payload.
		 * @param {object} saved The saved parent object.
		 * @return {Promise<void>}
		 */
		async saveDynamicAnswers(store, register, dynamic, saved) {
			if (!dynamic || !Array.isArray(dynamic.answers) || dynamic.answers.length === 0) {
				return
			}
			const objectId = saved && (saved.id || saved.uuid)
			if (!objectId) {
				return
			}
			const declarations = dynamic.declarations || []
			for (const { key, config } of declarations) {
				const values = config && config.values
				if (!values || !values.schema) {
					continue
				}
				// Already written as part of the parent payload.
				if (usesArrayValues(config)) {
					continue
				}
				// An answer belongs to exactly one declaration. With a single
				// declaration every answer carries its key anyway; the filter
				// only matters once a schema has two, where writing an answer
				// to both value schemas would invent a row nobody entered.
				const mine = declarations.length === 1
					? dynamic.answers
					: dynamic.answers.filter((a) => a.declarationKey === key)
				const rows = valueRecordsFor(mine, config, objectId)
				if (rows.length === 0) {
					continue
				}
				const valueRegister = values.register || register
				const type = resolveObjectOpType(store, { register: valueRegister, schema: values.schema })
				for (const row of rows) {
					await store.saveObject(type, row)
				}
			}
		},

		/**
		 * Fold array-mode dynamic answers into the parent payload.
		 *
		 * @param {object} payload The parent object payload, mutated in place.
		 * @param {object|null} dynamic The `{ answers, declarations }` payload.
		 * @return {void}
		 */
		foldArrayAnswers(payload, dynamic) {
			if (!dynamic || !Array.isArray(dynamic.answers) || dynamic.answers.length === 0) {
				return
			}
			const declarations = dynamic.declarations || []
			for (const { key, config } of declarations) {
				if (!usesArrayValues(config)) {
					continue
				}
				const mine = declarations.length === 1
					? dynamic.answers
					: dynamic.answers.filter((a) => a.declarationKey === key)
				// Each answer goes to the array its definition is routed to
				// (`values.arrayKeyBy`), merged over what that array holds.
				for (const [arrayKey, subset] of Object.entries(answersByArrayKey(mine, config, dynamic.definitions || []))) {
					const entries = mergeValueArray(payload[arrayKey], subset, config, dynamic.definitions || [])
					if (entries.length || Array.isArray(payload[arrayKey])) {
						payload[arrayKey] = entries
					}
				}
			}
		},

		/**
		 * Close the create dialog.
		 *
		 * @return {void}
		 */
		closeForm() {
			this.formEntry = null
			this.formSchema = null
			this.formItem = null
		},
	},
}
</script>

<style scoped>
/* A red action that does not shout: white, a red border and red text. */
.cn-action-buttons__button--error-outline {
	border-color: var(--color-error-text, #a30000) !important;
	color: var(--color-error-text, #a30000) !important;
	background-color: var(--color-main-background) !important;
}

.cn-action-buttons__button--error-outline:hover:not(:disabled) {
	background-color: var(--color-error-hover, #fcedec) !important;
}

.cn-action-buttons {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	flex-wrap: wrap;
}

/* In menu mode the only children are dialogs, so the wrapper must not be a
   box: an empty inline-flex child still eats one of the header's flex gaps
   and pushes the Actions menu away from the Edit button beside it. */
.cn-action-buttons--menu {
	display: contents;
}
</style>
