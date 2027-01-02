<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-sidebar-tab">
		<!-- Add / Edit note -->
		<div class="cn-sidebar-tab__action">
			<!-- `composer: 'button'`: the add form waits behind "Add note". -->
			<div v-if="composerBehindButton" class="cn-sidebar-tab__composer-toggle">
				<NcButton
					variant="secondary"
					:aria-expanded="composerShown ? 'true' : 'false'"
					data-testid="cn-notes-open-composer"
					@click="composerOpen = !composerOpen">
					<template #icon>
						<NotePlusOutline :size="20" />
					</template>
					{{ addNoteLabel }}
				</NcButton>
			</div>
			<template v-if="composerShown">
				<!-- Replying: the composer says to whom, and a reply to a reply goes to the top of its thread. -->
				<p
					v-if="replyTo"
					class="cn-sidebar-tab__replying"
					role="status"
					data-testid="cn-notes-replying">
					{{ replyingLabel }}
					<NcButton variant="tertiary" @click="cancelReply">
						{{ cancelLabel }}
					</NcButton>
				</p>
				<!-- @slot composer-before An app's own control above the composer, e.g. a template picker. Scope: `{ setText, text }`; `setText(text)` fills the composer, `text` is what it holds now. -->
				<slot name="composer-before" :setText="setComposerText" :text="newNoteText" />
				<CnNoteComposer
					class="cn-sidebar-tab__composer"
					:modelValue="newNoteText"
					:placeholder="translateLabel(addNotePlaceholder)"
					:register="register"
					:schema="schema"
					:objectId="objectId"
					:apiBase="apiBase"
					:templateSource="templateSource"
					@update:modelValue="newNoteText = $event"
					@submit="submitComposer" />
				<div class="cn-sidebar-tab__action--row">
					<NcButton
						v-if="editingNoteId"
						variant="tertiary"
						@click="cancelEdit">
						{{ cancelLabel }}
					</NcButton>
					<NcButton
						variant="primary"
						:disabled="!newNoteText.trim() || saving"
						@click="editingNoteId ? saveEdit() : addNote()">
						<template #icon>
							<Send :size="20" />
						</template>
						{{ editingNoteId ? saveLabel : addNoteLabel }}
					</NcButton>
				</div>
			</template>
		</div>

		<!-- Notes list -->
		<!-- Standalone spinner: give it an accessible name so screen readers
		     announce the loading state (WCAG 1.1.1 / 4.1.2 — a bare
		     NcLoadingIcon renders an unlabelled role="img"). -->
		<NcLoadingIcon v-if="loading" :name="loadingLabel" />
		<div v-else-if="notes.length === 0" class="cn-sidebar-tab__empty">
			{{ noNotesLabel }}
		</div>
		<!-- <ul>, not <div>: NcListItem renders an <li>, which WCAG 1.3.1
		     requires to be contained in a <ul>/<ol> (axe "listitem"). -->
		<ul v-else class="cn-sidebar-tab__list">
			<!-- One <li> per thread; inside it the note first, then its replies (oldest first), as a nested list named after the note. -->
			<li v-for="thread in threads" :key="thread.note.id" class="cn-notes-tab__thread">
				<ul class="cn-notes-tab__thread-list" :aria-label="threadLabel(thread.note)">
					<NcListItem
						v-for="row in threadRows(thread)"
						:key="rowKey(row.note)"
						:class="{ 'cn-notes-tab__reply': row.isReply, 'cn-notes-tab__row--authored': authoredRows }"
						:name="row.note.actorDisplayName || row.note.author || 'Unknown'"
						:bold="false"
						:forceDisplayActions="true">
						<template #icon>
							<span
								v-if="authoredRows"
								class="cn-notes-tab__avatar"
								:class="{ 'cn-notes-tab__avatar--own': canDelete(row.note) }"
								aria-hidden="true">{{ initialsOf(authorOf(row.note)) }}</span>
							<CommentTextOutline v-else :size="32" />
						</template>
						<!-- `noteRows: 'authored'`: the text is the row's first line, "author · time" the second. -->
						<template v-if="authoredRows" #name>
							<span class="cn-notes-tab__text">
								<CnNoteBody markdown
									:message="row.note.message || row.note.content || ''"
									:record="record"
									:names="mentionNames" />
							</span>
						</template>
						<template v-if="authoredRows" #subname>
							<span v-if="row.quote" class="cn-notes-tab__quote" data-testid="cn-note-quote">{{ row.quote }}</span>
							<span class="cn-notes-tab__meta">{{ authorOf(row.note) }} · {{ authoredTime(row.note) }}</span>
							<span
								v-if="row.note.locked === true"
								class="cn-notes-tab__locked"
								data-testid="cn-note-locked">{{ lockedLine(row.note) }}</span>
							<span
								v-if="wasEdited(row.note)"
								class="cn-notes-tab__edited"
								data-testid="cn-note-edited">{{ editedLine(row.note) }}</span>
						</template>
						<template v-else #subname>
							<span class="cn-sidebar-tab__message">
								<span v-if="row.quote" class="cn-notes-tab__quote" data-testid="cn-note-quote">{{ row.quote }}</span>
								<CnNoteBody markdown
									:message="row.note.message || row.note.content || ''"
									:record="record"
									:names="mentionNames" />
							</span>
						</template>
						<template v-if="!authoredRows" #details>
							{{ formatDate(noteCreatedAt(row.note)) }}
							<span
								v-if="row.note.locked === true"
								class="cn-notes-tab__locked"
								data-testid="cn-note-locked">{{ lockedLine(row.note) }}</span>
							<!-- An edited note says so where its time is, because that
							     is where a reader already looks to date what they are
							     reading. The line names the editor, so nobody has to
							     open the history to learn who changed it. -->
							<span
								v-if="wasEdited(row.note)"
								class="cn-notes-tab__edited"
								data-testid="cn-note-edited">{{ editedLine(row.note) }}</span>
						</template>
						<template v-if="canReply || canDelete(row.note) || wasEdited(row.note) || noteActions.length > 0" #actions>
							<NcActionButton
								v-if="canReply"
								:aria-label="replyAria(row.note)"
								data-testid="cn-note-reply-action"
								@click="startReply(row.note)">
								<template #icon>
									<Reply :size="20" />
								</template>
								{{ replyLabel }}
							</NcActionButton>
							<NcActionButton v-if="canDelete(row.note) && row.note.locked !== true" data-testid="cn-note-edit-action" @click="startEdit(row.note)">
								<template #icon>
									<Pencil :size="20" />
								</template>
								{{ editLabel }}
							</NcActionButton>
							<NcActionButton
								v-if="wasEdited(row.note)"
								data-testid="cn-note-history-action"
								@click="openHistory(row.note)">
								<template #icon>
									<HistoryIcon :size="20" />
								</template>
								{{ historyLabel }}
							</NcActionButton>
							<NcActionButton
								v-if="canDelete(row.note) && row.note.locked !== true"
								data-testid="cn-note-lock-action"
								@click="lockNote(row.note)">
								<template #icon>
									<LockOutline :size="20" />
								</template>
								{{ lockLabel }}
							</NcActionButton>
							<NcActionButton v-if="canDelete(row.note) && row.note.locked !== true" data-testid="cn-note-delete-action" @click="deleteNote(row.note)">
								<template #icon>
									<Delete :size="20" />
								</template>
								{{ deleteLabel }}
							</NcActionButton>
							<!-- The consuming app's own per-note actions, after the
							     library's. They render inside this NcActions and emit
							     `note-action`; nothing about what they DO lives here. -->
							<NcActionButton
								v-for="action in noteActions"
								:key="`${row.note.id}-${action.id}`"
								:data-testid="`cn-note-action-${action.id}`"
								@click="onNoteAction(action, row.note)">
								<template v-if="action.icon" #icon>
									<CnIcon v-if="typeof action.icon === 'string'" :name="action.icon" :size="20" />
									<component :is="action.icon" v-else :size="20" />
								</template>
								{{ translateLabel(action.label) }}
							</NcActionButton>
						</template>
					</NcListItem>
				</ul>
			</li>
		</ul>

		<CnNoteHistoryDialog
			v-if="historyNoteId"
			:open="true"
			:noteId="historyNoteId"
			:objectId="objectId"
			:register="register"
			:schema="schema"
			:apiBase="apiBase"
			@update:open="historyNoteId = null" />
	</div>
