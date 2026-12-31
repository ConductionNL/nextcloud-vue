<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div class="cn-tasks-widget" :class="{ 'cn-tasks-widget--list': isList }">
		<!-- One quiet line on failure, never a leaked axios status string
		     (ADR-062). The real error goes to the console. -->
		<p v-if="error" class="cn-tasks-widget__error">
			{{ tr('Could not load the tasks') }}
		</p>
		<div v-else-if="loading && rows.length === 0" class="cn-tasks-widget__loading">
			<CnWidgetPlaceholder shape="rows" :count="3" />
		</div>
		<!-- An empty inbox is the GOOD state, not an error and not a void:
		     one muted line, no illustration. -->
		<template v-else-if="isTable">
			<!-- The create form the header's "New task" opens: a title and a
			     deadline, posted as an open task on this record. -->
			<form
				v-if="createOpen"
				class="cn-tasks-widget__create"
				data-testid="cn-tasks-widget-create"
				@submit.prevent="createTask">
				<!-- `create.template`: a template fills an empty title and deadline. -->
				<CnTemplateSelect
					v-if="createTemplate"
					:url="createTemplate.url"
					:params="createTemplateParams"
					:mapOption="contentTemplateOption"
					:inputLabel="createTemplateLabel"
					data-testid="cn-tasks-widget-create-template"
					@apply="applyCreateTemplate" />
				<NcTextField
					:modelValue="newTitle"
					:label="tr('Task')"
					data-testid="cn-tasks-widget-create-title"
					@update:modelValue="(value) => (newTitle = String(value ?? ''))" />
				<NcTextField
					:modelValue="newDue"
					type="date"
					:label="tr('Task deadline')"
					data-testid="cn-tasks-widget-create-due"
					@update:modelValue="(value) => (newDue = String(value ?? ''))" />
				<NcButton
					type="submit"
					variant="primary"
					:disabled="creating || newTitle.trim() === ''"
					data-testid="cn-tasks-widget-create-save">
					{{ tr('Add task') }}
				</NcButton>
			</form>
			<p v-if="tableRows.length === 0 && emptyTitleLabel" class="cn-tasks-widget__empty-title" data-testid="cn-tasks-widget-empty-title">
				{{ emptyTitleLabel }}
			</p>
			<p v-if="tableRows.length === 0" class="cn-tasks-widget__empty">
				{{ emptyLabel }}
			</p>
			<table v-else class="cn-tasks-widget__table" data-testid="cn-tasks-widget-table">
				<thead>
					<tr>
						<!-- `content.sortable` / `content.filterable`: a head sorts by its
						     column and filters on its values (DqZaakTaken). -->
						<th v-for="column in headColumns"
							:key="column.key"
							scope="col"
							:aria-sort="headSort.key === column.key ? (headSort.dir === 'asc' ? 'ascending' : 'descending') : null"
							:data-testid="`cn-tasks-widget-head-${column.key}`">
							<span v-if="content.sortable === true || content.filterable === true" class="cn-tasks-widget__head">
								<button v-if="content.sortable === true"
									type="button"
									class="cn-tasks-widget__head-sort"
									:data-testid="`cn-tasks-widget-sort-${column.key}`"
									@click="sortBy(column.key)">
									{{ column.label }}
									<ChevronUp v-if="headSort.key === column.key && headSort.dir === 'asc'" :size="14" />
									<ChevronDown v-else :size="14" />
								</button>
								<template v-else>{{ column.label }}</template>
								<NcActions v-if="content.filterable === true"
									class="cn-tasks-widget__head-filter"
									:aria-label="tr('Filter by {column}').replace('{column}', column.label)"
									:data-testid="`cn-tasks-widget-filter-${column.key}`">
									<template #icon>
										<FilterOutline :size="14" />
									</template>
									<NcActionCheckbox v-for="option in headOptions(column.key)"
										:key="option.value"
										:modelValue="(headFilters[column.key] || []).includes(option.value)"
										@update:modelValue="toggleHeadFilter(column.key, option.value)">
										{{ option.label }}
									</NcActionCheckbox>
								</NcActions>
							</span>
							<template v-else>
								{{ column.label }}
							</template>
						</th>
						<th scope="col">
							<span class="hidden-visually">{{ tr('Task actions') }}</span>
						</th>
					</tr>
				</thead>
				<tbody>
					<tr
						v-for="task in tableRows"
						:key="task.uuid"
						class="cn-tasks-widget__table-row"
						:class="{ 'cn-tasks-widget__table-row--done': task.isTerminal === true }"
						:data-state="task.state"
						:data-testid="`cn-tasks-widget-row-${task.uuid}`">
						<td class="cn-tasks-widget__cell-task">
							<CheckCircle
								v-if="task.isTerminal === true"
								:size="20"
								class="cn-tasks-widget__state-icon cn-tasks-widget__state-icon--done" />
							<CircleOutline v-else :size="20" class="cn-tasks-widget__state-icon" />
							<span class="cn-tasks-widget__body">
								<button
									v-if="expandRows"
									type="button"
									class="cn-tasks-widget__name"
									:aria-expanded="task.uuid === expandedId ? 'true' : 'false'"
									:data-testid="`cn-tasks-widget-expand-${task.uuid}`"
									@click="toggleExpanded(task)">
									{{ titleOf(task) }}
								</button>
								<button
									v-else
									type="button"
									class="cn-tasks-widget__name"
									@click="onRowClick(task, $event)"
									@auxclick="onRowAuxClick(task, $event)">
									{{ titleOf(task) }}
								</button>
								<span v-if="tableMeta(task)" class="cn-tasks-widget__meta">{{ tableMeta(task) }}</span>
							</span>
						</td>
						<td class="cn-tasks-widget__cell-handler">
							<span v-if="task.assignee" class="cn-tasks-widget__handler">
								<NcAvatar
									:user="String(task.assignee)"
									:displayName="handlerName(task)"
									:size="28"
									hideStatus />
								{{ handlerName(task) }}
							</span>
							<span v-else class="cn-tasks-widget__meta">{{ tr('Unassigned') }}</span>
							<!-- A delegated task names the one its handler acts for. -->
							<span
								v-if="task.onBehalfOf"
								class="cn-tasks-widget__meta cn-tasks-widget__on-behalf-of"
								:data-testid="`cn-tasks-widget-on-behalf-of-${task.uuid}`">
								{{ onBehalfOfLabel(task) }}
							</span>
						</td>
						<td
							class="cn-tasks-widget__cell-due"
							:class="{ 'cn-tasks-widget__due--overdue': task.overdue === true && task.isTerminal !== true }">
							<template v-if="content.dueFormat === 'date'">
								{{ dueDate(task) }}
								<span v-if="task.overdue === true && task.isTerminal !== true" class="hidden-visually">{{ tr('Overdue') }}</span>
							</template>
							<template v-else>
								{{ dueLabel(task) }}
							</template>
						</td>
						<td>
							<CnStatusBadge
								:label="stateLabel(task)"
								:variant="stateVariant(task)"
								:colorMap="stateColors"
								:colorKey="String(task.state || '')" />
						</td>
						<td class="cn-tasks-widget__cell-actions">
							<NcButton
								v-if="canClaim(task)"
								variant="secondary"
								:data-testid="`cn-tasks-widget-claim-${task.uuid}`"
								@click="claim(task)">
								{{ tr('Claim') }}
							</NcButton>
							<NcButton
								v-else-if="canCompleteRow(task) && outcomesOf(task).length === 1"
								variant="secondary"
								:data-testid="`cn-tasks-widget-complete-${task.uuid}`"
								@click="complete(task, outcomeId(outcomesOf(task)[0]))">
								{{ tr('Complete') }}
							</NcButton>
							<!-- `cancelInline`: Cancel as a button beside Complete (DqZaakTaken). -->
							<NcButton
								v-if="content.cancelInline === true && canCancelRow(task)"
								variant="secondary"
								:data-testid="`cn-tasks-widget-cancel-${task.uuid}`"
								@click="cancel(task)">
								{{ tr('Cancel') }}
							</NcButton>
							<NcActions
								v-if="(canCompleteRow(task) && outcomesOf(task).length > 1) || (canCancelRow(task) && content.cancelInline !== true) || canDelegate(task)"
								:forceMenu="true"
								:aria-label="tr('Task actions')">
								<template v-if="canCompleteRow(task) && outcomesOf(task).length > 1">
									<NcActionButton
										v-for="outcome in outcomesOf(task)"
										:key="outcomeId(outcome)"
										:closeAfterClick="true"
										@click="complete(task, outcomeId(outcome))">
										{{ completeLabel(outcome) }}
									</NcActionButton>
								</template>
								<NcActionButton
									v-if="canDelegate(task)"
									:closeAfterClick="true"
									:data-testid="`cn-tasks-widget-delegate-${task.uuid}`"
									@click="openDelegate(task)">
									{{ tr('Hand to a colleague') }}
								</NcActionButton>
								<NcActionButton
									v-if="canCancelRow(task) && content.cancelInline !== true"
									:closeAfterClick="true"
									:data-testid="`cn-tasks-widget-cancel-${task.uuid}`"
									@click="cancel(task)">
									{{ tr('Cancel task') }}
								</NcActionButton>
							</NcActions>
						</td>
					</tr>
				</tbody>
			</table>
			<router-link
				v-if="footerViewAll && $router && !cnWidgetFooterLink"
				class="cn-tasks-widget__view-all"
				:to="footerViewAll.to"
				data-testid="cn-tasks-widget-footer-link">
				{{ footerViewAll.label }}
			</router-link>
			<!-- The opened row's task to work on in place (`expandRows`). -->
			<CnTaskWorkCard
				v-if="expandedTask"
				:task="expandedTask"
				:values="answersFor(expandedTask)"
				:claimable="canClaim(expandedTask)"
				:claimAvailable="claimAvailable"
				:cancelable="content.cancel === true"
				:busy="busy"
				:openRoute="openRouteFor(expandedTask)"
				:tr="tr"
				@answer="recordAnswer(expandedTask, $event)"
				@claim="claim(expandedTask)"
				@complete="completeInPlace(expandedTask)"
				@cancel="cancel(expandedTask)" />
		</template>
		<!-- `variant: "focus"`: the first open task to work on in place, the
		     other open tasks listed under it. -->
		<template v-else-if="isFocus">
			<CnTaskWorkCard
				v-if="focusTask"
				:task="focusTask"
				:values="answersFor(focusTask)"
				:claimable="canClaim(focusTask)"
				:claimAvailable="claimAvailable"
				:cancelable="content.cancel === true"
				:busy="busy"
				:openRoute="openRouteFor(focusTask)"
				:tr="tr"
				@answer="recordAnswer(focusTask, $event)"
				@claim="claim(focusTask)"
				@complete="completeInPlace(focusTask)"
				@cancel="cancel(focusTask)" />
			<div v-else class="cn-tasks-widget__empty-state">
				<p v-if="emptyTitleLabel" class="cn-tasks-widget__empty-title" data-testid="cn-tasks-widget-empty-title">
					{{ emptyTitleLabel }}
				</p>
				<p class="cn-tasks-widget__empty" data-testid="cn-tasks-widget-empty">
					{{ emptyLabel }}
				</p>
			</div>
			<div v-if="otherOpenTasks.length > 0" class="cn-tasks-widget__others" data-testid="cn-tasks-widget-others">
				<h5 class="cn-tasks-widget__others-title">
					{{ tr('Other open tasks') }}
				</h5>
				<ul class="cn-tasks-widget__others-list">
					<li
						v-for="task in otherOpenTasks"
						:key="task.uuid"
						class="cn-tasks-widget__others-row"
						:data-testid="`cn-tasks-widget-other-${task.uuid}`">
						<span class="cn-tasks-widget__body">
							<router-link v-if="openRouteFor(task) && $router" :to="openRouteFor(task)" class="cn-tasks-widget__name">
								{{ titleOf(task) }}
							</router-link>
							<span v-else class="cn-tasks-widget__name">{{ titleOf(task) }}</span>
							<span class="cn-tasks-widget__meta">{{ dueLabel(task) || tr('No due date') }}</span>
						</span>
						<span class="cn-tasks-widget__others-actions">
							<NcButton
								v-if="canClaim(task)"
								:disabled="busy"
								variant="tertiary"
								:data-testid="`cn-tasks-widget-claim-${task.uuid}`"
								@click="claim(task)">
								{{ tr('Claim') }}
							</NcButton>
							<NcButton
								v-else
								:disabled="busy"
								variant="tertiary"
								:data-testid="`cn-tasks-widget-complete-${task.uuid}`"
								@click="complete(task, 'done')">
								{{ tr('Complete') }}
							</NcButton>
							<NcButton
								v-if="content.cancel === true"
								:disabled="busy"
								variant="tertiary"
								:data-testid="`cn-tasks-widget-cancel-${task.uuid}`"
								@click="cancel(task)">
								{{ tr('Cancel task') }}
							</NcButton>
						</span>
					</li>
				</ul>
			</div>
			<router-link
				v-if="focusViewAll && $router && !cnWidgetFooterLink"
				class="cn-tasks-widget__view-all"
				:to="focusViewAll.to"
				data-testid="cn-tasks-widget-view-all">
				{{ focusViewAll.label }}
			</router-link>
		</template>
		<div v-else-if="rows.length === 0" class="cn-tasks-widget__empty-state">
			<p v-if="emptyTitleLabel" class="cn-tasks-widget__empty-title" data-testid="cn-tasks-widget-empty-title">
				{{ emptyTitleLabel }}
			</p>
			<p class="cn-tasks-widget__empty" data-testid="cn-tasks-widget-empty-default">
				{{ emptyLabel }}
			</p>
		</div>
		<template v-else>
			<!-- The count states the server TOTAL, never the rendered length
			     (ADR-062): the number a person acts on is how much work
			     exists, not how much fits the cell. -->
			<p v-if="!isList" class="cn-tasks-widget__count">
				{{ countLabel }}
			</p>
			<ul class="cn-tasks-widget__list">
				<li
					v-for="task in rows"
					:key="task.uuid"
					class="cn-tasks-widget__row"
					:data-state="task.state"
					@click="onRowClick(task, $event)"
					@mousedown="preventMiddleClickAutoscroll"
					@auxclick="onRowAuxClick(task, $event)">
					<!-- List variant: a checkbox completes the viewer's own task
					     (the task with a declared outcome list keeps the menu, as
					     a checkbox cannot choose an outcome). Other rows get a
					     spacer so the titles stay aligned. -->
					<template v-if="isList">
						<input
							v-if="canCheck(task)"
							type="checkbox"
							class="cn-tasks-widget__check"
							:checked="completing.includes(String(task.uuid))"
							:disabled="completing.includes(String(task.uuid))"
							:aria-label="tr('Mark {title} as done').replace('{title}', titleOf(task))"
							data-testid="cn-tasks-widget-check"
							@click.stop
							@change="check(task)">
						<span v-else class="cn-tasks-widget__check-spacer" aria-hidden="true" />
						<span class="cn-tasks-widget__body">
							<span class="cn-tasks-widget__name">{{ titleOf(task) }}</span>
							<span class="cn-tasks-widget__meta cn-tasks-widget__meta--split">
								<span class="cn-tasks-widget__subject">{{ subjectOf(task) }}</span>
								<span
									class="cn-tasks-widget__due"
									:class="{ 'cn-tasks-widget__due--overdue': task.overdue === true }">
									{{ dueLabel(task) }}
								</span>
							</span>
						</span>
					</template>
					<template v-else>
						<span class="cn-tasks-widget__body">
							<span class="cn-tasks-widget__name">{{ titleOf(task) }}</span>
							<span class="cn-tasks-widget__meta">{{ metaLine(task) }}</span>
						</span>
						<!-- Overdue is carried by the WORDING (taskDueLabel) and by
						     weight; the colour only reinforces it. -->
						<span
							class="cn-tasks-widget__due"
							:class="{ 'cn-tasks-widget__due--overdue': task.overdue === true }">
							{{ dueLabel(task) }}
						</span>
					</template>
					<!-- Only verbs the contract can accept are offered; the
					     server still authorizes, and a refusal is toasted in
					     its own words. Stopped clicks: the menu must not also
					     open the row. -->
					<NcActions
						v-if="((canClaim(task) || canComplete(task)) && !(isList && canCheck(task))) || canDelegate(task)"
						class="cn-tasks-widget__actions"
						:forceMenu="true"
						:aria-label="tr('Task actions')"
						@click.stop>
						<NcActionButton
							v-if="canClaim(task)"
							:closeAfterClick="true"
							@click="claim(task)">
							{{ tr('Claim') }}
						</NcActionButton>
						<template v-if="canComplete(task) && !(isList && canCheck(task))">
							<NcActionButton
								v-for="outcome in outcomesOf(task)"
								:key="outcomeId(outcome)"
								:closeAfterClick="true"
								@click="complete(task, outcomeId(outcome))">
								{{ completeLabel(outcome) }}
							</NcActionButton>
						</template>
						<NcActionButton
							v-if="canDelegate(task)"
							:closeAfterClick="true"
							:data-testid="`cn-tasks-widget-delegate-${task.uuid}`"
							@click="openDelegate(task)">
							{{ tr('Hand to a colleague') }}
						</NcActionButton>
					</NcActions>
				</li>
			</ul>
			<!-- The remainder is a count, never a scrollbar (ADR-062). -->
			<p v-if="hiddenCount > 0" class="cn-tasks-widget__more">
				{{ moreLabel }}
			</p>
		</template>
		<!-- A task that asks for a form is completed through it. -->
		<CnTaskFormDialog
			v-if="formTask"
			:task="formTask"
			:outcome="formOutcome"
			:completeUrl="content.completeUrl || ''"
			@completed="onFormCompleted"
			@close="formTask = null" />
		<!-- `content.delegate`: hand the viewer's own open task to a colleague. -->
		<CnTaskDelegateDialog
			v-if="delegateTask"
			:task="delegateTask"
			:title="titleOf(delegateTask)"
			@delegated="onDelegated"
			@close="delegateTask = null" />
	</div>
