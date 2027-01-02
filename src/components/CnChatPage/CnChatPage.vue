<!--
  CnChatPage — Conversation / messaging surface.

  v1: renders an `<iframe>` to `conversationSource` (typically an
  embeddable NC Talk conversation URL). Future iterations may swap the
  iframe for a native thread renderer when `schema` points at an
  OR-backed conversation register.

  Honours `headerComponent`, `actionsComponent`, and the generic slots
  map by exposing `#header`, `#actions`, and a `#conversation` slot
  that can fully replace the iframe (used as the bridge for native
  thread renderers and consumer-built chat UIs).
-->
<template>
	<div class="cn-chat-page" data-testid="cn-chat-page">
		<!-- Header — overridable via #header slot. CnPageHeader renders whenever
		     there is a title: `visuallyHidden` keeps the <h1> in the
		     accessibility tree (and out of the visual layout) when showTitle is
		     false, so <main> is never left with no heading at all
		     (WCAG 2.4.6 / 1.3.1). -->
		<slot
			name="header"
			:title="title"
			:description="description"
			:icon="icon">
			<CnPageHeader
				v-if="title"
				:title="title"
				:description="description"
				:icon="icon"
				:visuallyHidden="!showTitle" />
		</slot>

		<!-- Actions slot -->
		<div v-if="$slots.actions || markAllReadEndpoint" class="cn-chat-page__actions">
			<slot name="actions" />
			<button
				v-if="markAllReadEndpoint && !readOnly"
				type="button"
				class="cn-chat-page__mark-all-read"
				data-testid="cn-chat-page-mark-all-read"
				@click="markAllRead">
				{{ markAllReadLabel }}
			</button>
		</div>

		<!-- Conversation body — overridable via #conversation slot. The
		     scope exposes the resolved URL + post URL so a consumer's
		     custom chat component can wire to the same config without
		     re-reading the manifest. -->
		<slot
			name="conversation"
			:conversationSource="conversationSource"
			:postUrl="postUrl"
			:schema="schema">
			<div v-if="isNative" class="cn-chat-page__native" data-testid="cn-chat-page-native">
				<div v-if="threadsEndpoint" class="cn-chat-page__thread-list">
					<input
						v-if="threadSearch"
						v-model="threadQuery"
						type="search"
						class="cn-chat-page__thread-search"
						:aria-label="searchThreadsLabel"
						:placeholder="searchThreadsLabel"
						data-testid="cn-chat-page-thread-search">
					<p v-if="agentsEndpoint && agentsLoaded && agents.length === 0"
						class="cn-chat-page__no-agents"
						data-testid="cn-chat-page-no-agents">
						{{ noAgentsLabel }}
					</p>
					<select
						v-else-if="agentsEndpoint && agents.length > 0"
						v-model="agent"
						class="cn-chat-page__agent"
						:aria-label="agentLabel"
						data-testid="cn-chat-page-agent">
						<option v-for="row in agents" :key="row.id" :value="String(row.id)">
							{{ row.title }}
						</option>
					</select>
					<form
						v-if="(recordsEndpoint || agentsEndpoint) && !readOnly && !(agentsEndpoint && agents.length === 0)"
						class="cn-chat-page__new-thread"
						data-testid="cn-chat-page-new-thread"
						@submit.prevent="startThread">
						<select
							v-if="recordsEndpoint"
							v-model="newThreadRecord"
							class="cn-chat-page__record"
							:aria-label="recordLabel"
							data-testid="cn-chat-page-record">
							<option value="">
								{{ recordLabel }}
							</option>
							<option v-for="record in records" :key="record.id" :value="String(record.id)">
								{{ record.title }}
							</option>
						</select>
						<button type="submit" :disabled="Boolean(recordsEndpoint) && newThreadRecord === ''" data-testid="cn-chat-page-start-thread">
							{{ newThreadLabel }}
						</button>
					</form>
					<div
						v-if="threadFilters.length > 0"
						class="cn-chat-page__filters"
						role="group"
						:aria-label="filtersLabel">
						<button
							v-for="filter in threadFilters"
							:key="filter.id"
							type="button"
							class="cn-chat-page__filter"
							:class="{ 'cn-chat-page__filter--active': filter.id === activeFilter }"
							:aria-pressed="filter.id === activeFilter ? 'true' : 'false'"
							data-testid="cn-chat-page-filter"
							@click="chooseFilter(filter.id)">
							{{ filter.label }}
						</button>
					</div>
					<ul class="cn-chat-page__threads" :aria-label="threadsLabel">
						<li v-for="row in shownThreads" :key="row.id">
							<button
								type="button"
								class="cn-chat-page__thread"
								:class="{ 'cn-chat-page__thread--active': row.id === activeThread }"
								:aria-pressed="row.id === activeThread ? 'true' : 'false'"
								data-testid="cn-chat-page-thread"
								@click="openThread(row.id)">
								{{ row.title }}
								<span
									v-if="row.unread > 0"
									class="cn-chat-page__unread"
									data-testid="cn-chat-page-unread">{{ row.unread }}</span>
							</button>
						</li>
					</ul>
				</div>
				<div class="cn-chat-page__thread-body">
					<CnConversationThread
						:title="activeThreadTitle"
						:messages="shownMessages"
						:loading="messagesLoading"
						:allowReply="!readOnly && Boolean(postEndpoint)"
						:endpoint="readOnly || stream ? '' : postEndpoint"
						:emptyText="emptyText"
						@send="onSend"
						@messageAction="onMessageAction"
						@sent="loadMessages" />
					<div v-if="answer && (answer.steps.length || answer.citations.length)" class="cn-chat-page__answer-extras" data-testid="cn-chat-page-answer-extras">
						<details v-for="step in answer.steps"
							:key="step.id"
							class="cn-chat-page__step"
							data-testid="cn-chat-page-step">
							<summary>{{ step.name }}</summary>
							<pre v-if="step.input !== null">{{ formatStep(step.input) }}</pre>
							<pre v-if="step.output !== null">{{ formatStep(step.output) }}</pre>
						</details>
						<ul v-if="answer.citations.length" class="cn-chat-page__citations">
							<li v-for="(citation, index) in answer.citations" :key="index">
								<a :href="safeCitationHref(citation.url)" target="_blank" rel="noopener noreferrer">{{ citation.title }}</a>
							</li>
						</ul>
					</div>
				</div>
			</div>
			<iframe
				v-else-if="safeSrc"
				class="cn-chat-page__iframe"
				:src="safeSrc"
				:title="title"
				allow="microphone; camera; display-capture"
				:sandbox="sandbox" />
			<div v-else class="cn-chat-page__placeholder">
				<slot name="empty">
					<NcEmptyContent :name="emptyText">
						<template #icon>
							<MessageOutline :size="64" />
						</template>
					</NcEmptyContent>
				</slot>
			</div>
		</slot>
	</div>
