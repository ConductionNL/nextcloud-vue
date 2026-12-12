<!--
  CnFlowSharePanel — who a flow is shared with, and whose key its runs use.

  Board: design-system openregister/OrFlowSharePanel (screens-src/zuiddrecht,
  a shared flow part beside OrFlowTestRunCard). API: OpenRegister
  `GET|PUT /api/flows/{id}/shares` and the flow's `credentialIdentity`
  (openregister shared-credentials-and-flows, groups 6 and 7).

  ⚠️ A SHARE GRANTS VIEW OR USE, NEVER EDIT. The board draws the choice as
  "Gebruiken / Aanpassen", but the server takes `read` or `run` and nothing
  else (FlowShares::normalise, task 6.3: a share never grants edit). Offering
  "edit" would send a value the API refuses with a 400, so the two choices are
  the two the server stores: View (`read`) and Use (`run`).

  ⚠️ THE LIST IS REPLACED, NOT PATCHED. PUT takes the whole `sharedWith` list
  and refuses a malformed entry by refusing the list. Every add, change and
  remove sends the full list and then draws the server's answer, so the panel
  never shows a share the server did not store.

  WHO SEES WHAT. Managing the list is the owner's, or an administrator's
  (the GET answers 403 to anybody else). The key choice is the OWNER's alone,
  not even an administrator's (task 7.2). Somebody the flow is shared with
  reads the choice as one locked line, as the board draws it.

  The key choice is a field of the flow, so it travels with the flow's Save,
  like Enable/Disable in the sidebar menu: `setFlowField` marks the flow dirty.

  SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
  SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<section class="cn-flow-share" data-testid="flow-share-panel" :aria-label="t('nextcloud-vue', 'Sharing')">
		<p v-if="!flowId" class="cn-flow-share__hint">
			{{ t('nextcloud-vue', 'Save the flow first — an unsaved flow cannot be shared.') }}
		</p>

		<template v-else>
			<p class="cn-flow-share__intro">
				{{ t('nextcloud-vue', 'Who may view or use this flow. Sharing never gives anyone more rights than they already have.') }}
			</p>

			<p v-if="error"
				class="cn-flow-share__error"
				role="alert"
				data-testid="flow-share-error">
				{{ error }}
			</p>

			<template v-if="canManage">
				<div class="cn-flow-share__add">
					<label class="cn-flow-share__label" :for="addId">
						{{ t('nextcloud-vue', 'Add a person or group') }}
					</label>
					<div class="cn-flow-share__add-row">
						<NcSelect v-model="candidate"
							:inputId="addId"
							labelOutside
							class="cn-flow-share__who"
							:options="candidateOptions"
							:loading="searching"
							:filterable="false"
							:placeholder="t('nextcloud-vue', 'Name or group')"
							label="label"
							data-testid="flow-share-who"
							@search="onSearch" />
						<select v-model="candidatePermission"
							class="cn-flow-share__permission"
							:aria-label="t('nextcloud-vue', 'What may this person or group do')"
							data-testid="flow-share-add-permission">
							<option v-for="option in permissionOptions" :key="option.value" :value="option.value">
								{{ option.label }}
							</option>
						</select>
						<NcButton variant="primary"
							:disabled="!candidate || saving"
							data-testid="flow-share-add"
							@click="addShare">
							{{ t('nextcloud-vue', 'Add') }}
						</NcButton>
					</div>
				</div>

				<ul class="cn-flow-share__list" data-testid="flow-share-list">
					<li class="cn-flow-share__row">
						<span class="cn-flow-share__initials cn-flow-share__initials--owner" aria-hidden="true">{{ initialsOf(ownerName) }}</span>
						<span class="cn-flow-share__who-text">
							<span class="cn-flow-share__name">{{ ownerName }}</span>
							<span class="cn-flow-share__kind">{{ t('nextcloud-vue', 'Owner, can share and delete') }}</span>
						</span>
					</li>
					<li v-for="entry in shares"
						:key="entry.type + ':' + entry.id"
						class="cn-flow-share__row"
						data-testid="flow-share-row">
						<span class="cn-flow-share__initials" aria-hidden="true">{{ initialsOf(labelOf(entry)) }}</span>
						<span class="cn-flow-share__who-text">
							<span class="cn-flow-share__name">{{ labelOf(entry) }}</span>
							<span class="cn-flow-share__kind">{{ kindLabel(entry.type) }}</span>
						</span>
						<select :value="entry.permission"
							class="cn-flow-share__permission cn-flow-share__permission--row"
							:aria-label="t('nextcloud-vue', 'What {name} may do', { name: labelOf(entry) })"
							:disabled="saving"
							data-testid="flow-share-row-permission"
							@change="changePermission(entry, $event.target.value)">
							<option v-for="option in permissionOptions" :key="option.value" :value="option.value">
								{{ option.label }}
							</option>
						</select>
						<NcButton variant="tertiary"
							:aria-label="t('nextcloud-vue', 'Stop sharing with {name}', { name: labelOf(entry) })"
							:disabled="saving"
							data-testid="flow-share-remove"
							@click="removeShare(entry)">
							<template #icon>
								<Delete :size="18" />
							</template>
						</NcButton>
					</li>
				</ul>
			</template>

			<div class="cn-flow-share__key" data-testid="flow-share-key">
				<h3 class="cn-flow-share__key-title">
					{{ t('nextcloud-vue', 'Which key does this flow run with?') }}
				</h3>
				<p class="cn-flow-share__key-note">
					{{ t('nextcloud-vue', 'Only the owner chooses this. Whoever may use the flow does see the choice.') }}
				</p>

				<fieldset v-if="isOwner" class="cn-flow-share__key-choice">
					<legend class="hidden-visually">
						{{ t('nextcloud-vue', 'Which key does this flow run with?') }}
					</legend>
					<label class="cn-flow-share__radio">
						<input type="radio"
							name="cn-flow-share-identity"
							value="runner"
							:checked="credentialIdentity === 'runner'"
							data-testid="flow-share-identity-runner"
							@change="setIdentity('runner')">
						<span>
							<strong>{{ t('nextcloud-vue', 'The key of whoever starts it') }}</strong><br>
							<span class="cn-flow-share__muted">{{ t('nextcloud-vue', 'Everyone uses their own key. Someone without a key for a step stops there.') }}</span>
						</span>
					</label>
					<label class="cn-flow-share__radio">
						<input type="radio"
							name="cn-flow-share-identity"
							value="owner"
							:checked="credentialIdentity === 'owner'"
							data-testid="flow-share-identity-owner"
							@change="setIdentity('owner')">
						<span>
							<strong>{{ t('nextcloud-vue', 'My key, also when someone else starts it') }}</strong><br>
							<span class="cn-flow-share__muted">{{ t('nextcloud-vue', 'Every step is checked again against what your key may do; the flow can never do more than you.') }}</span>
						</span>
					</label>
				</fieldset>

				<p v-else class="cn-flow-share__locked" data-testid="flow-share-identity-locked">
					<Lock :size="18" class="cn-flow-share__locked-icon" />
					<span>{{ lockedLine }}</span>
				</p>
			</div>

			<p class="cn-flow-share__footer">
				<InformationOutline :size="18" class="cn-flow-share__footer-icon" />
				<span>{{ t('nextcloud-vue', 'Sharing changes nothing about what a key may do. Every step is checked again when it runs.') }}</span>
			</p>
		</template>
	</section>