</template>

<script>
import { getCurrentUser } from '@nextcloud/auth'
import axios from '@nextcloud/axios'
import { showError, showSuccess } from '@nextcloud/dialogs'
import { translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { NcActionButton, NcActionCheckbox, NcActions, NcAvatar, NcButton, NcTextField } from '@nextcloud/vue'
import { computed, inject, ref } from 'vue'
import CheckCircle from 'vue-material-design-icons/CheckCircle.vue'
import ChevronDown from 'vue-material-design-icons/ChevronDown.vue'
import ChevronUp from 'vue-material-design-icons/ChevronUp.vue'
import CircleOutline from 'vue-material-design-icons/CircleOutline.vue'
import FilterOutline from 'vue-material-design-icons/FilterOutline.vue'
import CnStatusBadge from '../CnStatusBadge/CnStatusBadge.vue'
import CnTaskFormDialog from '../CnTaskFormDialog/CnTaskFormDialog.vue'
import CnWidgetPlaceholder from '../CnWidgetPlaceholder/CnWidgetPlaceholder.vue'
import CnTaskDelegateDialog from './CnTaskDelegateDialog.vue'
import CnTaskWorkCard from './CnTaskWorkCard.vue'
import { taskDeepLink, taskDueLabel } from '../../composables/indexSources.js'
import { useEndpointSource } from '../../composables/useEndpointSource.js'
import { widgetLoaded } from '../../mixins/widgetLoaded.js'
import { isBadgeVariant } from '../../utils/badgeVariants.js'
import { contentHeaderLink } from '../../utils/contentHeaderLink.js'
import { contentTemplateOption, taskAfterTemplate, templateSourceParams } from '../../utils/contentTemplate.js'
import { missingRequiredTaskField, taskForm } from '../../utils/flowTask.js'
import { lazyComponent } from '../../utils/lazyComponent.js'
import { openRowTarget } from '../../utils/linkNavigation.js'
import { isRowMiddleClick, preventMiddleClickAutoscroll } from '../../utils/rowAuxClick.js'
import { samplePayload } from '../../utils/samplePayload.js'
import { userDisplayName } from '../../utils/userDisplayName.js'
import { userLocale } from '../../utils/userLocale.js'

// Loaded only when the create form offers templates.
const CnTemplateSelect = lazyComponent(() => import('../CnTemplateSelect/CnTemplateSelect.vue'), 'CnTemplateSelect')

/**
 * The OpenRegister inbox read (openregister flow-task-entity). One endpoint
 * for the whole fleet: every app's human tasks live on OpenRegister's one
 * task store, so the widget is app-agnostic and ships no controller.
 *
 * @type {string}
 */
const FLOW_TASKS_URL = '/apps/openregister/api/flow-tasks'

/**
 * The CMMN states, in the reading a dashboard needs. Labels double as the
 * meta-line words, so state never rests on styling.
 *
 * @type {Record<string, string>}
 */
const STATE_LABELS = {
	available: 'Available',
	enabled: 'Ready to claim',
	active: 'In progress',
	completed: 'Completed',
	terminated: 'Terminated',
	disabled: 'Disabled',
}

/**
 * The priority vocabulary (openregister Task::PRIORITIES).
 *
 * @type {Record<string, string>}
 */
const PRIORITY_LABELS = {
	low: 'Low',
	normal: 'Normal',
	high: 'High',
	urgent: 'Urgent',
}

/**
 * CnTasksWidget — the viewer's open tasks, from OpenRegister's task inbox.
 *
 * Reads `flow-tasks` with `isTerminal=false` (an inbox widget that showed
 * finished tasks would never drain), scoped by `content.scope` and sorted by
 * due date so the most urgent row sits on top. Placed by its registry type
 * key `tasks`:
 *
 * ```js
 * { id: 'my-tasks', type: 'tasks', title: 'My tasks',
 *   content: { scope: 'assigned', limit: 6, pollSeconds: 30 } }
 * ```
 *
 * Why it polls: tasks are handed out, claimed and completed by OTHER people
 * and by flows, so a widget that only reflected its mount moment would be
 * wrong within minutes and look identical to being right. Polling pauses
 * while the tab is hidden.
 *
 * Quick actions offer only what the row's contract can accept: claim on a
 * pooled row, complete (per declared outcome) on the viewer's own open row.
 * The server still authorizes; a refusal surfaces its `error` message as a
 * toast and the widget refetches, so a lost claim race corrects the row.
 *
 * @spec openspec/specs/cn-tasks-entity-source/spec.md
 */
export default {
	name: 'CnTasksWidget',

	components: {
		CnWidgetPlaceholder,
		CheckCircle,
		ChevronDown,
		ChevronUp,
		CircleOutline,
		CnStatusBadge,
		CnTaskDelegateDialog,
		CnTaskFormDialog,
		CnTaskWorkCard,
		CnTemplateSelect,
		FilterOutline,
		NcActions,
		NcActionButton,
		NcActionCheckbox,
		NcAvatar,
		NcButton,
		NcTextField,
	},

	mixins: [widgetLoaded],

	inject: {
		/**
		 * Host translate function, provided by CnAppRoot (identity by default)
		 * so a library string localises through the consuming app's l10n.
		 */
		cnTranslate: { default: () => (key) => key },
		/**
		 * The card's see-all registrar (CnWidgetWrapper): when present the
		 * "View all" link is handed to the card's footer instead of drawn here.
		 */
		cnWidgetFooterLink: { default: null },
	},

	props: {
		/**
		 * The widget's persisted configuration blob.
		 *
		 * - `scope` — whose relationship to list: `assigned` (default),
		 *   `pooled`, `watched` or `all`. Whose INBOX it is stays the
		 *   endpoint's decision; scope never names another user.
		 * - `limit` — rows to request AND show (1–50, default 6). The count
		 *   line always states the server total regardless of this cap.
		 * - `pollSeconds` — refetch interval (default 30; `0` disables).
		 * - `rowRoute` — vue-router route NAME to open on a row click,
		 *   receiving the task uuid as `:id`. Omitted = the click opens the
		 *   task's openregister deep link instead.
		 * - `emptyText` — override for the empty-inbox line.
		 * - `emptyTitle` — a title drawn above that line when nothing is listed
		 *   ("No tasks for today"). Default: none.
		 * - `dueWithin` — `"today"` lists only the tasks due by the end of
		 *   today, overdue ones included, and counts all of those (the read
		 *   is asked for the tasks due before tomorrow). Default: every
		 *   open task.
		 * - `variant` — `list` draws a checkbox list: a checkbox that completes
		 *   the viewer's own task, the title, the subject on a second muted
		 *   line and the due date at its right. Default: the compact rows.
		 * - `viewAllRoute` / `viewAllLabel` — a "View all" text link in the
		 *   card header: a route name or location `{ name, params?, query? }`,
		 *   and its label (default "View all"). `headerLink` works too.
		 * - `objectUuid` — the tasks on one record (`"@objectId"` reads the
		 *   page's record), every assignee's, instead of the viewer's inbox.
		 * - `includeDone` — also list finished tasks (after the open ones).
		 * - `variant: 'table'` — the record's task table (board DqZaakTaken):
		 *   task, handler, deadline, status and the row's verbs, with the
		 *   summary ("1 open, 3 done · sorted by deadline") and a "New task"
		 *   action in the card header.
		 * - `create` — offer "New task": `true`, or `{ appId?, label?, template? }`;
		 *   the task is posted as an open task on `objectUuid`. `template`
		 *   (`{ url, params?, label? }`, `@objectId` in `params` is the record)
		 *   offers templates above the form: a picked one fills an empty title
		 *   (preset `title`, else its name) and deadline (today + preset `leadDays`).
		 * - `completeAny` — offer Complete on every open row, not only the
		 *   viewer's own (the server still decides); `cancel` — offer Cancel.
		 * - `cancelInline` — in the table, Cancel is a secondary button beside
		 *   Complete instead of an entry in the row's menu.
		 * - `summaryNote` — a text appended to the table's summary after " · "
		 *   ("the tasks of the whole case, colleagues' too").
		 * - `variant: 'focus'` — the first open task to work on in place: its
		 *   number, handler, deadline, lock, who it is offered to, its form
		 *   inline and its verbs, with the other open tasks listed under it.
		 * - `expandRows` — in the table, a row's title opens that task to work
		 *   on in place under the table instead of following `rowRoute`; the
		 *   opened task's title links to `rowRoute`.
		 * - `completeUrl` — the route Complete posts to instead of the engine's
		 *   own (`{id}` is the task uuid), for an app that checks something of
		 *   its own before the engine completes the task.
		 * - `cancelUrl` — the same for Cancel, for an app that cancels through
		 *   its own route; a refusal shows the server's message.
		 * - `stateVariants` — the status pill's tone by engine state
		 *   (`{ active: 'purple', enabled: 'warning' }`); a state it does not
		 *   name keeps info while open and default once finished.
		 * - `claimCapabilityUrl` — a URL answering `{ claim: true|false }`;
		 *   Claim is offered only when it answers true. Without it Claim is
		 *   offered on every pooled task.
		 * - `delegate` — offer "Hand to a colleague" on the viewer's own open
		 *   task: a colleague and the mandate relied on, posted to the
		 *   engine's `delegate` verb. A delegated task's handler is shown
		 *   with "on behalf of" the original performer (table).
		 * - Table only: `dueFormat: "date"` shows the deadline as a short date
		 *   (an overdue one still says so to a screen reader and in its
		 *   weight); `stateLabels` (`{ <state>: label }`) and `stateColors`
		 *   (`{ <state>: tone }`, a badge variant or board hue) word and colour
		 *   the status; `viewAllPlacement: "footer"` draws the view-all link
		 *   under the table instead of in the card header.
		 *
		 * A task that carries a form is completed through CnTaskFormDialog, or
		 * with its form inline in the focus and opened-row cards.
		 *
		 * @type {{scope?: string, limit?: number, pollSeconds?: number, rowRoute?: string, emptyText?: string, emptyTitle?: string, dueWithin?: string, variant?: string, viewAllRoute?: (string|object), viewAllLabel?: string, objectUuid?: string, includeDone?: boolean, create?: (boolean|{appId?: string, label?: string}), completeAny?: boolean, cancel?: boolean, expandRows?: boolean, completeUrl?: string, cancelUrl?: string, claimCapabilityUrl?: string, delegate?: boolean, dueFormat?: string, stateLabels?: object, stateColors?: object, viewAllPlacement?: string}}
		 * @type {{scope?: string, limit?: number, pollSeconds?: number, rowRoute?: string, emptyText?: string, emptyTitle?: string, dueWithin?: string, variant?: string, viewAllRoute?: (string|object), viewAllLabel?: string, objectUuid?: string, includeDone?: boolean, create?: (boolean|{appId?: string, label?: string}), completeAny?: boolean, cancel?: boolean, expandRows?: boolean, completeUrl?: string, cancelUrl?: string, claimCapabilityUrl?: string, delegate?: boolean, stateVariants?: {[state: string]: string}}}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Widget placement id, so the per-widget Refresh action
		 * (`cn:widget:refresh`) reaches this instance's fetch.
		 */
		widgetId: {
			type: String,
			default: '',
		},

		/** The page's record id, for `objectUuid: "@objectId"`. */
		objectId: {
			type: [String, Number],
			default: '',
		},

		/**
		 * Translate function. Falls back to the injected `cnTranslate`.
		 * Provide explicitly when mounting outside a CnAppRoot ancestor.
		 *
		 * @type {((key: string) => string)|null}
		 */
		translate: {
			type: Function,
			default: null,
		},

		/**
		 * The widget is a miniature in a widget picker: it draws
		 * `content.sampleRows` and sends no request and starts no polling.
		 *
		 * @type {boolean}
		 */
		preview: {
			type: Boolean,
			default: false,
		},
	},

	emits: ['header'],

	setup(props) {
		// The shared endpoint engine owns request dedup, the short-TTL cache
		// and the cn:page:refresh / cn:widget:refresh subscriptions — the
		// same binding CnFlowRunsWidget uses, so a page-level Refresh updates
		// this widget with everything else on the page.
		const widgetIdRef = ref(props.widgetId)
		const source = () => {
			// A miniature reads nothing.
			if (props.preview) {
				return null
			}
			const content = props.content || {}
			const objectUuid = recordUuid(content.objectUuid, props.objectId)
			const params = {
				// A record's tasks are everyone's: scoping them to the viewer
				// would make the record look finished while a colleague works.
				scope: objectUuid !== '' && !content.scope ? 'all' : normaliseScope(content.scope),
				// Ascending due date: the most urgent (overdue first) on top.
				sort: 'dueAt',
				limit: normaliseLimit(content.limit),
			}
			if (objectUuid !== '') {
				params.objectUuid = objectUuid
			}
			// An inbox drains: finished tasks leave the widget, unless the
			// widget lists a record's work, done included (`includeDone`).
			if (content.includeDone !== true) {
				params.isTerminal = 'false'
			}
			// Ask the server for the tasks due by the end of today, so its total is the honest count.
			if (content.dueWithin === 'today') {
				params.dueBefore = startOfTomorrow().toISOString()
			}
			return { url: FLOW_TASKS_URL, method: 'GET', params }
		}
		const { data, loading, error, refetch } = useEndpointSource(source, {
			widgetId: widgetIdRef,
		})

		// `inject` is re-read in setup so Vue 2.7 and Vue 3 resolve it
		// identically to the Options `inject` block (CnStatWidget precedent).
		const injectedTranslate = inject('cnTranslate', null)

		// A miniature draws its sample rows in place of the read.
		const sample = computed(() => samplePayload(props.content && props.content.sampleRows))
		return {
			payload: computed(() => (props.preview ? sample.value : data.value)),
			loading: computed(() => (props.preview ? false : loading.value)),
			error: computed(() => (props.preview ? '' : error.value)),
			refetch,
			injectedTranslate,
		}
	},

	data() {
		return {
			pollTimer: null,
			/** The table's head sort, `{ key, dir }`; no key keeps open tasks first. */
			headSort: { key: '', dir: 'asc' },
			/** The table's head filters, `{ column: values[] }`. */
			headFilters: {},
			/** Uuids of the tasks a checkbox is completing, until the next read. */
			completing: [],
			/** Whether the table's create form is open. */
			createOpen: false,
			/** The new task's title and deadline. */
			newTitle: '',
			newDue: '',
			/** Whether the new task is being posted. */
			creating: false,
			/** The engine's answer to `claimCapabilityUrl`: true, false, or null while unasked. */
			claimCapable: null,
			/** The table row opened to work on in place, by uuid. */
			expandedId: '',
			/** One answer set per task, keyed by uuid, for the inline forms. */
			answers: {},
			/** Whether a verb from a work card is in flight. */
			busy: false,
			/** The task whose form dialog is open, and the outcome it completes with. */
			formTask: null,
			/** The task the delegate dialog hands over (`content.delegate`), or null. */
			delegateTask: null,
			formOutcome: 'done',
		}
	},

	computed: {
		/**
		 * Whether the rows draw as the checkbox list (`content.variant: 'list'`).
		 *
		 * @return {boolean}
		 */
		isList() {
			return this.content.variant === 'list'
		},

		/**
		 * Whether the rows draw as the record's task table (`variant: 'table'`).
		 *
		 * @return {boolean}
		 * @spec openspec/specs/record-task-table/spec.md#requirement-a-records-tasks-show-as-a-table-with-their-summary-and-new-task-in-the-header
		 */
		isTable() {
			return this.content.variant === 'table'
		},

		/**
		 * Whether the widget shows the first open task to work on in place
		 * (`variant: 'focus'`).
		 *
		 * @return {boolean}
		 * @spec openspec/specs/task-widget-on-the-record/spec.md#requirement-the-first-open-task-can-be-worked-on-in-place
		 */
		isFocus() {
			return this.content.variant === 'focus'
		},

		/** @return {boolean} Whether a table row's title opens it in place. */
		expandRows() {
			return this.content.expandRows === true
		},

		/** @return {Array<object>} The open tasks, in due order. */
		openTasks() {
			return this.rows.filter((task) => task.isTerminal !== true)
		},

		/** @return {object|null} The task the focus card shows: the first open one. */
		focusTask() {
			return this.openTasks[0] ?? null
		},

		/** @return {Array<object>} The open tasks after the focus card's. */
		otherOpenTasks() {
			return this.openTasks.slice(1)
		},

		/**
		 * Whether the table draws its "View all" link under the table rather
		 * than in the card header (`viewAllPlacement: "footer"`, DqZaakTaken).
		 *
		 * @return {boolean}
		 * @spec openspec/specs/record-task-table/spec.md#requirement-the-task-table-can-show-dates-its-own-state-words-and-a-footer-link
		 */
		linkInFooter() {
			return this.isTable && this.content.viewAllPlacement === 'footer'
		},

		/**
		 * The table's footer link, with `viewAllPlacement: "footer"`.
		 *
		 * @return {{to: object, label: string}|null}
		 * @spec openspec/specs/record-task-table/spec.md#requirement-the-task-table-can-show-dates-its-own-state-words-and-a-footer-link
		 */
		footerViewAll() {
			return this.linkInFooter ? this.focusViewAll : null
		},

		/**
		 * The see-all link handed to the card's footer: the one the table
		 * (`viewAllPlacement: "footer"`) or the focus card draws, else null.
		 *
		 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md#requirement-only-the-menu-sits-in-the-headers-right-corner-the-link-is-in-the-footer
		 * @return {{label: string, route: string, params?: object, query?: object}|null}
		 */
		wrapperFooterLink() {
			const link = this.footerViewAll || (this.isFocus ? this.focusViewAll : null)
			if (!link) {
				return null
			}
			return { label: link.label, route: link.to.name, ...(link.to.params ? { params: link.to.params } : {}), ...(link.to.query ? { query: link.to.query } : {}) }
		},

		/**
		 * The colours `content.stateColors` gives a state, by its raw value
		 * (`{ active: "purple" }`), or null.
		 *
		 * @return {object|null}
		 * @spec openspec/specs/record-task-table/spec.md#requirement-the-task-table-can-show-dates-its-own-state-words-and-a-footer-link
		 */
		stateColors() {
			const map = this.content.stateColors
			return map && typeof map === 'object' ? map : null
		},

		/**
		 * The focus card's "View all" link: `viewAllRoute` with `@objectId`
		 * in its query read from the page's record.
		 *
		 * @return {{to: object, label: string}|null}
		 */
		focusViewAll() {
			const link = this.recordLink(this.headerLink)
			if (!link || typeof link.route !== 'string' || link.route === '') {
				return null
			}
			const to = { name: link.route }
			if (link.params) {
				to.params = link.params
			}
			if (link.query) {
				to.query = link.query
			}
			return { to, label: this.tr(link.label) }
		},

		/** @return {object|null} The opened table row, while it is still open. */
		expandedTask() {
			if (this.expandedId === '') {
				return null
			}
			return this.openTasks.find((task) => String(task.uuid) === this.expandedId) ?? null
		},

		/**
		 * Whether this instance can claim: true without a
		 * `claimCapabilityUrl`, else what it answered (false until it did).
		 *
		 * @return {boolean}
		 * @spec openspec/specs/task-widget-on-the-record/spec.md#requirement-claim-follows-a-capability
		 */
		claimAvailable() {
			const url = this.content.claimCapabilityUrl
			if (typeof url !== 'string' || url === '') {
				return true
			}
			return this.claimCapable === true
		},

		/**
		 * The table's rows: the open tasks first, then the finished ones, each
		 * in due order as the endpoint sorted them.
		 *
		 * @return {Array<object>} The rows.
		 * @spec openspec/specs/record-task-table/spec.md#requirement-a-records-tasks-show-as-a-table-with-their-summary-and-new-task-in-the-header
		 */
		tableRows() {
			const kept = this.rows.filter((task) => Object.entries(this.headFilters).every(([key, values]) => values.length === 0 || values.includes(this.headValue(task, key))))
			if (this.headSort.key) {
				const dir = this.headSort.dir === 'desc' ? -1 : 1
				return [...kept].sort((a, b) => {
					const x = this.headSortValue(a, this.headSort.key)
					const y = this.headSortValue(b, this.headSort.key)
					return (x < y ? -1 : (x > y ? 1 : 0)) * dir
				})
			}
			return [...kept.filter((task) => task.isTerminal !== true), ...kept.filter((task) => task.isTerminal === true)]
		},

		/** @return {Array<{key: string, label: string}>} The table's data columns. */
		headColumns() {
			return [
				{ key: 'title', label: this.tr('Task') },
				{ key: 'handler', label: this.tr('Handler') },
				{ key: 'due', label: this.tr('Task deadline') },
				{ key: 'state', label: this.tr('Status') },
			]
		},

		/**
		 * The table's summary for the card header: "1 open, 3 done · sorted by deadline".
		 *
		 * @return {string} The line.
		 * @spec openspec/specs/record-task-table/spec.md#requirement-a-records-tasks-show-as-a-table-with-their-summary-and-new-task-in-the-header
		 */
		summaryLabel() {
			const open = this.rows.filter((task) => task.isTerminal !== true).length
			const done = this.rows.length - open
			const line = this.tr('{open} open, {done} done · sorted by deadline')
				.replace('{open}', String(open))
				.replace('{done}', String(done))
			const note = typeof this.content.summaryNote === 'string' && this.content.summaryNote !== '' ? this.tr(this.content.summaryNote) : ''
			return note === '' ? line : `${line} · ${note}`
		},

		/**
		 * The card header's parts: the "View all" link, and for the table the
		 * summary under the title and the "New task" action.
		 *
		 * @return {object} The header.
		 * @spec openspec/specs/record-task-table/spec.md#requirement-a-records-tasks-show-as-a-table-with-their-summary-and-new-task-in-the-header
		 */
		header() {
			// The focus card draws its "View all" under the list itself, so it
			// shows inside a tab panel too, where no card header is drawn.
			const header = { link: this.isFocus || this.linkInFooter ? null : this.recordLink(this.headerLink), note: '' }
			if (!this.isTable) {
				return header
			}
			header.subtitle = this.loading && this.rows.length === 0 ? '' : this.summaryLabel
			if (this.content.create && this.recordUuid !== '') {
				const label = typeof this.content.create === 'object' && this.content.create.label ? this.tr(this.content.create.label) : this.tr('New task')
				header.action = { label, icon: 'Plus', variant: 'primary', run: this.toggleCreate }
			}
			return header
		},

		/**
		 * The create form's template source (`create.template`), or null.
		 *
		 * @return {{url: string, params?: object, label?: string}|null}
		 */
		createTemplate() {
			const create = this.content.create
			const template = create && typeof create === 'object' ? create.template : null
			return template && typeof template === 'object' && typeof template.url === 'string' && template.url !== '' ? template : null
		},

		/** @return {string} The template select's label: the declared one, else "Start from a template". */
		createTemplateLabel() {
			const label = this.createTemplate && this.createTemplate.label
			return typeof label === 'string' && label !== '' ? this.tr(label) : t('nextcloud-vue', 'Start from a template')
		},

		/** @return {object} The template list's query, `@objectId` resolved to the record. */
		createTemplateParams() {
			return templateSourceParams(this.createTemplate, this.recordUuid)
		},

		/**
		 * The record the table lists tasks for, '' without one.
		 *
		 * @return {string} The uuid.
		 */
		recordUuid() {
			return recordUuid(this.content.objectUuid, this.objectId)
		},

		/**
		 * The header "View all" link the content declares, or null.
		 *
		 * @return {object|null}
		 */
		headerLink() {
			return contentHeaderLink(this.content)
		},

		/**
		 * Effective translate function: the explicit prop, then the injected
		 * host one, then `@nextcloud/l10n` under the library's own app id.
		 *
		 * @return {(key: string) => string}
		 */
		tr() {
			const fn = this.translate ?? this.injectedTranslate ?? this.cnTranslate
			if (typeof fn === 'function') {
				return (key) => fn(key)
			}
			return (key) => t('nextcloud-vue', key)
		},

		/**
		 * The signed-in viewer's uid, for the per-row action offer. Empty
		 * outside a Nextcloud session (the offer then collapses to claim on
		 * pooled rows only, which is the safe reading).
		 *
		 * @return {string} The uid, or ''.
		 */
		viewerUid() {
			return getCurrentUser()?.uid || ''
		},

		/**
		 * The rows to render — the endpoint's bounded page, defensively
		 * re-capped so a wider server default can never overflow the cell.
		 *
		 * @return {Array<object>} The task rows.
		 */
		rows() {
			return this.dueRows.slice(0, normaliseLimit(this.content.limit))
		},

		/**
		 * The read's rows, narrowed by `content.dueWithin`: with `"today"` only
		 * the tasks due by the end of today (overdue ones included) stay, and
		 * a task without a deadline leaves.
		 *
		 * @return {Array<object>}
		 * @spec openspec/specs/cn-tasks-entity-source/spec.md#requirement-the-tasks-card-can-show-only-todays-tasks
		 */
		dueRows() {
			const results = (this.payload && this.payload.results) || []
			if (Array.isArray(results) === false) {
				return []
			}
			if (this.content.dueWithin !== 'today') {
				return results
			}
			const end = new Date()
			end.setHours(23, 59, 59, 999)
			return results.filter((task) => {
				const time = parseDue(task?.dueAt || task?.dueDate || '')
				return Number.isFinite(time) && time <= end.getTime()
			})
		},

		/**
		 * The server's honest total, independent of the rendered page.
		 *
		 * @return {number} The open-task total (never negative).
		 */
		total() {
			// A narrowed card asked the server for the tasks due by today, so its total counts them all;
			// the rows kept are the floor when the server answers without one.
			if (this.content.dueWithin === 'today') {
				const dueTotal = Number(this.payload && this.payload.total)
				return Math.max(this.dueRows.length, Number.isFinite(dueTotal) ? dueTotal : 0)
			}
			const total = Number((this.payload && this.payload.total) ?? this.rows.length)
			if (Number.isFinite(total) === false) {
				return 0
			}
			return Math.max(0, total)
		},

		/** The count line above the rows. */
		countLabel() {
			if (this.total === 1) {
				return this.tr('1 open task')
			}
			return this.tr('{count} open tasks').replace('{count}', String(this.total))
		},

		/**
		 * How many open tasks exist beyond the rendered rows.
		 *
		 * @return {number} The hidden task count (never negative).
		 */
		hiddenCount() {
			return Math.max(0, this.total - this.rows.length)
		},

		/** The "+N more" line. */
		moreLabel() {
			return this.tr('+{count} more').replace('{count}', String(this.hiddenCount))
		},

		/**
		 * The empty card's title (`content.emptyTitle`), drawn above the
		 * empty line; empty draws none.
		 *
		 * @return {string}
		 * @spec openspec/specs/cn-tasks-entity-source/spec.md#requirement-the-empty-tasks-card-can-carry-a-title
		 */
		emptyTitleLabel() {
			const title = this.content.emptyTitle
			return typeof title === 'string' && title !== '' ? this.tr(title) : ''
		},

		/** The empty-inbox line. */
		emptyLabel() {
			const override = this.content.emptyText
			if (typeof override === 'string' && override !== '') {
				return this.tr(override)
			}
			return this.tr('No open tasks')
		},

		/**
		 * Poll interval in ms, or 0 when polling is off. Floored at 5s so a
		 * mis-authored `pollSeconds: 0.1` cannot turn a dashboard into a
		 * request storm; `0` remains an explicit opt-out.
		 *
		 * @return {number} The interval in milliseconds.
		 */
		pollMs() {
			const raw = this.content.pollSeconds
			const seconds = (raw === undefined || raw === null) ? 30 : Number(raw)
			if (Number.isFinite(seconds) === false || seconds <= 0) {
				return 0
			}
			return Math.max(5, seconds) * 1000
		},
	},

	watch: {
		/** Hand the see-all link to the card's footer whenever it changes. */
		wrapperFooterLink: {
			immediate: true,
			handler(link) {
				if (typeof this.cnWidgetFooterLink === 'function') {
					this.cnWidgetFooterLink(link)
				}
			},
		},

		header: {
			immediate: true,
			handler(header) {
				/**
				 * @event header Emitted with the card header's parts: the "View all" link, if any, and for the table its summary and "New task".
				 * @type {{link: (object|null), note: string, subtitle?: string, action?: object}}
				 */
				this.$emit('header', header)
			},
		},
	},

	mounted() {
		// A miniature asks nothing, neither polls nor listens.
		if (this.preview) {
			return
		}
		this.loadClaimCapability()
		this.startPolling()
		document.addEventListener('visibilitychange', this.onVisibilityChange)
	},

	beforeUnmount() {
		if (typeof this.cnWidgetFooterLink === 'function') {
			this.cnWidgetFooterLink(null)
		}
		this.stopPolling()
		document.removeEventListener('visibilitychange', this.onVisibilityChange)
	},

	methods: {
		preventMiddleClickAutoscroll,

		/**
		 * Start (or restart) the refetch interval, unless polling is off.
		 *
		 * @return {void}
		 */
		startPolling() {
			this.stopPolling()
			if (this.pollMs === 0 || document.hidden === true) {
				return
			}
			this.pollTimer = setInterval(() => {
				this.refetch(true)
			}, this.pollMs)
		},

		/**
		 * Clear the refetch interval.
		 *
		 * @return {void}
		 */
		stopPolling() {
			if (this.pollTimer !== null) {
				clearInterval(this.pollTimer)
				this.pollTimer = null
			}
		},

		/**
		 * Pause polling while the tab is hidden; refetch once and resume on
		 * return, so the dashboard shows current work rather than whatever
		 * was true when the tab was backgrounded.
		 *
		 * @return {void}
		 */
		onVisibilityChange() {
			if (document.hidden === true) {
				this.stopPolling()
				return
			}
			this.refetch(true)
			this.startPolling()
		},

		/**
		 * The row's display title (server-synthesized when untitled).
		 *
		 * @param {object} task The task row.
		 * @return {string} The title.
		 */
		titleOf(task) {
			return task.displayTitle || task.title || String(task.uuid || '')
		},

		/**
		 * The subject (the case a task sits on), for the list variant's second line.
		 *
		 * @param {object} task The task row.
		 * @return {string} The subject's title, or ''.
		 */
		subjectOf(task) {
			return task.subject && task.subject.title ? String(task.subject.title) : ''
		},

		/**
		 * Whether the list variant draws a checkbox on the row: the viewer's own
		 * open task, with no outcome list to choose from.
		 *
		 * @param {object} task The task row.
		 * @return {boolean}
		 */
		canCheck(task) {
			return this.canComplete(task) && !(Array.isArray(task.outcomes) && task.outcomes.length > 0)
		},

		/**
		 * Complete a task from its checkbox, with the server's default outcome.
		 *
		 * @param {object} task The task row.
		 * @return {Promise<void>}
		 */
		async check(task) {
			const uuid = String(task.uuid || '')
			if (uuid === '' || this.completing.includes(uuid)) {
				return
			}
			this.completing = [...this.completing, uuid]
			await this.postVerb(task, 'complete', { outcome: 'done' })
			this.completing = this.completing.filter((id) => id !== uuid)
		},

		/**
		 * The secondary line: subject, state and priority — whichever of
		 * those the row actually carries, in words.
		 *
		 * @param {object} task The task row.
		 * @return {string} The meta line.
		 */
		metaLine(task) {
			const parts = []
			if (task.subject && task.subject.title) {
				parts.push(String(task.subject.title))
			}
			const state = STATE_LABELS[task.state]
			parts.push(state ? this.tr(state) : String(task.state || ''))
			const priority = PRIORITY_LABELS[task.priority]
			if (priority && task.priority !== 'normal') {
				parts.push(this.tr(priority))
			}
			return parts.join(' · ')
		},

		/**
		 * The due wording for a row, from the server's derived projection.
		 *
		 * @param {object} task The task row.
		 * @return {string} The due label, or '' without a due date.
		 */
		dueLabel(task) {
			return taskDueLabel(task)
		},

		/**
		 * The due date as a short date ("18 Oct"), '' without one; for the
		 * table with `dueFormat: "date"`.
		 *
		 * @param {object} task The task row.
		 * @return {string}
		 * @spec openspec/specs/record-task-table/spec.md#requirement-the-task-table-can-show-dates-its-own-state-words-and-a-footer-link
		 */
		dueDate(task) {
			const at = new Date(task?.dueAt ?? '')
			return Number.isNaN(at.getTime()) ? '' : at.toLocaleDateString(userLocale(), { day: 'numeric', month: 'short' })
		},

		/**
		 * Whether the row offers claim: pooled (no assignee) and still open.
		 *
		 * @param {object} task The task row.
		 * @return {boolean} True when claim is offered.
		 */
		canClaim(task) {
			return !task.assignee && task.isTerminal !== true && this.claimAvailable
		},

		/**
		 * Whether the row offers complete: the viewer's own open task.
		 *
		 * @param {object} task The task row.
		 * @return {boolean} True when complete is offered.
		 */
		canComplete(task) {
			return this.viewerUid !== ''
				&& task.assignee === this.viewerUid
				&& task.isTerminal !== true
		},

		/**
		 * Whether a table row offers Complete: the viewer's own open task, or
		 * any open task with `completeAny` (the server still decides).
		 *
		 * @param {object} task The task row.
		 * @return {boolean}
		 * @spec openspec/specs/record-task-table/spec.md#requirement-a-records-tasks-show-as-a-table-with-their-summary-and-new-task-in-the-header
		 */
		canCompleteRow(task) {
			if (task.isTerminal === true || this.canClaim(task)) {
				return false
			}
			return this.content.completeAny === true || this.canComplete(task)
		},

		/**
		 * Whether a table row offers Cancel (`content.cancel`), for an open task.
		 *
		 * @param {object} task The task row.
		 * @return {boolean}
		 */
		canCancelRow(task) {
			return this.content.cancel === true && task.isTerminal !== true
		},

		/**
		 * Cancel a task.
		 *
		 * @param {object} task The task row.
		 * @return {Promise<void>} Resolves when the verb settled.
		 */
		cancel(task) {
			return this.postVerb(task, 'cancel', {})
		},

		/**
		 * The handler's display name, the uid until it resolves.
		 *
		 * @param {object} task The task row.
		 * @return {string} The name.
		 */
		/**
		 * A row's value in a column, as a head filter keeps it.
		 *
		 * @param {object} task The task row.
		 * @param {string} key The column.
		 * @return {string}
		 */
		headValue(task, key) {
			if (key === 'title') {
				return this.titleOf(task)
			}
			if (key === 'handler') {
				return String(task.assignee || '')
			}
			if (key === 'due') {
				return this.content.dueFormat === 'date' ? this.dueDate(task) : this.dueLabel(task)
			}
			return String(task.state || '')
		},

		/**
		 * A row's value in a column, as its head sorts it: the deadline by date.
		 *
		 * @param {object} task The task row.
		 * @param {string} key The column.
		 * @return {string|number}
		 */
		headSortValue(task, key) {
			if (key === 'due') {
				const time = Date.parse(task.dueAt || task.dueDate || '')
				return Number.isNaN(time) ? Number.POSITIVE_INFINITY : time
			}
			if (key === 'handler') {
				return this.handlerName(task).toLowerCase()
			}
			if (key === 'state') {
				return this.stateLabel(task).toLowerCase()
			}
			return this.titleOf(task).toLowerCase()
		},

		/**
		 * The values a column's head filter offers, one per value the rows hold.
		 *
		 * @param {string} key The column.
		 * @return {Array<{value: string, label: string}>}
		 */
		headOptions(key) {
			const seen = new Map()
			for (const task of this.rows) {
				const value = this.headValue(task, key)
				if (value !== '' && !seen.has(value)) {
					seen.set(value, key === 'handler' ? this.handlerName(task) : (key === 'state' ? this.stateLabel(task) : value))
				}
			}
			return [...seen].map(([value, label]) => ({ value, label }))
		},

		/**
		 * Sort by a column: ascending first, then descending.
		 *
		 * @param {string} key The column.
		 */
		sortBy(key) {
			this.headSort = this.headSort.key === key && this.headSort.dir === 'asc' ? { key, dir: 'desc' } : { key, dir: 'asc' }
		},

		/**
		 * Keep or drop one value of a column's head filter.
		 *
		 * @param {string} key The column.
		 * @param {string} value The value.
		 */
		toggleHeadFilter(key, value) {
			const current = this.headFilters[key] || []
			this.headFilters = { ...this.headFilters, [key]: current.includes(value) ? current.filter((v) => v !== value) : [...current, value] }
		},

		handlerName(task) {
			return userDisplayName(task.assignee) || String(task.assignee || '')
		},

		/**
		 * A table row's status in words: `content.stateLabels` first, through
		 * the app's translate, then the library's.
		 *
		 * @param {object} task The task row.
		 * @return {string} The label.
		 */
		stateLabel(task) {
			const own = this.content.stateLabels && typeof this.content.stateLabels === 'object' ? this.content.stateLabels[task.state] : null
			if (typeof own === 'string' && own !== '') {
				return this.tr(own)
			}
			const state = STATE_LABELS[task.state]
			return state ? this.tr(state) : String(task.state || '')
		},

		/**
		 * The tone of a task's status pill: `stateVariants[state]` when that
		 * names a badge variant, else info for an open task and default for a
		 * finished one.
		 *
		 * @param {object} task The task row.
		 * @return {string} The badge variant.
		 * @spec openspec/specs/tasks-state-variants/spec.md#requirement-a-task-status-pill-can-take-its-tone-from-its-state
		 */
		stateVariant(task) {
			const map = this.content && this.content.stateVariants
			const named = map && typeof map === 'object' ? map[task.state] : undefined
			if (isBadgeVariant(named)) {
				return named
			}
			return task.isTerminal === true ? 'default' : 'info'
		},

		/**
		 * A table row's second line: its description and a priority above normal.
		 *
		 * @param {object} task The task row.
		 * @return {string} The line, or ''.
		 */
		tableMeta(task) {
			const parts = []
			if (typeof task.description === 'string' && task.description.trim() !== '') {
				parts.push(task.description.trim().split('\n')[0])
			}
			const priority = PRIORITY_LABELS[task.priority]
			if (priority && task.priority !== 'normal') {
				parts.push(this.tr(priority))
			}
			return parts.join(' · ')
		},

		/**
		 * The header link with `@objectId` in its query read from the page's
		 * record ("all tasks of this case" on the Tasks page).
		 *
		 * @param {object|null} link The declared link.
		 * @return {object|null} The link.
		 */
		recordLink(link) {
			if (!link || !link.query || typeof link.query !== 'object') {
				return link
			}
			const query = Object.fromEntries(Object.entries(link.query).map(([key, value]) => [key, value === '@objectId' ? String(this.objectId ?? '') : value]))
			return { ...link, query }
		},

		/**
		 * Open or close the create form (the header's "New task").
		 *
		 * @return {void}
		 */
		toggleCreate() {
			this.createOpen = !this.createOpen
		},

		contentTemplateOption,

		/**
		 * Fill the create form's empty title and deadline from a picked template.
		 *
		 * @param {object|null} option The picked template.
		 */
		applyCreateTemplate(option) {
			const next = taskAfterTemplate({ title: this.newTitle, due: this.newDue }, option)
			this.newTitle = next.title
			this.newDue = next.due
		},

		/**
		 * Post the create form as an open task on the record, then refetch.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/record-task-table/spec.md#requirement-a-records-tasks-show-as-a-table-with-their-summary-and-new-task-in-the-header
		 */
		async createTask() {
			const title = this.newTitle.trim()
			if (title === '' || this.recordUuid === '' || this.creating) {
				return
			}
			const create = typeof this.content.create === 'object' && this.content.create ? this.content.create : {}
			const payload = { title, objectUuid: this.recordUuid, state: 'available' }
			if (typeof create.appId === 'string' && create.appId !== '') {
				payload.appId = create.appId
			}
			if (this.newDue !== '') {
				payload.dueAt = this.newDue
			}
			this.creating = true
			try {
				await axios.post(generateUrl(FLOW_TASKS_URL), payload)
				this.newTitle = ''
				this.newDue = ''
				this.createOpen = false
			} catch (error) {
				const message = error?.response?.data?.error
				showError(typeof message === 'string' && message !== '' ? message : this.tr('The task could not be added'))
			}
			this.creating = false
			this.refetch(true)
		},

		/**
		 * The outcomes to offer on complete: the row's declared list, else
		 * the list a flow step stored in the task's metadata (the one the
		 * server checks a completion against), else one entry for the
		 * server's default outcome.
		 *
		 * @param {object} task The task row.
		 * @return {Array<object|string>} The outcome entries.
		 */
		outcomesOf(task) {
			for (const outcomes of [task?.outcomes, task?.metadata?.outcomes]) {
				if (Array.isArray(outcomes) && outcomes.length > 0) {
					return outcomes
				}
			}
			return ['done']
		},

		/**
		 * The wire value of one outcome entry (a string, or `{id, label}`).
		 *
		 * @param {object|string} outcome The outcome entry.
		 * @return {string} The outcome id.
		 */
		outcomeId(outcome) {
			if (outcome && typeof outcome === 'object') {
				return String(outcome.id ?? outcome.value ?? outcome.label ?? '')
			}
			return String(outcome ?? '')
		},

		/**
		 * The menu label for one complete entry.
		 *
		 * @param {object|string} outcome The outcome entry.
		 * @return {string} The label.
		 */
		completeLabel(outcome) {
			const id = this.outcomeId(outcome)
			const label = (outcome && typeof outcome === 'object' && outcome.label)
				? String(outcome.label)
				: id
			if (id === 'done') {
				return this.tr('Complete')
			}
			return this.tr('Complete: {outcome}').replace('{outcome}', label)
		},

		/**
		 * Claim a pooled task.
		 *
		 * @param {object} task The task row.
		 * @return {Promise<void>} Resolves when the verb settled.
		 */
		claim(task) {
			return this.postVerb(task, 'claim', {})
		},

		/**
		 * Complete the viewer's own task with an outcome.
		 *
		 * @param {object} task The task row.
		 * @param {string} outcome The chosen outcome id.
		 * @return {Promise<void>} Resolves when the verb settled.
		 */
		complete(task, outcome) {
			if (this.formOf(task)) {
				this.formOutcome = outcome || 'done'
				this.formTask = task
				return Promise.resolve()
			}
			return this.postVerb(task, 'complete', { outcome })
		},

		/**
		 * POST one lifecycle verb and refetch either way: on success the row
		 * moved, and on a refusal (a lost claim race, a revoked task) the
		 * list is stale in exactly the way the refusal proves. The refusal
		 * itself is toasted in the SERVER'S words (ADR-062 forbids leaking
		 * the raw status line, and the endpoint's `error` string is written
		 * for people).
		 *
		 * @param {object} task The task row.
		 * @param {string} verb The lifecycle verb.
		 * @param {object} body The verb body.
		 * @return {Promise<void>} Resolves when the verb settled.
		 * @spec openspec/specs/tasks-widget-cancel-url/spec.md#requirement-cancel-posts-to-the-app-route-when-one-is-set
		 */
		async postVerb(task, verb, body) {
			const uuid = String(task.uuid || '')
			if (uuid === '') {
				return
			}
			const appUrl = { complete: this.content.completeUrl, cancel: this.content.cancelUrl }[verb]
			const route = typeof appUrl === 'string' && appUrl !== ''
				? appUrl.replace('{id}', encodeURIComponent(uuid))
				: `${FLOW_TASKS_URL}/${uuid}/${verb}`
			try {
				await axios.post(generateUrl(route), body)
				if (verb === 'complete') {
					showSuccess(this.tr('Task {title} finished').replace('{title}', this.titleOf(task)))
				} else if (verb === 'claim') {
					showSuccess(this.tr('Task {title} is yours').replace('{title}', this.titleOf(task)))
				}
			} catch (error) {
				showError(refusalMessage(error?.response?.data) || this.tr('The task action was refused'))
			}
			this.refetch(true)
		},

		/**
		 * Ask `claimCapabilityUrl` once whether this instance can claim. A
		 * failure leaves Claim off: a button that silently assigns a task is
		 * worse than none.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/task-widget-on-the-record/spec.md#requirement-claim-follows-a-capability
		 */
		async loadClaimCapability() {
			const url = this.content.claimCapabilityUrl
			if (typeof url !== 'string' || url === '') {
				return
			}
			try {
				const response = await axios.get(generateUrl(url))
				this.claimCapable = response?.data?.claim === true
			} catch {
				this.claimCapable = false
			}
		},

		/**
		 * The form a task asks for, when it is one to fill in here.
		 *
		 * @param {object} task The task row.
		 * @return {object|null}
		 */
		formOf(task) {
			const form = taskForm(task)
			return form && form.kind === 'fields' ? form : null
		},

		/**
		 * One task's answer set, empty until something was typed.
		 *
		 * @param {object} task The task row.
		 * @return {object} The answers.
		 */
		answersFor(task) {
			return this.answers[String(task.uuid || '')] || {}
		},

		/**
		 * Keep one answer an inline form emitted.
		 *
		 * @param {object} task The task row.
		 * @param {{field: string, value: string}} answer The answer.
		 * @return {void}
		 */
		recordAnswer(task, answer) {
			const uuid = String(task.uuid || '')
			this.answers = { ...this.answers, [uuid]: { ...this.answersFor(task), [String(answer?.field ?? '')]: answer?.value } }
		},

		/**
		 * Complete the task in a work card with its inline answers. A required
		 * field left empty is named before the round trip; the server refuses
		 * it again for every other client.
		 *
		 * @param {object} task The task row.
		 * @return {Promise<void>}
		 * @spec openspec/specs/task-widget-on-the-record/spec.md#requirement-the-first-open-task-can-be-worked-on-in-place
		 */
		async completeInPlace(task) {
			if (this.busy) {
				return
			}
			const answers = this.answersFor(task)
			const missing = missingRequiredTaskField(taskForm(task), answers)
			if (missing !== '') {
				showError(this.tr('Fill in {field} before completing this task').replace('{field}', missing))
				return
			}
			this.busy = true
			try {
				await this.postVerb(task, 'complete', taskForm(task) ? { outcome: 'done', data: answers } : { outcome: 'done' })
			} finally {
				this.busy = false
			}
		},

		/**
		 * Open or close a table row's task in place.
		 *
		 * @param {object} task The task row.
		 * @return {void}
		 */
		toggleExpanded(task) {
			const uuid = String(task.uuid || '')
			this.expandedId = this.expandedId === uuid ? '' : uuid
		},

		/**
		 * The route a task's title links to (`rowRoute`), or null.
		 *
		 * @param {object} task The task row.
		 * @return {object|null}
		 */
		openRouteFor(task) {
			const rowRoute = this.content.rowRoute
			const uuid = String(task?.uuid || '')
			if (typeof rowRoute !== 'string' || rowRoute === '' || uuid === '') {
				return null
			}
			return { name: rowRoute, params: { id: uuid } }
		},

		/**
		 * The form dialog completed its task.
		 *
		 * @return {void}
		 */
		/**
		 * Whether a row offers "Hand to a colleague": `content.delegate` is
		 * set and the task is the viewer's own open one (the engine delegates
		 * only an active task, on its performer's word).
		 *
		 * @param {object} task The task row.
		 * @return {boolean}
		 * @spec openspec/specs/task-widget-delegate/spec.md#requirement-the-tasks-widget-offers-delegation-on-the-viewers-own-open-task
		 */
		canDelegate(task) {
			return this.content.delegate === true && this.canComplete(task)
		},

		/**
		 * Open the delegate dialog for a row.
		 *
		 * @param {object} task The task row.
		 * @return {void}
		 */
		openDelegate(task) {
			this.delegateTask = task
		},

		/**
		 * The task went to a colleague: say so and refetch, so the row shows
		 * its new handler and "on behalf of".
		 *
		 * @param {{delegate?: {label?: string}}} event The dialog's answer.
		 * @return {void}
		 */
		onDelegated(event) {
			const title = this.delegateTask ? this.titleOf(this.delegateTask) : ''
			const name = event?.delegate?.label || ''
			this.delegateTask = null
			showSuccess(this.tr('Task {title} handed to {name}').replace('{title}', title).replace('{name}', name))
			this.refetch(true)
		},

		/**
		 * "on behalf of <name>" for a delegated task.
		 *
		 * @param {object} task The task row.
		 * @return {string}
		 */
		onBehalfOfLabel(task) {
			const who = String(task.onBehalfOf || '')
			return this.tr('on behalf of {name}').replace('{name}', userDisplayName(who) || who)
		},

		onFormCompleted() {
			const title = this.formTask ? this.titleOf(this.formTask) : ''
			this.formTask = null
			showSuccess(this.tr('Task {title} finished').replace('{title}', title))
			this.refetch(true)
		},

		/**
		 * Open the clicked task: the configured route with the uuid as `id`,
		 * else the task's openregister deep link. A ctrl/cmd/shift or middle
		 * click opens it in a new tab.
		 *
		 * @param {object} task The clicked task row.
		 * @param {MouseEvent} [event] The originating click/auxclick event.
		 * @return {void}
		 */
		onRowClick(task, event) {
			const uuid = String(task.uuid || '')
			if (uuid === '') {
				return
			}
			const rowRoute = this.content.rowRoute
			if (typeof rowRoute === 'string' && rowRoute !== '' && this.$router) {
				openRowTarget(event, { name: rowRoute, params: { id: uuid } }, this.$router)
				return
			}
			openRowTarget(event, taskDeepLink(uuid))
		},

		/**
		 * Middle click on a task row: open it in a new tab.
		 *
		 * @param {object} task The clicked task row.
		 * @param {MouseEvent} event The auxclick event.
		 * @return {void}
		 */
		onRowAuxClick(task, event) {
			if (isRowMiddleClick(event)) {
				this.onRowClick(task, event)
			}
		},
	},
}

/**
 * The sentence to toast when the server refuses a task verb. An app that
 * explains its refusal (ADR-050: `notice: { title, text }`, or a `message`)
 * is shown in its own words; `error` is a machine code such as
 * `cancel_refused` and only shows when nothing readable came back.
 *
 * @param {object|undefined} data The refusal's response body.
 * @return {string} The sentence, or '' when the body carries none.
 */
function refusalMessage(data) {
	const text = (value) => (typeof value === 'string' ? value.trim() : '')
	const notice = data?.notice
	if (notice !== null && typeof notice === 'object') {
		const sentence = [text(notice.title), text(notice.text)].filter((part) => part !== '').join(' ')
		if (sentence !== '') {
			return sentence
		}
	}
	return text(data?.message) || text(data?.error)
}

/**
 * Clamp a configured row limit into the range the endpoint accepts.
 *
 * @param {unknown} raw The configured limit.
 * @return {number} A limit between 1 and 50 (default 6).
 */
function normaliseLimit(raw) {
	const n = Number(raw)
	if (Number.isFinite(n) === false || n <= 0) {
		return 6
	}
	return Math.min(50, Math.round(n))
}

/**
 * The first instant of tomorrow in the reader's timezone.
 *
 * @return {Date} Local midnight at the end of today.
 */
function startOfTomorrow() {
	const at = new Date()
	at.setHours(0, 0, 0, 0)
	at.setDate(at.getDate() + 1)
	return at
}

/**
 * A deadline as a timestamp; a bare `YYYY-MM-DD` is the reader's local date, not UTC midnight.
 *
 * @param {string} value The deadline as the endpoint returns it.
 * @return {number} Milliseconds since the epoch, NaN when it is not a date.
 */
function parseDue(value) {
	const bare = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value).trim())
	if (bare !== null) {
		return new Date(Number(bare[1]), Number(bare[2]) - 1, Number(bare[3])).getTime()
	}
	return Date.parse(value)
}

