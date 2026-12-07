<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<!-- The saved versions of a page, newest first, with who saved each and
	     when (portaliq site-page-seo-history-and-media, shared). -->
	<CnDialog
		v-if="open"
		class="cn-page-history-dialog"
		:name="t('nextcloud-vue', 'Page history')"
		:kicker="pageName"
		data-testid="cn-page-history"
		@closing="$emit('close')">
		<p class="cn-dialog__sentence">
			{{ published
				? t('nextcloud-vue', 'The published versions of this page, newest first. Restoring a version puts it in the draft; the page changes only when you publish.')
				: t('nextcloud-vue', 'The saved versions of this page, newest first. Restoring a version puts it in the draft; the page changes only when you save or publish.') }}
		</p>
		<NcLoadingIcon v-if="state === 'loading'" :size="32" :name="t('nextcloud-vue', 'Loading …')" />
		<NcNoteCard v-else-if="state === 'error'" type="error" data-testid="cn-page-history-error">
			{{ t('nextcloud-vue', 'The history could not be loaded.') }}
		</NcNoteCard>
		<p v-else-if="versions.length === 0" data-testid="cn-page-history-empty">
			{{ published ? t('nextcloud-vue', 'This page has no published versions yet.') : t('nextcloud-vue', 'This page has no saved versions yet.') }}
		</p>
		<ol v-else class="cn-page-history-dialog__list">
			<li
				v-for="version in versions"
				:key="version.id"
				class="cn-page-history-dialog__item"
				data-testid="cn-page-history-version">
				<span>
					{{ versionLine(version) }}
				</span>
				<NcButton
					v-if="version.restorable !== false"
					:disabled="busy"
					data-testid="cn-page-history-restore"
					@click="restore(version)">
					{{ t('nextcloud-vue', 'Restore this version') }}
				</NcButton>
				<span v-else class="cn-page-history-dialog__note">
					{{ t('nextcloud-vue', 'This version was recorded without its content, so it cannot be restored.') }}
				</span>
			</li>
		</ol>
		<template #actions>
			<NcButton data-cn-dialog-cancel data-testid="cn-page-history-close" @click="$emit('close')">
				{{ t('nextcloud-vue', 'Close') }}
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import { getLanguage, translate as t } from '@nextcloud/l10n'
import { NcButton, NcLoadingIcon, NcNoteCard } from '@nextcloud/vue'
import CnDialog from '../components/CnDialog/CnDialog.vue'

/**
 * CnPageHistoryDialog — the saved versions of a page in every Conduction
 * widget builder (hydra change shared-page-editor-kit, shared dialogs; from
 * portaliq's PageHistoryDialog). The host hands a `load` function that
 * resolves to the versions `[{ id, savedAt, by, restorable }]`, newest first;
 * the dialog calls it each time it opens. Restoring writes nothing here: the
 * dialog emits `restore` with the version and the editor puts it in its
 * draft, so the page changes only on Save or Publish.
 *
 * ```vue
 * <CnPageHistoryDialog :open="historyOpen" :load="() => api.versions(pageId)" @restore="putInDraft" @close="historyOpen = false" />
 * ```
 *
 * @spec openspec/changes/shared-page-editor-kit (hydra): shared dialogs
 */
export default {
	name: 'CnPageHistoryDialog',

	components: { CnDialog, NcButton, NcLoadingIcon, NcNoteCard },

	props: {
		/** Whether the dialog is open; each opening reads the history again. */
		open: { type: Boolean, default: false },
		/** The page, shown above the title. */
		pageName: { type: String, default: '' },
		/**
		 * Resolves to the versions, newest first: `[{ id, savedAt, by, restorable }]`.
		 *
		 * @type {() => Promise<Array<{id: string, savedAt: string, by: string, restorable: boolean}>>}
		 */
		load: { type: Function, required: true },
		/** Whether the editor is writing; Restore is disabled meanwhile. */
		busy: { type: Boolean, default: false },
		/** Speak of published versions instead of saved ones (a page whose history is its publications). */
		published: { type: Boolean, default: false },
	},

	emits: ['restore', 'close'],

	data() {
		return {
			state: 'loading',
			versions: [],
		}
	},

	watch: {
		open: {
			immediate: true,
			handler(now) {
				if (now) {
					this.read()
				}
			},
		},
	},

	methods: {
		t,
		async read() {
			this.state = 'loading'
			try {
				const versions = await this.load()
				this.versions = Array.isArray(versions) ? versions : []
				this.state = 'ready'
			} catch {
				this.versions = []
				this.state = 'error'
			}
		},

		formatDate(value) {
			const date = new Date(value)
			if (Number.isNaN(date.getTime())) {
				return String(value || '')
			}
			return date.toLocaleString(getLanguage() || undefined, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
		},

		versionLine(version) {
			const vars = {
				date: this.formatDate(version.savedAt ?? version.publishedAt),
				name: version.by || t('nextcloud-vue', 'an unknown editor'),
			}
			return this.published
				? t('nextcloud-vue', 'Published on {date} by {name}', vars)
				: t('nextcloud-vue', 'Saved on {date} by {name}', vars)
		},

		restore(version) {
			/**
			 * @event restore The version to put in the draft.
			 * @type {{id: string, savedAt: string, by: string}}
			 */
			this.$emit('restore', version)
		},
	},
}
</script>

<style scoped>
.cn-page-history-dialog__list {
	margin: 0;
	padding: 0;
	list-style: none;
}

.cn-page-history-dialog__item {
	display: flex;
	gap: 12px;
	align-items: center;
	justify-content: space-between;
	padding: 8px 0;
	border-bottom: 1px solid var(--color-border);
}

.cn-page-history-dialog__note {
	color: var(--color-text-maxcontrast);
}
</style>
