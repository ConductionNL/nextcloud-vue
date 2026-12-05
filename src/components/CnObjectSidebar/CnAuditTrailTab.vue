<template>
	<div class="cn-sidebar-tab">
		<NcLoadingIcon v-if="loading" />
		<template v-else-if="entries.length > 0">
			<!-- Filters -->
			<div class="cn-audit-filters">
				<NcSelect
					v-model="filterAction"
					:options="actionOptions"
					:placeholder="actionFilterLabel"
					:inputLabel="actionFilterLabel"
					:multiple="true"
					:keepOpen="true"
					class="cn-audit-filters__select" />
				<NcSelect
					v-model="filterUser"
					:options="userOptions"
					:placeholder="userFilterLabel"
					:inputLabel="userFilterLabel"
					:multiple="true"
					:keepOpen="true"
					class="cn-audit-filters__select" />
				<NcDateTimePickerNative
					id="audit-date-from"
					v-model="filterDateFrom"
					:label="fromLabel"
					type="date"
					class="cn-audit-filters__date" />
				<NcDateTimePickerNative
					id="audit-date-to"
					v-model="filterDateTo"
					:label="toLabel"
					type="date"
					class="cn-audit-filters__date" />
			</div>

			<div v-if="entries.length === 0 && !loading" class="cn-sidebar-tab__empty">
				{{ noMatchLabel }}
			</div>
			<div v-else class="cn-sidebar-tab__list">
				<div v-for="entry in entries" :key="entry.id" class="cn-audit-entry">
					<NcListItem
						:name="formatDate(entry.created)"
						:bold="false"
						:details="actionText(entry)"
						:counterNumber="changedCount(entry)"
						@click="toggleExpand(entry.id)">
						<template #icon>
							<History :size="32" />
						</template>
						<template #subname>
							{{ entry.userName || entry.user || 'System' }}
						</template>
					</NcListItem>
					<!-- Expandable details -->
					<div v-if="expandedId === entry.id" class="cn-audit-details">
						<div class="cn-audit-details__row">
							<span class="cn-audit-details__label">Action</span>
							<span>{{ entry.action }}</span>
						</div>
						<div class="cn-audit-details__row">
							<span class="cn-audit-details__label">User</span>
							<span>{{ entry.userName || entry.user || 'System' }}</span>
						</div>
						<div class="cn-audit-details__row">
							<span class="cn-audit-details__label">Date</span>
							<span>{{ formatDate(entry.created) }}</span>
						</div>
						<div v-if="entry.ipAddress" class="cn-audit-details__row">
							<span class="cn-audit-details__label">IP</span>
							<span>{{ entry.ipAddress }}</span>
						</div>
						<div v-if="entry.session" class="cn-audit-details__row">
							<span class="cn-audit-details__label">Session</span>
							<span class="cn-audit-details__mono">{{ entry.session }}</span>
						</div>
						<!-- Restore (allowRestore only; create and update entries) -->
						<div v-if="canRestore(entry)" class="cn-audit-details__restore">
							<NcButton
								variant="secondary"
								:disabled="restoreBlocked"
								:title="restoreBlocked ? restoreLockedLabel : undefined"
								data-testid="cn-audit-restore"
								@click.stop="askRestore(entry)">
								{{ restoreLabel }}
							</NcButton>
						</div>
						<!-- Changed fields -->
						<div v-if="entry.changed && Object.keys(entry.changed).length > 0" class="cn-audit-details__changes">
							<span class="cn-audit-details__label">Changes</span>
							<div
								v-for="(change, field) in entry.changed"
								:key="field"
								class="cn-audit-details__change">
								<span class="cn-audit-details__field">{{ field }}</span>
								<div v-if="isSimpleValue(change)" class="cn-audit-details__values">
									<span v-if="change.old !== null && change.old !== undefined" class="cn-audit-details__old">{{ formatValue(change.old) }}</span>
									<span v-if="change.old !== null && change.new !== null" class="cn-audit-details__arrow">→</span>
									<span v-if="change.new !== null && change.new !== undefined" class="cn-audit-details__new">{{ formatValue(change.new) }}</span>
									<span v-if="change.old === null && change.new === null" class="cn-audit-details__null">null</span>
								</div>
								<div v-else class="cn-audit-details__values">
									<span class="cn-audit-details__mono">{{ formatValue(change) }}</span>
								</div>
							</div>
						</div>
					</div>
				</div>
				<!-- Load more -->
				<NcButton
					v-if="hasMore"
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
		<div v-else class="cn-sidebar-tab__empty">
			{{ noAuditTrailLabel }}
		</div>
		<CnConfirmDialog
			v-if="restoreEntry"
			ref="restoreDialog"
			:dialogTitle="restoreLabel + '?'"
			:message="restoreMessage"
			:confirmLabel="restoreLabel"
			:successText="restoredLabel"
			@confirm="confirmRestore"
			@close="restoreEntry = null" />
	</div>