/**
 * Clamp a configured scope onto the endpoint's vocabulary.
 *
 * @param {unknown} raw The configured scope.
 * @return {string} One of assigned, pooled, watched, all (default assigned).
 */
function normaliseScope(raw) {
	return ['assigned', 'pooled', 'watched', 'all'].includes(raw) ? raw : 'assigned'
}

/**
 * The record a widget lists tasks for: `objectUuid` as written, with
 * `@objectId` read from the page's record.
 *
 * @param {unknown} configured The `objectUuid` setting.
 * @param {unknown} objectId The page's record id.
 * @return {string} The uuid, or ''.
 */
function recordUuid(configured, objectId) {
	if (typeof configured !== 'string' || configured === '') {
		return ''
	}
	return configured === '@objectId' ? String(objectId ?? '') : configured
}
</script>

<style scoped>
/* The record's task table (`variant: 'table'`, board DqZaakTaken): a head
   row of muted 14px labels on a near-white ground, rows divided by hairlines,
   the title at 600 over a muted line, a finished task struck through. */
.cn-tasks-widget__create {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-end;
	gap: 12px;
	margin-block-end: 12px;
}

.cn-tasks-widget__table {
	width: 100%;
	border-collapse: collapse;
	font-size: 14px;
}

.cn-tasks-widget__head {
	display: inline-flex;
	align-items: center;
	gap: 4px;
}

