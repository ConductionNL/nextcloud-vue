/**
 * SPDX-FileCopyrightText: 2024 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * useAiChatStream — Conversation transport composable for the AI Chat Companion.
 *
 * Owns the full SSE lifecycle:
 * - Attempts POST /index.php/apps/{chatAppId}/api/chat/stream via
 *   @microsoft/fetch-event-source (handles POST body, abort signals, reconnect,
 *   and SSE frame parsing).
 * - Handles the six-event envelope: token, tool_call, tool_result, heartbeat,
 *   final, error.
 * - Falls back to POST /index.php/apps/{chatAppId}/api/chat/send via axios
 *   when the streaming endpoint returns 404/501 or fails mid-handshake,
 *   synthesising a single "final" event so rendering code does not branch.
 * - Sends the active cnAiContext snapshot in every outgoing request body.
 * - Tracks `state.conversationUuid`, the server-side Conversation the active
 *   session is writing to (set from the `final` event's `conversationUuid` /
 *   the fallback response's `conversation` field, both already on the wire).
 *   Every send() echoes it back under both key spellings the two backend
 *   controllers read (`conversation` / `conversationUuid`) so a multi-turn
 *   session stays one Conversation row server-side instead of implicitly
 *   starting a new one on every turn — previously neither key was ever sent.
 *
 * The backend app id (`chatAppId`) is a single configuration point — see
 * ./aiChatConfig.js. It defaults to `hermiq` (per hydra ADR-034 "Amendment
 * 2026-07-05"); pass `{ chatAppId }` to target another backend (e.g.
 * `openregister` during its compat window) without touching this file.
 */

import { fetchEventSource } from '@microsoft/fetch-event-source'
import axios from '@nextcloud/axios'
import { reactive } from 'vue'
import {
	chatSendUrl,
	chatStreamUrl,
	conversationMessagesUrl,
	DEFAULT_CHAT_APP_ID,
	sessionsUrl,
} from './aiChatConfig.js'
import { useAiContext } from './useAiContext.js'

/**
 * Window event fired when the agent starts a tool call.
 *
 * `detail`: `{ toolId, arguments, conversationUuid }`.
 *
 * @type {string}
 */
export const AI_TOOL_CALL_EVENT = 'cn-ai:tool-call'

/**
 * Window event fired when a tool call answers.
 *
 * `detail`: `{ toolId, arguments, result, isError, conversationUuid }`.
 *
 * The companion is often mounted on a page some other script owns (an office
 * editor, the Files list). A tool whose answer has to be applied ON that page
 * (an edit the open editor must make) is handled by a script of the app that
 * owns the tool, listening for this event; the companion stays generic and
 * never knows what any tool means.
 *
 * @type {string}
 */
export const AI_TOOL_RESULT_EVENT = 'cn-ai:tool-result'

/**
 * Tell the page about a tool step, as a window event.
 *
 * A listener that throws must not break the chat, so the dispatch is guarded.
 *
 * @param {string} name {@link AI_TOOL_CALL_EVENT} or {@link AI_TOOL_RESULT_EVENT}.
 * @param {object} detail The event detail.
 * @return {void}
 */
export function announceToolEvent(name, detail) {
	if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function' || typeof CustomEvent !== 'function') {
		return
	}
	try {
		window.dispatchEvent(new CustomEvent(name, { detail }))
	} catch {
		// A listener's failure is the listener's; the conversation goes on.
	}
}

/**
 * Factory that creates and returns a reactive AI chat stream state object.
 *
 * This follows the Vue 2 "factory composable" pattern — it returns a plain
 * reactive object (via Vue.observable) rather than Vue 3 refs. One instance
 * should be created per CnAiCompanion mount.
 *
 * @param {object} [contextInstance] Vue component instance to read cnAiContext from.
 *   Pass the CnAiCompanion component instance so the outgoing request includes
 *   the current page context.
 * @param {object} [options] Transport options.
 * @param {string} [options.chatAppId] Backend app id the chat/conversation URLs
 *   resolve against. Defaults to {@link DEFAULT_CHAT_APP_ID} (`openregister`).
 * @returns {object} Reactive state + methods
 */
