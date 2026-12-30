<!--
  CnCredentialSharePanel: who else may use one of your credentials.

  API: OpenRegister `GET|PUT /api/credentials/{id}/shares` (openregister
  shared-credentials-and-flows, task 10.1). Look: the person/group rows of
  CnFlowSharePanel (board openregister/OrFlowSharePanel).

  ⚠️ A CREDENTIAL SHARE GRANTS USE, NOTHING ELSE. The broker admits a share
  entry whose permission is `use` or absent, and a recipient never sees the
  secret, never edits the credential and never re-shares it. So the panel
  offers no permission choice: every entry it writes carries `use`.

  ⚠️ THE LIST IS REPLACED, NOT PATCHED. PUT takes the whole `sharedWith` list
  and refuses a malformed entry by refusing the list. Every add and remove
  sends the full list and then draws the server's answer, so the panel never
  shows a share the server did not store.

  Only the owner manages the list (the GET answers 403 or 404 to anybody else);
  CnCredentials only mounts the panel on the signed-in user's own credentials.

  SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
  SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<section class="cn-credential-share" data-testid="credential-share-panel" :aria-label="t('nextcloud-vue', 'Sharing')">
		<p class="cn-credential-share__intro">
			{{ t('nextcloud-vue', 'People and groups you share with may let their apps use this credential. They never see the secret and cannot change or share it.') }}
		</p>

		<p v-if="error"
			class="cn-credential-share__error"
			role="alert"
			data-testid="credential-share-error">
			{{ error }}
		</p>

		<template v-if="canManage">
			<div class="cn-credential-share__add">
				<label class="cn-credential-share__label" :for="addId">
					{{ t('nextcloud-vue', 'Add a person or group') }}
				</label>
				<div class="cn-credential-share__add-row">
					<NcSelect v-model="candidate"
						:inputId="addId"
						labelOutside
						class="cn-credential-share__who"
						:options="candidateOptions"
						:loading="searching"
						:filterable="false"
						:placeholder="t('nextcloud-vue', 'Name or group')"
						label="label"
						data-testid="credential-share-who"
						@search="onSearch" />
					<NcButton variant="primary"
						:disabled="!candidate || saving"
						data-testid="credential-share-add"
						@click="addShare">
						{{ t('nextcloud-vue', 'Add') }}
					</NcButton>
				</div>
			</div>

			<p v-if="shares.length === 0" class="cn-credential-share__muted" data-testid="credential-share-empty">
				{{ t('nextcloud-vue', 'Not shared with anyone yet.') }}
			</p>
			<ul v-else class="cn-credential-share__list" data-testid="credential-share-list">
				<li v-for="entry in shares"
					:key="entry.type + ':' + entry.id"
					class="cn-credential-share__row"
					data-testid="credential-share-row">
					<span class="cn-credential-share__initials" aria-hidden="true">{{ initialsOf(labelOf(entry)) }}</span>
					<span class="cn-credential-share__who-text">
						<span class="cn-credential-share__name">{{ labelOf(entry) }}</span>
						<span class="cn-credential-share__kind">{{ kindLabel(entry.type) }}</span>
					</span>
					<NcButton variant="tertiary"
						:aria-label="t('nextcloud-vue', 'Stop sharing with {name}', { name: labelOf(entry) })"
						:disabled="saving"
						data-testid="credential-share-remove"
						@click="removeShare(entry)">
						<template #icon>
							<Delete :size="18" />
						</template>
					</NcButton>
				</li>
			</ul>
		</template>
	</section>
</template>