.cn-tasks-widget__head-sort {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	min-height: 0;
	margin: 0;
	padding: 0;
	border: 0;
	background: transparent;
	color: inherit;
	font: inherit;
	cursor: pointer;
}

.cn-tasks-widget__head-filter {
	--button-size: 22px;
}

.cn-tasks-widget__table th {
	padding: 12px 16px;
	background: color-mix(in srgb, var(--color-background-hover) 40%, var(--color-main-background));
	color: var(--color-text-maxcontrast);
	font-weight: 600;
	text-align: start;
	white-space: nowrap;
}

.cn-tasks-widget__table td {
	padding: 12px 16px;
	border-top: 1px solid var(--color-border);
	vertical-align: middle;
}

.cn-tasks-widget__cell-task {
	display: flex;
	align-items: flex-start;
	gap: 12px;
}

.cn-tasks-widget__state-icon {
	flex: none;
	color: var(--color-primary-element);
}

.cn-tasks-widget__state-icon--done {
	color: var(--color-success-text, var(--color-success));
}

.cn-tasks-widget__table .cn-tasks-widget__name {
	margin: 0;
	padding: 0;
	border: 0;
	background: none;
	color: var(--color-main-text);
	font: inherit;
	font-size: 15px;
	font-weight: 600;
	text-align: start;
	cursor: pointer;
}

