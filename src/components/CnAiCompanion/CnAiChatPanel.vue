<!--
  CnAiChatPanel — the AI Chat Companion's own floating window.

  ⚠️ DELIBERATELY NOT AN NcAppSidebar. It used to be one, and the reasons it
  stopped are worth keeping, because "use the native component" is otherwise the
  right instinct:

  - A sidebar belongs to the app that owns the page. This companion is injected
    on EVERY page, including third-party office editors (onlyoffice, eurooffice,
    richdocuments) that own their own chrome. Observed on the Euro-Office editor:
    NcAppSidebar docked itself to the LEFT edge, over the editor's own rail, and
    rendered without a usable close control — because its host page provides
    neither the layout container nor the app-content siblings NcAppSidebar
    positions against.
  - A sidebar reflows the host application. A window overlays it. Only the second
    is honest about being a guest.

  So this is a self-contained fixed-position window anchored to the launcher hex.
  It carries its own close control and never assumes anything about the page it
  is dropped onto.

  Titlebar: the AGENT's icon and name left-aligned (a long name gets the whole
  remaining row), then the controls pushed to the RIGHT, icon-only — labels ride
  on `title` + `aria-label`, so they reach hover and screen readers without
  spending width the agent's name needs:
  - Settings  — NcActions menu. The AGENT LIVES IN HERE: choosing one is a
                setting of the session, not a peer of "close".
  - Sessions  — NcActions menu: start a new chat, pick a recent conversation,
                or open the full searchable history.
  - Close     — plain button, at the outside edge where it is hardest to hit by
                accident.

  Both selectors are MENUS rather than inline controls on purpose: the window is
  ~380px wide, and an inline agent dropdown plus a recent-sessions list consumed
  most of the first screen before a single message was visible.

  The window is anchored ABOVE the launcher with a white pointer aimed at it, and
  animates from that point, so it reads as speech coming out of the hex rather
  than as an unrelated panel that appeared nearby.

  The title is the AGENT, not the product. "Hermiq" was the same string on every
  page for every agent; the one thing a user needs to see before typing is which
  agent is about to answer — the same reason the agent list is one click away
  rather than buried in settings.

  Two views, switched by `activeView`: 'chat' (message list + input) and
  'history' (the full searchable CnAiHistoryList). No tab bar — the sessions menu
  is how you reach history, which keeps the header to one row.