</template>

<script>
import { emit } from '@nextcloud/event-bus'
import { translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { NcButton, NcDateTimePickerNative, NcListItem, NcLoadingIcon, NcSelect } from '@nextcloud/vue'
import History from 'vue-material-design-icons/History.vue'
import CnConfirmDialog from '../../dialogs/CnConfirmDialog.vue'
import { useRestoreVersion } from '../../composables/useRestoreVersion.js'
import { actionLabelFor, fillAuditLabel } from '../../utils/auditLabels.js'
import { buildHeaders } from '../../utils/index.js'
import { isLockedByCurrentUser, isObjectLocked, lockHolder } from '../../utils/objectLock.js'
import { userLocale } from '../../utils/userLocale.js'

export default {
	name: 'CnAuditTrailTab',

	components: { CnConfirmDialog, NcButton, NcListItem, NcLoadingIcon, NcSelect, NcDateTimePickerNative, History },

	inject: {
		// The label lookup from CnAppRoot, so an `actionLabels` text shows in the user's language.
		cnTranslate: { default: null },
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
		/** Text shown when there are no audit trail entries */
		noAuditTrailLabel: { type: String, default: () => t('nextcloud-vue', 'No audit trail entries') },
		/** Text shown when no entries match the current filter */
		noMatchLabel: { type: String, default: () => t('nextcloud-vue', 'No matching entries') },
		/** Label for the action filter control */
		actionFilterLabel: { type: String, default: () => t('nextcloud-vue', 'Action') },
		/** Label for the user filter control */
		userFilterLabel: { type: String, default: () => t('nextcloud-vue', 'User') },
		/** Label for the date-from filter */
		fromLabel: { type: String, default: () => t('nextcloud-vue', 'From') },
		/** Label for the date-to filter */
		toLabel: { type: String, default: () => t('nextcloud-vue', 'To') },
		/** Label for the load-more button */
		loadMoreLabel: { type: String, default: () => t('nextcloud-vue', 'Load more') },
		/**
		 * Offer "Restore this version" on an expanded create or update entry.
		 * Off by default: a tab rendered without it shows no button.
		 */
		allowRestore: { type: Boolean, default: false },
		/**
		 * The record as the page holds it. Read for `@self.actions` (the button
		 * is hidden when the reader may not update) and for the lock.
		 *
		 * @type {object|null}
		 */
		objectData: { type: Object, default: null },
		/**
		 * What happened, in words, per action: the same `actionLabels` the
		 * History card takes (`claim`, `complete:completed`, a `mcp.*`
		 * wildcard; `{actor}`, `{toolId}`, `{state}`, `{changed.<key>}` and
		 * `{object.<path>}` filled in). An action without a label shows as
		 * recorded.
		 *
		 * @type {{[key: string]: string|Array<{when?: object, text: string}>}|null}
		 * @spec openspec/changes/audit-tab-action-labels/specs/audit-trail/spec.md#requirement-the-sidebar-history-tab-words-an-action-by-its-label
		 */
		actionLabels: { type: Object, default: null },
	},

	emits: ['restored'],

	data() {
		return {
			entries: [],
			loading: false,
			loadingMore: false,
			expandedId: null,
			filterAction: [],
			filterUser: [],
			filterDateFrom: null,
			filterDateTo: null,
			page: 1,
			total: 0,
			limit: 20,
			actionOptions: ['create', 'read', 'update', 'delete'],
			userOptions: [],
			restoreEntry: null,
		}
	},

	computed: {
		hasMore() {
			return this.entries.length < this.total
		},

		/** Whether the record's lock belongs to somebody else. */
		restoreBlocked() {
			return isObjectLocked(this.objectData) && !isLockedByCurrentUser(this.objectData)
		},

		restoreLabel() {
			return t('nextcloud-vue', 'Restore this version')
		},

		restoredLabel() {
			return t('nextcloud-vue', 'The record was restored.')
		},

		restoreLockedLabel() {
			const holder = lockHolder(this.objectData)
			return holder
				? t('nextcloud-vue', 'This record is locked by {name}.', { name: holder })
				: t('nextcloud-vue', 'This record is locked by someone else.')
		},

		/** The confirm text: which entry, and that nothing is removed. */
		restoreMessage() {
			if (!this.restoreEntry) {
				return ''
			}
			return t('nextcloud-vue', 'Restore the record to how it was after the change by {user} on {date}? This is saved as a new version and nothing is removed.', {
				user: this.restoreEntry.userName || this.restoreEntry.user || 'System',
				date: this.formatDate(this.restoreEntry.created),
			})
		},
	},

	watch: {
		objectId: {
			immediate: true,
			handler(id) {
				if (id) {
					this.fetchAuditTrails()
				}
			},
		},

		filterAction() {
			this.resetAndFetch()
		},

		filterUser() {
			this.resetAndFetch()
		},

		filterDateFrom() {
			this.resetAndFetch()
		},

		filterDateTo() {
			this.resetAndFetch()
		},
	},

	methods: {
		/**
		 * The row's action in words: its `actionLabels` label in the user's
		 * language (through the app's label lookup) filled for the entry, else
		 * the action as recorded.
		 *
		 * @param {object} entry The audit entry.
		 * @return {string} The words.
		 * @spec openspec/changes/audit-tab-action-labels/specs/audit-trail/spec.md#requirement-the-sidebar-history-tab-words-an-action-by-its-label
		 */
		actionText(entry) {
			const label = actionLabelFor(entry, this.actionLabels, this.objectData)
			if (label === null) {
				return entry.action
			}
			const words = typeof this.cnTranslate === 'function' ? this.cnTranslate(label) : label
			return fillAuditLabel(words, entry, { actor: entry.userName || entry.user || '', object: this.objectData })
		},

		resetAndFetch() {
			this.page = 1
			this.entries = []
			this.fetchAuditTrails()
		},

		buildQueryParams() {
			const params = new URLSearchParams()
			params.set('limit', this.limit)
			params.set('_page', this.page)
			params.set('_sort[created]', 'DESC')
			if (this.filterAction?.length) {
				params.set('action', this.filterAction.join(','))
			}
			if (this.filterUser?.length) {
				params.set('user_name', this.filterUser.join(','))
			}
			if (this.filterDateFrom) {
				params.set('_dateFrom', new Date(this.filterDateFrom).toISOString().split('T')[0])
			}
			if (this.filterDateTo) {
				params.set('_dateTo', new Date(this.filterDateTo).toISOString().split('T')[0])
			}
			return params.toString()
		},

		async fetchAuditTrails() {
			if (!this.register || !this.schema) {
				return
			}
			this.loading = this.page === 1
			this.loadingMore = this.page > 1
			try {
				const query = this.buildQueryParams()
				// generateUrl prepends the Nextcloud webroot + `/index.php` so the
				// request resolves on instances without URL rewriting.
				const url = generateUrl(`${this.apiBase}/objects/${this.register}/${this.schema}/${this.objectId}/audit-trails`)
				const response = await fetch(
					`${url}?${query}`,
					{ headers: buildHeaders() },
				)
				if (response.ok) {
					const data = await response.json()
					const results = data.results || data || []
					if (this.page === 1) {
						this.entries = results
					} else {
						this.entries = [...this.entries, ...results]
					}
					this.total = data.total || this.entries.length
					// Build user options from all seen entries
					const users = new Set(this.entries.map((e) => e.userName || e.user).filter(Boolean))
					this.userOptions = [...users].sort()
				}
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('CnAuditTrailTab: Failed to fetch audit trails', err)
			} finally {
				this.loading = false
				this.loadingMore = false
			}
		},

		/**
		 * Whether an entry shows the restore button.
		 *
		 * @param {object} entry The audit-trail entry.
		 * @return {boolean} True for a create or update entry when restore is allowed and the reader may update.
		 */
		canRestore(entry) {
			if (!this.allowRestore || !['create', 'update'].includes(entry.action)) {
				return false
			}
			const actions = this.objectData?.['@self']?.actions
			return !Array.isArray(actions) || actions.includes('update')
		},

		/**
		 * Open the confirm dialog for an entry.
		 *
		 * @param {object} entry The audit-trail entry to restore to.
		 */
		askRestore(entry) {
			if (!this.restoreBlocked) {
				this.restoreEntry = entry
			}
		},

		/** Call the revert route for the chosen entry and report back to the dialog. */
		async confirmRestore() {
			const entry = this.restoreEntry
			const { restore } = useRestoreVersion({ apiBase: this.apiBase })
			const result = await restore({
				register: this.register,
				schema: this.schema,
				objectId: this.objectId,
				auditTrailId: entry.id,
				object: this.objectData,
			})
			if (result.ok) {
				this.page = 1
				this.entries = []
				await this.fetchAuditTrails()
				/**
				 * @event restored Emitted with the restored record after a successful restore.
				 * @type {object|null}
				 */
				this.$emit('restored', result.record)
				emit('cn:page:refresh')
			} else if (result.status === 423) {
				// Re-read the record so the page shows the lock.
				emit('cn:page:refresh')
			}
			this.$refs.restoreDialog?.setResult(result.ok ? { success: true } : { error: result.message })
		},

		loadMore() {
			this.page++
			this.fetchAuditTrails()
		},

		toggleExpand(id) {
			this.expandedId = this.expandedId === id ? null : id
		},

		changedCount(entry) {
			if (!entry.changed || typeof entry.changed !== 'object') {
				return 0
			}
			return Object.keys(entry.changed).length
		},

		isSimpleValue(change) {
			return change && typeof change === 'object' && ('old' in change || 'new' in change)
		},

		formatValue(val) {
			if (val === null || val === undefined) {
				return 'null'
			}
			if (typeof val === 'object') {
				return JSON.stringify(val)
			}
			return String(val)
		},

		formatDate(dateStr) {
			if (!dateStr) {
				return ''
			}
			try {
				return new Date(dateStr).toLocaleString(userLocale(), {
					year: 'numeric',
					month: 'short',
					day: 'numeric',
					hour: '2-digit',
					minute: '2-digit',
				})
			} catch {
				return dateStr
			}
		},
	},
}
</script>

<style scoped>
.cn-sidebar-tab { padding: 12px; }

.cn-sidebar-tab__empty {
	text-align: center;
	padding: 24px 12px;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-sidebar-tab__list { display: flex; flex-direction: column; gap: 2px; }

.cn-audit-filters {
	display: grid;
	grid-template-columns: 1fr 1fr;
	gap: 8px;
	margin-bottom: 12px;
}

.cn-audit-filters__select { min-width: 0; }

.cn-audit-filters__date { min-width: 0; }

.cn-sidebar-tab__load-more { margin-top: 8px; }

.cn-audit-entry { cursor: pointer; }

/* NcListItem keeps its details column at full nowrap width, so a raw event
   name (registry.subscription.requested) ran under the date. Cap it at half
   the row and let it wrap instead. */
.cn-audit-entry :deep(.list-item-content__details) {
	flex: 0 1 auto;
	min-width: 0;
	max-width: 50%;
}

.cn-audit-entry :deep(.list-item-details__details) {
	max-width: calc(100% - 18px);
	white-space: normal;
	overflow-wrap: anywhere;
	text-align: end;
}

.cn-audit-details {
	padding: 8px 12px 12px 52px;
	font-size: 12px;
	border-bottom: 1px solid var(--color-border);
	animation: cn-slide-down 0.15s ease;
}

@keyframes cn-slide-down {
	from { opacity: 0; max-height: 0; }
	to { opacity: 1; max-height: 600px; }
}

.cn-audit-details__restore { margin: 8px 0; }

.cn-audit-details__row {
	display: flex;
	gap: 8px;
	padding: 2px 0;
}

.cn-audit-details__label {
	color: var(--color-text-maxcontrast);
	min-width: 56px;
	font-weight: 500;
}

.cn-audit-details__mono {
	font-family: monospace;
	font-size: 11px;
	word-break: break-all;
}

.cn-audit-details__changes {
	margin-top: 8px;
	padding-top: 8px;
	border-top: 1px solid var(--color-border);
}

.cn-audit-details__change {
	padding: 4px 0 4px 8px;
	border-left: 2px solid var(--color-border);
	margin: 4px 0;
}

.cn-audit-details__field {
	font-weight: 500;
	display: block;
	margin-bottom: 2px;
}

.cn-audit-details__values {
	display: flex;
	gap: 6px;
	align-items: baseline;
	flex-wrap: wrap;
}

.cn-audit-details__old {
	color: var(--color-error, #e53935);
	text-decoration: line-through;
}

.cn-audit-details__arrow {
	color: var(--color-text-maxcontrast);
}

.cn-audit-details__new {
	color: var(--color-success, #43a047);
}

.cn-audit-details__null {
	color: var(--color-text-maxcontrast);
	font-style: italic;
}
</style>