.cn-tasks-widget__table .cn-tasks-widget__name:hover,
.cn-tasks-widget__table .cn-tasks-widget__name:focus-visible {
	text-decoration: underline;
}

.cn-tasks-widget__table-row--done .cn-tasks-widget__name {
	text-decoration: line-through;
}

.cn-tasks-widget__handler {
	display: inline-flex;
	align-items: center;
	gap: 8px;
}

.cn-tasks-widget__cell-due {
	white-space: nowrap;
}

.cn-tasks-widget__cell-due.cn-tasks-widget__due--overdue {
	color: var(--color-warning-text, var(--color-warning));
	font-weight: 600;
}

.cn-tasks-widget__cell-actions {
	text-align: end;
	white-space: nowrap;
}

.cn-tasks-widget {
	display: flex;
	flex-direction: column;
	gap: 2px;
	min-width: 0;
}

.cn-tasks-widget__loading {
	display: flex;
	justify-content: center;
	padding: 8px 0;
}

.cn-tasks-widget__view-all {
	display: inline-block;
	margin-top: 8px;
	/* Readable primary-tinted text on the card. Not --color-primary-element-text:
	   that is text ON a primary fill, white on white in light and black on
	   black in dark (dossiq#5371, WCAG 1.4.3). */
	color: var(--color-primary-element-light-text, var(--color-main-text));
	text-decoration: underline;
}

