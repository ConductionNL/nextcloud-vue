<!--
  CnTasksCard — Inline tasks card for detail pages.

  Displays up to 5 tasks with status indicators, assignee, and due date.
  `source="flow-tasks"` reads OpenRegister's flow tasks by object.
  Integrates CnUserActionMenu on assignee names. Highlights overdue tasks.
  Wraps CnDetailCard for consistent styling.
-->
<template>
	<CnDetailCard :title="titleLabel" :icon="CheckboxMarkedOutline" :collapsible="collapsible">
		<div class="cn-tasks-card">
			<!-- Loading state -->
			<NcLoadingIcon v-if="loading" />

			<!-- Empty state -->
			<div v-else-if="allTasks.length === 0" class="cn-tasks-card__empty">
				{{ noTasksLabel }}
			</div>

			<!-- Tasks list -->
			<div v-else class="cn-tasks-card__list">
				<div
					v-for="task in displayedTasks"
					:key="task.id"
					class="cn-tasks-card__task">
					<!-- Status icon -->
					<div class="cn-tasks-card__status-icon">
						<CheckboxMarkedOutline
							v-if="task.status === 'completed'"
							:size="20"
							class="cn-tasks-card__icon--completed" />
						<ProgressClock
							v-else-if="task.status === 'active' || task.status === 'in-process'"
							:size="20"
							class="cn-tasks-card__icon--active" />
						<CloseCircleOutline
							v-else-if="task.status === 'terminated'"
							:size="20"
							class="cn-tasks-card__icon--terminated" />
						<CheckboxBlankOutline
							v-else
							:size="20"
							class="cn-tasks-card__icon--available" />
					</div>

					<!-- Task content -->
					<div class="cn-tasks-card__content">
						<span class="cn-tasks-card__title">{{ task.title || task.name }}</span>
						<div class="cn-tasks-card__meta">
							<!-- Assignee -->
							<span v-if="hasAssignee(task)" class="cn-tasks-card__assignee">
								<CnUserActionMenu
									v-if="!isCurrentUser(task.assignee)"
									:userId="task.assignee"
									:displayName="task.assignee">
									<span class="cn-tasks-card__assignee-name">{{ task.assignee }}</span>
								</CnUserActionMenu>
								<span v-else class="cn-tasks-card__assignee-name cn-tasks-card__assignee-name--self">
									{{ task.assignee }}
								</span>
							</span>
							<span v-else class="cn-tasks-card__unassigned">
								{{ unassignedLabel }}
							</span>
							<button
								v-if="canClaim(task)"
								type="button"
								class="cn-tasks-card__claim"
								:disabled="claiming === task.id"
								:data-testid="`cn-tasks-card-claim-${task.id}`"
								@click="claim(task)">
								{{ t('nextcloud-vue', 'Claim') }}
							</button>

							<!-- Due date -->
							<span
								v-if="task.dueDate"
								class="cn-tasks-card__due-date"
								:class="{ 'cn-tasks-card__due-date--overdue': isOverdue(task) }">
								{{ formatDate(task.dueDate) }}
							</span>
						</div>
					</div>
				</div>
			</div>
		</div>

		<!-- Footer: "Show all" link -->
		<template v-if="totalTasks > maxDisplay" #footer>
			<button
				class="cn-tasks-card__show-all"
				@click="$emit('show-all')">
				{{ showAllLabel }} ({{ totalTasks }})
			</button>
		</template>
	</CnDetailCard>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcLoadingIcon } from '@nextcloud/vue'
import { markRaw } from 'vue'
import CheckboxBlankOutline from 'vue-material-design-icons/CheckboxBlankOutline.vue'
import CheckboxMarkedOutline from 'vue-material-design-icons/CheckboxMarkedOutline.vue'
import CloseCircleOutline from 'vue-material-design-icons/CloseCircleOutline.vue'
import ProgressClock from 'vue-material-design-icons/ProgressClock.vue'
import CnDetailCard from '../CnDetailCard/CnDetailCard.vue'
import CnUserActionMenu from '../CnUserActionMenu/CnUserActionMenu.vue'
import { useTaskInboxStore } from '../../composables/useTaskInboxStore.js'
import { buildHeaders, prefixUrl } from '../../utils/index.js'
import { userLocale } from '../../utils/userLocale.js'

/**
 * CnTasksCard — Inline tasks widget for detail pages.
 *
 * Shows up to 5 tasks sorted by due date with status indicators.
 * Highlights overdue tasks and integrates CnUserActionMenu on assignees.
 *
 * Basic usage
 * ```vue
 * <CnTasksCard
 *   register-id="uuid-register"
 *   schema-id="uuid-schema"
 *   object-id="uuid-object" />
 * ```
 *
 * With sidebar sync
 * ```vue
 * <CnTasksCard
 *   register-id="reg"
 *   schema-id="schema"
 *   object-id="obj"
 *   @show-all="openSidebarTasksTab" />
 * ```
 */