</template>

<script>
import axios from '@nextcloud/axios'
import { translate as t } from '@nextcloud/l10n'
import { NcEmptyContent } from '@nextcloud/vue'
import MessageOutline from 'vue-material-design-icons/MessageOutline.vue'
import { buildHeaders, prefixUrl } from '../../utils/headers.js'
import { safeHref } from '../../utils/safeHref.js'
import { CnConversationThread } from '../CnConversationThread/index.js'
import { CnPageHeader } from '../CnPageHeader/index.js'
import { applyStreamEvent, chatMessagesOf, chatThreadsOf, createSseParser, fillThreadToken } from './chatEndpoint.js'

/**
 * CnChatPage — Conversation / chat page.
 *
 * v1 implementation: embeds the conversation via an `<iframe>` to
 * `conversationSource` (typically an NC Talk embeddable URL). The
 * `<iframe>` runs sandboxed by default; consumers can opt-in to
 * additional permissions via the `sandbox` prop.
 *
 * The `#conversation` slot fully replaces the iframe — this is the
 * extension point for v2 (native thread renderer) and for consumer
 * apps that already have a chat component they want to drop in. The
 * scope exposes `{ conversationSource, postUrl, schema }` so the
 * replacement component does not need to re-read the manifest.
 *
 * NOTE: `conversationSource` and `postUrl` are intentionally
 * mutually-permissive at the component level — either can be set
 * alone, both can be set, or only `postUrl` (in which case the
 * empty-state renders and the consumer is expected to fill the
 * `#conversation` slot).
 *
 * Slots:
 *  - `#header` — Replaces the CnPageHeader.
 *  - `#actions` — Right-aligned actions area.
 *  - `#conversation` — Replaces the iframe entirely. Scope:
 *    `{ conversationSource, postUrl, schema }`.
 *  - `#empty` — Replaces the empty-state when no source is set.
 *
 * Events: none in v1. Native thread mode (v2) will emit `@send`,
 * `@receive`, and `@typing`.
 */