-->
<template>
	<!--
	  The window grows out of the hex and shrinks back into it.

	  `transform-origin` is set per corner to the pointer's tip — the point the
	  hex sits under — so the scale animation converges on the launcher rather
	  than on the window's own centre. That single property is what makes it read
	  as "this came from there" instead of "a box faded in".
	-->
	<transition :name="`cn-ai-chat-window-pop-${position}`">
		<div
			v-if="visible"
			class="cn-ai-chat-window"
			:class="[embedded ? 'cn-ai-chat-window--embedded' : `cn-ai-chat-window--${position}`, { 'cn-ai-chat-window--has-mark': assistantMark, 'cn-ai-chat-window--titled': titled }]"
			:role="embedded ? 'region' : 'dialog'"
			:aria-label="agentLabel"
			data-testid="cn-ai-panel"
			@keydown.esc="onEscape">
			<!-- In a titled card the card names the panel; its controls go to the card's menu (`menu` event). -->
			<header v-if="!titled" class="cn-ai-chat-window__titlebar">
				<!--
			  Identity FIRST in source order and left-aligned: a long agent name
			  gets the whole remaining row, and the controls are pushed right by
			  the identity's `flex: 1`. Reading order matches visual order, so
			  screen readers announce whose window this is before its controls.
			-->
				<div class="cn-ai-chat-window__identity" :title="agentLabel">
					<!--
				  The AGENT's icon, not a generic sparkle. `Agent.icon` is an MDI
				  registry name picked with CnIconPicker, so the same icon shown in
				  the agent list and on its detail page is shown here — the window
				  is that agent's window, and a shared mark is what says so.
				  Falls back to the list's default agent icon when unset.
				-->
					<CnDashboardIcon
						:name="agentIconName"
						:size="16"
						class="cn-ai-chat-window__identity-icon" />
					<span class="cn-ai-chat-window__identity-name">{{ agentLabel }}</span>
				</div>

				<div class="cn-ai-chat-window__controls">
					<!--
				  Settings first, close last — destructive-adjacent controls sit
				  at the outside edge where they are hardest to hit by accident,
				  and the menus a user opens repeatedly sit inboard.

				  The AGENT LIVES IN HERE rather than in its own button: picking
				  an agent is a setting of the session, not a peer of "close".
				-->
					<NcActions
						:aria-label="cnTranslate('Session settings')"
						:title="cnTranslate('Session settings')"
						:forceMenu="true"
						data-testid="cn-ai-panel-settings">
						<template #icon>
							<Cog :size="18" />
						</template>
						<!--
					  Read-aloud lives in SESSION settings, not per message: it is
					  a preference about how you want to receive answers, not an
					  action on one of them.

					  Unlike dictation this works on an insecure origin —
					  speechSynthesis has no secure-context requirement, so it is
					  offered here even where the microphone cannot be.
					-->
						<NcActionCheckbox
							:modelValue="speakReplies"
							:disabled="speechSynthesisSupported === false"
							data-testid="cn-ai-panel-speak-toggle"
							@update:modelValue="onSpeakRepliesToggled">
							{{ speechSynthesisSupported
								? cnTranslate('Read replies aloud')
								: cnTranslate('Read replies aloud (not supported here)') }}
						</NcActionCheckbox>
						<NcActionSeparator />
						<NcActionCaption :name="agentCaption" />
						<NcActionButton
							v-for="agent in visibleAgentOptions"
							:key="agent.id"
							:closeAfterClick="true"
							@click="onAgentSelected(agent.id)">
							<template #icon>
								<Check v-if="agent.id === selectedAgentUuid" :size="20" />
								<CnDashboardIcon v-else :name="agent.icon" :size="20" />
							</template>
							{{ agent.label }}
						</NcActionButton>
						<!--
					  The escape hatch is NOT optional. The relevance rule below is a
					  heuristic over tool ids, so it will be wrong sometimes; an agent
					  the user knows exists and cannot reach reads as data loss. This
					  stays visible whenever anything is being hidden.
					-->
						<NcActionButton
							v-if="hiddenAgentCount > 0"
							:closeAfterClick="false"
							data-testid="cn-ai-panel-all-agents"
							@click="showAllAgents = true">
							<template #icon>
								<DotsHorizontal :size="20" />
							</template>
							{{ cnTranslate('All agents') }} ({{ agentOptions.length }})
						</NcActionButton>
						<NcActionCaption
							v-if="agentOptions.length === 0"
							:name="agentsFetchError ? cnTranslate('Could not load agents') : cnTranslate('No agents available')" />
					</NcActions>

					<NcActions
						:aria-label="cnTranslate('Sessions')"
						:title="cnTranslate('Sessions')"
						:forceMenu="true"
						data-testid="cn-ai-panel-sessions"
						@open="fetchScopedConversations">
						<template #icon>
							<History :size="18" />
						</template>
						<NcActionButton
							:disabled="isOnNewChatScreen"
							:closeAfterClick="true"
							@click="onNewChat">
							<template #icon>
								<Plus :size="20" />
							</template>
							{{ cnTranslate('Start new chat') }}
						</NcActionButton>
						<!--
						  On a page about a file or a record, the sessions about it
						  come first, headed with what they are about. An unlabelled
						  filtered list reads as "I have no sessions", so the scoped
						  list is shown only when it has something in it; otherwise,
						  and on a page without that context, the unscoped recent
						  list stays. "View all conversations" below is always the
						  way out of the scope.
						-->
						<NcActionCaption
							:name="sessionsMenuCaption"
							data-testid="cn-ai-panel-sessions-caption" />
						<NcActionButton
							v-for="conversation in menuConversations"
							:key="conversation.uuid"
							:closeAfterClick="true"
							@click="onConversationSelect(conversation.uuid)">
							<template #icon>
								<MessageTextOutline :size="20" />
							</template>
							{{ conversationLabel(conversation) }}
						</NcActionButton>
						<NcActionButton
							:closeAfterClick="true"
							@click="activeView = 'history'">
							<template #icon>
								<History :size="20" />
							</template>
							{{ cnTranslate('View all conversations') }}
						</NcActionButton>
					</NcActions>

					<!--
					  What this session is about: the links a sent turn recorded,
					  each removable by the person they describe. A link that only
					  the system can remove is a tracker.
					-->
					<NcActions
						v-if="activeConversationUuid"
						:aria-label="cnTranslate('Session settings')"
						:title="cnTranslate('Session settings')"
						:forceMenu="true"
						data-testid="cn-ai-panel-session-links">
						<template #icon>
							<LinkVariant :size="18" />
						</template>
						<NcActionCaption
							:name="activeConversationLinks.length > 0
								? cnTranslate('This session is about')
								: cnTranslate('This session is not linked to anything')" />
						<NcActionButton
							v-for="link in activeConversationLinks"
							:key="link.type + ':' + link.id"
							:closeAfterClick="false"
							:aria-label="cnTranslate('Remove {label} from this session', { label: linkLabel(link) })"
							data-testid="cn-ai-panel-session-link-remove"
							@click="removeLink(link)">
							<template #icon>
								<LinkVariantRemove :size="20" />
							</template>
							{{ linkLabel(link) }}
						</NcActionButton>
						<NcActionCaption
							v-if="linkRemoveError"
							:name="cnTranslate('Could not remove the link')" />
					</NcActions>

					<NcButton
						v-if="!embedded"
						:aria-label="cnTranslate('Close')"
						:title="cnTranslate('Close')"
						variant="tertiary"
						data-testid="cn-ai-panel-close"
						@click="onClose">
						<template #icon>
							<Close :size="18" />
						</template>
					</NcButton>
				</div>
			</header>

			<div v-if="activeView === 'chat'" class="cn-ai-chat-window__body">
				<div class="cn-ai-chat-window__messages">
					<CnAiMessageList
						:messages="streamState.messages"
						:currentText="streamState.currentText"
						:isStreaming="streamState.isStreaming">
						<template #empty>
							<div class="cn-ai-chat-window__start" data-testid="cn-ai-chat-tab-start">
								<NcEmptyContent :name="agentLabel">
									<template #icon>
										<Creation :size="40" />
									</template>
									<template #description>
										{{ cnTranslate('Ask me anything about what you are viewing.') }}
									</template>
								</NcEmptyContent>
							</div>
						</template>
					</CnAiMessageList>
				</div>

				<!--
				  Decide it HERE. An approval the agent is blocked on is
				  actionable where the user already is, rather than on an
				  oversight screen they have to know about and navigate to.

				  Rendered from a GENERIC shape: each entry brings its own `kind`
				  and its own `resolveUrl`, so a future approval (fetching a URL,
				  editing a file that is not open) renders and resolves through
				  this same block unchanged.
				-->
				<ul
					v-if="pendingApprovals.length"
					class="cn-ai-chat-window__approvals"
					data-testid="cn-ai-panel-approvals">
					<li
						v-for="approval in pendingApprovals"
						:key="approval.id"
						class="cn-ai-approval">
						<div class="cn-ai-approval__head">
							<span class="cn-ai-approval__title">{{ approvalTitle(approval) }}</span>
							<!--
							  Reach is a FACT about the tool. The reason below is
							  agent-authored text aimed at the person holding the
							  permission, so the two are kept visually distinct.
							  The boards draw no reach, so a host opts in.
							-->
							<span v-if="showApprovalReach" class="cn-ai-approval__reach">{{ approval.reach }}</span>
						</div>
						<p v-if="approval.reason" class="cn-ai-approval__reason">
							{{ approval.reason }}
						</p>
						<div class="cn-ai-approval__actions">
							<NcButton
								variant="primary"
								:disabled="resolvingApprovalId === approval.id"
								:data-testid="'cn-ai-approval-allow-' + approval.id"
								@click="onApprovalDecision(approval, 'granted')">
								{{ approvalWording.allow || cnTranslate('Allow') }}
							</NcButton>
							<NcButton
								variant="tertiary"
								:disabled="resolvingApprovalId === approval.id"
								:data-testid="'cn-ai-approval-deny-' + approval.id"
								@click="onApprovalDecision(approval, 'refused')">
								{{ approvalWording.deny || cnTranslate('Decline') }}
							</NcButton>
						</div>
					</li>
				</ul>

				<!--
				  Say why a turn failed, where the answer would have been.

				  The stream already carries `{code, message}` for a refused or
				  broken turn, and nothing rendered it: measured 2026-09-18 on a
				  dev instance, an agent whose tool grants resolved to no tools
				  answered with an SSE `error` event, and the window showed
				  "Thinking", then nothing at all. Silence reads as a hung app.
				-->
				<p
					v-if="streamState.error"
					class="cn-ai-chat-window__error"
					role="alert"
					data-testid="cn-ai-panel-error">
					{{ streamState.error.message || cnTranslate('The assistant could not answer.') }}
				</p>

				<p
					v-if="note"
					class="cn-ai-chat-window__note"
					data-testid="cn-ai-panel-note">
					<InformationOutline :size="18" class="cn-ai-chat-window__note-icon" />
					<span>{{ note }}</span>
				</p>

				<!--
				  What this turn is about: the document or folder the page shows.
				  Removing the chip sends the next turns unscoped, until the page
				  moves to another file.
				-->
				<div
					v-if="turnScope"
					class="cn-ai-chat-window__scope"
					data-testid="cn-ai-panel-scope">
					<span class="cn-ai-chat-window__scope-label">{{ scopeLabel }}</span>
					<button
						type="button"
						class="cn-ai-chat-window__scope-remove"
						:aria-label="cnTranslate('Ask without this scope')"
						:title="cnTranslate('Ask without this scope')"
						data-testid="cn-ai-panel-scope-remove"
						@click="removeScope">
						<Close :size="16" />
					</button>
				</div>

				<div class="cn-ai-chat-window__input">
					<CnAiInput
						ref="input"
						:disabled="streamState.isStreaming"
						:placeholder="inputPlaceholder"
						:sendLabel="sendLabel"
						:stacked="titled"
						:chatAppId="chatAppId"
						:speechInputEngine="speechPolicy.inputEngine"
						:dictationSilenceTimeout="speechPolicy.silenceTimeout"
						:localSpeechAvailable="localSpeechAvailable"
						:conversationEnabled="speechPolicy.conversationEnabled"
						@send="onSend"
						@conversationState="onConversationTurn" />
				</div>
			</div>

			<div v-else class="cn-ai-chat-window__body cn-ai-chat-window__body--history">
				<CnAiHistoryList
					:conversations="conversations"
					:loading="conversationsLoading"
					:fetchError="conversationsFetchError"
					:activeConversationUuid="activeConversationUuid"
					:chatAppId="chatAppId"
					:searchable="true"
					@select="onConversationSelect"
					@renamed="onConversationRenamed" />
			</div>

			<!--
			  The organisation's approved-assistant mark (thematiq). Rendered
			  only when thematiq reports it on; the label arrives translated
			  and is shown as received. Present in the chat and history views.
			-->
			<div
				v-if="assistantMark"
				class="cn-ai-chat-window__mark"
				role="note"
				data-testid="cn-ai-panel-mark">
				<img
					v-if="assistantMark.logo"
					class="cn-ai-chat-window__mark-logo"
					:src="assistantMark.logo.url"
					:alt="assistantMark.logo.alt">
				<span class="cn-ai-chat-window__mark-label">{{ assistantMark.label }}</span>
			</div>
		</div>
	</transition>
</template>

<script>
import axios from '@nextcloud/axios'
import { NcActionButton, NcActionCaption, NcActionCheckbox, NcActions, NcActionSeparator, NcButton, NcEmptyContent } from '@nextcloud/vue'
import Check from 'vue-material-design-icons/Check.vue'
import Close from 'vue-material-design-icons/Close.vue'
import Cog from 'vue-material-design-icons/Cog.vue'
import Creation from 'vue-material-design-icons/Creation.vue'
import DotsHorizontal from 'vue-material-design-icons/DotsHorizontal.vue'
import History from 'vue-material-design-icons/History.vue'
import InformationOutline from 'vue-material-design-icons/InformationOutline.vue'
import LinkVariant from 'vue-material-design-icons/LinkVariant.vue'
import LinkVariantRemove from 'vue-material-design-icons/LinkVariantRemove.vue'
import MessageTextOutline from 'vue-material-design-icons/MessageTextOutline.vue'
import Plus from 'vue-material-design-icons/Plus.vue'
import CnDashboardIcon from '../CnIconPicker/CnDashboardIcon.vue'
import CnAiHistoryList from './CnAiHistoryList.vue'
import CnAiInput from './CnAiInput.vue'
import CnAiMessageList from './CnAiMessageList.vue'
import {
	agentsUrl,
	conversationsUrl,
	DEFAULT_CHAT_APP_ID,
	normalizeConversation,
	sessionLinksUrl,
	speechCapabilitiesUrl,
	speechSynthesisUrl,
} from '../../composables/aiChatConfig.js'
import {
	browserSynthesisUsable,
	normalizeAgentSpeechPolicy,
	resolveSpeakingEngine,
	SPEECH_LOCAL,
	SPEECH_OFF,
} from '../../composables/aiSpeechPolicy.js'
import { turnScopeOf } from '../../utils/aiChatScope.js'
import { getAssistantMark } from '../../utils/assistantMark.js'
import { libraryTranslate } from '../../utils/libraryTranslate.js'

/**
 * Shown when an agent has no `icon` set, which is most of them. Matches the
 * icon the agent list has always used, so an agent without an icon does not
 * change appearance between the list and the window title.
 *
 * @type {string}
 */