</template>

<script>
import { showError, showSuccess, showWarning } from '@nextcloud/dialogs'
import { translate as t } from '@nextcloud/l10n'
import { NcActionButton, NcButton, NcListItem, NcLoadingIcon } from '@nextcloud/vue'
import CommentTextOutline from 'vue-material-design-icons/CommentTextOutline.vue'
import Delete from 'vue-material-design-icons/Delete.vue'
import HistoryIcon from 'vue-material-design-icons/History.vue'
import LockOutline from 'vue-material-design-icons/LockOutline.vue'
import NotePlusOutline from 'vue-material-design-icons/NotePlusOutline.vue'
import Pencil from 'vue-material-design-icons/Pencil.vue'
import Reply from 'vue-material-design-icons/Reply.vue'
import Send from 'vue-material-design-icons/Send.vue'
import CnNoteHistoryDialog from '../../dialogs/CnNoteHistoryDialog.vue'
import CnIcon from '../CnIcon/CnIcon.vue'
import CnNoteBody from '../CnNoteBody/CnNoteBody.vue'
import CnNoteComposer from '../CnNoteComposer/CnNoteComposer.vue'
import { interpolateUrlTokens } from '../../composables/useEndpointSource.js'
import { formatBoardDate, formatTimeOfDay } from '../../utils/boardDate.js'
import { discardResponseBody } from '../../utils/discardResponseBody.js'
import { buildHeaders, prefixUrl } from '../../utils/index.js'
import { initialsOf } from '../../utils/initials.js'
import { extractMentionedGroupIds, extractMentionedIds } from '../../utils/mentions.js'
import { noteCreatedAt, quoteFor, supportsReplies, threadNotes, threadRootId } from '../../utils/noteThreads.js'
import { searchNextcloudUsers } from '../../utils/userAutocomplete.js'
import { userLocale } from '../../utils/userLocale.js'