export default {
	name: 'CnChatPage',

	components: {
		NcEmptyContent,
		MessageOutline,
		CnPageHeader,
		CnConversationThread,
	},

	props: {
		/** Page title. */
		title: {
			type: String,
			default: () => t('nextcloud-vue', 'Conversation'),
		},

		/** Description shown under the title when `showTitle` is set. */
		description: {
			type: String,
			default: '',
		},

		/**
		 * Whether to render the inline page header VISIBLY. When false the
		 * `<h1>` is still rendered visually-hidden, so the `<main>` landmark
		 * always has an accessible heading (WCAG 2.4.6 / 1.3.1).
		 */
		showTitle: {
			type: Boolean,
			default: false,
		},

		/** MDI icon name for the header. */
		icon: {
			type: String,
			default: '',
		},

		/**
		 * URL of the embedded conversation (NC Talk iframe URL by default).
		 * Validated by `safeHref` — `javascript:`, `data:`, `vbscript:`, and
		 * protocol-relative (`//`) URLs are blocked; the iframe will not render
		 * when an unsafe value is passed. Required for v1 unless the consumer
		 * supplies a `#conversation` slot.
		 */
		conversationSource: {
			type: String,
			default: '',
			validator(value) {
				if (!value) {
					return true
				}
				// Block dangerous schemes before Vue even renders.
				// safeHref returns '#' for javascript:/data:/vbscript:// etc.
				return safeHref(value) !== '#'
			},
		},

		/**
		 * Custom thread-API endpoint. Used by consumers building their
		 * own chat UI via the `#conversation` slot. The value is passed
		 * through unchanged in the slot scope.
		 */
		postUrl: {
			type: String,
			default: '',
		},

		/**
		 * OpenRegister schema slug for an OR-backed conversation.
		 * Reserved for v2 native thread rendering.
		 */
		schema: {
			type: String,
			default: '',
		},

		/**
		 * `sandbox` attribute on the iframe. Defaults to a minimal
		 * permissive set: scripts + same-origin (so NC Talk can call
		 * back into its own origin) + forms. Override at the manifest
		 * level when an embed needs more (or fewer) capabilities.
		 */
		sandbox: {
			type: String,
			default: 'allow-scripts allow-same-origin allow-forms allow-popups',
		},

		/**
		 * App endpoint that lists the threads (`[{ id, title }]`, bare or under
		 * `results`). With `messagesEndpoint` it draws a thread list beside the
		 * conversation instead of the iframe.
		 */
		threadsEndpoint: {
			type: String,
			default: '',
		},

		/**
		 * App endpoint for one thread's messages; `{thread}` takes the open
		 * thread's id. Read with GET (`[{ id, role|side, author, content|text,
		 * time }]`, bare or under `results`) and POSTed to with a new message.
		 * Setting it switches the page from the iframe to the native thread.
		 */
		messagesEndpoint: {
			type: String,
			default: '',
		},

		/**
		 * Thread to open first, for a share route that shows one transcript.
		 */
		thread: {
			type: [String, Number],
			default: '',
		},

		/**
		 * Stream the answer: a new message is POSTed with `Accept:
		 * text/event-stream` and the reply's `token`, `tool_call`,
		 * `tool_result` and `citation` events build the answer as they arrive,
		 * each tool call shown as a collapsible step.
		 */
		stream: {
			type: Boolean,
			default: false,
		},

		/**
		 * Endpoint a rating is POSTed to as `{ message, rating }` (`up` or
		 * `down`); `{thread}` takes the open thread. Adds Helpful and Not
		 * helpful to every answer.
		 */
		feedbackEndpoint: {
			type: String,
			default: '',
		},

		/**
		 * Draws a search box above the thread list that narrows it by title.
		 */
		threadSearch: {
			type: Boolean,
			default: false,
		},

		/**
		 * Filters above the thread list, each `{ id, label }`. Choosing one
		 * reads `threadsEndpoint` again with `?filter=<id>`; choosing it again
		 * clears it.
		 *
		 * @type {Array<{id: string, label: string}>}
		 */
		threadFilters: {
			type: Array,
			default: () => [],
		},

		/**
		 * App endpoint the "Mark all as read" header action POSTs to; the thread
		 * list is read again afterwards. Empty draws no action.
		 */
		markAllReadEndpoint: {
			type: String,
			default: '',
		},

		/**
		 * App endpoint that lists the records a new thread may be linked to
		 * (`[{ id, title }]`, bare or under `results`). With `threadsEndpoint` it
		 * draws a record chooser above the thread list; starting a thread POSTs
		 * `{ record }` to `threadsEndpoint` and opens the thread it returns.
		 */
		recordsEndpoint: {
			type: String,
			default: '',
		},

		/**
		 * App endpoint that lists the agents a new thread may talk to
		 * (`[{ id, title }]`, bare or under `results`). With `threadsEndpoint`
		 * it draws an agent selector, and starting a thread sends the chosen
		 * `agent`; when the list is empty the page says no agent is available
		 * and offers no new thread.
		 */
		agentsEndpoint: {
			type: String,
			default: '',
		},

		/**
		 * Show the transcript without a composer, as on a shared read-only link.
		 */
		readOnly: {
			type: Boolean,
			default: false,
		},

		/** Empty-state text shown when no conversation source is set. */
		emptyText: {
			type: String,
			default: () => t('nextcloud-vue', 'No conversation selected'),
		},
	},

	data() {
		return {
			threads: [],
			activeThread: this.thread === '' ? null : this.thread,
			messages: [],
			messagesLoading: false,
			answer: null,
			rated: {},
			threadQuery: '',
			activeFilter: '',
			records: [],
			newThreadRecord: '',
			agents: [],
			agentsLoaded: false,
			agent: '',
		}
	},

	computed: {
		/**
		 * Whether the page draws its own thread from `messagesEndpoint`.
		 *
		 * @return {boolean}
		 */
		isNative() {
			return Boolean(this.messagesEndpoint)
		},

		/**
		 * The open thread's messages endpoint, or '' while a `{thread}` token has no thread.
		 *
		 * @return {string}
		 */
		postEndpoint() {
			return fillThreadToken(this.messagesEndpoint, this.activeThread)
		},

		/**
		 * The open thread's title, else the page title.
		 *
		 * @return {string}
		 */
		activeThreadTitle() {
			const open = this.threads.find((thread) => thread.id === this.activeThread)
			return open ? open.title : this.title
		},

		/**
		 * The messages with the rating buttons on every answer when
		 * `feedbackEndpoint` is set, and a thank-you once one is rated.
		 *
		 * @return {Array<object>}
		 */
		shownMessages() {
			if (!this.feedbackEndpoint || this.readOnly) {
				return this.messages
			}
			return this.messages.map((message) => {
				if (message.side !== 'them') {
					return message
				}
				if (this.rated[message.id]) {
					return { ...message, note: t('nextcloud-vue', 'Thank you for your feedback') }
				}
				return {
					...message,
					actions: [
						{ id: 'rate-up', label: t('nextcloud-vue', 'Helpful') },
						{ id: 'rate-down', label: t('nextcloud-vue', 'Not helpful') },
					],
				}
			})
		},

		/**
		 * The threads whose title holds the search, ignoring case.
		 *
		 * @return {Array<{id: (string|number), title: string}>}
		 */
		shownThreads() {
			const query = this.threadQuery.trim().toLowerCase()
			return query === '' ? this.threads : this.threads.filter((row) => row.title.toLowerCase().includes(query))
		},

		/** @return {string} The label of the thread filter group. */
		filtersLabel() {
			return t('nextcloud-vue', 'Filter threads')
		},

		/** @return {string} The label of the header action that marks every thread read. */
		markAllReadLabel() {
			return t('nextcloud-vue', 'Mark all as read')
		},

		/** @return {string} The thread search's label. */
		searchThreadsLabel() {
			return t('nextcloud-vue', 'Search threads')
		},

		/** @return {string} The record chooser's label. */
		recordLabel() {
			return t('nextcloud-vue', 'Link to a record')
		},

		/** @return {string} The agent selector's label. */
		agentLabel() {
			return t('nextcloud-vue', 'Agent')
		},

		/** @return {string} The empty state when no agent is available. */
		noAgentsLabel() {
			return t('nextcloud-vue', 'No agent is available yet')
		},

		/** @return {string} The button that starts a thread. */
		newThreadLabel() {
			return t('nextcloud-vue', 'New thread')
		},

		/** @return {string} The thread list's accessible name. */
		threadsLabel() {
			return t('nextcloud-vue', 'Threads')
		},

		/**
		 * Sanitised `conversationSource` safe for use in an iframe `:src`.
		 * Returns the validated URL, or `null` when the input is empty or
		 * contains a dangerous scheme (suppresses the iframe render).
		 *
		 * `safeHref` rejects `javascript:`, `data:`, `vbscript:`, and
		 * protocol-relative (`//host`) URLs (C2 defence) and allows only
		 * same-origin root-relative paths and absolute http(s)/mailto URLs.
		 *
		 * @return {string|null}
		 */
		safeSrc() {
			if (!this.conversationSource) {
				return null
			}
			const validated = safeHref(this.conversationSource)
			return validated === '#' ? null : validated
		},
	},

	watch: {
		thread(value) {
			this.openThread(value === '' ? null : value)
		},

		messagesEndpoint() {
			this.loadMessages()
		},
	},

	mounted() {
		if (this.isNative) {
			this.loadThreads()
			this.loadMessages()
			this.loadRecords()
			this.loadAgents()
		}
	},

	beforeUnmount() {
		// A page that is left stops reading a streamed answer.
		this.streamAbort?.abort()
	},

	methods: {
		/**
		 * Read the thread list from `threadsEndpoint`, and open the first
		 * thread when none is open yet.
		 *
		 * @return {Promise<void>}
		 */
		async loadThreads() {
			if (!this.threadsEndpoint) {
				return
			}
			try {
				const response = this.activeFilter === ''
					? await axios.get(prefixUrl(this.threadsEndpoint))
					: await axios.get(prefixUrl(this.threadsEndpoint), { params: { filter: this.activeFilter } })
				this.threads = chatThreadsOf(response?.data)
			} catch (error) {
				this.threads = []
				// eslint-disable-next-line no-console
				console.error('[CnChatPage] could not read the threads', error)
				return
			}
			if (this.activeThread === null && this.threads.length > 0) {
				this.openThread(this.threads[0].id)
			}
		},

		/**
		 * Narrow the thread list to a filter, or clear it when it is already chosen.
		 *
		 * @param {string} id The filter's id.
		 * @return {Promise<void>}
		 */
		async chooseFilter(id) {
			this.activeFilter = this.activeFilter === id ? '' : id
			await this.loadThreads()
		},

		/**
		 * POST to `markAllReadEndpoint`, then read the thread list again.
		 *
		 * @return {Promise<void>}
		 */
		async markAllRead() {
			try {
				await axios.post(prefixUrl(this.markAllReadEndpoint), {})
			} catch (error) {
				// eslint-disable-next-line no-console
				console.error('[CnChatPage] could not mark the threads as read', error)
				return
			}
			await this.loadThreads()
		},

		/**
		 * Read the records a new thread may be linked to from `recordsEndpoint`.
		 *
		 * @return {Promise<void>}
		 */
		async loadRecords() {
			if (!this.recordsEndpoint || !this.threadsEndpoint || this.readOnly) {
				return
			}
			try {
				const response = await axios.get(prefixUrl(this.recordsEndpoint))
				this.records = chatThreadsOf(response?.data)
			} catch (error) {
				this.records = []
				// eslint-disable-next-line no-console
				console.error('[CnChatPage] could not read the records', error)
			}
		},

		/**
		 * Read the agents a new thread may talk to from `agentsEndpoint`, and
		 * choose the first.
		 *
		 * @return {Promise<void>}
		 */
		async loadAgents() {
			if (!this.agentsEndpoint || !this.threadsEndpoint || this.readOnly) {
				return
			}
			try {
				const response = await axios.get(prefixUrl(this.agentsEndpoint))
				this.agents = chatThreadsOf(response?.data)
			} catch (error) {
				this.agents = []
				// eslint-disable-next-line no-console
				console.error('[CnChatPage] could not read the agents', error)
			}
			this.agent = this.agents.length > 0 ? String(this.agents[0].id) : ''
			this.agentsLoaded = true
		},

		/**
		 * Start a thread linked to the chosen record and agent, then list the threads
		 * again and open the new one.
		 *
		 * @return {Promise<void>}
		 */
		async startThread() {
			if ((this.recordsEndpoint && this.newThreadRecord === '') || !this.threadsEndpoint) {
				return
			}
			const body = {}
			if (this.recordsEndpoint) {
				body.record = this.newThreadRecord
			}
			if (this.agentsEndpoint) {
				body.agent = this.agent
			}
			try {
				const response = await axios.post(prefixUrl(this.threadsEndpoint), body)
				const id = response?.data?.id ?? null
				this.newThreadRecord = ''
				await this.loadThreads()
				if (id !== null) {
					await this.openThread(id)
				}
			} catch (error) {
				// eslint-disable-next-line no-console
				console.error('[CnChatPage] the thread was not started', error)
			}
		},

		/**
		 * Open a thread and read its messages.
		 *
		 * @param {string|number|null} id The thread id.
		 * @return {Promise<void>}
		 */
		async openThread(id) {
			if (id !== this.activeThread) {
				// The steps and citations of the earlier thread's answer belong to that thread only.
				this.answer = null
			}
			this.activeThread = id
			await this.loadMessages()
		},

		/**
		 * Send a message with a streamed answer, when `stream` is set; without
		 * it CnConversationThread posts the message itself.
		 *
		 * @param {string} text The message.
		 * @return {Promise<void>}
		 */
		async onSend(text) {
			if (!this.stream || this.readOnly || !this.postEndpoint) {
				return
			}
			const url = this.postEndpoint
			this.messages = [...this.messages, { id: `local-${this.messages.length}`, side: 'us', author: '', time: '', text }]
			this.answer = { id: `answer-${this.messages.length}`, side: 'them', author: '', time: '', text: '', steps: [], citations: [] }
			// Read back through `this` so the stream changes the reactive copy (Vue 3 proxies, Vue 2 observes in place).
			const answer = this.answer
			this.messages = [...this.messages, answer]
			this.streamAbort?.abort()
			const abort = typeof AbortController === 'function' ? new AbortController() : null
			this.streamAbort = abort
			try {
				const response = await fetch(prefixUrl(url), {
					method: 'POST',
					signal: abort ? abort.signal : undefined,
					headers: { ...buildHeaders(), Accept: 'text/event-stream' },
					body: JSON.stringify({ message: text }),
				})
				if (!response.ok || !response.body) {
					throw new Error(`the stream answered ${response.status}`)
				}
				const parser = createSseParser((streamed) => applyStreamEvent(answer, streamed))
				const reader = response.body.getReader()
				const decoder = new TextDecoder()
				for (;;) {
					const { done, value } = await reader.read()
					if (done) {
						break
					}
					parser.push(decoder.decode(value, { stream: true }))
				}
				parser.end()
			} catch (error) {
				// eslint-disable-next-line no-console
				console.error('[CnChatPage] the streamed answer failed', error)
			}
		},

		/**
		 * Post a rating for an answer.
		 *
		 * @param {{action: string, message: (string|number)}} payload The action and the message's id.
		 * @return {Promise<void>}
		 */
		async onMessageAction({ action, message }) {
			if (action !== 'rate-up' && action !== 'rate-down') {
				return
			}
			const url = fillThreadToken(this.feedbackEndpoint, this.activeThread)
			if (!url) {
				return
			}
			try {
				await axios.post(prefixUrl(url), { message, rating: action === 'rate-up' ? 'up' : 'down' })
				this.rated = { ...this.rated, [message]: true }
			} catch (error) {
				// eslint-disable-next-line no-console
				console.error('[CnChatPage] the rating was not saved', error)
			}
		},

		/**
		 * A citation's url for `:href`, '#' unless its scheme is safe.
		 *
		 * @param {string} url The citation's url.
		 * @return {string}
		 */
		safeCitationHref(url) {
			return safeHref(url)
		},

		/**
		 * A tool step's input or output as readable text.
		 *
		 * @param {unknown} value The value.
		 * @return {string}
		 */
		formatStep(value) {
			return typeof value === 'string' ? value : JSON.stringify(value, null, 2)
		},

		/**
		 * Read the open thread's messages; nothing while `{thread}` has no thread.
		 *
		 * @return {Promise<void>}
		 */
		async loadMessages() {
			const url = this.postEndpoint
			if (!url) {
				this.messages = []
				return
			}
			this.messagesLoading = true
			try {
				const response = await axios.get(prefixUrl(url))
				if (url === this.postEndpoint) {
					this.messages = chatMessagesOf(response?.data)
				}
			} catch (error) {
				this.messages = []
				// eslint-disable-next-line no-console
				console.error('[CnChatPage] could not read the messages', error)
			} finally {
				this.messagesLoading = false
			}
		},
	},
}
</script>