export function useAiChatStream(contextInstance, options = {}) {
	/** Backend app id for every URL this composable builds (see aiChatConfig.js) */
	const chatAppId = options.chatAppId || DEFAULT_CHAT_APP_ID
	const STREAM_URL = chatStreamUrl(chatAppId)
	const SEND_URL = chatSendUrl(chatAppId)
	/** Stable reactive state object */
	const state = reactive({
		/** Whether an SSE or fallback request is in-flight */
		isStreaming: false,
		/** Partial assistant text built from token events */
		currentText: '',
		/** Tool call entries: { toolId, arguments, result?, isError? } */
		toolCalls: [],
		/**
		 * Approvals the agent is waiting on, so they can be decided HERE.
		 *
		 * Deliberately generic: each entry carries its own `kind` and its own
		 * `resolveUrl`, so a new approval type (fetching a URL, editing a file
		 * that is not open) is rendered and resolved by this same code with no
		 * change — the server says where the decision is posted.
		 *
		 * Shape: { id, kind, title, app, reach, reason, agentId, resolveUrl }
		 */
		pendingApprovals: [],
		/** Error state: { code, message } | null */
		error: null,
		/** Full conversation message history for the current session */
		messages: [],
		/** Whether the next send() should signal OR to start a new Conversation row */
		_newThread: false,
		/**
		 * UUID of the conversation currently being written to, or null before the
		 * first turn. Populated from the `final` SSE event's `conversationUuid`
		 * field / the non-streaming fallback's `conversation` field (both already
		 * on the wire — see finalise()) and echoed back on every subsequent send()
		 * so the whole session stays one Conversation server-side instead of a new
		 * one per turn. Reset by startNewThread(), set directly by loadConversation().
		 */
		conversationUuid: null,
	})

	/** AbortController for the active fetchEventSource call */
	let abortController = null
	/** Resolve/reject for the Promise returned by send() */
	let _resolve = null
	let _reject = null

	/**
	 * Get the current cnAiContext snapshot for inclusion in request bodies.
	 *
	 * @returns {object}
	 */
	function getContextSnapshot() {
		// An EXPLICIT context wins over the injected one.
		//
		// The injected path assumes a CnAppRoot ancestor provides the context.
		// A companion mounted standalone on a page that is not ours has no such
		// ancestor, so it falls back to `defaultContext` — whose `appId` is the
		// literal string 'unknown'. The agent then receives "app context:
		// unknown" and, correctly, refuses to act: measured, it answered a
		// document edit request with "I don't have a clear app context" while
		// the user was looking straight at the document.
		//
		// The host that mounted the companion is the one thing that DOES know
		// what page it is on, so it may state it.
		const ctx = options.context || useAiContext(contextInstance)

		return {
			appId: ctx.appId,
			pageKind: ctx.pageKind,
			objectUuid: ctx.objectUuid,
			registerSlug: ctx.registerSlug,
			schemaSlug: ctx.schemaSlug,
			fileId: ctx.fileId,
			route: ctx.route,
		}
	}

	/**
	 * Handle an individual SSE message frame.
	 *
	 * @param {object} msg - { event, data } from fetchEventSource
	 */
	function handleSseMessage(msg) {
		const { event, data } = msg
		let parsed
		try {
			parsed = JSON.parse(data)
		} catch {
			return
		}

		switch (event) {
			case 'token':
				state.currentText += (parsed.delta || '')
				break

			case 'tool_call':
				state.toolCalls.push({
					toolId: parsed.toolId,
					arguments: parsed.arguments,
					result: undefined,
					isError: false,
				})
				announceToolEvent(AI_TOOL_CALL_EVENT, {
					toolId: parsed.toolId,
					arguments: parsed.arguments,
					conversationUuid: state.conversationUuid,
				})
				break

			case 'tool_result': {
				const entry = state.toolCalls.find((tc) => tc.toolId === parsed.toolId && tc.result === undefined)
					|| state.toolCalls.find((tc) => tc.toolId === parsed.toolId)
				if (entry) {
					entry.result = parsed.result
					entry.isError = Boolean(parsed.isError)
				}
				announceToolEvent(AI_TOOL_RESULT_EVENT, {
					toolId: parsed.toolId,
					arguments: entry ? entry.arguments : undefined,
					result: parsed.result,
					isError: Boolean(parsed.isError),
					conversationUuid: state.conversationUuid,
				})
				break
			}

			case 'heartbeat':
			// Liveness signal only — no UI update
				break

			case 'final':
			// Commit the streamed text as a finalised assistant message.
			// If no `token` events arrived (non-streaming-provider fallback path —
			// the contract allows the server to emit only the terminal `final`
			// event with `fullText` for providers that don't stream), seed
			// `currentText` from the payload so the assistant bubble renders.
				if (state.currentText === '' && typeof parsed.fullText === 'string') {
					state.currentText = parsed.fullText
				}
				if (Array.isArray(parsed.pendingApprovals)) {
					state.pendingApprovals = parsed.pendingApprovals
				}
				finalise(parsed.messageId, parsed.conversationUuid, parsed)
				break

			case 'error':
				fail(parsed.code || 'unknown', parsed.message || 'Unknown error')
				break

			default:
				break
		}
	}

	/**
	 * Push the completed assistant message into state.messages and resolve send().
	 *
	 * @param {string|undefined} messageId - Server-supplied id from the final event;
	 *   when empty/missing we synthesise a stable client-side id so Vue's :key
	 *   stays unique within the conversation.
	 * @param {string|undefined} [conversationUuid] - The conversation this turn was
	 *   written to (SSE `final.conversationUuid` / fallback `.conversation`). Stored
	 *   on state so the *next* send() continues the same server-side Conversation
	 *   instead of implicitly starting a new one every turn.
	 * @param {object} [extras] - The `final` frame (or JSON reply); its
	 *   `attachments` and `attachmentNotices` arrays are kept on the message.
	 */
	function finalise(messageId, conversationUuid, extras) {
		const assistantMessage = {
			id: (typeof messageId === 'string' && messageId !== '')
				? messageId
				: `client-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
			role: 'assistant',
			content: state.currentText,
			toolCalls: state.toolCalls.slice(),
		}
		if (Array.isArray(extras?.attachments)) {
			assistantMessage.attachments = extras.attachments
		}
		if (Array.isArray(extras?.attachmentNotices)) {
			assistantMessage.attachmentNotices = extras.attachmentNotices
		}
		// The sources the answer cites, in citation order: marker [n] is sources[n-1].
		if (Array.isArray(extras?.sources) && extras.sources.length > 0) {
			assistantMessage.sources = extras.sources
		}
		state.messages.push(assistantMessage)
		if (typeof conversationUuid === 'string' && conversationUuid !== '') {
			state.conversationUuid = conversationUuid
		}
		state.currentText = ''
		state.toolCalls = []
		state.isStreaming = false
		if (_resolve) {
			_resolve()
			_resolve = null
			_reject = null
		}
	}

	/**
	 * Handle an error event or transport failure.
	 *
	 * @param {string} code - Machine-readable error code (e.g. 'rate_limited', 'connection_error')
	 * @param {string} message - Human-readable error message for the UI
	 */
	function fail(code, message) {
		state.isStreaming = false
		state.currentText = ''
		state.toolCalls = []
		state.error = { code, message }
		if (_reject) {
			const err = new Error(message)
			err.code = code
			_reject(err)
			_resolve = null
			_reject = null
		}
	}

	/**
	 * Non-streaming fallback: POST to /api/chat/send via axios, then synthesise
	 * a single "final" event from the JSON response.
	 *
	 * @param {string} content - The user's message text
	 * @param {object} body - Request body already built by send() (message, context, newThread)
	 */
	async function sendFallback(content, body) {
		try {
			const response = await axios.post(SEND_URL, body)
			const data = response.data
			// Treat the response as a final event — populate currentText from the reply
			const replyContent = data?.content || data?.message || data?.reply || ''
			state.currentText = replyContent
			// Same two fields the SSE `final` event carries, so the fallback path
			// shows tool steps and approvals exactly as the streaming one does.
			if (Array.isArray(data?.toolCalls)) {
				state.toolCalls = data.toolCalls
				// The fallback has no stream, so the page hears every answered
				// tool step at once, in order, as the stream would have told it.
				for (const step of data.toolCalls) {
					if (step && step.result !== undefined) {
						announceToolEvent(AI_TOOL_RESULT_EVENT, {
							toolId: step.toolId,
							arguments: step.arguments,
							result: step.result,
							isError: Boolean(step.isError),
							conversationUuid: data?.conversation || data?.conversationUuid || state.conversationUuid,
						})
					}
				}
			}
			if (Array.isArray(data?.pendingApprovals)) {
				state.pendingApprovals = data.pendingApprovals
			}
			// ChatController::sendMessage() echoes the conversation uuid back as
			// `conversation` (ChatStreamController's SSE `final` event uses
			// `conversationUuid` instead — see finalise() caller in handleSseMessage).
			finalise(undefined, data?.conversation || data?.conversationUuid, data)
		} catch (err) {
			const code = err.response?.status?.toString() || 'network_error'
			const message = err.message || 'Fallback request failed'
			fail(code, message)
		}
	}

	/**
	 * Send a user message. Attempts the SSE stream first; falls back to the
	 * non-streaming endpoint on 404/501 or connection failure.
	 *
	 * @param {string} content - The user's message text
	 * @param {object} [options] - Send options
	 * @param {boolean} [options.newThread] - Force a new Conversation row on the server
	 * @param {string} [options.agentUuid] - Agent to start a *new* conversation with
	 *   (agent-picker selection). Ignored server-side once a conversation uuid is
	 *   resolved — safe to pass on every call.
	 * @param {Array<{path: string, name: string, fileId?: number}>} [options.attachments] - Files
	 *   already uploaded via the attachments endpoint (see aiChatConfig.js
	 *   `attachmentsUrl()`), to be read by the backend from `body.attachments`.
	 *   Omitted from the request body entirely when empty so existing backends
	 *   that don't yet read the key see no change to the payload shape.
	 * @param {{type: string, fileId: number}|null} [options.scope] - What the turn is
	 *   about: one document (`type: 'file'`) or one folder (`type: 'folder'`). Sent
	 *   as `body.scope` only when given, so an unscoped turn keeps its shape.
	 * @returns {Promise<void>} Resolves on "final", rejects on "error" or abort
	 */
	function send(content, options = {}) {
		if (state.isStreaming) {
			return Promise.reject(new Error('A stream is already in progress'))
		}

		// Push the user message into the local history immediately
		const userMessage = { role: 'user', content }
		if (Array.isArray(options.attachments) && options.attachments.length > 0) {
			userMessage.attachments = options.attachments
		}
		state.messages.push(userMessage)
		state.isStreaming = true
		state.error = null
		state.currentText = ''
		state.toolCalls = []

		const newThread = options.newThread || state._newThread
		state._newThread = false

		// The conversation this send() continues — '' (never sent) forces both
		// controllers to create a fresh Conversation row. Cleared on a new thread
		// so the *next* turn starts a new server-side conversation instead of
		// reusing the one that just ended.
		const activeConversationUuid = newThread ? '' : (state.conversationUuid || '')
		if (newThread) {
			state.conversationUuid = null
		}

		// OR's ChatStreamController reads `$body['message']` (matches the existing
		// non-streaming `/api/chat/send` request shape). We keep `content` as a
		// fallback alias for clients that already used the old field name — the
		// controller ignores unknown keys. Conversation continuity is likewise
		// duplicated under both key spellings the two backend endpoints read
		// (ChatController::extractMessageRequestParams() reads `conversation`,
		// ChatStreamController::stream() reads `conversationUuid`); `agentUuid` is
		// the same key on both and only consulted when no conversation is resolved.
		const body = {
			message: content,
			content,
			context: getContextSnapshot(),
			newThread,
			conversation: activeConversationUuid,
			conversationUuid: activeConversationUuid,
			agentUuid: options.agentUuid || '',
		}
		// Only add the key when there's something to send — keeps the payload
		// shape unchanged (and any backend not yet reading `attachments`
		// unaffected) for the common no-attachment turn.
		if (Array.isArray(options.attachments) && options.attachments.length > 0) {
			body.attachments = options.attachments
		}
		if (options.scope && typeof options.scope === 'object' && options.scope.fileId) {
			body.scope = { type: options.scope.type, fileId: options.scope.fileId }
		}

		abortController = new AbortController()

		return new Promise((resolve, reject) => {
			_resolve = resolve
			_reject = reject

			fetchEventSource(STREAM_URL, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					'X-Requested-With': 'XMLHttpRequest',
					// Nextcloud's CSRF middleware accepts either the
					// requesttoken header or X-Requested-With. We send
					// both so the SSE POST works whether or not the
					// app's controller opts out of CSRF (the orchestrator
					// keeps CSRF on; see ChatStreamController docblock).
					requesttoken: typeof OC !== 'undefined' ? OC.requestToken : '',
				},
				body: JSON.stringify(body),
				signal: abortController.signal,

				async onopen(response) {
					if (response.ok) {
						// Happy path — SSE stream opened
						return
					}
					// Treat 404/501 as "streaming not available" — fall back
					if (response.status === 404 || response.status === 501) {
						// Throw a custom error that onmessage/onerror won't catch
						throw Object.assign(new Error('streaming_unavailable'), {
							isFallback: true,
							status: response.status,
						})
					}
					// Other HTTP errors — propagate
					throw new Error(`SSE open failed: ${response.status}`)
				},

				onmessage(msg) {
					handleSseMessage(msg)
				},

				onerror(err) {
					if (err && err.isFallback) {
						// Signal to the catch block that we need the fallback
						throw err
					}
					// fetchEventSource calls onerror for connection issues and will
					// automatically retry. We convert terminal errors to fail().
					fail('connection_error', err?.message || 'Connection error')
					throw err // Stop retrying
				},

				onclose() {
					// Stream closed without a "final" event — treat as connection reset
					if (state.isStreaming) {
						fail('connection_closed', 'Stream closed unexpectedly')
					}
				},
			}).catch((err) => {
				if (err && err.isFallback) {
					// Non-streaming fallback path
					return sendFallback(content, body)
				}
				if (err && err.name === 'AbortError') {
					// Intentional abort — already handled by abort()
					return
				}
				fail(err?.code || 'unknown', err?.message || 'Unknown error')
			})
		})
	}

	/**
	 * Abort the currently in-flight stream.
	 * Rejects the send() Promise with a cancellation error.
	 */
	function abort() {
		if (abortController) {
			abortController.abort()
			abortController = null
		}
		state.isStreaming = false
		state.currentText = ''
		state.toolCalls = []
		if (_reject) {
			const err = new Error('Reply was cancelled')
			err.code = 'cancelled'
			_reject(err)
			_resolve = null
			_reject = null
		}
	}

	/**
	 * Discard current conversation state and signal OR to start a fresh
	 * Conversation row on the next send() call.
	 */
	function startNewThread() {
		if (state.isStreaming) {
			abort()
		}
		state.messages = []
		state.currentText = ''
		state.toolCalls = []
		state.error = null
		state._newThread = true
		state.conversationUuid = null
	}

	/**
	 * Load an existing conversation's messages into the state.
	 * Used by CnAiHistoryDialog when the user selects a past conversation.
	 *
	 * Fetches GET /api/conversations/{uuid}/messages (OR's conversation#messages
	 * route), which returns { results: [...] } ordered oldest-first. Each OR
	 * message carries { id, uuid, conversationId, role, content, sources,
	 * context, created } — mapped here onto the { role, content, toolCalls }
	 * shape the send/stream paths produce so CnAiMessageList renders resumed
	 * conversations identically to live ones. OR does not persist tool calls
	 * on messages, so toolCalls degrades to [].
	 *
	 * The approvals the agent still waits on come with the messages
	 * (`pendingApprovals`, the shape of the stream's `final` event), so a
	 * reopened conversation shows them as a live turn does.
	 *
	 * @param {string} conversationUuid - UUID of the conversation to resume
	 * @returns {Promise<void>}
	 * @spec openspec/changes/ai-chat-opens-the-subject-session/specs/ai-companion/spec.md#requirement-a-loaded-conversation-keeps-its-pending-approvals
	 */
	async function loadConversation(conversationUuid) {
		try {
			const response = await axios.get(
				conversationMessagesUrl(chatAppId, conversationUuid),
				// The backend controller defaults to 50 messages; raise the limit
				// so long threads resume fully.
				{ params: { limit: 200 } },
			)
			const data = response.data
			const messages = Array.isArray(data.results)
				? data.results
				: (Array.isArray(data.messages) ? data.messages : [])
			state.messages = messages.map((m) => {
				const message = {
					role: m.role || 'assistant',
					content: m.content || '',
					toolCalls: m.toolCalls || m.tool_calls || [],
				}
				if (Array.isArray(m.sources) && m.sources.length > 0) {
					message.sources = m.sources
				}
				return message
			})
			state.pendingApprovals = Array.isArray(data.pendingApprovals) ? data.pendingApprovals : []
			// Don't force a new thread — resume this conversation, and remember its
			// uuid so the next send() continues it instead of starting a new one.
			state._newThread = false
			state.conversationUuid = conversationUuid
		} catch (err) {
			// eslint-disable-next-line no-console
			console.info('[useAiChatStream] Could not load conversation:', err?.message)
		}
	}

	/**
	 * Open the user's most recent session about one record, if there is one.
	 *
	 * A session is accepted only when its subject is that record, so a backend
	 * that ignores the `subject` filter leaves the thread empty instead of
	 * opening a conversation about something else.
	 *
	 * @param {string} objectUuid The record the page is about.
	 * @return {Promise<boolean>} Whether a session was opened.
	 * @spec openspec/changes/ai-chat-opens-the-subject-session/specs/ai-companion/spec.md#requirement-an-embedded-chat-may-open-the-users-session-about-the-pages-record
	 */
	async function loadSubjectSession(objectUuid) {
		let sessions
		try {
			const response = await axios.get(sessionsUrl(chatAppId), { params: { subject: objectUuid, limit: 1 } })
			sessions = Array.isArray(response.data?.results) ? response.data.results : []
		} catch (err) {
			// eslint-disable-next-line no-console
			console.info('[useAiChatStream] Could not list the sessions about the record:', err?.message)
			return false
		}
		const session = sessions.find((candidate) => subjectOf(candidate) === objectUuid)
		if (!session) {
			return false
		}
		await loadConversation(session.uuid || session.id)
		return state.conversationUuid !== null
	}

	return {
		// Reactive state (accessed as state.isStreaming etc. from the component)
		state,
		// Methods
		send,
		abort,
		startNewThread,
		loadConversation,
		loadSubjectSession,
	}
}

/**
 * The record a session is about: `subject.objectUuid`, or the same under its
 * `metadata`, where the session stores it.
 *
 * @param {object} session A session from the session list.
 * @return {string} The record's uuid, or '' when the session names none.
 * @spec openspec/changes/ai-chat-opens-the-subject-session/specs/ai-companion/spec.md#requirement-an-embedded-chat-may-open-the-users-session-about-the-pages-record
 */
function subjectOf(session) {
	const subject = session?.subject || session?.metadata?.subject
	if (typeof subject === 'string') {
		return subject
	}
	return (subject && typeof subject.objectUuid === 'string') ? subject.objectUuid : ''
}