export default {
	name: 'CnNotesTab',

	components: { NcButton, NcListItem, NcActionButton, NcLoadingIcon, CnIcon, CnNoteBody, CnNoteComposer, CnNoteHistoryDialog, CommentTextOutline, NotePlusOutline, Send, Pencil, Delete, HistoryIcon, LockOutline, Reply },

	inject: {
		/** The host app's translate, for labels a manifest wrote (`noteActions`). */
		cnTranslate: { default: () => (key) => key },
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
		/** Label for the add note button */
		addNoteLabel: { type: String, default: () => t('nextcloud-vue', 'Add note') },
		/** Placeholder text for the note input field */
		addNotePlaceholder: { type: String, default: () => t('nextcloud-vue', 'Write a note…') },
		/** Label for the edit action */
		editLabel: { type: String, default: () => t('nextcloud-vue', 'Edit') },
		/** Label for the save action */
		saveLabel: { type: String, default: () => t('nextcloud-vue', 'Save') },
		/** Label for the cancel button */
		cancelLabel: { type: String, default: () => t('nextcloud-vue', 'Cancel') },
		/** Label for the delete action */
		deleteLabel: { type: String, default: () => t('nextcloud-vue', 'Delete') },
		/** Label of the per-note lock action (author only; a locked note cannot be edited or deleted, and there is no unlock). */
		lockLabel: { type: String, default: () => t('nextcloud-vue', 'Lock note') },
		/** Text shown when there are no notes */
		noNotesLabel: { type: String, default: () => t('nextcloud-vue', 'No notes yet') },
		/** Text shown while the notes are being fetched */
		loadingLabel: { type: String, default: () => t('nextcloud-vue', 'Loading notes…') },
		/** Label for the Reply action (shown only when the backend supports replies) */
		replyLabel: { type: String, default: () => t('nextcloud-vue', 'Reply') },
		/** Label for the action that opens a note's earlier versions */
		historyLabel: { type: String, default: () => t('nextcloud-vue', 'Show earlier versions') },
		// WHY THIS PROP EXISTS, since a seam nobody asked for is the kind that
		// rots. An app-specific act on ONE note had nowhere to live: this
		// component rendered edit, history and delete and offered no fourth
		// place. Dossiq sends a single case note to a neighbouring ZGW
		// register, and its endpoint, guard, route and tests were all in place
		// while no page could call any of them. Its own change wrote that down
		// as a blocker rather than declaring a prop nothing read.
		//
		// `label` stays the app's to write and translate, so nc-vue phrases
		// nothing for somebody else's domain and adds no catalogue string here.
		/**
		 * Per-note actions the consuming app owns, `[{ id, label, icon?, endpoint?, messages? }]`.
		 * Each entry renders one NcActionButton in every note's action menu,
		 * after the library's own, and clicking it emits `note-action`. Empty
		 * by default, and an empty list changes nothing. `icon` is optional
		 * and takes an icon component or an icon name. With `endpoint` (an app
		 * URL; `@objectId` and `{objectId}` are filled in) the click also POSTs
		 * `{ note }` there and says what the server answered: `{ outcome,
		 * reason }`, `sent` as a success, `failed` as an error, anything else
		 * as a warning, each with the server's `reason`, else `messages.sent`,
		 * `messages.failed` or `messages.other`.
		 */
		noteActions: {
			type: Array,
			default: () => [],
			validator: (actions) => actions.every((action) => action
				&& typeof action.id === 'string' && action.id !== ''
				&& typeof action.label === 'string' && action.label !== ''),
		},

		/**
		 * An app endpoint the `mention` payload is POSTed to after a note with
		 * an `@mention` was saved, so a manifest can wire the notification
		 * without a component. The `mention` event fires either way.
		 */
		mentionUrl: {
			type: String,
			default: '',
		},

		/**
		 * Where the add form lives: `inline` (default) keeps it open above the
		 * notes; `button` puts it behind an "Add note" button (DqZaakEmail
		 * "Notities") and closes it again once the note is saved. A reply or
		 * an edit opens it either way.
		 *
		 * @spec openspec/specs/notes-tab-composer-button/spec.md#requirement-the-notes-tab-can-keep-its-composer-behind-a-button
		 */
		composer: {
			type: String,
			default: 'inline',
			validator: (v) => ['inline', 'button'].includes(v),
		},

		/**
		 * How a note is drawn: `list` (default) is the sidebar list item, the
		 * author as its name and the text under it; `authored` leads with the
		 * author's initials, the text bold as the first line and
		 * "author · time" under it (DqZaakEmail "Notities"). The actions stay.
		 *
		 * @spec openspec/specs/notes-tab-authored-rows/spec.md#requirement-the-notes-tab-can-draw-a-note-as-an-authored-row
		 */
		noteRows: {
			type: String,
			default: 'list',
			validator: (v) => ['list', 'authored'].includes(v),
		},

		/**
		 * Where note templates come from, handed to the composer:
		 * `{ url, params?, label?, placeholder? }` (`@objectId` in `params` is
		 * the record's id). A picked template fills an empty note. Null offers none.
		 *
		 * @type {{url: string, params?: object, label?: string, placeholder?: string}|null}
		 */
		templateSource: {
			type: Object,
			default: null,
		},
	},

	emits: [
		/**
		 * Emitted after a note containing at least one `@mention` was
		 * successfully created or edited, with payload
		 * `{ objectId, register, schema, noteId, mentionedUserIds }`, plus
		 * `mentionedGroupIds` when the note mentions a group (`@"group/<gid>"`).
		 * The event also fires for a note that mentions only groups. Expanding a
		 * group to its members is the listener's job.
		 * nc-vue never dispatches server-side notifications itself —
		 * consuming apps listen to this event and notify from their own
		 * backend.
		 */
		'mention',
		/**
		 * Emitted when one of the consuming app's `noteActions` is clicked,
		 * with payload `{ action, note }`: the entry's `id` and the whole note
		 * as the backend answered it. The library does the rendering and
		 * nothing else, so what the action means stays in the app.
		 */
		'note-action',
	],

	data() {
		return {
			notes: [],
			loading: false,
			newNoteText: '',
			saving: false,
			editingNoteId: null,
			/** The note whose earlier versions are open, or null. */
			historyNoteId: null,
			/**
			 * Per-instance cache of mentioned-user display names, keyed by
			 * user id. `null` marks an id that could not be resolved (unknown
			 * or deleted user) so it is only looked up once.
			 */
			mentionNames: {},
			/** The note a reply is being written to, or null. */
			replyTo: null,
			/** Whether the add form is open while `composer` is `button`. */
			composerOpen: false,
		}
	},

	computed: {
		/** @return {boolean} Whether the add form waits behind the "Add note" button. */
		composerBehindButton() {
			return this.composer === 'button'
		},

		/** @return {boolean} Whether a note is drawn as an authored row. */
		authoredRows() {
			return this.noteRows === 'authored'
		},

		/** @return {boolean} Whether the add form shows. */
		composerShown() {
			return !this.composerBehindButton || this.composerOpen || Boolean(this.replyTo) || Boolean(this.editingNoteId)
		},

		/** @return {{apiBase: string, register: string, schema: string, objectId: string}} Where this record's files live, for pasted images. */
		record() {
			return { apiBase: this.apiBase, register: this.register, schema: this.schema, objectId: this.objectId }
		},

		/** @return {boolean} Whether the backend supports replies: its notes carry a `parentId` key. */
		canReply() {
			return supportsReplies(this.notes)
		},

		/** @return {Array<{note: object, replies: object[]}>} The notes as threads, in the order they came. */
		threads() {
			return threadNotes(this.notes)
		},

		/** @return {string} The line above the composer while replying. */
		replyingLabel() {
			return this.replyTo ? t('nextcloud-vue', 'Replying to {author}', { author: this.authorOf(this.replyTo) }) : ''
		},
	},

	watch: {
		objectId: {
			immediate: true,
			handler(id) {
				if (id) {
					this.fetchNotes()
				}
			},
		},
	},

	methods: {
		initialsOf,

		async fetchNotes() {
			if (!this.register || !this.schema) {
				return
			}
			this.loading = true
			try {
				const response = await fetch(
					prefixUrl(`${this.apiBase}/objects/${this.register}/${this.schema}/${this.objectId}/notes`),
					{ headers: buildHeaders() },
				)
				if (response.ok) {
					const data = await response.json()
					this.notes = data.results || data || []
					this.resolveMentionNames()
				}
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('CnNotesTab: Failed to fetch notes', err)
			} finally {
				this.loading = false
			}
		},

		/**
		 * Resolve display names for every mentioned id across the current
		 * notes list. Each id is looked up at most once per component
		 * instance; unresolvable ids are cached as `null`.
		 */
		async resolveMentionNames() {
			const ids = new Set()
			for (const note of this.notes) {
				for (const id of extractMentionedIds(note.message || note.content || '')) {
					ids.add(id)
				}
			}
			await Promise.all([...ids]
				.filter((id) => !(id in this.mentionNames))
				.map(async (id) => {
					// Mark as pending (null) first so concurrent calls skip it.
					this.mentionNames[id] = null
					const results = await searchNextcloudUsers(id)
					const match = results.find((user) => user.id === id)
					if (match) {
						this.mentionNames[id] = match.label
					}
				}))
		},

		/**
		 * Emit the `mention` notification hook for a successfully saved note.
		 *
		 * @param {string} savedText The note text that was persisted.
		 * @param {string|null} noteId The created/edited note's id.
		 */
		emitMentionEvent(savedText, noteId) {
			const mentionedUserIds = extractMentionedIds(savedText)
			const mentionedGroupIds = extractMentionedGroupIds(savedText)
			if (mentionedUserIds.length === 0 && mentionedGroupIds.length === 0) {
				return
			}
			const payload = {
				objectId: this.objectId,
				register: this.register,
				schema: this.schema,
				noteId,
				mentionedUserIds,
				// Only when a group is mentioned: a note that names none keeps the payload it always had.
				...(mentionedGroupIds.length > 0 ? { mentionedGroupIds } : {}),
			}
			this.$emit('mention', payload)
			if (this.mentionUrl !== '') {
				this.postJson(this.mentionUrl, payload).catch(() => {
					// The note is saved; a notification that did not go out is
					// not a reason to tell the writer their note failed.
				})
			}
		},

		/**
		 * A manifest label through the host app's translate.
		 *
		 * @param {string} label The label.
		 * @return {string} The translated label.
		 */
		translateLabel(label) {
			return typeof this.cnTranslate === 'function' ? this.cnTranslate(label) : label
		},

		/**
		 * POST a JSON body to an app URL and answer the parsed response.
		 *
		 * @param {string} url The app URL (`/apps/...`), tokens filled.
		 * @param {object} body The body.
		 * @return {Promise<object>} The response body; rejects on a non-2xx status.
		 * @spec openspec/specs/record-widgets/spec.md#requirement-notes-can-notify-and-act-without-a-wrapper
		 */
		async postJson(url, body) {
			const target = interpolateUrlTokens(url, { objectId: this.objectId }).replaceAll('{objectId}', encodeURIComponent(String(this.objectId)))
			const response = await fetch(prefixUrl(target), { method: 'POST', headers: buildHeaders(), body: JSON.stringify(body) })
			const data = await response.json().catch(() => ({}))
			if (!response.ok) {
				const error = new Error(String(data?.message || data?.error || response.status))
				error.data = data
				throw error
			}
			return data || {}
		},

		/**
		 * Run one of the app's note actions: emit `note-action`, and with an
		 * `endpoint` POST the note there and say what became of it.
		 *
		 * @param {object} action The action entry.
		 * @param {object} note The note.
		 * @return {Promise<void>}
		 * @spec openspec/specs/record-widgets/spec.md#requirement-notes-can-notify-and-act-without-a-wrapper
		 */
		async onNoteAction(action, note) {
			this.$emit('note-action', { action: action.id, note })
			if (typeof action.endpoint !== 'string' || action.endpoint === '' || !this.objectId) {
				return
			}
			const messages = action.messages && typeof action.messages === 'object' ? action.messages : {}
			const say = (key, fallback) => (typeof messages[key] === 'string' && messages[key] !== '' ? this.translateLabel(messages[key]) : fallback)
			try {
				const outcome = await this.postJson(action.endpoint, { note })
				const reason = String(outcome.reason || '').trim()
				if (outcome.outcome === 'sent') {
					showSuccess(reason || say('sent', t('nextcloud-vue', 'Done')))
				} else if (outcome.outcome === 'failed') {
					showError(reason || say('failed', t('nextcloud-vue', 'This did not work. Try again.')))
				} else {
					showWarning(reason || say('other', t('nextcloud-vue', 'Nothing was changed')))
				}
			} catch (error) {
				const reason = String(error?.data?.reason || '').trim()
				showError(reason || say('failed', t('nextcloud-vue', 'This did not work. Try again.')))
			}
		},

		/**
		 * Save from the composer (Ctrl/Cmd+Enter): the same as the button.
		 *
		 * @return {void}
		 */
		submitComposer() {
			if (!this.newNoteText.trim() || this.saving) {
				return
			}
			if (this.editingNoteId) {
				this.saveEdit()
			} else {
				this.addNote()
			}
		},

		/**
		 * @param {object} note A note.
		 * @return {string} Its author's name.
		 */
		authorOf(note) {
			return note.actorDisplayName || note.author || 'Unknown'
		},

		/**
		 * Write a reply to a note. A reply to a reply goes to the top of its thread.
		 *
		 * @param {object} note The note answered.
		 * @return {void}
		 */
		startReply(note) {
			this.editingNoteId = null
			this.replyTo = note
		},

		cancelReply() {
			this.replyTo = null
		},

		/**
		 * The key of a note's row. It changes when the note is locked or edited,
		 * because NcListItem does not re-render its slots when only the note inside
		 * them changes: the row kept its old lock line and open menu until a reload.
		 *
		 * @param {object} note The note of the row.
		 * @return {string} The row key.
		 */
		rowKey(note) {
			return `${note.id}-${note.locked === true ? 'locked' : 'open'}-${Number(note.versionCount || 0)}`
		},

		/**
		 * The rows of one thread: the note, then its replies. A reply whose parent
		 * is far up the list carries a one-line quote of it.
		 *
		 * @param {{note: object, replies: object[]}} thread The thread.
		 * @return {Array<{note: object, isReply: boolean, quote: string}>} The rows.
		 */
		threadRows(thread) {
			const flat = this.threads.flatMap((t2) => [t2.note, ...t2.replies])
			return [
				{ note: thread.note, isReply: false, quote: '' },
				...thread.replies.map((reply) => ({ note: reply, isReply: true, quote: quoteFor(reply, flat) })),
			]
		},

		/**
		 * @param {object} note A top-level note.
		 * @return {string} The name of its thread for assistive technology.
		 */
		threadLabel(note) {
			return t('nextcloud-vue', 'Note by {author} and its replies', { author: this.authorOf(note) })
		},

		/**
		 * @param {object} note The note a Reply button answers.
		 * @return {string} The button's accessible name, naming the author.
		 */
		replyAria(note) {
			return t('nextcloud-vue', 'Reply to {author}', { author: this.authorOf(note) })
		},

		async addNote() {
			if (!this.newNoteText.trim()) {
				return
			}
			this.saving = true
			const savedText = this.newNoteText.trim()
			try {
				const response = await fetch(
					prefixUrl(`${this.apiBase}/objects/${this.register}/${this.schema}/${this.objectId}/notes`),
					{
						method: 'POST',
						headers: buildHeaders(),
						body: JSON.stringify(this.replyTo
							? { message: savedText, parentId: threadRootId(this.replyTo, this.notes) }
							: { message: savedText }),
					},
				)
				let noteId = null
				try {
					const created = await response.json()
					noteId = (created && (created.id || (created.results && created.results.id))) || null
				} catch {
					// Body not JSON — the event still fires with noteId null.
				}
				this.emitMentionEvent(savedText, noteId)
				this.newNoteText = ''
				this.replyTo = null
				this.composerOpen = false
				await this.fetchNotes()
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('CnNotesTab: Failed to add note', err)
			} finally {
				this.saving = false
			}
		},

		/**
		 * Fill the composer from outside, for the `composer-before` slot.
		 *
		 * The app decides what goes in (a template body, a quoted line); the
		 * composer stays the one place the text lives, so sending, editing and
		 * the mention picker all see it exactly as if it had been typed.
		 *
		 * @param {string} text The text the composer should hold.
		 * @return {void}
		 */
		setComposerText(text) {
			this.newNoteText = (text === null || text === undefined) ? '' : String(text)
		},

		startEdit(note) {
			this.replyTo = null
			this.editingNoteId = note.id
			this.newNoteText = note.message || note.content || ''
		},

		cancelEdit() {
			this.editingNoteId = null
			this.newNoteText = ''
		},

		async saveEdit() {
			if (!this.newNoteText.trim() || !this.editingNoteId) {
				return
			}
			this.saving = true
			const savedText = this.newNoteText.trim()
			const noteId = this.editingNoteId
			try {
				await fetch(
					prefixUrl(`${this.apiBase}/objects/${this.register}/${this.schema}/${this.objectId}/notes/${noteId}`),
					{
						method: 'PUT',
						headers: buildHeaders(),
						body: JSON.stringify({ message: savedText }),
					},
				)
				this.emitMentionEvent(savedText, noteId)
				this.editingNoteId = null
				this.newNoteText = ''
				await this.fetchNotes()
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('CnNotesTab: Failed to update note', err)
			} finally {
				this.saving = false
			}
		},

		canDelete(note) {
			// An author copied from another system has no account here, whatever its id says.
			if (note.isExternal === true) {
				return false
			}
			return note.actorId === OC?.currentUser || note.author === OC?.currentUser
		},

		/**
		 * Whether this note carries a history to show.
		 *
		 * Read off `versionCount` rather than off `editedAt`: a note edited by
		 * a since-deleted account still has its prior texts, and a marker that
		 * depended on the editor still existing would quietly vanish.
		 *
		 * @param {object} note The note from the backend.
		 * @return {boolean} True when at least one earlier version exists.
		 */
		wasEdited(note) {
			return Number(note.versionCount || 0) > 0
		},

		/**
		 * The "edited" line beside a note's time.
		 *
		 * @param {object} note The note from the backend.
		 * @return {string} The rendered line.
		 */
		editedLine(note) {
			const editor = note.editedByDisplayName || note.editedBy
			if (!editor) {
				return t('nextcloud-vue', 'Edited')
			}
			return t('nextcloud-vue', 'Edited by {editor}', { editor })
		},

		/**
		 * Open the earlier versions of one note.
		 *
		 * @param {object} note The note to open.
		 */
		openHistory(note) {
			this.historyNoteId = note.id
		},

		/**
		 * The lock line on a locked note: who locked it, when the backend names them.
		 *
		 * @param {object} note The note from the backend.
		 * @return {string} The rendered line.
		 */
		lockedLine(note) {
			const by = note.lockedByDisplayName || note.lockedBy
			if (!by) {
				return t('nextcloud-vue', 'Locked')
			}
			return t('nextcloud-vue', 'Locked by {name}', { name: by })
		},

		/**
		 * Lock a note: from then on nobody can edit or delete it. There is no unlock.
		 *
		 * @param {object} note The note to lock.
		 * @return {Promise<void>}
		 */
		async lockNote(note) {
			try {
				const response = await fetch(
					prefixUrl(`${this.apiBase}/objects/${this.register}/${this.schema}/${this.objectId}/notes/${note.id}/lock`),
					{ method: 'POST', headers: buildHeaders() },
				)
				if (!response.ok) {
					discardResponseBody(response)
					showError(t('nextcloud-vue', 'The note could not be locked'))
					return
				}
				const locked = await response.json()
				this.notes = this.notes.map((n) => (n.id === note.id ? { ...n, ...locked } : n))
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('CnNotesTab: Failed to lock note', err)
				showError(t('nextcloud-vue', 'The note could not be locked'))
			}
		},

		async deleteNote(note) {
			try {
				await fetch(
					prefixUrl(`${this.apiBase}/objects/${this.register}/${this.schema}/${this.objectId}/notes/${note.id}`),
					{ method: 'DELETE', headers: buildHeaders() },
				)
				this.notes = this.notes.filter((n) => n.id !== note.id)
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('CnNotesTab: Failed to delete note', err)
			}
		},

		noteCreatedAt,

		/**
		 * The time on an authored row, as the boards write it: "6 okt 15:52",
		 * with the year outside the current one.
		 *
		 * @param {object} note The note.
		 * @return {string} The time, or '' when the note has none.
		 * @spec openspec/specs/notes-tab-authored-rows/spec.md#requirement-the-notes-tab-can-draw-a-note-as-an-authored-row
		 */
		authoredTime(note) {
			const value = noteCreatedAt(note)
			const date = value ? new Date(value) : null
			if (date === null || Number.isNaN(date.getTime())) {
				return ''
			}
			return formatBoardDate(date) + ' ' + formatTimeOfDay(date)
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

.cn-sidebar-tab__action { margin-bottom: 16px; }

.cn-sidebar-tab__composer-toggle { display: flex; justify-content: flex-end; }

.cn-sidebar-tab__action--row { display: flex; gap: 8px; align-items: flex-end; margin-top: 8px; }

.cn-sidebar-tab__composer {
	width: 100%;
}

.cn-sidebar-tab__empty {
	text-align: center;
	padding: 24px 12px;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-sidebar-tab__list { display: flex; flex-direction: column; gap: 2px; margin: 0; padding: 0; list-style: none; }

/* NcListItem keeps its details on one line, so in a narrow sidebar the full date
   squeezed the note text to one letter per line. The date may wrap instead. */
.cn-sidebar-tab__list :deep(.list-item-content__details) {
	max-width: 40%;
	overflow: visible;
}

.cn-sidebar-tab__list :deep(.list-item-details__details) {
	height: auto;
	overflow: visible;
	text-align: end;
	white-space: normal;
}

.cn-notes-tab__thread { list-style: none; }

.cn-notes-tab__thread-list { margin: 0; padding: 0; list-style: none; }

.cn-notes-tab__reply { margin-inline-start: 24px; }

.cn-notes-tab__quote {
	display: block;
	margin-bottom: 2px;
	padding-inline-start: 8px;
	border-inline-start: 2px solid var(--color-border-dark);
	color: var(--color-text-maxcontrast);
	font-size: 0.9em;
}

.cn-sidebar-tab__replying {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin: 0 0 4px;
	color: var(--color-text-maxcontrast);
}

.cn-notes-tab__avatar {
	display: inline-flex;
	flex: none;
	align-items: center;
	justify-content: center;
	width: 32px;
	height: 32px;
	border-radius: 50%;
	background: var(--color-background-dark);
	color: var(--color-main-text);
	font-size: 12px;
	font-weight: 700;
}

.cn-notes-tab__avatar--own {
	background: var(--color-primary-element-light);
	color: var(--color-primary-element-light-text);
}

/* The text wraps as the row's bold first line; the name line is otherwise a single ellipsed line. */
.cn-notes-tab__row--authored :deep(.list-item-content__name) {
	white-space: normal;
	font-size: 15px;
	font-weight: 600;
	color: var(--color-main-text);
}

.cn-notes-tab__row--authored :deep(.list-item__anchor),
.cn-notes-tab__row--authored :deep(.list-item__anchor:hover) {
	text-decoration: none;
}

.cn-notes-tab__meta {
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-notes-tab__locked {
	display: inline-block;
	margin-inline-start: 6px;
	padding: 0 6px;
	border-radius: var(--border-radius-pill);
	background: var(--color-background-dark);
	color: var(--color-text-maxcontrast);
	font-size: 12px;
}

.cn-notes-tab__edited {
	color: var(--color-text-maxcontrast);
	margin-inline-start: 6px;
	font-style: italic;
}

</style>
