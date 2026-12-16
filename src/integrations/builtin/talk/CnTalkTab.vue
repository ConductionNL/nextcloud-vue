<!--
  CnTalkTab — bespoke sidebar tab for the `talk` integration.

  Replaces the generic CnIntegrationTab for the `talk` leaf: mirrors the
  real NC Talk conversation list — each row is an NcListItem with the
  conversation avatar (NcAvatar keyed on the room name), a bold
  conversation name, a last-message preview as the subname, a relative
  timestamp (NcDateTime) in the details slot, and an unread-count bubble
  (NcCounterBubble) when the room has unread messages. Per-row unlink and
  "Open in Talk" live in the row action menu. Tier-2: adds explicit
  "Link existing room" + "Create new room" actions powered by
  CnTalkRoomPicker / CnTalkRoomCreate; unlink does NOT destroy the
  underlying Talk room.

  Talks to the OpenRegister Tier-2 endpoint
    GET    /api/objects/{register}/{schema}/{objectId}/talk
    POST   /api/objects/{register}/{schema}/{objectId}/talk           — link
    POST   /api/objects/{register}/{schema}/{objectId}/talk/new       — create
    DELETE /api/objects/{register}/{schema}/{objectId}/talk/{roomToken} — unlink
  served by OCA\OpenRegister\Controller\TalkLinksController.

  Chat-first (integration-talk "Object with prior conversation opens to
  chat"): the room with the latest activity is shown on top with its last
  20 human messages and a compose box, read and posted through Talk's own
  chat API (/ocs/v2.php/apps/spreed/api/v1/chat/{token}, read marker left
  alone); the conversation list follows below it.

  Surface behaviour:
    - Empty state with "Open Talk" + Link/Create CTAs when no linked rooms.
    - Loading + 503 "currently unavailable" + generic error states match
      CnIntegrationTab's behaviour for AD-23 graceful degradation.

  See `openregister/openspec/changes/integration-talk/` for the spec
  delta and ADR-019 (registry mechanism).
-->
<template>
	<div class="cn-sidebar-tab cn-talk-tab">
		<div v-if="degraded" class="cn-talk-tab__banner" role="alert">
			<AlertCircleOutline :size="18" />
			<span>{{ degraded }}</span>
		</div>

		<!-- Tier-2 action bar — always visible when not in error/loading -->
		<div v-if="!loading && !error" class="cn-talk-tab__actions">
			<NcButton @click="openPicker">
				<template #icon>
					<LinkVariant :size="18" />
				</template>
				{{ t('nextcloud-vue', 'Link existing room') }}
			</NcButton>
			<NcButton variant="primary" @click="openCreate">
				<template #icon>
					<Plus :size="18" />
				</template>
				{{ t('nextcloud-vue', 'Create new room') }}
			</NcButton>
		</div>

		<NcLoadingIcon v-if="loading" />
		<div v-else-if="error" class="cn-talk-tab__error" role="alert">
			{{ error }}
		</div>
		<div v-else-if="rooms.length === 0" class="cn-sidebar-tab__empty cn-talk-tab__empty">
			<ChatOutline :size="32" class="cn-talk-tab__empty-icon" />
			<p>{{ emptyLabel }}</p>
			<NcButton
				variant="primary"
				:href="talkAppUrl"
				target="_blank">
				<template #icon>
					<ChatOutline :size="20" />
				</template>
				{{ openTalkLabel }}
			</NcButton>
		</div>
		<template v-else>
			<!-- Chat-first: the most recent conversation, its latest messages and a compose box. -->
			<section
				v-if="activeRoom"
				class="cn-talk-tab__chat"
				:aria-label="roomTitle(activeRoom)"
				data-testid="cn-talk-tab-chat">
				<h3 class="cn-talk-tab__chat-title">
					{{ roomTitle(activeRoom) }}
				</h3>
				<NcLoadingIcon v-if="messagesLoading" :name="t('nextcloud-vue', 'Loading messages…')" />
				<p v-else-if="messages.length === 0" class="cn-talk-tab__chat-empty">
					{{ t('nextcloud-vue', 'No messages yet.') }}
				</p>
				<ol v-else class="cn-talk-tab__messages">
					<li v-for="message in messages" :key="message.id" class="cn-talk-tab__message">
						<span class="cn-talk-tab__message-head">
							<strong class="cn-talk-tab__message-author">{{ message.author }}</strong>
							<NcDateTime
								v-if="message.timestamp"
								class="cn-talk-tab__time"
								:timestamp="message.timestamp"
								relativeTime="short" />
						</span>
						<span class="cn-talk-tab__message-text">{{ message.text }}</span>
					</li>
				</ol>
				<form class="cn-talk-tab__compose" @submit.prevent="sendMessage">
					<NcTextArea
						v-model="draft"
						:label="t('nextcloud-vue', 'Message input')"
						:disabled="sending"
						resize="vertical"
						data-testid="cn-talk-tab-draft"
						@keydown.enter.exact.prevent="sendMessage" />
					<p v-if="sendError" class="cn-talk-tab__error" role="alert">
						{{ sendError }}
					</p>
					<div class="cn-talk-tab__compose-actions">
						<NcButton
							variant="primary"
							type="submit"
							:disabled="sending || draft.trim() === ''">
							<template #icon>
								<Send :size="18" />
							</template>
							{{ t('nextcloud-vue', 'Send message') }}
						</NcButton>
					</div>
				</form>
			</section>
			<ul class="cn-talk-tab__list">
				<NcListItem
					v-for="room in rooms"
					:key="roomKey(room)"
					class="cn-talk-tab__row"
					:class="{ 'cn-talk-tab__row--unread': hasUnread(room) }"
					:name="roomTitle(room)"
					:bold="hasUnread(room)"
					:href="roomUrl(room)"
					target="_blank"
					:forceDisplayActions="true">
					<template #icon>
						<NcAvatar
							:displayName="roomTitle(room)"
							:size="40"
							:isNoUser="true"
							hideStatus />
					</template>
					<template #subname>
						<span class="cn-talk-tab__preview">{{ roomSubname(room) }}</span>
					</template>
					<template v-if="roomTimestamp(room)" #details>
						<NcDateTime
							class="cn-talk-tab__time"
							:timestamp="roomTimestamp(room)"
							relativeTime="short" />
					</template>
					<template v-if="hasUnread(room)" #indicator>
						<NcCounterBubble
							class="cn-talk-tab__badge"
							type="highlighted"
							:aria-label="unreadAriaLabel(room)">
							{{ formatUnread(room) }}
						</NcCounterBubble>
					</template>
					<template #actions>
						<NcActionLink
							:closeAfterClick="true"
							:href="roomUrl(room)"
							target="_blank">
							<template #icon>
								<OpenInNew :size="20" />
							</template>
							{{ t('nextcloud-vue', 'Open in Talk') }}
						</NcActionLink>
						<NcActionButton :closeAfterClick="true" @click="unlinkRoom(room)">
							<template #icon>
								<Close :size="20" />
							</template>
							{{ t('nextcloud-vue', 'Unlink from object (the room stays in Talk)') }}
						</NcActionButton>
					</template>
				</NcListItem>
			</ul>
		</template>

		<!-- Picker + Create modals (mounted lazily) -->
		<CnTalkRoomPicker
			v-if="pickerOpen"
			:apiBase="apiBase"
			@close="pickerOpen = false"
			@link="onPickerLink" />

		<CnTalkRoomCreate
			v-if="createOpen"
			@close="createOpen = false"
			@create="onCreateSubmit" />
	</div>
</template>

<script>
import { translatePlural as n, translate as t } from '@nextcloud/l10n'
import { NcActionButton, NcActionLink, NcAvatar, NcButton, NcCounterBubble, NcDateTime, NcListItem, NcLoadingIcon, NcTextArea } from '@nextcloud/vue'
import AlertCircleOutline from 'vue-material-design-icons/AlertCircleOutline.vue'
import ChatOutline from 'vue-material-design-icons/ChatOutline.vue'
import Close from 'vue-material-design-icons/Close.vue'
import LinkVariant from 'vue-material-design-icons/LinkVariant.vue'
import OpenInNew from 'vue-material-design-icons/OpenInNew.vue'
import Plus from 'vue-material-design-icons/Plus.vue'
import Send from 'vue-material-design-icons/Send.vue'
import CnTalkRoomCreate from '../../../components/CnTalkRoomCreate/CnTalkRoomCreate.vue'
import CnTalkRoomPicker from '../../../components/CnTalkRoomPicker/CnTalkRoomPicker.vue'
import { buildHeaders, prefixUrl, safeHref } from '../../../utils/index.js'
import { stripMarker } from '../../utils/marker.js'

/**
 * CnTalkTab — bespoke conversation list for the `talk` integration.
 *
 * Renders rows pulled from the OR Tier-2 link table as NcListItem rows
 * styled to mirror NC Talk: conversation avatar, bold name,
 * last-message preview, relative timestamp, and an unread counter
 * bubble. Tier-2: supports link / create / unlink via picker + create
 * dialogs.
 */
export default {
	name: 'CnTalkTab',

	components: {
		NcActionButton,
		NcActionLink,
		NcAvatar,
		NcButton,
		NcCounterBubble,
		NcDateTime,
		NcListItem,
		NcLoadingIcon,
		NcTextArea,
		AlertCircleOutline,
		ChatOutline,
		Close,
		LinkVariant,
		OpenInNew,
		Plus,
		Send,
		CnTalkRoomPicker,
		CnTalkRoomCreate,
	},

	props: {
		/** Stable integration id (matches the PHP-side provider id, always `talk`). */
		integrationId: { type: String, default: 'talk' },
		/** Parent object id. */
		objectId: { type: String, required: true },
		/** OpenRegister register id (slug or uuid). */
		register: { type: String, default: '' },
		/** OpenRegister schema id (slug or uuid). */
		schema: { type: String, default: '' },
		/** Base API URL for OpenRegister. */
		apiBase: { type: String, default: '/apps/openregister/api' },
		/** Empty state shown when no conversation is linked yet. */
		emptyLabel: { type: String, default: () => t('nextcloud-vue', 'No conversations linked yet') },
		/** Label for the link that opens the conversation in Talk. */
		openTalkLabel: { type: String, default: () => t('nextcloud-vue', 'Open Talk') },
		/** Message shown when the Talk app cannot be reached. */
		unavailableLabel: { type: String, default: () => t('nextcloud-vue', 'NC Talk is currently unavailable.') },
		/** Base URL of the Talk app, used to build a conversation link. */
		talkAppUrl: { type: String, default: '/index.php/apps/spreed' },
	},

	data() {
		return {
			rooms: [],
			loading: false,
			error: '',
			degraded: '',
			pickerOpen: false,
			createOpen: false,
			messages: [],
			messagesLoading: false,
			draft: '',
			sending: false,
			sendError: '',
		}
	},

	computed: {
		/**
		 * The conversation the tab opens to: the linked room with the latest activity.
		 *
		 * @return {object|null} The room row, or null when none is linked.
		 */
		activeRoom() {
			let best = null
			for (const room of this.rooms) {
				if (!this.roomToken(room)) {
					continue
				}
				if (best === null || this.roomTimestamp(room) > this.roomTimestamp(best)) {
					best = room
				}
			}
			return best
		},
	},

	watch: {
		objectId: { immediate: true, handler(id) {
			if (id) {
				this.fetchRooms()
			}
		} },

		register() {
			this.fetchRooms()
		},

		schema() {
			this.fetchRooms()
		},

		activeRoom(room, previous) {
			const token = room ? this.roomToken(room) : ''
			if (token !== (previous ? this.roomToken(previous) : '')) {
				this.draft = ''
				this.sendError = ''
				this.fetchMessages()
			}
		},
	},

	methods: {
		t,

		baseUrl() {
			return `${this.apiBase}/objects/${this.register}/${this.schema}/${this.objectId}/${this.integrationId}`
		},

		roomKey(room) {
			return room.roomToken ?? room.id ?? room.token ?? room.reference ?? ''
		},

		roomToken(room) {
			return room?.roomToken ?? room?.token ?? ''
		},

		chatUrl(token, query = '') {
			return prefixUrl(`/ocs/v2.php/apps/spreed/api/v1/chat/${encodeURIComponent(token)}?format=json${query}`)
		},

		/**
		 * Load the latest human messages of the active conversation (oldest
		 * first) from Talk's chat API, without moving the reader's read marker.
		 */
		async fetchMessages() {
			const token = this.activeRoom ? this.roomToken(this.activeRoom) : ''
			this.messages = []
			if (!token) {
				return
			}
			this.messagesLoading = true
			try {
				const response = await fetch(this.chatUrl(token, '&lookIntoFuture=0&limit=20&setReadMarker=0'), {
					headers: { ...buildHeaders(), 'OCS-APIREQUEST': 'true' },
				})
				if (response.ok && token === this.roomToken(this.activeRoom)) {
					const data = await response.json()
					const rows = Array.isArray(data?.ocs?.data) ? data.ocs.data : []
					this.messages = rows
						.filter((row) => !row.systemMessage && row.messageType !== 'system' && row.messageType !== 'command')
						.map((row) => this.toMessage(row))
						.sort((a, b) => a.timestamp - b.timestamp || String(a.id).localeCompare(String(b.id)))
				}
			} catch (err) {
				// eslint-disable-next-line no-console -- the empty chat is shown; the console is the only channel a host app can read the detail on
				console.error('[CnTalkTab] failed to fetch messages', err)
			} finally {
				this.messagesLoading = false
			}
		},

		toMessage(row) {
			const params = row.messageParameters && typeof row.messageParameters === 'object' ? row.messageParameters : {}
			const text = String(row.message ?? '').replace(/\{(\w+)\}/g, (whole, name) => {
				const p = params[name]
				return p && typeof p === 'object' ? (p.name || p.id || whole) : whole
			})
			return {
				id: row.id,
				author: row.actorDisplayName || row.actorId || '',
				text,
				timestamp: Number(row.timestamp) > 0 ? Number(row.timestamp) * 1000 : 0,
			}
		},

		/** Post the draft to the active conversation through Talk's chat API. */
		async sendMessage() {
			const token = this.activeRoom ? this.roomToken(this.activeRoom) : ''
			const message = this.draft.trim()
			if (!token || message === '' || this.sending) {
				return
			}
			this.sending = true
			this.sendError = ''
			try {
				const response = await fetch(this.chatUrl(token), {
					method: 'POST',
					headers: { ...buildHeaders(), 'OCS-APIREQUEST': 'true', 'Content-Type': 'application/json' },
					body: JSON.stringify({ message }),
				})
				if (response.ok) {
					const data = await response.json().catch(() => null)
					const row = data?.ocs?.data
					this.draft = ''
					if (row && typeof row === 'object' && row.id !== undefined) {
						this.messages = [...this.messages, this.toMessage(row)]
					} else {
						await this.fetchMessages()
					}
				} else {
					this.sendError = t('nextcloud-vue', 'The message could not be sent. Try again.')
				}
			} catch (err) {
				// eslint-disable-next-line no-console -- the failure is shown in the tab; the console is the only channel a host app can read the detail on
				console.error('[CnTalkTab] failed to send message', err)
				this.sendError = t('nextcloud-vue', 'The message could not be sent. Try again.')
			} finally {
				this.sending = false
			}
		},

		roomTitle(room) {
			const raw = room.roomName ?? room.title ?? room.displayName ?? room.name ?? this.roomKey(room)
			return stripMarker(raw) || String(this.roomKey(room))
		},

		// A provider URL is used only when it is a safe scheme; else the app link.
		roomUrl(room) {
			if (room.url && safeHref(room.url) !== '#') {
				return room.url
			}
			const token = room.roomToken ?? room.token ?? room.id ?? ''
			return token ? `/index.php/call/${token}` : this.talkAppUrl
		},

		hasUnread(room) {
			const count = Number(room.unreadMessages ?? room.unread ?? 0)
			return Number.isFinite(count) && count > 0
		},

		formatUnread(room) {
			const count = Number(room.unreadMessages ?? room.unread ?? 0)
			if (!Number.isFinite(count) || count <= 0) {
				return ''
			}
			return count > 99 ? '99+' : String(count)
		},

		unreadAriaLabel(room) {
			const count = Number(room.unreadMessages ?? room.unread ?? 0)
			return t('nextcloud-vue', '{n} unread', { n: count })
		},

		/**
		 * Last-message preview line. Falls back to a participant-count
		 * summary so the subname is never empty in NC-Talk style.
		 *
		 * @param {object} room Conversation row.
		 * @return {string} Preview or participant summary.
		 */
		roomSubname(room) {
			const preview = this.roomPreview(room)
			if (preview) {
				return preview
			}
			const participants = Number(room.participantCount ?? room.numParticipants ?? 0)
			if (Number.isFinite(participants) && participants > 0) {
				return n('nextcloud-vue', '{n} participant', '{n} participants', participants, { n: participants })
			}
			return ''
		},

		roomPreview(room) {
			let msg = room.lastMessage
			// The provider may hand us the message as a JSON string; parse it
			// so we never render a raw `{"message":...}` blob in the preview.
			if (typeof msg === 'string') {
				const trimmed = msg.trim()
				if (trimmed.charAt(0) === '{' || trimmed.charAt(0) === '[') {
					try {
						msg = JSON.parse(trimmed)
					} catch {
						return this.cleanPreview(trimmed)
					}
				} else {
					return this.cleanPreview(msg)
				}
			}
			if (msg && typeof msg === 'object') {
				// Talk system messages carry a snake_case key (e.g. `user_added`)
				// in `systemMessage`/`message` plus rich `parameters`. Humanise
				// them instead of dumping the placeholder/JSON.
				const isSystem = (typeof msg.systemMessage === 'string' && msg.systemMessage !== '')
					|| msg.messageType === 'system'
				const raw = msg.message ?? msg.text ?? ''
				if (isSystem) {
					return this.humaniseSystemMessage(msg)
				}
				return this.cleanPreview(typeof raw === 'string' ? raw : '')
			}
			return this.cleanPreview(room.lastMessageText ?? room.preview ?? '')
		},

		/**
		 * Turn a Talk system message into readable text. Substitutes rich
		 * `{placeholder}` parameters with their display name; falls back to a
		 * title-cased version of the snake_case key (e.g. `user_added` →
		 * "User added").
		 *
		 * @param {object} msg The last-message object.
		 * @return {string} Human-readable line.
		 */
		humaniseSystemMessage(msg) {
			const key = (typeof msg.systemMessage === 'string' && msg.systemMessage !== '')
				? msg.systemMessage
				: (typeof msg.message === 'string' ? msg.message : '')
			const template = (typeof msg.message === 'string' && msg.message.indexOf('{') !== -1)
				? msg.message
				: ''
			const params = msg.messageParameters || msg.parameters || {}
			if (template !== '' && params && typeof params === 'object') {
				return template.replace(/\{(\w+)\}/g, (whole, name) => {
					const p = params[name]
					if (p && typeof p === 'object') {
						return p.name || p.displayName || p.id || name
					}
					return (p === undefined || p === null) ? name : String(p)
				})
			}
			// Bare key like `user_added` / `conversation_created`.
			if (key !== '') {
				const words = key.replace(/[_-]+/g, ' ').trim()
				return words.charAt(0).toUpperCase() + words.slice(1)
			}
			return t('nextcloud-vue', 'System message')
		},

		/**
		 * Guard against a raw JSON blob ever reaching the preview line.
		 *
		 * @param {string} text Candidate preview text.
		 * @return {string} The text, or '' when it still looks like JSON.
		 */
		cleanPreview(text) {
			const s = String(text || '').trim()
			if (s.charAt(0) === '{' || s.charAt(0) === '[') {
				return ''
			}
			return s
		},

		/**
		 * Resolve the room's last-activity moment as an epoch-millisecond
		 * value for NcDateTime. Accepts unix seconds, millisecond numbers,
		 * or an ISO-8601 string; returns 0 when unparseable (no timestamp).
		 *
		 * @param {object} room Conversation row.
		 * @return {number} Epoch milliseconds, or 0 when unknown.
		 */
		roomTimestamp(room) {
			const raw = room.lastActivity ?? room.lastActivityAt ?? null
			if (raw === null || raw === undefined || raw === '') {
				return 0
			}
			if (typeof raw === 'number') {
				// Heuristic: treat 10-digit values as unix seconds.
				return raw < 1e12 ? raw * 1000 : raw
			}
			const parsed = new Date(raw).getTime()
			return Number.isNaN(parsed) ? 0 : parsed
		},

		openPicker() {
			this.pickerOpen = true
		},

		openCreate() {
			this.createOpen = true
		},

		async onPickerLink(payload) {
			this.pickerOpen = false
			try {
				const response = await fetch(prefixUrl(this.baseUrl()), {
					method: 'POST',
					headers: { ...buildHeaders(), 'Content-Type': 'application/json' },
					body: JSON.stringify({ roomToken: payload.roomToken }),
				})
				if (response.ok) {
					await this.fetchRooms()
				} else if (response.status === 409) {
					this.error = t('nextcloud-vue', 'This room is already linked.')
				} else {
					this.error = t('nextcloud-vue', 'Could not link the room.')
				}
			} catch (err) {
				// eslint-disable-next-line no-console -- the failure is already handled; the console is the only channel a host app can read the detail on
				console.error('[CnTalkTab] link room failed', err)
				this.error = t('nextcloud-vue', 'Could not link the room.')
			}
		},

		async onCreateSubmit(payload) {
			this.createOpen = false
			try {
				const response = await fetch(prefixUrl(`${this.baseUrl()}/new`), {
					method: 'POST',
					headers: { ...buildHeaders(), 'Content-Type': 'application/json' },
					body: JSON.stringify(payload),
				})
				if (response.ok) {
					await this.fetchRooms()
				} else {
					this.error = t('nextcloud-vue', 'Could not create the room.')
				}
			} catch (err) {
				// eslint-disable-next-line no-console -- the failure is already handled; the console is the only channel a host app can read the detail on
				console.error('[CnTalkTab] create room failed', err)
				this.error = t('nextcloud-vue', 'Could not create the room.')
			}
		},

		async unlinkRoom(room) {
			const token = room.roomToken ?? room.token ?? room.id
			if (!token) {
				return
			}
			try {
				const response = await fetch(prefixUrl(`${this.baseUrl()}/${encodeURIComponent(token)}`), {
					method: 'DELETE',
					headers: buildHeaders(),
				})
				if (response.ok) {
					await this.fetchRooms()
				} else {
					this.error = t('nextcloud-vue', 'Could not unlink the room.')
				}
			} catch (err) {
				// eslint-disable-next-line no-console -- the failure is already handled; the console is the only channel a host app can read the detail on
				console.error('[CnTalkTab] unlink room failed', err)
				this.error = t('nextcloud-vue', 'Could not unlink the room.')
			}
		},

		async fetchRooms() {
			if (!this.register || !this.schema || !this.objectId) {
				return
			}
			this.loading = true
			this.error = ''
			this.degraded = ''
			try {
				const response = await fetch(prefixUrl(this.baseUrl()), { headers: buildHeaders() })
				if (response.ok) {
					const data = await response.json()
					const rows = data.results || data.items || (Array.isArray(data) ? data : []) || []
					this.rooms = rows
				} else if (response.status === 503 || response.status === 501) {
					this.rooms = []
					this.degraded = this.unavailableLabel
				} else {
					this.rooms = []
					this.error = t('nextcloud-vue', 'Could not load conversations.')
				}
			} catch (err) {
				// eslint-disable-next-line no-console -- the failure is already handled; the console is the only channel a host app can read the detail on
				console.error('[CnTalkTab] failed to fetch rooms', err)
				this.rooms = []
				this.error = t('nextcloud-vue', 'Could not load conversations.')
			} finally {
				this.loading = false
			}
		},
	},
}
</script>

<style scoped>
.cn-talk-tab {
	padding: 8px 0;
}

.cn-talk-tab__banner {
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 8px 10px;
	margin-bottom: 10px;
	border-radius: var(--border-radius);
	background: var(--color-element-warning, var(--color-warning, #e9a40f));
	color: var(--color-main-background);
	font-size: 0.9em;
}

.cn-talk-tab__actions {
	display: flex;
	gap: 8px;
	margin-bottom: 10px;
	flex-wrap: wrap;
}

.cn-talk-tab__error {
	color: var(--color-error-text, var(--color-error));
	font-size: 0.9em;
	margin: 4px 0 8px;
}

.cn-talk-tab__empty {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 8px;
	padding: 16px 8px;
	color: var(--color-text-maxcontrast);
	text-align: center;
}

.cn-talk-tab__empty-icon {
	color: var(--color-text-maxcontrast);
}

.cn-talk-tab__chat {
	display: flex;
	flex-direction: column;
	gap: 8px;
	padding-bottom: 12px;
	margin-bottom: 12px;
	border-bottom: 1px solid var(--color-border);
}

.cn-talk-tab__chat-title {
	margin: 0;
	font-size: 1em;
	font-weight: bold;
}

.cn-talk-tab__chat-empty {
	margin: 0;
	color: var(--color-text-maxcontrast);
}

.cn-talk-tab__messages {
	list-style: none;
	margin: 0;
	padding: 0;
	display: flex;
	flex-direction: column;
	gap: 8px;
	max-height: 320px;
	overflow-y: auto;
}

.cn-talk-tab__message {
	display: flex;
	flex-direction: column;
	gap: 2px;
}

.cn-talk-tab__message-head {
	display: flex;
	align-items: baseline;
	gap: 8px;
}

.cn-talk-tab__message-text {
	white-space: pre-wrap;
	overflow-wrap: anywhere;
}

.cn-talk-tab__compose-actions {
	display: flex;
	justify-content: flex-end;
	margin-top: 6px;
}

.cn-talk-tab__list {
	list-style: none;
	margin: 0;
	padding: 0;
	display: flex;
	flex-direction: column;
	gap: 2px;
}

/* Last-message preview — single line, muted, like NC Talk. */
.cn-talk-tab__preview {
	display: block;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	color: var(--color-text-maxcontrast);
}

.cn-talk-tab__time {
	color: var(--color-text-maxcontrast);
	font-size: 0.8em;
	white-space: nowrap;
}
</style>
