<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  CnObjectFlowRunsWidget — the flow runs that changed one object, read from
  the flow attribution on the object's own audit rows. Newest first, each
  with its flow, status, the nodes it changed the object in and when, linking
  to OpenRegister's run page. A run retention removed stays listed without a
  link. Renders nothing when no run changed the object.

  Placed as a detail-page section: `config.bodyWidgets: [{ type: 'object-flow-runs' }]`.
-->
<template>
	<section
		v-if="runs.length"
		class="cn-object-flow-runs"
		data-testid="cn-object-flow-runs">
		<h3>{{ content.title || runsLabel }}</h3>
		<ul class="cn-object-flow-runs__list">
			<li
				v-for="flowRun in runs"
				:key="flowRun.run"
				class="cn-object-flow-runs__run">
				<span
					v-if="flowRun.flowName"
					class="cn-object-flow-runs__flow">{{ flowRun.flowName }}</span>
				<a
					v-if="flowRun.kept"
					:href="runUrl(flowRun.run)"
					data-testid="cn-object-flow-run-link">{{ runName(flowRun) }}</a>
				<template v-else>
					<span>{{ runName(flowRun) }}</span>
					<span
						class="cn-object-flow-runs__muted"
						data-testid="cn-object-flow-run-pruned">{{ prunedLabel }}</span>
				</template>
				<CnStatusBadge
					v-if="flowRun.status"
					:label="statusOf(flowRun.status).label"
					:variant="statusOf(flowRun.status).variant" />
				<span
					v-if="flowRun.nodes.length"
					class="cn-object-flow-runs__muted cn-object-flow-runs__nodes">{{ flowRun.nodes.join(' › ') }}</span>
				<span
					v-if="flowRun.lastAt"
					class="cn-object-flow-runs__muted cn-object-flow-runs__when">{{ formatDate(flowRun.lastAt) }}</span>
			</li>
		</ul>
	</section>
</template>