export default {
	name: 'CnTasksCard',

	components: {
		CnDetailCard,
		CnUserActionMenu,
		NcLoadingIcon,
		CheckboxMarkedOutline,
		CheckboxBlankOutline,
		ProgressClock,
		CloseCircleOutline,
	},

	props: {
		/**
		 * Where the tasks come from: `vtodo` (default, the record's linked
		 * Nextcloud tasks) or `flow-tasks` (OpenRegister's flow tasks of the
		 * object: CMMN states, the server's `overdue`, the assignee as a user
		 * id, a pooled task offering Claim when its `can` list allows it, and
		 * the count from the server's total). The registry's `tasks`
		 * integration uses `flow-tasks`.
		 *
		 * @type {'vtodo'|'flow-tasks'}
		 */
		source: { type: String, default: 'vtodo', validator: (v) => ['vtodo', 'flow-tasks'].includes(v) },
		/** OpenRegister register ID */
		registerId: {
			type: String,
			required: true,
		},

		/** OpenRegister schema ID */
		schemaId: {
			type: String,
			required: true,
		},

		/** Object UUID */
		objectId: {
			type: String,
			required: true,
		},

		/** Base API URL for OpenRegister */
		apiBase: {
			type: String,
			default: '/apps/openregister/api',
		},

		/** Maximum number of tasks to display */
		maxDisplay: {
			type: Number,
			default: 5,
		},

		/** Whether the card is collapsible */
		collapsible: {
			type: Boolean,
			default: false,
		},

		// --- Pre-translated labels ---
		/** Label / heading for the card title */
		titleLabel: { type: String, default: () => t('nextcloud-vue', 'Tasks') },
		/** Text shown when no tasks are linked */
		noTasksLabel: { type: String, default: () => t('nextcloud-vue', 'No tasks') },
		/** Label for the show-all link */
		showAllLabel: { type: String, default: () => t('nextcloud-vue', 'Show all') },
		/** Label shown when no assignee is set */
		unassignedLabel: { type: String, default: () => t('nextcloud-vue', 'Unassigned') },
	},

	emits: ['show-all'],

	data() {
		return {
			CheckboxMarkedOutline: markRaw(CheckboxMarkedOutline),
			allTasks: [],
			total: 0,
			claiming: '',
			loading: false,
		}
	},

	computed: {
		/** @return {number} The server's total on the flow source, the row count otherwise. */
		totalTasks() {
			return this.source === 'flow-tasks' ? Math.max(this.total, this.allTasks.length) : this.allTasks.length
		},

		displayedTasks() {
			// Sort by due date (soonest first), then limit
			const sorted = [...this.allTasks].sort((a, b) => {
				const dateA = a.dueDate ? new Date(a.dueDate) : new Date('9999-12-31')
				const dateB = b.dueDate ? new Date(b.dueDate) : new Date('9999-12-31')
				return dateA - dateB
			})
			return sorted.slice(0, this.maxDisplay)
		},
	},

	watch: {
		objectId: {
			immediate: true,
			handler(newId) {
				if (newId && (this.source === 'flow-tasks' || (this.registerId && this.schemaId))) {
					this.fetchTasks()
				}
			},
		},
	},

	methods: {
		t,
		hasAssignee(task) {
			return task.assignee && task.assignee.trim() !== ''
		},

		isCurrentUser(userId) {
			const currentUser = typeof OC !== 'undefined' ? OC?.currentUser : null
			return userId === currentUser
		},

		isOverdue(task) {
			if (this.source === 'flow-tasks') {
				return task.overdue === true
			}
			if (!task.dueDate || task.status === 'completed') {
				return false
			}
			try {
				return new Date(task.dueDate) < new Date()
			} catch {
				return false
			}
		},

		/**
		 * Whether a row offers Claim: a pooled task (no assignee) whose `can` list holds it.
		 *
		 * @param {object} task The row.
		 * @return {boolean} True when Claim is offered.
		 */
		canClaim(task) {
			return this.source === 'flow-tasks' && !this.hasAssignee(task) && Array.isArray(task.can) && task.can.includes('claim')
		},

		/**
		 * One flow task row in the card's shape.
		 *
		 * @param {object} row A row of `/api/flow-tasks`.
		 * @return {object} The card row.
		 */
		fromFlowTask(row) {
			return {
				...row,
				id: String(row.uuid || row.id || ''),
				title: row.title || row.name || '',
				status: String(row.state || '').toLowerCase(),
				assignee: row.assignee || '',
				dueDate: row.dueAt || null,
				overdue: row.overdue === true,
				can: Array.isArray(row.can) ? row.can : [],
			}
		},

		/**
		 * Claim a pooled task, then read the list again.
		 *
		 * @param {object} task The row.
		 * @return {Promise<void>}
		 */
		async claim(task) {
			this.claiming = task.id
			try {
				await useTaskInboxStore().runVerb(task.id, 'claim')
				await this.fetchTasks()
			} finally {
				this.claiming = ''
			}
		},

		async fetchTasks() {
			if (this.source === 'flow-tasks') {
				return this.fetchFlowTasks()
			}
			if (!this.registerId || !this.schemaId || !this.objectId) {
				return
			}
			this.loading = true
			try {
				const url = `${this.apiBase}/objects/${this.registerId}/${this.schemaId}/${this.objectId}/tasks`
				const response = await fetch(prefixUrl(url), { headers: buildHeaders() })
				if (response.ok) {
					const data = await response.json()
					this.allTasks = data.results || data || []
				}
			} catch (err) {
				// eslint-disable-next-line no-console -- the failure is already handled; the console is the only channel a host app can read the detail on
				console.error('CnTasksCard: Failed to fetch tasks', err)
			} finally {
				this.loading = false
			}
		},

		/**
		 * Read the flow tasks of the object; the badge and Show all read the total.
		 *
		 * @return {Promise<void>}
		 */
		async fetchFlowTasks() {
			if (!this.objectId) {
				return
			}
			this.loading = true
			try {
				const { results, total } = await useTaskInboxStore().fetchFor({ objectUuid: this.objectId, scope: 'all' })
				this.allTasks = results.map((row) => this.fromFlowTask(row))
				this.total = total
			} catch (err) {
				// eslint-disable-next-line no-console -- the failure is already handled; the console is the only channel a host app can read the detail on
				console.error('CnTasksCard: Failed to fetch flow tasks', err)
				this.allTasks = []
				this.total = 0
			} finally {
				this.loading = false
			}
		},

		formatDate(dateStr) {
			if (!dateStr) {
				return ''
			}
			try {
				return new Date(dateStr).toLocaleDateString(userLocale(), {
					year: 'numeric',
					month: 'short',
					day: 'numeric',
				})
			} catch {
				return dateStr
			}
		},
	},
}
</script>

