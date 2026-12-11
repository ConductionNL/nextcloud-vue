<template>
	<!-- OpenRegister flow tasks anchored on the record (source="flow-tasks") -->
	<CnFlowTasksPanel
		v-if="source === 'flow-tasks'"
		:objectId="objectId"
		:register="register"
		:schema="schema"
		@count="(n) => $emit('count', n)" />
	<div v-else class="cn-sidebar-tab">
		<!-- Add / Edit task -->
		<div class="cn-sidebar-tab__section">
			<div class="cn-sidebar-tab__action--row">
				<NcTextField
					v-model="newTaskSummary"
					:label="editingTaskId ? editLabel : addTaskPlaceholder"
					@keyup.enter="editingTaskId ? saveEdit() : addTask()" />
				<NcButton
					v-if="editingTaskId"
					variant="tertiary"
					:aria-label="cancelLabel"
					@click="cancelEdit">
					<template #icon>
						<Close :size="20" />
					</template>
				</NcButton>
				<NcButton
					variant="primary"
					:aria-label="editingTaskId ? saveLabel : addTaskPlaceholder"
					:disabled="!newTaskSummary.trim() || saving"
					@click="editingTaskId ? saveEdit() : addTask()">
					<template #icon>
						<Plus v-if="!editingTaskId" :size="20" />
						<ContentSave v-else :size="20" />
					</template>
				</NcButton>
			</div>
			<div class="cn-sidebar-tab__grid">
				<NcDateTimePickerNative
					id="task-deadline"
					v-model="newTaskDue"
					:label="deadlineLabel"
					type="date" />
				<NcSelect
					v-model="newTaskAssignee"
					:options="userList"
					:placeholder="assigneeLabel"
					:inputLabel="assigneeLabel"
					label="displayName"
					trackBy="userId"
					:clearable="true" />
			</div>
		</div>

		<!-- Filters -->
		<div v-if="tasks.length > 0 || filterStatus || filterAssignee" class="cn-sidebar-tab__section cn-sidebar-tab__section--filters">
			<div class="cn-sidebar-tab__grid">
				<NcSelect
					v-model="filterStatus"
					:options="statusOptions"
					:placeholder="statusFilterLabel"
					:inputLabel="statusFilterLabel"
					:clearable="true" />
				<NcSelect
					v-model="filterAssignee"
					:options="assigneeOptions"
					:placeholder="assigneeFilterLabel"
					:inputLabel="assigneeFilterLabel"
					:clearable="true" />
			</div>
		</div>

		<!-- Tasks list -->
		<NcLoadingIcon v-if="loading" />
		<!-- No calendar takes tasks yet: say so and offer to make one (openregister#977). -->
		<div v-else-if="calendarMissing" class="cn-sidebar-tab__empty cn-tasks-tab__no-list" data-testid="cn-tasks-tab-no-list">
			<p>{{ noTaskListLabel }}</p>
			<NcButton
				variant="primary"
				:disabled="creatingList"
				data-testid="cn-tasks-tab-create-list"
				@click="createTaskList">
				<template #icon>
					<NcLoadingIcon v-if="creatingList" :size="20" />
					<Plus v-else :size="20" />
				</template>
				{{ createTaskListLabel }}
			</NcButton>
			<p v-if="createListFailed" class="cn-tasks-tab__error" role="alert">
				{{ createTaskListFailedLabel }}
			</p>
		</div>
		<div v-else-if="filteredTasks.length === 0" class="cn-sidebar-tab__empty">
			{{ noTasksLabel }}
		</div>
		<div v-else class="cn-sidebar-tab__list">
			<NcListItem
				v-for="task in filteredTasks"
				:key="task.id"
				:name="task.summary || task.title || task.name"
				:bold="false"
				:forceDisplayActions="true"
				:class="{ 'cn-sidebar-tab__task--overdue': isOverdue(task) }">
				<template #icon>
					<button class="cn-sidebar-tab__task-checkbox" @click.stop="toggleTask(task)">
						<CheckboxMarkedOutline v-if="task.status === 'completed'" :size="32" class="cn-sidebar-tab__task-done" />
						<CheckboxBlankOutline v-else :size="32" :class="{ 'cn-sidebar-tab__task-overdue-icon': isOverdue(task) }" />
					</button>
				</template>
				<template #subname>
					{{ extractAssignee(task) }}
				</template>
				<template v-if="task.due" #details>
					<span :class="{ 'cn-sidebar-tab__task-overdue-date': isOverdue(task) }">
						{{ formatShortDate(task.due) }}
					</span>
				</template>
				<template #actions>
					<NcActionButton @click="startEdit(task)">
						<template #icon>
							<Pencil :size="20" />
						</template>
						{{ editLabel }}
					</NcActionButton>
					<NcActionButton v-if="task.status !== 'completed'" @click="completeTask(task)">
						<template #icon>
							<CheckboxMarkedOutline :size="20" />
						</template>
						{{ completeLabel }}
					</NcActionButton>
					<NcActionButton @click="deleteTask(task)">
						<template #icon>
							<Delete :size="20" />
						</template>
						{{ deleteLabel }}
					</NcActionButton>
				</template>
			</NcListItem>
		</div>
		<NcButton
			v-if="tasks.length < total"
			variant="tertiary"
			:wide="true"
			:disabled="loadingMore"
			class="cn-sidebar-tab__load-more"
			@click="loadMore">
			<template v-if="loadingMore" #icon>
				<NcLoadingIcon :size="20" />
			</template>
			{{ loadMoreLabel }}
		</NcButton>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcActionButton, NcButton, NcDateTimePickerNative, NcListItem, NcLoadingIcon, NcSelect, NcTextField } from '@nextcloud/vue'