</template>

<script>
import { getCurrentUser } from '@nextcloud/auth'
import axios from '@nextcloud/axios'
import { translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { NcButton, NcSelect } from '@nextcloud/vue'
import Delete from 'vue-material-design-icons/Delete.vue'
import InformationOutline from 'vue-material-design-icons/InformationOutline.vue'
import Lock from 'vue-material-design-icons/Lock.vue'
import { useFlowStore } from '../../composables/useFlowStore.js'
import { searchUserAndGroupSharees } from '../../utils/searchGroupSharees.js'

/**
 * The two things a share may grant, as the server names them.
 *
 * @type {Array<string>}
 */
export const FLOW_SHARE_PERMISSIONS = ['read', 'run']

/**
 * Initials for the round badge in front of a name: the first letter of the
 * first two words.
 *
 * @param {string} name The name.
 * @return {string} One or two capitals, or '' for no name.
 */
export function initialsOf(name) {
	return String(name || '')
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((word) => word[0].toUpperCase())
		.join('')
}

/**
 * The list as the PUT takes it: `{type, id, permission}` and nothing else,
 * one entry per principal.
 *
 * @param {Array<object>} entries The entries.
 * @return {Array<{type: string, id: string, permission: string}>} The body list.
 * @spec openspec/changes/shared-credentials-and-flows/tasks.md#10-leaf-app-changes-separate-changes-dependent-on-this-one
 */
export function shareBody(entries) {
	const seen = new Set()
	const out = []
	for (const entry of entries || []) {
		const key = `${entry.type}:${entry.id}`
		if (seen.has(key)) {
			continue
		}
		seen.add(key)
		out.push({
			type: entry.type,
			id: String(entry.id),
			permission: FLOW_SHARE_PERMISSIONS.includes(entry.permission) ? entry.permission : 'read',
		})
	}
	return out
}

let panelSeq = 0

export default {
	name: 'CnFlowSharePanel',

	components: {
		Delete,
		InformationOutline,
		Lock,
		NcButton,
		NcSelect,
	},

	setup() {
		return { store: useFlowStore() }
	},

	data() {
		panelSeq += 1
		return {
			addId: `cn-flow-share-who-${panelSeq}`,
			// The list as the server last answered it.
			shares: [],
			// Display names the sharee search has told us, by `type:id`.
			known: {},
			// True once the GET answered: the caller may manage the list.
			canManage: false,
			loading: false,
			saving: false,
			error: '',
			candidate: null,
			candidatePermission: 'run',
			candidateOptions: [],
			searching: false,
			searchSeq: 0,
		}
	},

	computed: {
		flowId() {
			return this.store.flow?.id || null
		},

		owner() {
			return this.store.flow?.owner || ''
		},

		ownerName() {
			return this.owner || this.t('nextcloud-vue', 'Unknown owner')
		},

		/**
		 * Whether the signed-in user owns the flow, so may choose its key.
		 *
		 * @return {boolean}
		 */
		isOwner() {
			const user = getCurrentUser()
			return Boolean(user && this.owner && user.uid === this.owner)
		},

		/**
		 * Whose key the flow's runs use: absent or unknown reads as `runner`,
		 * exactly as the server's `effectiveCredentialIdentity()` reads it.
		 *
		 * @return {'runner'|'owner'}
		 */
		credentialIdentity() {
			return this.store.flow?.credentialIdentity === 'owner' ? 'owner' : 'runner'
		},

		lockedLine() {
			return this.credentialIdentity === 'owner'
				? this.t('nextcloud-vue', 'This flow runs with the key of {owner}. Only the owner can change that.', { owner: this.ownerName })
				: this.t('nextcloud-vue', 'This flow runs with the key of whoever starts it. Only {owner} can change that.', { owner: this.ownerName })
		},

		permissionOptions() {
			return [
				{ value: 'read', label: this.t('nextcloud-vue', 'View') },
				{ value: 'run', label: this.t('nextcloud-vue', 'Use') },
			]
		},
	},

	watch: {
		flowId: {
			immediate: true,
			handler() {
				this.loadShares()
			},
		},
	},

	methods: {
		t,
		initialsOf,

		sharesUrl() {
			return generateUrl(`/apps/openregister/api/flows/${encodeURIComponent(this.flowId)}/shares`)
		},

		/**
		 * Read who the flow is shared with. A 403 is not an error: it is the
		 * server saying this reader may use the flow but not manage it.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/changes/shared-credentials-and-flows/tasks.md#10-leaf-app-changes-separate-changes-dependent-on-this-one
		 */
		async loadShares() {
			this.shares = []
			this.canManage = false
			this.error = ''
			if (!this.flowId) {
				return
			}
			this.loading = true
			try {
				const response = await axios.get(this.sharesUrl())
				this.shares = shareBody(response?.data?.sharedWith)
				this.canManage = true
			} catch (error) {
				if (error?.response?.status !== 403) {
					this.error = this.t('nextcloud-vue', 'Could not load who this flow is shared with.')
				}
			} finally {
				this.loading = false
			}
		},

		/**
		 * Replace the list on the server and draw its answer.
		 *
		 * @param {Array<object>} next The whole list as it should be.
		 * @return {Promise<boolean>} Whether the server stored it.
		 * @spec openspec/changes/shared-credentials-and-flows/tasks.md#10-leaf-app-changes-separate-changes-dependent-on-this-one
		 */
		async writeShares(next) {
			this.saving = true
			this.error = ''
			try {
				const response = await axios.put(this.sharesUrl(), { sharedWith: shareBody(next) })
				this.shares = shareBody(response?.data?.sharedWith)
				return true
			} catch (error) {
				this.error = error?.response?.data?.error || this.t('nextcloud-vue', 'Could not save who this flow is shared with.')
				return false
			} finally {
				this.saving = false
			}
		},

		async addShare() {
			if (!this.candidate) {
				return
			}
			const { type, id, label } = this.candidate
			this.known = { ...this.known, [`${type}:${id}`]: label }
			const rest = this.shares.filter((entry) => !(entry.type === type && entry.id === id))
			const stored = await this.writeShares([...rest, { type, id, permission: this.candidatePermission }])
			if (stored) {
				this.candidate = null
			}
		},

		changePermission(entry, permission) {
			return this.writeShares(this.shares.map((other) => (
				other.type === entry.type && other.id === entry.id ? { ...other, permission } : other
			)))
		},

		removeShare(entry) {
			return this.writeShares(this.shares.filter((other) => !(other.type === entry.type && other.id === entry.id)))
		},

		/**
		 * Search people and groups the instance lets this user share with. Only
		 * the newest search draws its answer: typing sends one per key.
		 *
		 * @param {string} query The typed term.
		 * @return {Promise<void>}
		 */
		async onSearch(query) {
			const seq = ++this.searchSeq
			this.searching = true
			const found = await searchUserAndGroupSharees(query || '')
			if (seq !== this.searchSeq) {
				return
			}
			this.searching = false
			const taken = new Set(this.shares.map((entry) => `${entry.type}:${entry.id}`))
			this.candidateOptions = found
				.filter((sharee) => !(sharee.kind === 'user' && sharee.id === this.owner))
				.filter((sharee) => !taken.has(`${sharee.kind}:${sharee.id}`))
				.map((sharee) => ({ type: sharee.kind, id: sharee.id, label: sharee.label }))
		},

		labelOf(entry) {
			return this.known[`${entry.type}:${entry.id}`] || entry.id
		},

		kindLabel(type) {
			return type === 'group' ? this.t('nextcloud-vue', 'Group') : this.t('nextcloud-vue', 'Person')
		},

		/**
		 * Choose whose key the runs use. Travels with the flow's Save.
		 *
		 * @param {'runner'|'owner'} value The choice.
		 * @return {void}
		 * @spec openspec/changes/shared-credentials-and-flows/tasks.md#10-leaf-app-changes-separate-changes-dependent-on-this-one
		 */
		setIdentity(value) {
			if (!this.isOwner || value === this.credentialIdentity) {
				return
			}
			this.store.setFlowField('credentialIdentity', value)
		},
	},
}
</script>

<style scoped>
.cn-flow-share {
	display: flex;
	flex-direction: column;
	gap: 14px;
	padding: 4px 0;
}

.cn-flow-share__intro,
.cn-flow-share__hint,
.cn-flow-share__key-note,
.cn-flow-share__muted,
.cn-flow-share__kind {
	color: var(--color-text-maxcontrast);
}

.cn-flow-share__intro,
.cn-flow-share__hint,
.cn-flow-share__key-note {
	margin: 0;
	font-size: 13px;
	line-height: 1.45;
}

.cn-flow-share__error {
	margin: 0;
	color: var(--color-error-text);
}

.cn-flow-share__add {
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.cn-flow-share__label {
	font-size: 13px;
	font-weight: 600;
}

.cn-flow-share__add-row {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	align-items: center;
}

/*
 * NcSelect keeps a 260px minimum width, so select + permission + Add in one
 * unwrapped row was wider than the flow sidebar and cut the Add button off at
 * its right edge. The select may shrink to 200px; below that the permission
 * and Add move to a second line together.
 */
.cn-flow-share__add-row .cn-flow-share__who {
	flex: 1 1 200px;
	min-width: 0;
}

.cn-flow-share__permission {
	flex: none;
	height: var(--default-clickable-area);
	border: 1px solid var(--color-border-maxcontrast);
	border-radius: var(--border-radius-element, 8px);
	background: var(--color-main-background);
	color: var(--color-main-text);
}

.cn-flow-share__permission--row {
	height: 32px;
}

.cn-flow-share__list {
	display: flex;
	flex-direction: column;
	gap: 2px;
	margin: 0;
	padding: 0;
	list-style: none;
}

.cn-flow-share__row {
	display: flex;
	gap: 10px;
	align-items: center;
	padding: 8px 0;
	border-bottom: 1px solid var(--color-border);
}

.cn-flow-share__initials {
	display: flex;
	flex: none;
	align-items: center;
	justify-content: center;
	width: 28px;
	height: 28px;
	border-radius: 14px;
	background: var(--color-background-dark);
	color: var(--color-main-text);
	font-size: 12px;
	font-weight: 700;
}

.cn-flow-share__initials--owner {
	background: var(--color-primary-element-light);
	color: var(--color-primary-element-light-text);
}

.cn-flow-share__who-text {
	display: flex;
	flex: 1 1 auto;
	flex-direction: column;
	min-width: 0;
}

.cn-flow-share__name {
	font-size: 14px;
	font-weight: 600;
}

.cn-flow-share__kind {
	font-size: 12px;
}

.cn-flow-share__key {
	display: flex;
	flex-direction: column;
	gap: 10px;
	padding: 12px 14px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large, 10px);
	background: var(--color-background-hover);
}

.cn-flow-share__key-title {
	margin: 0;
	font-size: 14px;
	font-weight: 700;
}

.cn-flow-share__key-choice {
	display: flex;
	flex-direction: column;
	gap: 10px;
	margin: 0;
	padding: 0;
	border: 0;
}

.cn-flow-share__radio {
	display: flex;
	gap: 10px;
	align-items: flex-start;
	font-size: 13.5px;
	line-height: 1.5;
}

.cn-flow-share__radio input {
	flex: none;
	margin: 3px 0 0;
	accent-color: var(--color-primary-element);
}

.cn-flow-share__radio strong {
	font-weight: 600;
}

.cn-flow-share__locked,
.cn-flow-share__footer {
	display: flex;
	gap: 8px;
	align-items: flex-start;
	margin: 0;
	font-size: 13px;
	line-height: 1.45;
}

.cn-flow-share__locked-icon,
.cn-flow-share__footer-icon {
	flex: none;
	margin-top: 1px;
	color: var(--color-text-maxcontrast);
}
</style>
