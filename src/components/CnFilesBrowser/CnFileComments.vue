<template>
	<div class="cn-file-comments" data-testid="cn-file-comments">
		<form class="cn-file-comments__compose" @submit.prevent="post">
			<NcTextArea
				v-model="draft"
				:label="t('nextcloud-vue', 'Write a comment')"
				:disabled="posting"
				resize="vertical"
				data-testid="cn-file-comments-draft" />
			<div class="cn-file-comments__compose-actions">
				<NcButton variant="primary"
					type="submit"
					:disabled="posting || draft.trim() === ''"
					data-testid="cn-file-comments-post">
					{{ t('nextcloud-vue', 'Post comment') }}
				</NcButton>
			</div>
			<p v-if="postError"
				class="cn-file-comments__error"
				role="alert"
				data-testid="cn-file-comments-post-error">
				{{ postError }}
			</p>
		</form>

		<NcLoadingIcon v-if="loading" :size="28" />
		<div v-else-if="readError"
			class="cn-file-comments__read-error"
			role="alert"
			data-testid="cn-file-comments-read-error">
			<p>{{ t('nextcloud-vue', 'The comments could not be read') }}</p>
			<NcButton data-testid="cn-file-comments-retry" @click="load">
				{{ t('nextcloud-vue', 'Try again') }}
			</NcButton>
		</div>
		<p v-else-if="comments.length === 0" class="cn-file-comments__empty" data-testid="cn-file-comments-empty">
			{{ t('nextcloud-vue', 'No comments yet') }}
		</p>
		<ul v-else class="cn-file-comments__list">
			<li v-for="comment in comments"
				:key="comment.id"
				class="cn-file-comments__item"
				data-testid="cn-file-comments-item">
				<div class="cn-file-comments__meta">
					<span class="cn-file-comments__author">{{ comment.actorDisplayName }}</span>
					<NcDateTime v-if="timestampOf(comment)"
						class="cn-file-comments__moment"
						:timestamp="timestampOf(comment)"
						:ignoreSeconds="true" />
					<NcButton v-if="isOwn(comment)"
						variant="tertiary"
						class="cn-file-comments__delete"
						:aria-label="t('nextcloud-vue', 'Delete comment')"
						data-testid="cn-file-comments-delete"
						@click="remove(comment)">
						<template #icon>
							<TrashCanOutline :size="20" />
						</template>
					</NcButton>
				</div>
				<p class="cn-file-comments__message">
					{{ comment.message }}
				</p>
			</li>
		</ul>
		<p v-if="deleteError"
			class="cn-file-comments__error"
			role="alert"
			data-testid="cn-file-comments-delete-error">
			{{ deleteError }}
		</p>
	</div>
</template>

<script>
import { getCurrentUser } from '@nextcloud/auth'
import { t } from '@nextcloud/l10n'
import { NcButton, NcDateTime, NcLoadingIcon, NcTextArea } from '@nextcloud/vue'
import TrashCanOutline from 'vue-material-design-icons/TrashCanOutline.vue'
import { createCommentsClient, deleteComment, postComment, readComments } from './fileComments.js'

/**
 * CnFileComments — the comments Nextcloud stores against one file.
 *
 * Lists them newest first (author, moment and text, all from the server) and
 * lets the reader add one; a reader may delete their own. It stores nothing
 * of its own: the comments are the platform's, the same ones the Files app's
 * sidebar shows. A failed read draws the error and a retry, never the empty
 * state. CnFilesBrowser opens it from a file row when its `comments` prop is
 * set.
 *
 * Usage:
 *
 * ```vue
 * <CnFileComments :fileId="42" @count="n => count = n" />
 * ```
 */
