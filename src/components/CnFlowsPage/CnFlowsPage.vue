<!-- SPDX-License-Identifier: EUPL-1.2 -->
<!-- Copyright (C) 2026 Conduction B.V. -->
<template>
	<CnIndexPage
		:title="resolvedTitle"
		:description="resolvedDescription"
		:columns="columns"
		:objects="rows"
		:loading="store.loading"
		:selectable="true"
		:showMassCopy="false"
		:showMassDelete="false"
		:bulkActions="bulkActions"
		:showAdd="false"
		:showViewAction="false"
		:showEditAction="false"
		:actions="rowActions"
		rowClickToView
		@rowClick="openFlow"
		@rowAuxClick="openFlow">
		<template #header-actions>
			<NcButton variant="primary" :to="newFlowRoute">
				<template #icon>
					<Plus :size="20" />
				</template>
				{{ t("nextcloud-vue", "New flow") }}
			</NcButton>
			<!-- The dialog teleports to <body>; it sits here because the page has one root. -->
			<CnFlowRedeclareResultDialog v-if="redeclareResults"
				:results="redeclareResults"
				:flows="store.flows || []"
				@close="redeclareResults = null" />
		</template>
	</CnIndexPage>
</template>

<script>
import { getCurrentUser } from '@nextcloud/auth'
import { translate as t } from '@nextcloud/l10n'
import { NcButton } from '@nextcloud/vue'
import Pencil from 'vue-material-design-icons/Pencil.vue'
import Plus from 'vue-material-design-icons/Plus.vue'
import CnFlowRedeclareResultDialog from '../../dialogs/CnFlowRedeclareResultDialog.vue'
import CnIndexPage from '../CnIndexPage/CnIndexPage.vue'
import { useFlowStore } from '../../composables/useFlowStore.js'
import { openRowTarget } from '../../utils/linkNavigation.js'
import { isNewTabClick } from '../../utils/rowAuxClick.js'

/**
 * The app-scoped flow list — manifest page type `flows`.
 *
 * Every app authors its own flows (ADR-110 Decision 4): a dossiq flow operates
 * on cases, a shillinq flow on budget lines, so the authoring surface belongs
 * in the app whose objects it drives rather than behind a deep link to another
 * app's list. The ENGINE stays single (ADR-065) — this is a scoped view onto
 * OpenRegister's one native flow store, not a per-app store.
 *
 * Built on `CnIndexPage` per ADR-096, and NOT on the deprecated
 * `CnFlowIndexPage`: a flow list is an ordinary index surface. The source is
 * external (`:objects` from `useFlowStore`) because a flow is not an
 * OpenRegister object, so there is no register/schema pair for a `type: "index"`
 * page to bind to — which is exactly why this needs its own page type instead
 * of being expressible in the manifest as an index.
 *
 * This component exists so an app declares two manifest pages and no component
 * files. The three apps that adopted flows before it each copied ~270 lines of
 * identical wrapper differing only in an app-id string; a fix to any of it had
 * to be applied once per app.
 *
 * Manifest declaration:
 *
 *   { "id": "Flows", "route": "/flows", "type": "flows", "title": "Flows",
 *     "config": { "app": "dossiq" } }
 */