<script>
import axios from '@nextcloud/axios'
import { translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { NcButton, NcSelect } from '@nextcloud/vue'
import Delete from 'vue-material-design-icons/Delete.vue'
import { initialsOf } from '../CnFlowDetail/CnFlowSharePanel.vue'
import { searchUserAndGroupSharees } from '../../utils/searchGroupSharees.js'

/**
 * The list as the PUT takes it: `{type, id, permission: 'use'}`, one entry per
 * principal, users and groups only.
 *
 * @param {Array<object>} entries The entries.
 * @return {Array<{type: string, id: string, permission: string}>} The body list.
 * @spec openspec/changes/shared-credentials-and-flows/tasks.md#10-leaf-app-changes-separate-changes-dependent-on-this-one
 */
export function credentialShareBody(entries) {
	const seen = new Set()
	const out = []
	for (const entry of entries || []) {
		if (!entry || !['user', 'group'].includes(entry.type) || String(entry.id ?? '').trim() === '') {
			continue
		}
		const key = `${entry.type}:${entry.id}`
		if (seen.has(key)) {
			continue
		}
		seen.add(key)
		out.push({ type: entry.type, id: String(entry.id), permission: 'use' })
	}
	return out
}

let panelSeq = 0

export default {
	name: 'CnCredentialSharePanel',

	components: {
		Delete,
		NcButton,
		NcSelect,
	},

	props: {
		/**
		 * The credential's id (its OpenRegister object uuid).
		 *
		 * @type {string}
		 */
		credentialId: {
			type: String,
			required: true,
		},

		/**
		 * The signed-in user's id. Left out of the search results: you cannot
		 * share your own credential with yourself.
		 *
		 * @type {string}
		 */
		ownerId: {
			type: String,
			default: '',
		},
	},

	data() {
		panelSeq += 1
		return {
			addId: `cn-credential-share-who-${panelSeq}`,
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
			candidateOptions: [],
			searching: false,
			searchSeq: 0,
		}
	},

	watch: {
		credentialId: {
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
			return generateUrl(`/apps/openregister/api/credentials/${encodeURIComponent(this.credentialId)}/shares`)
		},

		/**
		 * Read who the credential is shared with.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/changes/shared-credentials-and-flows/tasks.md#10-leaf-app-changes-separate-changes-dependent-on-this-one
		 */
		async loadShares() {
			this.shares = []
			this.canManage = false
			this.error = ''
			if (!this.credentialId) {
				return
			}
			this.loading = true
			try {
				const response = await axios.get(this.sharesUrl())
				this.shares = credentialShareBody(response?.data?.sharedWith)
				this.canManage = true
			} catch {
				this.error = this.t('nextcloud-vue', 'Could not load who this credential is shared with.')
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
				const response = await axios.put(this.sharesUrl(), { sharedWith: credentialShareBody(next) })
				this.shares = credentialShareBody(response?.data?.sharedWith)
				return true
			} catch (error) {
				this.error = error?.response?.data?.message || this.t('nextcloud-vue', 'Could not save who this credential is shared with.')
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
			const stored = await this.writeShares([...rest, { type, id }])
			if (stored) {
				this.candidate = null
			}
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
				.filter((sharee) => !(sharee.kind === 'user' && sharee.id === this.ownerId))
				.filter((sharee) => !taken.has(`${sharee.kind}:${sharee.id}`))
				.map((sharee) => ({ type: sharee.kind, id: sharee.id, label: sharee.label }))
		},

		labelOf(entry) {
			return this.known[`${entry.type}:${entry.id}`] || entry.id
		},

		kindLabel(type) {
			return type === 'group' ? this.t('nextcloud-vue', 'Group') : this.t('nextcloud-vue', 'Person')
		},
	},
}
</script>

<style scoped>
.cn-credential-share {
	display: flex;
	flex-direction: column;
	gap: 10px;
	margin: 10px 0 0 42px;
	padding: 12px 14px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large, 10px);
	background: var(--color-background-hover);
}

.cn-credential-share__intro,
.cn-credential-share__muted,
.cn-credential-share__kind {
	color: var(--color-text-maxcontrast);
}

.cn-credential-share__intro,
.cn-credential-share__muted {
	margin: 0;
	font-size: 13px;
	line-height: 1.45;
}

.cn-credential-share__error {
	margin: 0;
	color: var(--color-error-text);
}

.cn-credential-share__add {
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.cn-credential-share__label {
	font-size: 13px;
	font-weight: 600;
}

.cn-credential-share__add-row {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	align-items: center;
}

.cn-credential-share__add-row .cn-credential-share__who {
	flex: 1 1 200px;
	min-width: 0;
}

.cn-credential-share__list {
	display: flex;
	flex-direction: column;
	gap: 2px;
	margin: 0;
	padding: 0;
	list-style: none;
}

.cn-credential-share__row {
	display: flex;
	gap: 10px;
	align-items: center;
	padding: 6px 0;
	border-bottom: 1px solid var(--color-border);
}

.cn-credential-share__initials {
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

.cn-credential-share__who-text {
	display: flex;
	flex: 1 1 auto;
	flex-direction: column;
	min-width: 0;
}

.cn-credential-share__name {
	font-size: 14px;
	font-weight: 600;
}

.cn-credential-share__kind {
	font-size: 12px;
}
</style>