import CheckboxBlankOutline from 'vue-material-design-icons/CheckboxBlankOutline.vue'
import CheckboxMarkedOutline from 'vue-material-design-icons/CheckboxMarkedOutline.vue'
import Close from 'vue-material-design-icons/Close.vue'
import ContentSave from 'vue-material-design-icons/ContentSave.vue'
import Delete from 'vue-material-design-icons/Delete.vue'
import Pencil from 'vue-material-design-icons/Pencil.vue'
import Plus from 'vue-material-design-icons/Plus.vue'
import CnFlowTasksPanel from './CnFlowTasksPanel.vue'
import { discardResponseBody } from '../../utils/discardResponseBody.js'
import { buildHeaders, prefixUrl } from '../../utils/index.js'
import { userLocale } from '../../utils/userLocale.js'

export default {
	name: 'CnTasksTab',

	components: {
		CnFlowTasksPanel,
		NcButton,
		NcTextField,
		NcListItem,
		NcActionButton,
		NcLoadingIcon,
		NcDateTimePickerNative,
		NcSelect,
		Plus,
		Delete,
		Pencil,
		Close,
		ContentSave,
		CheckboxMarkedOutline,
		CheckboxBlankOutline,
	},

	props: {
		/** ID of the object this tab belongs to */
		objectId: { type: String, required: true },
		/** OpenRegister register slug */
		register: { type: String, default: '' },
		/** JSON Schema definition for the object */
		schema: { type: String, default: '' },
		/** Base URL for the OpenRegister API */
		apiBase: { type: String, default: '/apps/openregister/api' },
		/**
		 * Where the tasks come from: `vtodo` (default, the record's linked
		 * Nextcloud tasks) or `flow-tasks` (the OpenRegister flow tasks anchored
		 * on the record, with create and per-row verbs).
		 *
		 * @type {'vtodo'|'flow-tasks'}
		 */
		source: { type: String, default: 'vtodo', validator: (v) => ['vtodo', 'flow-tasks'].includes(v) },
		/** Placeholder text for the task input */
		addTaskPlaceholder: { type: String, default: () => t('nextcloud-vue', 'Add task…') },
		/** Label for the task deadline field */
		deadlineLabel: { type: String, default: () => t('nextcloud-vue', 'Deadline') },
		/** Label for the task assignee field */
		assigneeLabel: { type: String, default: () => t('nextcloud-vue', 'Assignee') },
		/** Label for the complete task action */
		completeLabel: { type: String, default: () => t('nextcloud-vue', 'Complete') },
		/** Label for the edit action */
		editLabel: { type: String, default: () => t('nextcloud-vue', 'Edit') },
		/** Label for the delete action */
		deleteLabel: { type: String, default: () => t('nextcloud-vue', 'Delete') },
		/** Text shown when no tasks are linked */
		noTasksLabel: { type: String, default: () => t('nextcloud-vue', 'No linked tasks') },
		/** Empty-state text when the user has no calendar that takes tasks yet. */
		noTaskListLabel: { type: String, default: () => t('nextcloud-vue', 'You do not have a task list yet. Create one to add tasks here.') },
		/** Label of the button that creates the user's first task list. */
		createTaskListLabel: { type: String, default: () => t('nextcloud-vue', 'Create task list') },
		/** Message shown when creating the task list failed. */
		createTaskListFailedLabel: { type: String, default: () => t('nextcloud-vue', 'The task list could not be created. Try again.') },
		/** Label for the load-more button */
		loadMoreLabel: { type: String, default: () => t('nextcloud-vue', 'Load more') },
		/** Label for the status filter control */
		statusFilterLabel: { type: String, default: () => t('nextcloud-vue', 'Status') },
		/** Label for the assignee filter control */
		assigneeFilterLabel: { type: String, default: () => t('nextcloud-vue', 'Assignee') },
	},

	emits: ['count'],

	data() {
		return {
			tasks: [],
			loading: false,
			loadingMore: false,
			newTaskSummary: '',
			newTaskDue: null,
			newTaskAssignee: null,
			saving: false,
			editingTaskId: null,
			userList: [],
			page: 1,
			total: 0,
			limit: 20,
			filterStatus: null,
			filterAssignee: null,
			calendarMissing: false,
			creatingList: false,
			createListFailed: false,
		}
	},

	computed: {
		statusOptions() {
			return [...new Set(this.tasks.map((t) => t.status).filter(Boolean))]
		},

		assigneeOptions() {
			return [...new Set(this.tasks.map((t) => this.extractAssignee(t)).filter(Boolean))]
		},

		filteredTasks() {
			let result = this.tasks
			if (this.filterStatus) {
				result = result.filter((t) => t.status === this.filterStatus)
			}
			if (this.filterAssignee) {
				result = result.filter((t) => this.extractAssignee(t) === this.filterAssignee)
			}
			return result
		},
	},

	watch: {
		objectId: {
			immediate: true,
			handler(id) {
				if (id && this.source !== 'flow-tasks') {
					this.fetchTasks()
					this.fetchUsers()
				}
			},
		},
	},

	methods: {
		async fetchTasks(append = false) {
			if (!this.register || !this.schema) {
				return
			}
			if (append) {
				this.loadingMore = true
			} else {
				this.loading = true
			}
			try {
				const params = new URLSearchParams({ limit: this.limit, _page: this.page })
				const response = await fetch(
					prefixUrl(`${this.apiBase}/objects/${this.register}/${this.schema}/${this.objectId}/tasks?${params}`),
					{ headers: buildHeaders() },
				)
				if (response.ok) {
					const data = await response.json()
					const results = data.results || data || []
					this.tasks = append ? [...this.tasks, ...results] : results
					this.total = data.total || this.tasks.length
					this.calendarMissing = data.calendarMissing === true
				}
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('CnTasksTab: Failed to fetch tasks', err)
			} finally {
				this.loading = false
				this.loadingMore = false
			}
		},

		/** Make the user's first task list, then load the tasks again. */
		async createTaskList() {
			this.creatingList = true
			this.createListFailed = false
			try {
				const response = await fetch(
					prefixUrl(`${this.apiBase}/integrations/tasks/lists`),
					{ method: 'POST', headers: buildHeaders(), body: JSON.stringify({}) },
				)
				if (!response.ok) {
					discardResponseBody(response)
					this.createListFailed = true
					return
				}
				this.calendarMissing = false
				await this.fetchTasks()
			} catch (err) {
				this.createListFailed = true
				// eslint-disable-next-line no-console
				console.error('CnTasksTab: Failed to create a task list', err)
			} finally {
				this.creatingList = false
			}
		},

		loadMore() {
			this.page++
			this.fetchTasks(true)
		},

		isOverdue(task) {
			if (!task.due || task.status === 'completed') {
				return false
			}
			return new Date(task.due) < new Date()
		},

		async fetchUsers() {
			if (!this.register || !this.schema) {
				return
			}
			try {
				const response = await fetch(prefixUrl('/ocs/v2.php/cloud/users/details?format=json&limit=50'), {
					headers: buildHeaders(),
				})
				if (response.ok) {
					const data = await response.json()
					const users = data.ocs?.data?.users || {}
					this.userList = Object.entries(users).map(([id, user]) => ({
						userId: id,
						displayName: user.displayname || id,
					}))
				}
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('CnTasksTab: Failed to fetch users', err)
			}
		},

		async addTask() {
			if (!this.newTaskSummary.trim() || !this.register || !this.schema) {
				return
			}
			this.saving = true
			try {
				const taskData = { summary: this.newTaskSummary.trim() }
				if (this.newTaskDue) {
					taskData.due = new Date(this.newTaskDue).toISOString()
				}
				if (this.newTaskAssignee) {
					taskData.description = 'Assigned to: ' + this.newTaskAssignee.displayName
				}
				await fetch(
					prefixUrl(`${this.apiBase}/objects/${this.register}/${this.schema}/${this.objectId}/tasks`),
					{
						method: 'POST',
						headers: buildHeaders(),
						body: JSON.stringify(taskData),
					},
				)
				this.clearForm()
				await this.fetchTasks()
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('CnTasksTab: Failed to add task', err)
			} finally {
				this.saving = false
			}
		},

		startEdit(task) {
			this.editingTaskId = task.id
			this.newTaskSummary = task.summary || task.title || task.name || ''
			this.newTaskDue = task.due ? new Date(task.due).toISOString().split('T')[0] : null
			const assigneeName = this.extractAssignee(task)
			this.newTaskAssignee = this.userList.find((u) => u.displayName === assigneeName) || null
		},

		cancelEdit() {
			this.editingTaskId = null
			this.clearForm()
		},

		async saveEdit() {
			if (!this.newTaskSummary.trim() || !this.editingTaskId) {
				return
			}
			this.saving = true
			try {
				const taskData = { summary: this.newTaskSummary.trim() }
				if (this.newTaskDue) {
					taskData.due = new Date(this.newTaskDue).toISOString()
				} else {
					taskData.due = ''
				}
				if (this.newTaskAssignee) {
					taskData.description = 'Assigned to: ' + this.newTaskAssignee.displayName
				} else {
					taskData.description = ''
				}
				await fetch(
					prefixUrl(`${this.apiBase}/objects/${this.register}/${this.schema}/${this.objectId}/tasks/${encodeURIComponent(this.editingTaskId)}`),
					{
						method: 'PUT',
						headers: buildHeaders(),
						body: JSON.stringify(taskData),
					},
				)
				this.editingTaskId = null
				this.clearForm()
				await this.fetchTasks()
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('CnTasksTab: Failed to update task', err)
			} finally {
				this.saving = false
			}
		},

		clearForm() {
			this.newTaskSummary = ''
			this.newTaskDue = null
			this.newTaskAssignee = null
		},

		async toggleTask(task) {
			const newStatus = task.status === 'completed' ? 'NEEDS-ACTION' : 'COMPLETED'
			try {
				await fetch(
					prefixUrl(`${this.apiBase}/objects/${this.register}/${this.schema}/${this.objectId}/tasks/${encodeURIComponent(task.id)}`),
					{
						method: 'PUT',
						headers: buildHeaders(),
						body: JSON.stringify({ status: newStatus }),
					},
				)
				await this.fetchTasks()
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('CnTasksTab: Failed to toggle task', err)
			}
		},

		async completeTask(task) {
			try {
				await fetch(
					prefixUrl(`${this.apiBase}/objects/${this.register}/${this.schema}/${this.objectId}/tasks/${encodeURIComponent(task.id)}`),
					{
						method: 'PUT',
						headers: buildHeaders(),
						body: JSON.stringify({ status: 'COMPLETED' }),
					},
				)
				await this.fetchTasks()
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('CnTasksTab: Failed to complete task', err)
			}
		},

		async deleteTask(task) {
			try {
				await fetch(
					prefixUrl(`${this.apiBase}/objects/${this.register}/${this.schema}/${this.objectId}/tasks/${encodeURIComponent(task.id)}`),
					{ method: 'DELETE', headers: buildHeaders() },
				)
				this.tasks = this.tasks.filter((t) => t.id !== task.id)
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('CnTasksTab: Failed to delete task', err)
			}
		},

		extractAssignee(task) {
			if (task.description?.startsWith('Assigned to: ')) {
				return task.description.replace('Assigned to: ', '')
			}
			return task.description || ''
		},

		formatShortDate(dateStr) {
			if (!dateStr) {
				return ''
			}
			try {
				return new Date(dateStr).toLocaleDateString(userLocale(), {
					day: 'numeric',
					month: 'short',
				})
			} catch {
				return dateStr
			}
		},
	},
}
</script>