export default {
	name: 'CnFlowsPage',

	components: {
		CnIndexPage,
		CnFlowRedeclareResultDialog,
		NcButton,
		// Pencil is deliberately NOT registered: it is passed as an icon
		// COMPONENT in `rowActions`, never used as a tag in this template.
		Plus,
	},

	props: {
		/**
		 * The owning app id this list is scoped to. Omit to list every app's
		 * flows — the fleet-wide view OpenRegister uses; a leaf app should
		 * always set it, or it shows other apps' automations as its own.
		 */
		app: {
			type: String,
			default: null,
		},

		/**
		 * Page heading. Defaults to a translated "Flows".
		 */
		title: {
			type: String,
			default: '',
		},

		/**
		 * Page description. Defaults to a translated one-line explanation of
		 * what a flow is.
		 */
		description: {
			type: String,
			default: '',
		},

		/**
		 * Route path the list navigates to for a flow, with `/<id>` appended.
		 * Change it only if the detail page is mounted somewhere other than
		 * the conventional `/flows/:id`.
		 */
		detailRoute: {
			type: String,
			default: '/flows',
		},
	},

	/**
	 * Share the one flow store with the editor page.
	 *
	 * @return {object} The setup bindings.
	 */
	setup() {
		return { store: useFlowStore() }
	},

	data() {
		return {
			// The per-flow answer of the last "Take over declaration", shown until closed.
			redeclareResults: null,
		}
	},

	computed: {
		/**
		 * @return {string} The heading.
		 */
		resolvedTitle() {
			return this.title || t('nextcloud-vue', 'Flows')
		},

		/**
		 * @return {string} The description.
		 */
		resolvedDescription() {
			return this.description || t('nextcloud-vue', 'A flow runs a series of steps when something happens: an object changes, a schedule fires, or you run it yourself.')
		},

		/**
		 * @return {string} Where "New flow" links to.
		 */
		newFlowRoute() {
			return `${this.detailRoute}/new`
		},

		/**
		 * @return {Array<object>} The row-action menu: Edit, and only Edit.
		 */
		rowActions() {
			return [
				{
					label: t('nextcloud-vue', 'Edit'),
					icon: Pencil,
					handler: (row) => this.openFlow(row),
				},
			]
		},

		/**
		 * @return {Array<object>} The selection strip's actions: take over the runAs declaration.
		 */
		bulkActions() {
			return [
				{
					id: 'redeclare-runas',
					label: t('nextcloud-vue', 'Take over declaration'),
					handler: ({ selectedIds }) => this.takeOverDeclarations(selectedIds),
				},
			]
		},

		/**
		 * @return {Array<object>} The column definitions.
		 */
		columns() {
			return [
				{ key: 'name', label: t('nextcloud-vue', 'Name') },
				{ key: 'description', label: t('nextcloud-vue', 'Description') },
				{ key: 'trigger', label: t('nextcloud-vue', 'Trigger') },
				{ key: 'cron', label: t('nextcloud-vue', 'Schedule') },
				{ key: 'statusLabel', label: t('nextcloud-vue', 'Status') },
			]
		},

		/**
		 * The flows with the status rendered for display.
		 *
		 * @return {Array<object>} The rows.
		 */
		rows() {
			return (this.store.flows || []).map((flow) => ({
				...flow,
				statusLabel: this.statusLabel(flow),
			}))
		},
	},

	async mounted() {
		await this.store.load({ app: this.app })
	},

	methods: {
		t,

		/**
		 * Take over the runAs declaration of the selected flows, then show the
		 * result per flow.
		 *
		 * @spec openspec/changes/flow-runas-takeover/specs/flow-node-editor/spec.md#requirement-a-runas-declaration-can-be-taken-over-from-the-editor-and-the-flow-list
		 * @param {Array<string>} selectedIds The selected rows' ids.
		 * @return {Promise<void>}
		 */
		async takeOverDeclarations(selectedIds) {
			const selected = new Set((selectedIds || []).map(String))
			const flowIds = (this.store.flows || [])
				.filter((flow) => selected.has(String(flow.id)))
				.map((flow) => String(flow.uuid || flow.id))
			this.redeclareResults = await this.store.redeclareRunAs(flowIds, String(getCurrentUser()?.uid || ''))
		},

		/**
		 * Enabled and dispatchable are NOT the same thing: a trigger fires with
		 * no acting user, so a flow with no owner has no identity to run as and
		 * will not start however enabled it looks. Saying so in the list is the
		 * only place a user finds out before waiting for a run that never comes.
		 *
		 * @param {object} flow The flow.
		 * @return {string} The label.
		 */
		statusLabel(flow) {
			if (!flow.enabled) {
				return t('nextcloud-vue', 'Disabled')
			}
			// Refused to run (a dead end, REQ-FS-011): not healthy, even with no runs.
			if (flow.status === 'error') {
				return flow.statusMessage
					? t('nextcloud-vue', 'Cannot run: {reason}', { reason: flow.statusMessage })
					: t('nextcloud-vue', 'Cannot run')
			}
			if (!flow.owner) {
				return t(
					'nextcloud-vue',
					'Enabled, but has no owner, so it will not start',
				)
			}

			return t('nextcloud-vue', 'Enabled')
		},

		/**
		 * Open a flow; a ctrl/cmd/shift or middle click opens it in a new tab.
		 *
		 * @param {object} flow The activated flow.
		 * @param {MouseEvent} [event] The originating click/auxclick event.
		 * @return {void}
		 */
		openFlow(flow, event) {
			const id = flow?.id || flow?.uuid
			if (!id) {
				return
			}

			const path = `${this.detailRoute}/${id}`
			if (isNewTabClick(event)) {
				openRowTarget(event, { path }, this.$router)
				return
			}
			this.$router.push(path)
		},
	},
}
</script>