<script>
import axios from '@nextcloud/axios'
import { translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { unref } from 'vue'
import { flowRunStatuses } from '../../utils/flowRunStatus.js'
import { describeFlowRuns, flowRunsOf, objectAddress } from '../../utils/objectFlowRuns.js'
import { userLocale } from '../../utils/userLocale.js'
import { CnStatusBadge } from '../CnStatusBadge/index.js'

/**
 * GET an app path; null when it does not answer.
 *
 * @param {string} path The path, such as `/apps/openregister/api/v1/flows/7`.
 * @return {Promise<object|null>} The response body, or null.
 * @spec openspec/specs/object-flow-runs-widget/spec.md#requirement-a-detail-page-lists-the-flow-runs-that-changed-its-object
 */
async function readQuietly(path) {
	try {
		const response = await axios.get(generateUrl(path))
		return response?.data || null
	} catch {
		return null
	}
}

export default {
	name: 'CnObjectFlowRunsWidget',

	components: { CnStatusBadge },

	inject: {
		cnSectionContext: { default: null },
	},

	props: {
		/** Placement content: `{ title?, apiBase? }`. `apiBase` defaults to `/apps/openregister`. */
		content: { type: Object, default: () => ({}) },
		/** The page's object id. */
		objectId: { type: [String, Number], default: null },
		/** The page's object, read for `@self.register` / `@self.schema`. */
		objectData: { type: Object, default: null },
	},

	data() {
		return { runs: [] }
	},

	computed: {
		/**
		 * The object's id, register and schema: the section context, else the props.
		 *
		 * @spec openspec/specs/object-flow-runs-widget/spec.md#requirement-a-detail-page-lists-the-flow-runs-that-changed-its-object
		 * @return {{objectId: string, register: string, schema: string}} The address.
		 */
		target() {
			return objectAddress({ objectId: this.objectId, object: this.objectData, ...unref(this.cnSectionContext) })
		},

		/**
		 * The target as one string, which changes only when the object does.
		 *
		 * @spec openspec/specs/object-flow-runs-widget/spec.md#requirement-a-detail-page-lists-the-flow-runs-that-changed-its-object
		 * @return {string} register/schema/objectId.
		 */
		targetKey() {
			const { objectId, register, schema } = this.target
			return `${register}/${schema}/${objectId}`
		},

		/**
		 * OpenRegister's app path.
		 *
		 * @spec openspec/specs/object-flow-runs-widget/spec.md#requirement-a-detail-page-lists-the-flow-runs-that-changed-its-object
		 * @return {string} The base.
		 */
		apiBase() {
			return this.content?.apiBase || '/apps/openregister'
		},

		runsLabel() {
			return t('nextcloud-vue', 'Runs')
		},

		prunedLabel() {
			return t('nextcloud-vue', 'No longer kept')
		},
	},

	watch: {
		targetKey: {
			immediate: true,
			/**
			 * Read the runs again when the object changes.
			 *
			 * @spec openspec/specs/object-flow-runs-widget/spec.md#requirement-a-detail-page-lists-the-flow-runs-that-changed-its-object
			 * @return {void}
			 */
			handler() {
				this.load()
			},
		},
	},

	methods: {
		/**
		 * Read the object's audit rows and describe the runs they name.
		 *
		 * @spec openspec/specs/object-flow-runs-widget/spec.md#requirement-a-detail-page-lists-the-flow-runs-that-changed-its-object
		 * @return {Promise<void>}
		 */
		async load() {
			const { objectId, register, schema } = this.target
			if (!objectId || !register || !schema) {
				this.runs = []
				return
			}
			const base = this.apiBase
			const trail = await readQuietly(`${base}/api/objects/${register}/${schema}/${objectId}/audit-trails?limit=500&_sort[created]=DESC`)
			this.runs = await describeFlowRuns(flowRunsOf(trail?.results), {
				run: (uuid) => readQuietly(`${base}/api/v1/flow-runs/${uuid}`),
				flow: (id) => readQuietly(`${base}/api/v1/flows/${id}`),
			})
		},

		/**
		 * The run's page.
		 *
		 * @param {string} uuid The run uuid.
		 * @spec openspec/specs/object-flow-runs-widget/spec.md#requirement-a-detail-page-lists-the-flow-runs-that-changed-its-object
		 * @return {string} The URL.
		 */
		runUrl(uuid) {
			return generateUrl(`${this.apiBase}/flow-runs/${uuid}`)
		},

		/**
		 * A run in words: its short id.
		 *
		 * @param {{run: string}} flowRun The described run.
		 * @spec openspec/specs/object-flow-runs-widget/spec.md#requirement-a-detail-page-lists-the-flow-runs-that-changed-its-object
		 * @return {string} The words.
		 */
		runName(flowRun) {
			return t('nextcloud-vue', 'Run {id}', { id: String(flowRun.run).slice(0, 8) })
		},

		/**
		 * A run status as label and badge variant; an unknown one as itself.
		 *
		 * @param {string} status The engine status.
		 * @spec openspec/specs/object-flow-runs-widget/spec.md#requirement-a-detail-page-lists-the-flow-runs-that-changed-its-object
		 * @return {{label: string, variant: string}} The badge.
		 */
		statusOf(status) {
			return flowRunStatuses()[status] || { label: status, variant: 'default' }
		},

		/**
		 * A timestamp in the reader's locale.
		 *
		 * @param {string} iso An ISO 8601 timestamp.
		 * @spec openspec/specs/object-flow-runs-widget/spec.md#requirement-a-detail-page-lists-the-flow-runs-that-changed-its-object
		 * @return {string} The date and time.
		 */
		formatDate(iso) {
			const date = new Date(iso)
			return Number.isNaN(date.getTime()) ? iso : date.toLocaleString(userLocale(), { dateStyle: 'medium', timeStyle: 'short' })
		},
	},
}
</script>

<style scoped>
.cn-object-flow-runs__list {
	list-style: none;
	margin: 0;
	padding: 0;
}

.cn-object-flow-runs__run {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: calc(var(--default-grid-baseline) * 2);
	padding: var(--default-grid-baseline) 0;
}

.cn-object-flow-runs__flow {
	font-weight: bold;
}

.cn-object-flow-runs__muted {
	color: var(--color-text-maxcontrast);
}
</style>