.cn-tasks-widget__others {
	margin-top: 12px;
}

.cn-tasks-widget__others-title {
	margin: 0 0 6px;
	font-size: 14px;
}

.cn-tasks-widget__others-list {
	margin: 0;
	padding: 0;
	list-style: none;
}

.cn-tasks-widget__others-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	padding: 6px 0;
	border-bottom: 1px solid var(--color-border);
}

.cn-tasks-widget__others-actions {
	display: flex;
	flex-wrap: wrap;
	gap: 4px;
}

.cn-tasks-widget__empty-title {
	margin: 0 0 4px;
	color: var(--color-main-text);
	font-size: 14px;
	font-weight: 600;
}

.cn-tasks-widget__empty,
.cn-tasks-widget__error,
.cn-tasks-widget__more {
	margin: 0;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-tasks-widget__more {
	padding-top: 4px;
}

.cn-tasks-widget__count {
	margin: 0;
	color: var(--color-text-maxcontrast);
	font-size: 12px;
	font-weight: 600;
	text-transform: uppercase;
	letter-spacing: 0.04em;
}

.cn-tasks-widget__list {
	list-style: none;
	margin: 0;
	padding: 0;
	min-width: 0;
}

.cn-tasks-widget__row {
	display: flex;
	align-items: center;
	gap: 10px;
	padding: 6px 0;
	border-bottom: 1px solid var(--color-border);
	min-width: 0;
	cursor: pointer;
}

.cn-tasks-widget__row:last-child {
	border-bottom: none;
}

.cn-tasks-widget__body {
	display: flex;
	flex-direction: column;
	min-width: 0;
	flex: 1 1 auto;
}

.cn-tasks-widget__name {
	font-weight: 600;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.cn-tasks-widget__row:hover .cn-tasks-widget__name {
	text-decoration: underline;
}

.cn-tasks-widget__meta {
	color: var(--color-text-maxcontrast);
	font-size: 12px;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.cn-tasks-widget__due {
	flex: 0 0 auto;
	color: var(--color-text-maxcontrast);
	font-size: 12px;
	font-variant-numeric: tabular-nums;
}

/* List variant, after the dashboard board's My tasks card: a checkbox, the
   title, the subject on a muted second line and the due date at its right. */
.cn-tasks-widget--list .cn-tasks-widget__row {
	align-items: flex-start;
	gap: 12px;
	padding: 12px 0;
}

.cn-tasks-widget--list .cn-tasks-widget__name {
	font-weight: 400;
	font-size: 15px;
	line-height: 1.35;
	color: var(--color-main-text);
}

.cn-tasks-widget__check,
.cn-tasks-widget__check-spacer {
	flex: none;
	width: 20px;
	height: 20px;
	margin: 1px 0 0;
}

.cn-tasks-widget__check {
	accent-color: var(--color-primary-element);
	cursor: pointer;
}

.cn-tasks-widget__meta--split {
	display: flex;
	justify-content: space-between;
	gap: 8px;
	font-size: 13px;
	overflow: visible;
}

.cn-tasks-widget__subject {
	min-width: 0;
	overflow: hidden;
	text-overflow: ellipsis;
}

.cn-tasks-widget--list .cn-tasks-widget__due {
	font-size: 13px;
	font-weight: 500;
}

.cn-tasks-widget--list .cn-tasks-widget__due--overdue {
	font-weight: 600;
}

/* Overdue: weight AND colour on top of the wording, which already says
   "Overdue by N days" — the signal survives monochrome. */
.cn-tasks-widget__due--overdue {
	color: var(--color-error, #d91f2d);
	font-weight: 600;
}

.cn-tasks-widget__actions {
	flex: 0 0 auto;
}
</style>