export default {
	name: 'CnFileComments',

	components: {
		NcButton,
		NcDateTime,
		NcLoadingIcon,
		NcTextArea,
		TrashCanOutline,
	},

	props: {
		/** The Nextcloud file id whose comments are shown. */
		fileId: {
			type: [Number, String],
			required: true,
		},

		/**
		 * The client the comments go through: `{ request({ method, path,
		 * data, headers }) }`. Null (the default) uses the signed-in user's
		 * DAV root.
		 *
		 * @type {object|null}
		 */
		client: {
			type: Object,
			default: null,
		},
	},

	emits: ['count'],

	data() {
		return {
			comments: [],
			loading: false,
			readError: false,
			draft: '',
			posting: false,
			postError: '',
			deleteError: '',
		}
	},

	computed: {
		davClient() {
			return this.client || createCommentsClient()
		},

		uid() {
			return getCurrentUser()?.uid ?? null
		},
	},

	watch: {
		fileId() {
			this.load()
		},
	},

	mounted() {
		this.load()
	},

	methods: {
		t,

		/**
		 * Read the file's comments.
		 *
		 * @return {Promise<void>}
		 */
		async load() {
			this.loading = true
			this.readError = false
			try {
				this.comments = await readComments(this.davClient, this.fileId)
				this.emitCount()
			} catch {
				this.comments = []
				this.readError = true
			} finally {
				this.loading = false
			}
		},

		/**
		 * Post the draft and show it as the server stored it.
		 *
		 * @return {Promise<void>}
		 */
		async post() {
			if (this.draft.trim() === '' || this.posting) {
				return
			}
			this.posting = true
			this.postError = ''
			try {
				const stored = await postComment(this.davClient, this.fileId, this.draft)
				this.comments = [stored, ...this.comments.filter((comment) => comment.id !== stored.id)]
				this.draft = ''
				this.emitCount()
			} catch {
				this.postError = t('nextcloud-vue', 'The comment could not be saved')
			} finally {
				this.posting = false
			}
		},

		/**
		 * Delete one of the reader's own comments.
		 *
		 * @param {object} comment The comment.
		 * @return {Promise<void>}
		 */
		async remove(comment) {
			this.deleteError = ''
			try {
				await deleteComment(this.davClient, this.fileId, comment.id)
				this.comments = this.comments.filter((item) => item.id !== comment.id)
				this.emitCount()
			} catch (err) {
				this.deleteError = err?.status === 403
					? t('nextcloud-vue', 'You cannot delete this comment')
					: t('nextcloud-vue', 'The comment could not be deleted')
			}
		},

		/**
		 * Whether the signed-in user wrote this comment.
		 *
		 * @param {object} comment The comment.
		 * @return {boolean} True for the reader's own comment.
		 */
		isOwn(comment) {
			return this.uid !== null && comment.actorType === 'users' && comment.actorId === this.uid
		},

		/**
		 * The comment's moment as a timestamp, null when the server sent none.
		 *
		 * @param {object} comment The comment.
		 * @return {number|null} Milliseconds since the epoch.
		 */
		timestampOf(comment) {
			const ms = Date.parse(comment.creationDateTime)
			return Number.isFinite(ms) ? ms : null
		},

		emitCount() {
			/**
			 * @event count Emitted after a read, a post or a delete with the number of comments the file now carries.
			 * @type {number}
			 */
			this.$emit('count', this.comments.length)
		},
	},
}
</script>

<style scoped>
.cn-file-comments {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.cn-file-comments__compose-actions {
	display: flex;
	justify-content: flex-end;
	margin-top: 8px;
}

.cn-file-comments__list {
	list-style: none;
	margin: 0;
	padding: 0;
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.cn-file-comments__item {
	border-bottom: 1px solid var(--color-border);
	padding-bottom: 8px;
}

.cn-file-comments__meta {
	display: flex;
	align-items: center;
	gap: 8px;
	min-height: 34px;
}

.cn-file-comments__author {
	font-weight: bold;
}

.cn-file-comments__moment {
	color: var(--color-text-maxcontrast);
}

.cn-file-comments__delete {
	margin-inline-start: auto;
}

.cn-file-comments__message {
	margin: 4px 0 0;
	white-space: pre-wrap;
	overflow-wrap: anywhere;
}

.cn-file-comments__empty {
	color: var(--color-text-maxcontrast);
}

.cn-file-comments__error,
.cn-file-comments__read-error p {
	color: var(--color-error-text);
}
</style>