<style scoped>
.cn-chat-page {
	display: flex;
	flex-direction: column;
	gap: 16px;
	height: 100%;
	min-height: 480px;
}

.cn-chat-page__actions {
	display: flex;
	justify-content: flex-end;
	gap: 8px;
}

.cn-chat-page__iframe {
	flex: 1 1 auto;
	width: 100%;
	min-height: 480px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large);
	background: var(--color-main-background);
}

.cn-chat-page__native {
	flex: 1 1 auto;
	display: flex;
	gap: 16px;
	min-height: 480px;
}

.cn-chat-page__thread-list {
	flex: 0 0 240px;
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.cn-chat-page__thread-search {
	width: 100%;
}

.cn-chat-page__threads {
	flex: 1 1 auto;
	margin: 0;
	padding: 0;
	list-style: none;
	overflow-y: auto;
}

.cn-chat-page__thread {
	width: 100%;
	padding: 8px 12px;
	border: none;
	border-radius: var(--border-radius-large);
	background: transparent;
	text-align: start;
	cursor: pointer;
}

.cn-chat-page__thread--active {
	background: var(--color-primary-element-light);
}

.cn-chat-page__filters {
	display: flex;
	flex-wrap: wrap;
	gap: 4px;
	margin-bottom: 8px;
}

.cn-chat-page__filter--active {
	background: var(--color-primary-element);
	color: var(--color-primary-element-text);
}

.cn-chat-page__unread {
	margin-inline-start: 6px;
	padding: 0 6px;
	border-radius: var(--border-radius-pill);
	background: var(--color-primary-element);
	color: var(--color-primary-element-text);
	font-size: 12px;
}

.cn-chat-page__thread-body {
	flex: 1 1 auto;
	min-width: 0;
}

.cn-chat-page__answer-extras {
	margin-top: 8px;
}

.cn-chat-page__step pre {
	white-space: pre-wrap;
	overflow-wrap: anywhere;
}

.cn-chat-page__placeholder {
	flex: 1 1 auto;
	display: flex;
	align-items: center;
	justify-content: center;
	min-height: 240px;
}
</style>