<style scoped>
.cn-tasks-card__empty {
	text-align: center;
	padding: 16px 12px;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-tasks-card__list {
	display: flex;
	flex-direction: column;
}

.cn-tasks-card__task {
	display: flex;
	align-items: flex-start;
	gap: 10px;
	padding: 8px 0;
	border-bottom: 1px solid var(--color-border);
}

.cn-tasks-card__task:last-child {
	border-bottom: none;
}

.cn-tasks-card__status-icon {
	flex-shrink: 0;
	padding-top: 1px;
}

.cn-tasks-card__icon--completed {
	color: var(--color-success);
}

.cn-tasks-card__icon--active {
	color: var(--color-primary-element);
}

.cn-tasks-card__icon--terminated {
	color: var(--color-error-text, var(--color-error));
}

.cn-tasks-card__icon--available {
	color: var(--color-text-maxcontrast);
}

.cn-tasks-card__content {
	flex: 1;
	min-width: 0;
}

.cn-tasks-card__title {
	display: block;
	font-size: 13px;
	font-weight: 500;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.cn-tasks-card__meta {
	display: flex;
	align-items: center;
	gap: 8px;
	margin-top: 2px;
	font-size: 12px;
	color: var(--color-text-maxcontrast);
}

.cn-tasks-card__assignee-name {
	color: var(--color-primary-element);
	font-weight: 500;
	cursor: pointer;
}

.cn-tasks-card__assignee-name:hover {
	text-decoration: underline;
}

.cn-tasks-card__assignee-name--self {
	color: var(--color-text-maxcontrast);
	cursor: default;
}

.cn-tasks-card__assignee-name--self:hover {
	text-decoration: none;
}

.cn-tasks-card__unassigned {
	font-style: italic;
	color: var(--color-text-maxcontrast);
}

.cn-tasks-card__claim {
	border: none;
	background: none;
	padding: 0;
	color: var(--color-primary-element);
	cursor: pointer;
	font-size: inherit;
}

.cn-tasks-card__due-date {
	white-space: nowrap;
}

.cn-tasks-card__due-date--overdue {
	color: var(--color-error-text, var(--color-error));
	font-weight: 500;
}

.cn-tasks-card__show-all {
	background: none;
	border: none;
	color: var(--color-primary-element);
	font-size: 13px;
	font-weight: 500;
	cursor: pointer;
	padding: 0;
	width: 100%;
	text-align: center;
}

.cn-tasks-card__show-all:hover {
	text-decoration: underline;
}
</style>