const DEFAULT_AGENT_ICON = 'RobotOutline'

/** localStorage key remembering whether replies are read aloud. */
const SPEAK_PREFERENCE_KEY = 'cn-ai-speak-replies'

/** Recent conversations offered directly in the sessions menu — top N of the fetched list. */
const RECENT_CONVERSATIONS_LIMIT = 5

/** Longest conversation title shown in the sessions menu before ellipsis. */
const MENU_TITLE_MAX = 40

export default {
	name: 'CnAiChatPanel',

	components: {
		NcActions,
		NcActionButton,
		NcActionCaption,
		NcActionCheckbox,
		NcActionSeparator,
		NcButton,
		NcEmptyContent,
		Plus,
		History,
		InformationOutline,
		LinkVariant,
		LinkVariantRemove,
		Creation,
		Close,
		Check,
		Cog,
		MessageTextOutline,
		DotsHorizontal,
		CnAiMessageList,
		CnAiInput,
		CnAiHistoryList,
		CnDashboardIcon,
	},

	inject: {
		cnTranslate: { default: () => libraryTranslate },
	},

	props: {
		/** Controls panel visibility */
		visible: {
			type: Boolean,
			default: false,
		},

		/**
		 * Draw the window in the page's flow, as a panel of the page (a tab
		 * of a detail page), instead of floating above it from the launcher:
		 * no pointer, no close button, and Escape does not close it.
		 */
		embedded: {
			type: Boolean,
			default: false,
		},

		/**
		 * The panel stands in a card that draws its title: no titlebar of its
		 * own, and the session controls (new chat, conversations, read aloud,
		 * agent) are reported through the `menu` event for the card's menu.
		 */
		titled: {
			type: Boolean,
			default: false,
		},

		/** A line above the input, already translated (what the assistant can see). */
		note: {
			type: String,
			default: '',
		},

		/** The input's placeholder, already translated; '' keeps the default. */
		inputPlaceholder: {
			type: String,
			default: '',
		},

		/** A label on the send button, already translated; '' keeps the icon. */
		sendLabel: {
			type: String,
			default: '',
		},

		/**
		 * The approval cards' wording, already translated: `titlePrefix` before
		 * the tool's name, `allow` and `deny` on the buttons. A missing entry
		 * keeps the default.
		 */
		approvalWording: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Reactive state from useAiChatStream: `{ messages, currentText, isStreaming, conversationUuid, error }`.
		 */
		streamState: {
			type: Object,
			required: true,
		},

		/**
		 * Show each approval's reach (`instance`, `write`) as a label beside its
		 * title. Off by default: the proposal cards the boards draw name the
		 * proposal, the reason and the buttons only.
		 */
		showApprovalReach: {
			type: Boolean,
			default: false,
		},

		/**
		 * The launcher button, kept for focus return on close.
		 */
		fabRef: {
			type: [Object, null],
			default: null,
		},

		/**
		 * Corner the window is anchored to — mirrors the launcher hex's own
		 * `position`, so the window opens from the button rather than across
		 * the page from it.
		 *
		 * @type {'bottom-right'|'bottom-left'|'top-right'|'top-left'}
		 */
		position: {
			type: String,
			default: 'bottom-right',
		},

		/**
		 * Backend app id that answers the chat/agents/conversations HTTP calls.
		 */
		chatAppId: {
			type: String,
			default: DEFAULT_CHAT_APP_ID,
		},

		/**
		 * The page the companion is sitting on: `{ appId, pageKind, fileId, route }`.
		 *
		 * Used ONLY to decide which agents are worth offering first. An empty
		 * object means "no page context", and every agent is listed — the
		 * behaviour before filtering existed.
		 */
		context: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * The agent to start on, by its uuid or its name, as the mounting app
		 * chooses for the page (a self-service area preselects its own
		 * question assistant). It wins over the page-relevance default while
		 * the user has not picked an agent; an agent the user picked stays.
		 * Empty, or a value no agent matches, keeps the relevance default.
		 */
		defaultAgent: {
			type: String,
			default: '',
		},
	},

	/**
	 * Declared so the linter can check them and a consumer can read the
	 * component's outward surface without grepping for `$emit`. These four were
	 * always emitted; only the declaration is new.
	 */
	emits: ['close', 'send', 'new-thread', 'load-conversation', 'menu'],

	data() {
		return {
			/** The approved-assistant mark from thematiq, or null when there is none. */
			assistantMark: null,
			activeView: 'chat',
			activeConversationUuid: null,
			/**
			 * Whether the user has asked past the page-relevance filter. Sticky
			 * for the life of the panel: having asked for everything once, being
			 * silently re-filtered on the next open is the annoying half of this
			 * feature.
			 */
			showAllAgents: false,
			/**
			 * Whether assistant replies are read aloud. Remembered across
			 * sessions — a preference a user turns on once, not per chat.
			 */
			speakReplies: false,
			/** Text already spoken, so a re-render never repeats an answer. */
			spokenText: '',
			/** Approvals decided locally, hidden until the server confirms. */
			resolvedApprovalIds: [],
			/** The approval currently being posted, so it cannot double-fire. */
			resolvingApprovalId: '',
			agents: [],
			agentsLoading: false,
			agentsFetchError: false,
			selectedAgentUuid: null,
			/** Whether the user picked the agent; then `defaultAgent` no longer moves it. */
			agentPickedByUser: false,
			/**
			 * Whether the backend's own speech service answered its probe.
			 *
			 * Probed ONCE per panel and passed down, rather than asked by each
			 * composer. Starts false so nothing offers a private engine before
			 * the answer arrives — the wrong direction to be wrong in is the one
			 * where a "private" microphone turns out to be a cloud one.
			 */
			localSpeechAvailable: false,
			/** The `<audio>` element playing a locally synthesised reply, if any. */
			localSpeechAudio: null,
			/** Whether the composer is in a hands-free conversation. */
			conversationActive: false,
			conversations: [],
			conversationsLoading: false,
			conversationsFetchError: false,
			// Sessions about the page's file or record (session-entity-links).
			scopedConversations: [],
			sessionScopeLabel: '',
			linkRemoveError: false,
			// The file id whose scope chip the user removed; a new file brings it back.
			removedScopeFileId: null,
		}
	},

	computed: {
		/**
		 * What the next turn is about: the page's document or folder, unless
		 * the user removed the chip for that file.
		 *
		 * @return {{type: string, fileId: number}|null} The turn scope.
		 */
		turnScope() {
			const scope = turnScopeOf(this.context)
			if (scope === null || scope.fileId === this.removedScopeFileId) {
				return null
			}
			return scope
		},

		/**
		 * The chip's text: "About this document" or "About this folder".
		 *
		 * @return {string} The label.
		 */
		scopeLabel() {
			if (this.turnScope === null) {
				return ''
			}
			return this.turnScope.type === 'folder'
				? this.cnTranslate('About this folder')
				: this.cnTranslate('About this document')
		},

		/** Top N conversations offered directly in the sessions menu. */
		recentConversations() {
			return this.conversations.slice(0, RECENT_CONVERSATIONS_LIMIT)
		},

		/**
		 * The entity this page is about, named the way a session link names
		 * it: a file by its numeric id, a record by its uuid. Null on a page
		 * without that context, which keeps the unscoped list.
		 *
		 * @return {{type: string, id: string}|null} The page's entity, or null.
		 * @spec openspec/changes/ai-chat-sessions-about-the-page/specs/ai-companion/spec.md
		 */
		contextLink() {
			const context = this.context || {}
			const fileId = context.fileId ?? context.contextFileId
			if (fileId !== undefined && fileId !== null && /^\d+$/.test(String(fileId))) {
				return { type: 'file', id: String(fileId) }
			}
			if (typeof context.objectUuid === 'string' && context.objectUuid !== '') {
				return { type: 'object', id: context.objectUuid }
			}
			return null
		},

		/**
		 * Whether the sessions menu shows the sessions about this page. Only
		 * when there are some: an empty, filtered list reads as "I have no
		 * sessions".
		 *
		 * @return {boolean} True when the scoped list leads the menu.
		 * @spec openspec/changes/ai-chat-sessions-about-the-page/specs/ai-companion/spec.md
		 */
		showScopedSessions() {
			return this.contextLink !== null && this.scopedConversations.length > 0
		},

		/**
		 * The conversations the sessions menu offers directly.
		 *
		 * @return {Array<object>} Top N scoped sessions, or top N recent ones.
		 * @spec openspec/changes/ai-chat-sessions-about-the-page/specs/ai-companion/spec.md
		 */
		menuConversations() {
			return this.showScopedSessions
				? this.scopedConversations.slice(0, RECENT_CONVERSATIONS_LIMIT)
				: this.recentConversations
		},

		/**
		 * The heading of the sessions menu's list: what the scoped list is
		 * about, by its label, or the plain recent heading.
		 *
		 * @return {string} The caption.
		 * @spec openspec/changes/ai-chat-sessions-about-the-page/specs/ai-companion/spec.md
		 */
		sessionsMenuCaption() {
			if (!this.showScopedSessions) {
				return this.cnTranslate('Recent conversations')
			}
			return this.sessionScopeLabel !== ''
				? this.cnTranslate('Sessions about {label}', { label: this.sessionScopeLabel })
				: this.cnTranslate('Sessions about this page')
		},

		/**
		 * The links of the open session, from whichever list holds it.
		 *
		 * @return {Array<{type: string, id: string, label: string}>} Its links.
		 * @spec openspec/changes/ai-chat-sessions-about-the-page/specs/ai-companion/spec.md
		 */
		activeConversationLinks() {
			const uuid = this.activeConversationUuid
			if (!uuid) {
				return []
			}
			const found = this.conversations.find((conv) => conv.uuid === uuid)
				|| this.scopedConversations.find((conv) => conv.uuid === uuid)
			return (found && Array.isArray(found.links)) ? found.links : []
		},

		/**
		 * Agents as `{ id, label }`, matching the shape the old inline picker
		 * used — the agents API returns `uuid` on some deployments and `id` on
		 * others, and both have been seen in the wild.
		 *
		 * @return {Array<{id: string, label: string}>} Selectable agents.
		 */
		/**
		 * The raw agent object currently selected, or null.
		 *
		 * ⚠️ The RAW object, not the `agentOptions` entry. Those carry only an
		 * id, a label and an icon — everything the speech policy needs is
		 * dropped by that mapping, so reading the policy from an option would
		 * silently produce defaults for every agent.
		 *
		 * @return {object|null} The selected agent.
		 */
		selectedAgent() {
			if (!this.selectedAgentUuid) {
				return null
			}

			return this.agents.find((agent) => (agent.uuid || agent.id) === this.selectedAgentUuid) || null
		},

		/**
		 * The selected agent's speech policy, defaulted.
		 *
		 * @return {{inputEngine: string, outputEngine: string, silenceTimeout: number, conversationEnabled: boolean}} The policy.
		 */
		speechPolicy() {
			return normalizeAgentSpeechPolicy(this.selectedAgent)
		},

		/**
		 * Which engine may speak this agent's replies.
		 *
		 * @return {{engine: string, reason: string}} The decision.
		 */
		speakingDecision() {
			return resolveSpeakingEngine(this.speechPolicy, {
				browserUsable: browserSynthesisUsable(),
				localUsable: this.localSpeechAvailable === true,
			})
		},

		agentOptions() {
			return this.agents.map((agent) => ({
				id: agent.uuid || agent.id,
				label: agent.name || agent.title || this.cnTranslate('Untitled agent'),
				// `Agent.icon` is an MDI registry name (CnIconPicker); empty means
				// "use the default agent icon", which is what the list showed for
				// every agent before any of them had one set.
				icon: agent.icon || DEFAULT_AGENT_ICON,
				tools: Array.isArray(agent.tools) ? agent.tools : [],
			}))
		},

		/**
		 * The agents worth offering on THIS page, most specific first.
		 *
		 * ⚠️ This is a HEURISTIC over tool ids, and it is written to fail open.
		 * An agent is relevant when it holds a tool whose owning app is the app
		 * of the current page, OR — on a file/document page — a tool that is
		 * about documents at all.
		 *
		 * The second clause is not decoration. The demo's document agent holds
		 * `docudesk.*` tools while the page it is used on is `eurooffice`, so a
		 * plain "tool app === page app" rule HIDES exactly the agent the user
		 * wants. Matching page KIND as well as page APP is what makes the rule
		 * describe capability rather than packaging.
		 *
		 * Falls back to every agent when the filter would empty the list — an
		 * empty agent menu is indistinguishable from a broken one.
		 *
		 * @return {Array<object>} Agents judged relevant to the current page.
		 */
		relevantAgentOptions() {
			const appId = (this.context && this.context.appId) || ''
			const pageKind = (this.context && this.context.pageKind) || ''
			if (appId === '' && pageKind === '') {
				return this.agentOptions
			}

			const isDocumentPage = pageKind === 'file' || pageKind === 'document'
			const matches = this.agentOptions.filter((agent) => agent.tools.some((tool) => {
				const id = String(tool).toLowerCase()
				// Tool ids are `app.verb` or `app_verb`; the app is the first segment.
				const app = id.split(/[._]/)[0]
				if (appId !== '' && app === appId.toLowerCase()) {
					return true
				}
				return isDocumentPage && /document|file/.test(id)
			}))

			return matches.length > 0 ? matches : this.agentOptions
		},

		/**
		 * The agent `defaultAgent` names, matched on uuid first and then on
		 * name (case-insensitive), or null when it names none.
		 *
		 * @return {object|null} The agent option.
		 */
		defaultAgentOption() {
			const wanted = String(this.defaultAgent || '').trim()
			if (wanted === '') {
				return null
			}
			const lower = wanted.toLowerCase()
			return this.agentOptions.find((agent) => agent.id === wanted)
				|| this.agentOptions.find((agent) => String(agent.label).toLowerCase() === lower)
				|| null
		},

		/**
		 * What the menu actually lists: the relevant subset, or everything once
		 * the user has asked for everything.
		 *
		 * @return {Array<object>} Agents to render.
		 */
		visibleAgentOptions() {
			return this.showAllAgents ? this.agentOptions : this.relevantAgentOptions
		},

		/**
		 * How many agents the filter is currently hiding.
		 *
		 * @return {number} Hidden count, 0 when nothing is hidden.
		 */
		hiddenAgentCount() {
			return this.agentOptions.length - this.visibleAgentOptions.length
		},

		/**
		 * The menu heading, which must SAY when the list is filtered — a silently
		 * shortened list is the same failure as a silently truncated one.
		 *
		 * @return {string} Caption text.
		 */
		agentCaption() {
			return this.hiddenAgentCount > 0
				? this.cnTranslate('Agents for this page')
				: this.cnTranslate('Agent')
		},

		/**
		 * The selected agent's icon name, for the titlebar.
		 *
		 * @return {string} An MDI registry name.
		 */
		agentIconName() {
			const selected = this.agentOptions.find((agent) => agent.id === this.selectedAgentUuid)
			return (selected && selected.icon) || DEFAULT_AGENT_ICON
		},

		/**
		 * Whether this browser can speak at all.
		 *
		 * Checked as a CAPABILITY, not a constructor: the sibling dictation
		 * button shipped broken because `webkitSpeechRecognition` exists on an
		 * insecure origin while refusing to run. `speechSynthesis` differs —
		 * it has no secure-context requirement — but it is still checked rather
		 * than assumed, and the toggle says so when absent instead of silently
		 * doing nothing.
		 *
		 * @return {boolean} true when speech synthesis is usable.
		 */
		/**
		 * Approvals still awaiting a decision, minus any just decided here.
		 *
		 * The local filter matters: the server list is refreshed only on the
		 * next turn, so without it a card the user just answered would sit there
		 * looking unanswered until they sent another message.
		 *
		 * @return {Array<object>} Approvals to render.
		 */
		pendingApprovals() {
			const list = (this.streamState && this.streamState.pendingApprovals) || []
			return list.filter((a) => this.resolvedApprovalIds.includes(a.id) === false)
		},

		speechSynthesisSupported() {
			return typeof window !== 'undefined'
				&& typeof window.speechSynthesis !== 'undefined'
				&& typeof window.SpeechSynthesisUtterance === 'function'
		},

		/**
		 * The window's title: the selected agent's name.
		 *
		 * Falls back while the agent list is still loading, and again if it
		 * failed — a titlebar with an empty title reads as a broken window, so
		 * every branch names something.
		 *
		 * @return {string} Title text.
		 */
		agentLabel() {
			const selected = this.agentOptions.find((agent) => agent.id === this.selectedAgentUuid)
			if (selected) {
				return selected.label
			}

			return this.agentsLoading
				? this.cnTranslate('Loading…')
				: this.cnTranslate('AI assistant')
		},

		/**
		 * Whether the panel is already showing a fresh, empty new-chat screen —
		 * used to disable "Start new chat" (disabled, not hidden, per design).
		 */
		isOnNewChatScreen() {
			return !this.streamState.isStreaming && this.streamState.messages.length === 0
		},

		/**
		 * The titlebar's controls as menu items, for a titled panel's card.
		 *
		 * @return {Array<{label: string, icon: string, run: () => void}>} The items.
		 */
		menuActions() {
			const actions = []
			if (!this.isOnNewChatScreen) {
				actions.push({ label: this.cnTranslate('Start new chat'), icon: 'Plus', run: () => this.onNewChat() })
			}
			actions.push(this.activeView === 'history'
				? { label: this.cnTranslate('Back to the chat'), icon: 'MessageTextOutline', run: () => { this.activeView = 'chat' } }
				: { label: this.cnTranslate('View all conversations'), icon: 'History', run: () => { this.activeView = 'history' } })
			if (this.speechSynthesisSupported) {
				actions.push(this.speakReplies
					? { label: this.cnTranslate('Stop reading replies aloud'), icon: 'VolumeOff', run: () => this.onSpeakRepliesToggled(false) }
					: { label: this.cnTranslate('Read replies aloud'), icon: 'VolumeHigh', run: () => this.onSpeakRepliesToggled(true) })
			}
			for (const agent of this.agentOptions) {
				if (agent.id !== this.selectedAgentUuid) {
					actions.push({ label: this.cnTranslate('Talk to {agent}', { agent: agent.label }), icon: agent.icon || DEFAULT_AGENT_ICON, run: () => this.onAgentSelected(agent.id) })
				}
			}
			return actions
		},
	},

	watch: {
		/**
		 * The page moved to another file or record: list the sessions about
		 * that one instead.
		 *
		 * @param {{type: string, id: string}|null} next The page's entity now.
		 * @param {{type: string, id: string}|null} previous The page's entity before.
		 * @spec openspec/changes/ai-chat-sessions-about-the-page/specs/ai-companion/spec.md
		 */
		contextLink(next, previous) {
			const key = (link) => (link ? `${link.type}:${link.id}` : '')
			if (key(next) !== key(previous)) {
				this.fetchScopedConversations()
			}
		},

		/**
		 * The mounting app changed which agent the page starts on (the user
		 * moved into or out of an area with its own assistant): follow it,
		 * unless the user picked an agent.
		 *
		 * @param {object|null} option The agent option `defaultAgent` now names.
		 */
		defaultAgentOption(option) {
			if (option && !this.agentPickedByUser) {
				this.selectedAgentUuid = option.id
			}
		},

		menuActions: {
			immediate: true,
			handler(actions) {
				if (this.titled) {
					/**
					 * @event menu The session controls of a titled panel, for its card's menu.
					 * @type {Array<{label: string, icon: string, run: () => void}>}
					 */
					this.$emit('menu', actions)
				}
			},
		},

		visible(newVal) {
			if (newVal) {
				this.$nextTick(() => {
					if (this.$refs.input) {
						this.$refs.input.focus()
					}
				})
			}
		},

		/**
		 * The transport composable learns the server-assigned conversation uuid
		 * from the first turn's response (see useAiChatStream.js's finalise()).
		 * Mirror it into the panel's own tracked uuid so a brand-new conversation
		 * shows as "active" immediately — the same tracking that drives
		 * isOnNewChatScreen and the History/recent-sessions active-row indicator.
		 *
		 * @param {string|null} newVal The stream's current conversation uuid.
		 */
		'streamState.conversationUuid': function(newVal) {
			if (newVal) {
				this.activeConversationUuid = newVal
			}
		},

		/**
		 * Speak a finished assistant reply when read-aloud is on.
		 *
		 * Waits for `isStreaming` to go false rather than speaking the growing
		 * text: speaking a partial answer and then speaking it again complete is
		 * worse than a short wait.
		 *
		 * @param {boolean} streaming Whether a turn is still in flight.
		 */
		'streamState.isStreaming': function(streaming) {
			if (streaming === true) {
				return
			}
			// A spoken conversation speaks regardless of the toggle: the user is
			// talking to the agent with the screen out of reach, and a silent
			// reply in that mode is no reply at all.
			if (this.speakReplies !== true && this.conversationActive !== true) {
				// Nothing to speak, so the user's next turn can start now.
				this.resumeConversationIfActive()
				return
			}
			this.speakLatestReply()
		},
	},

	created() {
		this.fetchAgents()
		this.fetchConversations()
		this.fetchScopedConversations()
		this.restoreSpeakPreference()
		this.probeLocalSpeech()
		this.loadAssistantMark()
	},

	beforeUnmount() {
		// Never leave the browser talking to a panel that has closed.
		this.stopSpeaking()
	},

	methods: {
		/**
		 * Load the approved-assistant mark; stays null when there is none.
		 *
		 * @return {Promise<void>}
		 */
		async loadAssistantMark() {
			this.assistantMark = await getAssistantMark()
		},

		/**
		 * Read the remembered read-aloud preference.
		 *
		 * @return {void}
		 */
		restoreSpeakPreference() {
			try {
				this.speakReplies = (window.localStorage.getItem(SPEAK_PREFERENCE_KEY) === '1')
			} catch {
				// Storage can be unavailable (private mode, blocked cookies).
				// The toggle then simply does not persist.
				this.speakReplies = false
			}
		},

		/**
		 * Turn read-aloud on or off and remember it.
		 *
		 * @param {boolean} value The new state.
		 * @return {void}
		 */
		onSpeakRepliesToggled(value) {
			this.speakReplies = (value === true)
			if (this.speakReplies === false) {
				this.stopSpeaking()
			}
			try {
				window.localStorage.setItem(SPEAK_PREFERENCE_KEY, this.speakReplies ? '1' : '0')
			} catch {
				// Preference is still honoured for this session.
			}
		},

		/**
		 * Speak the most recent assistant message, once.
		 *
		 * @return {void}
		 */
		/**
		 * Track the composer's conversation state.
		 *
		 * @param {boolean} active Whether a spoken conversation is running.
		 * @return {void}
		 */
		onConversationTurn(active) {
			this.conversationActive = (active === true)
			if (this.conversationActive === false) {
				this.stopSpeaking()
			}
		},

		/**
		 * Hand the microphone back to the user, if a conversation is running.
		 *
		 * 🔴 CALLED WHEN THE SPEAKING STOPS, NOT WHEN THE STREAM DOES. Reopening
		 * the microphone while the reply is still being spoken records the agent
		 * through the speakers and sends it back as the user's next turn — the
		 * agent then answers itself, on a loop, hands-free.
		 *
		 * @return {void}
		 */
		resumeConversationIfActive() {
			if (this.conversationActive !== true) {
				return
			}
			const input = this.$refs.input

			if (input && typeof input.resumeConversation === 'function') {
				input.resumeConversation()
			}
		},

		/**
		 * Ask the backend whether its own speech service can actually perform.
		 *
		 * 🔴 ASKED, NOT ASSUMED, and asked ONCE for the whole panel. A backend
		 * that has the endpoint but no reachable speech service answers
		 * `available: false`, and a backend that has no such endpoint at all
		 * (any app other than the agent engine) 404s — both mean the same thing
		 * here: do not offer the private engine. Failing to the safe answer
		 * matters more than usual, because the alternative engine is a cloud
		 * one.
		 *
		 * @return {Promise<void>} Resolves once the answer is stored.
		 */
		async probeLocalSpeech() {
			try {
				const response = await axios.get(speechCapabilitiesUrl(this.chatAppId))
				this.localSpeechAvailable = !!(response && response.data && response.data.available)
			} catch {
				this.localSpeechAvailable = false
			}
		},

		/**
		 * Speak a reply through the instance's own speech service.
		 *
		 * @param {string} text The text to speak.
		 * @return {Promise<void>} Resolves when playback has started.
		 */
		async speakLocally(text) {
			try {
				const response = await axios.post(
					speechSynthesisUrl(this.chatAppId),
					{ text },
					{ responseType: 'blob' },
				)
				const url = URL.createObjectURL(response.data)
				this.localSpeechAudio = new Audio(url)
				// Revoked on end, not left to the page's lifetime: a spoken
				// conversation would otherwise accumulate one object URL per
				// turn for as long as the panel stays open.
				this.localSpeechAudio.onended = () => {
					URL.revokeObjectURL(url)
					this.localSpeechAudio = null
					this.resumeConversationIfActive()
				}
				await this.localSpeechAudio.play()
			} catch {
				// Speaking is a convenience; a failure must not disturb the chat
				// — but a conversation waiting on it must not stall either.
				this.resumeConversationIfActive()
			}
		},

		speakLatestReply() {
			// ⚠️ EVERY EARLY RETURN HERE HANDS THE TURN BACK. In a conversation
			// the microphone reopens when the speaking ENDS, so a path that
			// returns without speaking and without saying so leaves the user
			// holding a dead microphone, waiting for an agent that already
			// answered.
			if (this.speakingDecision.engine === SPEECH_OFF) {
				this.resumeConversationIfActive()
				return
			}

			const messages = (this.streamState && this.streamState.messages) || []
			let latest = ''
			for (let i = messages.length - 1; i >= 0; i--) {
				if (messages[i] && messages[i].role === 'assistant') {
					latest = String(messages[i].content || '')
					break
				}
			}

			if (latest === '' || latest === this.spokenText) {
				this.resumeConversationIfActive()
				return
			}

			this.stopSpeaking()
			this.spokenText = latest

			// Strip the markdown the model writes — speaking "asterisk asterisk
			// Klant asterisk asterisk" is worse than not speaking at all.
			const spoken = latest
				.replace(/`{1,3}[^`]*`{1,3}/g, ' ')
				.replace(/[*_#>|]/g, ' ')
				.replace(/\[(.*?)\]\(.*?\)/g, '$1')
				.replace(/\s+/g, ' ')
				.trim()

			// 🔴 The engine comes from the DECISION, not from what the browser
			// happens to support. An agent whose replies may quote a case file
			// is configured `local`, and speaking that reply through the
			// browser's synthesis would hand the quote to the same vendor the
			// dictation setting was written to avoid.
			if (this.speakingDecision.engine === SPEECH_LOCAL) {
				this.speakLocally(spoken)

				return
			}

			try {
				const utterance = new window.SpeechSynthesisUtterance(spoken)
				utterance.lang = (typeof document !== 'undefined' && document.documentElement.lang)
					? document.documentElement.lang
					: 'en-US'
				utterance.onend = () => this.resumeConversationIfActive()
				window.speechSynthesis.speak(utterance)
			} catch {
				// Speaking is a convenience; a failure must not disturb the chat
				// — but a conversation waiting on it must not stall either.
				this.resumeConversationIfActive()
			}
		},

		/**
		 * Stop any speech in progress.
		 *
		 * @return {void}
		 */
		stopSpeaking() {
			// Both engines, unconditionally. Stopping only the one currently in
			// use leaves the other playing when the agent — and with it the
			// engine — changes mid-sentence.
			if (this.localSpeechAudio !== null) {
				try {
					this.localSpeechAudio.pause()
				} catch {
					// Already stopped.
				}
				this.localSpeechAudio = null
			}
			if (this.speechSynthesisSupported === false) {
				return
			}
			try {
				window.speechSynthesis.cancel()
			} catch {
				// Nothing to cancel.
			}
		},

		/**
		 * An approval card's title: the tool's name after the widget's prefix.
		 *
		 * @param {object} approval The approval.
		 * @return {string} The title.
		 * @spec openspec/changes/ai-chat-approval-wording/specs/ai-chat-approval-wording/spec.md#requirement-an-app-can-word-the-approval-card
		 */
		approvalTitle(approval) {
			const prefix = this.approvalWording.titlePrefix
			return prefix ? `${prefix} ${approval.title}` : approval.title
		},

		/**
		 * Record the owner's decision on an approval, then let the agent carry on.
		 *
		 * Posts to the approval's OWN `resolveUrl` rather than to a URL built
		 * here, which is what keeps this generic — a new approval kind supplies
		 * its endpoint and this code is unchanged. The endpoint is the existing
		 * owner-only one, so "only the owner decides" is enforced in one place
		 * and is not re-implemented for the chat.
		 *
		 * On a grant the agent is nudged to continue: it stopped because it could
		 * not proceed, and making the user retype their request would be the
		 * whole point of deciding in the chat, lost.
		 *
		 * @param {object} approval The approval being decided.
		 * @param {string} decision 'granted' or 'refused'.
		 * @return {Promise<void>}
		 */
		async onApprovalDecision(approval, decision) {
			if (this.resolvingApprovalId !== '') {
				return
			}
			this.resolvingApprovalId = approval.id

			try {
				await axios.post(approval.resolveUrl, { decision })
				this.resolvedApprovalIds = this.resolvedApprovalIds.concat([approval.id])

				if (decision === 'granted') {
					// A grant only takes effect on the NEXT turn — the agent's tool
					// set is resolved at turn assembly — so continuing is what makes
					// the new capability usable without the user repeating themselves.
					this.$emit(
						'send',
						this.cnTranslate('I approved that access. Please continue.'),
						this.selectedAgentUuid,
						[],
					)
				}
			} catch {
				// Leave the card in place: a decision that did not record must not
				// look as though it did.
				this.resolvingApprovalId = ''
				return
			}

			this.resolvingApprovalId = ''
		},

		/**
		 * Escape closes the floating window; an embedded panel is part of the
		 * page and stays.
		 *
		 * @return {void}
		 */
		onEscape() {
			if (!this.embedded) {
				this.onClose()
			}
		},

		onClose() {
			this.stopSpeaking()
			this.$emit('close')
			this.returnFocusToLauncher()
		},

		/**
		 * Put focus back on the launcher the panel was opened from (WCAG 2.2
		 * SC 2.4.3 Focus Order). The panel is hidden rather than unmounted, so
		 * without this the focused control disappears and focus falls to the
		 * document body, stranding a keyboard user at the top of the page.
		 *
		 * `fabRef` may be a component instance or a plain element, so both
		 * shapes are accepted.
		 *
		 * @return {void}
		 */
		returnFocusToLauncher() {
			const el = this.fabRef?.$el ?? this.fabRef
			if (el && typeof el.focus === 'function') {
				el.focus()
			}
		},

		/**
		 * A link as the user reads it: its label, or its id when the label
		 * was not known at link time.
		 *
		 * @param {{id: string, label?: string}} link The link.
		 * @return {string} The text shown for it.
		 * @spec openspec/changes/ai-chat-sessions-about-the-page/specs/ai-companion/spec.md
		 */
		linkLabel(link) {
			return (link.label || '').trim() || String(link.id)
		},

		/**
		 * Remove one link from the open session. On success the session
		 * leaves the scoped list when the link was what put it there.
		 *
		 * @param {{type: string, id: string}} link The link to remove.
		 * @return {Promise<void>}
		 * @spec openspec/changes/ai-chat-sessions-about-the-page/specs/ai-companion/spec.md
		 */
		async removeLink(link) {
			const uuid = this.activeConversationUuid
			if (!uuid) {
				return
			}
			this.linkRemoveError = false
			try {
				await axios.delete(sessionLinksUrl(this.chatAppId, uuid), { params: { type: link.type, id: link.id } })
			} catch {
				this.linkRemoveError = true
				return
			}
			const without = (conv) => (conv.uuid !== uuid
				? conv
				: { ...conv, links: (conv.links || []).filter((l) => !(l.type === link.type && String(l.id) === String(link.id))) })
			this.conversations = this.conversations.map(without)
			const scope = this.contextLink
			if (scope && scope.type === link.type && scope.id === String(link.id)) {
				this.scopedConversations = this.scopedConversations.filter((conv) => conv.uuid !== uuid)
			} else {
				this.scopedConversations = this.scopedConversations.map(without)
			}
		},

		/**
		 * A conversation's menu label, trimmed to keep the menu one line per row.
		 *
		 * @param {{title: string, uuid: string}} conversation The conversation.
		 * @return {string} Display label.
		 */
		conversationLabel(conversation) {
			const title = (conversation.title || '').trim() || this.cnTranslate('Untitled conversation')

			return title.length > MENU_TITLE_MAX
				? `${title.slice(0, MENU_TITLE_MAX - 1)}…`
				: title
		},

		/**
		 * Re-emit CnAiInput's `{ text, attachments }` payload up to
		 * CnAiCompanion, which owns the stream composable, adding the
		 * currently-selected agent uuid (this panel's own picker state).
		 *
		 * @param {{text: string, attachments: Array<{path: string, name: string}>}} payload CnAiInput's send payload.
		 */
		onSend({ text, attachments }) {
			this.$emit('send', text, this.selectedAgentUuid, attachments, this.turnScope)
		},

		/**
		 * Remove the scope chip: the next turns search everything again.
		 *
		 * @return {void}
		 */
		removeScope() {
			if (this.turnScope !== null) {
				this.removedScopeFileId = this.turnScope.fileId
			}
		},

		onNewChat() {
			this.activeView = 'chat'
			if (this.isOnNewChatScreen) {
				return
			}
			this.activeConversationUuid = null
			this.$emit('new-thread')
		},

		onAgentSelected(uuid) {
			this.agentPickedByUser = true
			this.selectedAgentUuid = uuid
		},

		onConversationSelect(uuid) {
			this.activeConversationUuid = uuid
			this.activeView = 'chat'
			this.$emit('load-conversation', uuid)
		},

		/**
		 * Keep the panel's own conversation list (feeding both the sessions menu
		 * and the history view) in sync after an inline rename/describe save,
		 * without a full refetch.
		 *
		 * @param {{uuid: string, title: string, description: string}} payload Renamed fields.
		 */
		onConversationRenamed({ uuid, title, description }) {
			const index = this.conversations.findIndex((conv) => conv.uuid === uuid)
			if (index !== -1) {
				this.conversations.splice(index, 1, { ...this.conversations[index], title, description })
			}
		},

		/**
		 * Fetch the agent list for the agent menu. Defaults the selection to the
		 * first agent this page has a use for, which is the same subset the menu
		 * shows: `relevantAgentOptions`. The agents API has no "default agent"
		 * indicator to prefer instead (verified against hermiq's
		 * AgentsController::index()/serializeAgent()), so page relevance is the
		 * best signal available.
		 *
		 * Defaulting to the raw first agent instead, as this did, is not a
		 * cosmetic difference. On a Buildiq page it handed the user an agent
		 * holding no Buildiq tools, so the first thing the assistant did was
		 * fail to do the one thing the page is for, and the fix was a settings
		 * menu the user had no reason to open. `relevantAgentOptions` already
		 * falls back to every agent when nothing matches, so on a page with no
		 * relevant agent this still selects exactly what it selected before.
		 *
		 * Degrades gracefully on failure: the menu shows an inline notice but
		 * the rest of the window (history, message input) stays usable.
		 *
		 * @returns {Promise<void>}
		 */
		async fetchAgents() {
			this.agentsLoading = true
			this.agentsFetchError = false
			try {
				const response = await axios.get(agentsUrl(this.chatAppId))
				const data = response.data
				const list = Array.isArray(data) ? data : (data.results || [])
				this.agents = list
				if (!this.selectedAgentUuid && list.length > 0) {
					const preferred = this.defaultAgentOption || this.relevantAgentOptions[0]
					this.selectedAgentUuid = (preferred && preferred.id) || list[0].uuid || list[0].id || null
				}
			} catch {
				this.agentsFetchError = true
				this.agents = []
			} finally {
				this.agentsLoading = false
			}
		},

		/**
		 * Fetch the caller's sessions about the page's file or record, with
		 * the label the list is headed with. No context, or a failed call,
		 * leaves the scoped list empty, so the menu shows the unscoped one.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/changes/ai-chat-sessions-about-the-page/specs/ai-companion/spec.md
		 */
		async fetchScopedConversations() {
			const scope = this.contextLink
			if (scope === null) {
				this.scopedConversations = []
				this.sessionScopeLabel = ''
				return
			}
			try {
				const response = await axios.get(conversationsUrl(this.chatAppId), {
					params: { limit: 50, linkedType: scope.type, linkedId: scope.id },
				})
				const data = response.data || {}
				const list = Array.isArray(data) ? data : (data.results || [])
				const current = this.contextLink
				if (current === null || current.type !== scope.type || current.id !== scope.id) {
					return
				}
				this.scopedConversations = list.map(normalizeConversation)
				this.sessionScopeLabel = (data.scope && typeof data.scope.label === 'string') ? data.scope.label : ''
			} catch {
				this.scopedConversations = []
				this.sessionScopeLabel = ''
			}
		},

		/**
		 * Fetch the caller's conversations once, feeding both the sessions menu's
		 * recent entries (top 5) and the history view's full searchable list — a
		 * single fetch keeps both surfaces consistent.
		 *
		 * @returns {Promise<void>}
		 */
		async fetchConversations() {
			this.conversationsLoading = true
			this.conversationsFetchError = false
			try {
				const response = await axios.get(conversationsUrl(this.chatAppId), { params: { limit: 50 } })
				const data = response.data
				const list = Array.isArray(data) ? data : (data.results || data.conversations || [])
				this.conversations = list.map(normalizeConversation)
			} catch {
				this.conversationsFetchError = true
				this.conversations = []
			} finally {
				this.conversationsLoading = false
			}
		},
	},
}
</script>

<style>
/* The window itself. Fixed, anchored to the same corner as the launcher hex,
   and sized to sit comfortably on a laptop viewport without covering the
   host application it is a guest on.

   `!important` is deliberate and matches CnAiFloatingButton's reasoning: this
   markup lands inside third-party apps whose stylesheets we do not control. */
.cn-ai-chat-window {
	position: fixed !important;
	z-index: 9001 !important; /* above the launcher hex (9000) */
	display: flex !important;
	flex-direction: column !important;
	width: 380px;
	max-width: calc(100vw - 32px);
	height: 600px;
	max-height: calc(100vh - 160px);
	/* NOT `overflow: hidden` — the pointer below is drawn outside this box and
	   would be clipped away. The rounded corners are held by the titlebar and
	   input rows clipping their own ends instead. */
	border: 1px solid var(--color-border, #d0d0d0);
	border-radius: 12px;
	background: var(--color-background-hover, #f5f5f5);
	box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);

	/* ⚠️ THE POINTER IS AIMED AT THE HEX, and this number is the only thing
	   keeping it there. The hex is 52px wide at a 48px inset, so its centre is
	   48 + 26 = 74px from the viewport edge. The window sits at a 44px inset, so
	   the pointer's centre must be 74 - 44 = 30px in from the window's edge; the
	   triangle is 22px wide, so its leading edge is 30 - 11 = 19px.

	   Change the hex size, the hex inset, or the window inset and this is wrong
	   — the arrow points at empty space beside the button, which reads as a
	   rendering bug rather than a measurement one. */
	--cn-ai-pointer-offset: 19px;
}

/* Anchored ABOVE the hex and inboard of it.
 *
 * The hex sits at a 48px side inset and 36px up (see CnAiFloatingButton) to
 * clear the host application's own bottom-right chrome — an office editor puts a
 * zoom control and a status bar exactly there. The window clears the hex itself:
 * 36px + 60px tall = 96px, plus the 12px pointer whose tip meets the hex's point
 * = 108px.
 *
 * The pointer offset these lean on is declared with the rest of the window's
 * own properties above, not repeated here — a second `.cn-ai-chat-window` block
 * is a duplicate selector, and the two halves drift the moment someone edits the
 * one they happen to find first. */
.cn-ai-chat-window--bottom-right {
	right: 44px;
	bottom: 108px;
}

.cn-ai-chat-window--bottom-left {
	left: 44px;
	bottom: 108px;
}

.cn-ai-chat-window--top-right {
	top: 108px;
	right: 44px;
}

.cn-ai-chat-window--top-left {
	top: 108px;
	left: 44px;
}

/* Embedded: a panel in the page's flow (a detail page tab), not a window over
   it. It fills its container's width and takes no pointer, since no position
   class is set. The doubled class outranks the window's `!important` rules. */
.cn-ai-chat-window.cn-ai-chat-window--embedded {
	position: relative !important;
	z-index: auto !important;
	width: auto;
	max-width: none;
	height: 520px;
	max-height: none;
	box-shadow: none;
}

/* The pointer: a white triangle under the window, aimed at the hex, so the
   window reads as speech FROM the launcher rather than as an unrelated panel
   that happened to appear. Built from two stacked triangles — the lower one is
   the border colour and sits 1px further down, which is what gives the visible
   1px edge along the two diagonals. `overflow: hidden` on the window would clip
   these, which is why the window does not use it. */
.cn-ai-chat-window--bottom-right::after,
.cn-ai-chat-window--bottom-left::after,
.cn-ai-chat-window--bottom-right::before,
.cn-ai-chat-window--bottom-left::before {
	position: absolute;
	top: 100%;
	width: 0;
	height: 0;
	content: '';
	border-right: 11px solid transparent;
	border-left: 11px solid transparent;
}

/* Border layer, 1px lower and 1px wider than the fill. */
.cn-ai-chat-window--bottom-right::before,
.cn-ai-chat-window--bottom-left::before {
	border-top: 12px solid var(--color-border, #d0d0d0);
}

/* Fill layer, in the titlebar's white so the pointer belongs to the chrome. */
.cn-ai-chat-window--bottom-right::after,
.cn-ai-chat-window--bottom-left::after {
	margin-top: -1px;
	border-top: 12px solid var(--color-main-background, #ffffff);
}

.cn-ai-chat-window--bottom-right::before,
.cn-ai-chat-window--bottom-right::after {
	right: var(--cn-ai-pointer-offset);
}

.cn-ai-chat-window--bottom-left::before,
.cn-ai-chat-window--bottom-left::after {
	left: var(--cn-ai-pointer-offset);
}

/* White titlebar over the light-grey body — the one contrast that tells a
   guest window's chrome apart from its content. */
.cn-ai-chat-window__titlebar {
	display: flex;
	flex: 0 0 auto;
	align-items: center;
	gap: 8px;
	padding: 4px 8px;
	border-bottom: 1px solid var(--color-border, #d0d0d0);
	/* Clips its own top corners, since the window can no longer use
	   `overflow: hidden` (it would eat the pointer). */
	border-radius: 11px 11px 0 0;
	background: var(--color-main-background, #ffffff);
}

.cn-ai-chat-window__controls {
	display: flex;
	flex: 0 0 auto;
	align-items: center;
	gap: 2px;
}

/* The agent's identity, after the controls. `min-width: 0` + ellipsis so a
   long agent name shortens instead of pushing the controls off the edge. */
.cn-ai-chat-window__identity {
	display: flex;
	flex: 1 1 auto;
	gap: 6px;
	align-items: center;
	min-width: 0;
}

.cn-ai-chat-window__identity-icon {
	flex: 0 0 auto;
	color: var(--color-primary-element, #21468b);
}

.cn-ai-chat-window__identity-name {
	overflow: hidden;
	font-weight: 600;
	white-space: nowrap;
	text-overflow: ellipsis;
}

.cn-ai-chat-window__body {
	display: flex;
	flex: 1 1 auto;
	flex-direction: column;
	min-height: 0; /* allow flex children to shrink past their content size */
}

.cn-ai-chat-window__body--history {
	overflow-y: auto;
	padding: 8px;
}

.cn-ai-chat-window__messages {
	flex: 1 1 auto;
	min-height: 0;
	overflow-y: auto;
	padding: 8px;
}

/* Approvals sit between the transcript and the composer: the last thing read
   before the box you would otherwise type into, which is where a blocked
   agent's request belongs. */
.cn-ai-chat-window__approvals {
	display: flex;
	flex-direction: column;
	gap: 8px;
	margin: 0;
	padding: 8px 12px 0;
	list-style: none;
}

.cn-ai-approval {
	padding: 10px 12px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large, 12px);
	background: var(--color-main-background);
}

.cn-ai-approval__head {
	display: flex;
	align-items: center;
	gap: 8px;
}

.cn-ai-approval__title {
	flex: 1;
	font-weight: 600;
	overflow-wrap: anywhere;
}

/* The reach is the fact the decision rests on, so it reads as a label rather
   than as part of the agent's prose. */
.cn-ai-approval__reach {
	flex-shrink: 0;
	padding: 1px 8px;
	border-radius: 12px;
	background: var(--color-background-dark);
	font-size: 11px;
	text-transform: uppercase;
	letter-spacing: .04em;
}

.cn-ai-approval__reason {
	margin: 6px 0 0;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-ai-approval__actions {
	display: flex;
	gap: 8px;
	margin-top: 10px;
}

.cn-ai-chat-window__error {
	flex: 0 0 auto;
	margin: 0;
	padding: 8px 12px;
	color: var(--color-error-text, #a10000);
	background: var(--color-error-hover, #f7e5e5);
	font-size: 0.9em;
}

.cn-ai-chat-window__note {
	display: flex;
	gap: 10px;
	align-items: flex-start;
	margin: 0 8px 8px;
	padding: 10px 14px;
	border-radius: 10px;
	background: var(--color-primary-element-light, #eaf0f7);
	color: var(--color-primary-element-light-text, #234a78);
	font-size: 14px;
	line-height: 1.5;
}

/* The icon font's own align-self: center would centre it on a long note. */
.cn-ai-chat-window__note-icon {
	flex: none;
	align-self: flex-start;
	margin-top: 1px;
}

/* The scope chip above the composer: what the next turn is about. */
.cn-ai-chat-window__scope {
	display: inline-flex;
	align-self: flex-start;
	align-items: center;
	gap: 4px;
	margin: 0 8px 8px;
	padding: 2px 4px 2px 12px;
	border-radius: var(--border-radius-pill, 16px);
	background: var(--color-primary-element-light, #eaf0f7);
	color: var(--color-primary-element-light-text, #234a78);
	font-size: 13px;
}

.cn-ai-chat-window__scope-remove {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	min-width: 24px;
	min-height: 24px;
	margin: 0;
	padding: 0;
	border: none;
	border-radius: 50%;
	background: transparent;
	color: inherit;
	cursor: pointer;
}

.cn-ai-chat-window__scope-remove:hover,
.cn-ai-chat-window__scope-remove:focus-visible {
	background: var(--color-background-hover, rgba(0, 0, 0, .06));
}

/* A titled panel is the body of its card: the card draws border and corners. */
.cn-ai-chat-window.cn-ai-chat-window--titled {
	border: 0;
	border-radius: 0;
	background: transparent;
}

.cn-ai-chat-window--titled .cn-ai-chat-window__input {
	padding: 0;
	border-top: 0;
	border-radius: 0;
	background: transparent;
}

/* In a card the panel's body takes the card's 16px 18px inset. */
.cn-ai-chat-window--titled .cn-ai-chat-window__messages {
	padding: 16px 18px;
}

.cn-ai-chat-window--titled .cn-ai-chat-window__note {
	margin: 0 18px 16px;
}

.cn-ai-chat-window__input {
	flex: 0 0 auto;
	padding: 8px;
	border-top: 1px solid var(--color-border, #d0d0d0);
	/* Mirrors the titlebar: clips its own bottom corners. */
	border-radius: 0 0 11px 11px;
	background: var(--color-main-background, #ffffff);
}

/* The approved-assistant mark: same colour pair as the panel body. */
.cn-ai-chat-window--has-mark .cn-ai-chat-window__input {
	border-radius: 0;
}

.cn-ai-chat-window__mark {
	flex: 0 0 auto;
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 6px 12px;
	border-top: 1px solid var(--color-border, #d0d0d0);
	border-radius: 0 0 11px 11px;
	background: var(--color-main-background, #ffffff);
	color: var(--color-main-text, #222222);
	font-size: 0.85em;
}

.cn-ai-chat-window__mark-logo {
	max-height: 24px;
	width: auto;
}

/* ── The pop animation ──────────────────────────────────────────────────────
 *
 * Scale + fade, with `transform-origin` at the corner the hex sits under, so the
 * window converges on the launcher. 0.14 rather than 0 as the start scale: a
 * true zero briefly renders a 0x0 box that some engines treat as invisible for
 * hit-testing, and the tiny non-zero keeps the transition interruptible if the
 * user toggles the hex twice quickly.
 *
 * Leave is faster than enter (140ms vs 180ms) — dismissal should feel immediate,
 * while appearance can afford to be seen. */
.cn-ai-chat-window-pop-bottom-right-enter-active,
.cn-ai-chat-window-pop-bottom-left-enter-active,
.cn-ai-chat-window-pop-top-right-enter-active,
.cn-ai-chat-window-pop-top-left-enter-active {
	transition: transform 0.18s cubic-bezier(0.2, 0.9, 0.3, 1.2), opacity 0.14s ease-out;
}

.cn-ai-chat-window-pop-bottom-right-leave-active,
.cn-ai-chat-window-pop-bottom-left-leave-active,
.cn-ai-chat-window-pop-top-right-leave-active,
.cn-ai-chat-window-pop-top-left-leave-active {
	transition: transform 0.14s ease-in, opacity 0.12s ease-in;
}

.cn-ai-chat-window-pop-bottom-right-enter,
.cn-ai-chat-window-pop-bottom-right-enter-from,
.cn-ai-chat-window-pop-bottom-right-leave-to {
	transform: scale(0.14);
	transform-origin: calc(100% - var(--cn-ai-pointer-offset) - 11px) 100%;
	opacity: 0;
}

.cn-ai-chat-window-pop-bottom-left-enter,
.cn-ai-chat-window-pop-bottom-left-enter-from,
.cn-ai-chat-window-pop-bottom-left-leave-to {
	transform: scale(0.14);
	transform-origin: calc(var(--cn-ai-pointer-offset) + 11px) 100%;
	opacity: 0;
}

.cn-ai-chat-window-pop-top-right-enter,
.cn-ai-chat-window-pop-top-right-enter-from,
.cn-ai-chat-window-pop-top-right-leave-to {
	transform: scale(0.14);
	transform-origin: calc(100% - var(--cn-ai-pointer-offset) - 11px) 0%;
	opacity: 0;
}

.cn-ai-chat-window-pop-top-left-enter,
.cn-ai-chat-window-pop-top-left-enter-from,
.cn-ai-chat-window-pop-top-left-leave-to {
	transform: scale(0.14);
	transform-origin: calc(var(--cn-ai-pointer-offset) + 11px) 0%;
	opacity: 0;
}

/* Someone who asked not to be moved gets the window without the flight. */
@media (prefers-reduced-motion: reduce) {
	.cn-ai-chat-window-pop-bottom-right-enter-active,
	.cn-ai-chat-window-pop-bottom-left-enter-active,
	.cn-ai-chat-window-pop-top-right-enter-active,
	.cn-ai-chat-window-pop-top-left-enter-active,
	.cn-ai-chat-window-pop-bottom-right-leave-active,
	.cn-ai-chat-window-pop-bottom-left-leave-active,
	.cn-ai-chat-window-pop-top-right-leave-active,
	.cn-ai-chat-window-pop-top-left-leave-active {
		transition: opacity 0.1s linear;
	}

	.cn-ai-chat-window-pop-bottom-right-enter,
	.cn-ai-chat-window-pop-bottom-left-enter,
	.cn-ai-chat-window-pop-top-right-enter,
	.cn-ai-chat-window-pop-top-left-enter,
	.cn-ai-chat-window-pop-bottom-right-leave-to,
	.cn-ai-chat-window-pop-bottom-left-leave-to,
	.cn-ai-chat-window-pop-top-right-leave-to,
	.cn-ai-chat-window-pop-top-left-leave-to {
		transform: none;
	}
}

/* Empty state: just the agent's name and the prompt. The agent picker and the
   recent-sessions list used to live here and now live in the titlebar menus —
   on a 380px window they filled the first screen before any message did. */
.cn-ai-chat-window__start {
	display: flex;
	flex-direction: column;
	align-self: stretch;
	gap: 16px;
	width: 100%;
	margin: 0 auto;
	padding: 0 12px;
}
</style>