<style scoped>
.cn-sidebar-tab {
	padding: 12px;
	overflow-x: hidden;
}

.cn-sidebar-tab__section {
	margin-bottom: 12px;
}

.cn-sidebar-tab__section--filters {
	padding-top: 12px;
	border-top: 1px solid var(--color-border);
}

.cn-sidebar-tab__action--row {
	display: flex;
	gap: 8px;
	align-items: flex-end;
	margin-bottom: 8px;
}

.cn-sidebar-tab__grid {
	display: grid;
	grid-template-columns: 1fr 1fr;
	gap: 8px;
}

.cn-sidebar-tab__grid > * {
	min-width: 0;
}

.cn-sidebar-tab__empty {
	text-align: center;
	padding: 24px 12px;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-tasks-tab__no-list {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 12px;
}

.cn-tasks-tab__error {
	color: var(--color-error-text, var(--color-error));
}

.cn-sidebar-tab__list {
	display: flex;
	flex-direction: column;
	gap: 2px;
}

.cn-sidebar-tab__load-more { margin-top: 8px; }

.cn-sidebar-tab__task-checkbox {
	display: flex;
	align-items: center;
	justify-content: center;
	background: none;
	border: none;
	padding: 0;
	cursor: pointer;
	color: inherit;
}

.cn-sidebar-tab__task-done { color: var(--color-success); }

.cn-sidebar-tab__task-overdue-icon { color: var(--color-error, #e53935); }

.cn-sidebar-tab__task-overdue-date { color: var(--color-error, #e53935); font-weight: 500; }
</style>
