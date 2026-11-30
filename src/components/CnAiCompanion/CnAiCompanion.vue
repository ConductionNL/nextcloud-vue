<!--
  CnAiCompanion — top-level mount for the AI Chat Companion widget.

  On created():
  - Issues GET /index.php/apps/{chatAppId}/api/chat/health via axios.
  - Renders nothing on non-2xx, network error, or timeout (5s).
  - Probe result cached for component lifetime.
  - Only console.info() on failure (never warn/error).

  When probe succeeds:
  - Renders CnAiFloatingButton ALWAYS — it toggles the window rather than only
    opening it, and stays visible while the window is open.
  - Loads and mounts CnAiChatPanel on the first open (always when embedded): its
    reads (agents, conversations, speech) wait for a user who opens it.
  - Renders CnAiChatPanel (when isPanelOpen) as a floating window anchored to the
    same corner as the hex, offset clear of it so both stay clickable.

  FAB and panel both hidden when cnAiContext.pageKind === 'chat'.
-->
<template>
	<div
		v-if="probeSucceeded && !isChatPage && (embedded || isPrimaryCompanion)"
		class="cn-ai-companion"
		:class="{ 'cn-ai-companion--embedded': embedded }"
		:data-testid="embedded ? 'cn-ai-companion-embedded' : 'cn-ai-companion'">
		<!--
		  The hex is rendered UNCONDITIONALLY and toggles the window.

		  It used to be `:visible="!isPanelOpen"` — the launcher vanished while
		  the thing it launched was open. Three reasons it now stays, in order of
		  weight:

		  1. It is the one control we can guarantee. The window's own close
		     button lives in markup a host page's stylesheet could hide; the hex
		     is fixed-position with explicit `!important` properties and has
		     survived every host it has been dropped into, including third-party
		     office editors.
		  2. A launcher that disappears is a dead end — the affordance you used
		     to summon something should dismiss it.
		  3. It removes a state transition: no show/hide to coordinate with the
		     window's own.

		  ⚠️ This is why the window anchors 70px from the edge: the hex is 26x30
		  at a 24px inset, and the two must not overlap or the guarantee above is
		  worth nothing.
		-->
		<CnAiFloatingButton
			v-if="!embedded"
			:visible="true"
			:position="position"
			@click="togglePanel" />
		<CnAiChatPanel
			v-if="embedded || panelMounted"
			ref="panel"
			:visible="embedded || isPanelOpen"
			:embedded="embedded"
			:titled="titled"
			:note="note"
			:inputPlaceholder="inputPlaceholder"
			:sendLabel="sendLabel"
			:approvalWording="approvalWording"
			:streamState="stream.state"
			:chatAppId="chatAppId"
			:defaultAgent="defaultAgent"
			:context="effectiveContext"
			:position="position"
			:fabRef="$refs.fabButton"
			@close="closePanel"
			@send="onSend"
			@newThread="onNewThread"
			@loadConversation="onLoadConversation"
			@menu="onMenu" />
	</div>
</template>

<script>
import axios from '@nextcloud/axios'
import { translate as t } from '@nextcloud/l10n'
import CnAiFloatingButton from './CnAiFloatingButton.vue'
import { chatHealthUrl, DEFAULT_CHAT_APP_ID } from '../../composables/aiChatConfig.js'
import { useAiChatStream } from '../../composables/useAiChatStream.js'
import { ensureTranslations } from '../../l10n/index.js'
import { isAppInstalled } from '../../utils/appInstalled.js'
import { lazyComponent } from '../../utils/lazyComponent.js'

const HEALTH_TIMEOUT = 5000

/** How many times the health probe may fail before the companion hides. */
const HEALTH_PROBE_ATTEMPTS = 3

/** Base backoff between probe attempts, multiplied by the attempt number. */
const HEALTH_RETRY_DELAY = 750

/**
 * The window key one companion claims so a second one stands down.
 *
 * On `window` rather than in module scope, because the two companions on a page
 * do not share a module instance: one comes from the host app's bundle and one
 * from a standalone bundle attached to every page. Two copies of this file are
 * loaded, so a module-level flag would be two flags and would guard nothing.
 */
const COMPANION_SINGLETON_KEY = '__cnAiCompanionPrimary'

/**
 * How long to wait before looking for a companion that cannot stand down.
 *
 * Long enough for a host app's Vue tree to boot after a standalone mount at
 * DOMContentLoaded, short enough that a user never sees two hexes settle.
 */
const LEGACY_SIBLING_DELAY = 1200

// The window loads, and mounts, on the first open: its created() reads the agents,
// the conversations and the speech capabilities, which a closed companion on every
// page of every app never needs.
const CnAiChatPanel = lazyComponent(() => import('./CnAiChatPanel.vue'), 'CnAiChatPanel')

/** Window key of the page's health probes, one per chat app, shared by every companion bundle on the page. */
const HEALTH_PROBES_KEY = '__cnAiCompanionHealthProbes'

/**
 * Probe the chat backend's health once per page and chat app.
 *
 * A page can carry two companions from two bundles (an app's own in CnAppRoot
 * and hermiq's standalone mount), and each probed on its own: two requests in
 * the page's boot burst, the later one often the page's last. The answer is kept
 * on `window`, so every companion built with this library shares one probe.
 *
 * Retries before giving up: "slow" is normal under load (see runHealthProbe).
 *
 * @param {string} chatAppId The chat backend app id.
 * @return {Promise<boolean>} Whether the backend answered 2xx.
 */
function sharedHealthProbe(chatAppId) {
	const scope = typeof window !== 'undefined' ? window : null
	const appId = chatAppId || DEFAULT_CHAT_APP_ID
	if (scope && scope[HEALTH_PROBES_KEY] && scope[HEALTH_PROBES_KEY][appId]) {
		return scope[HEALTH_PROBES_KEY][appId]
	}
	const probe = (async () => {
		for (let attempt = 1; attempt <= HEALTH_PROBE_ATTEMPTS; attempt++) {
			try {
				const response = await axios.get(chatHealthUrl(appId), {
					timeout: HEALTH_TIMEOUT,
					validateStatus: (status) => status >= 200 && status < 300,
				})
				return response.status >= 200 && response.status < 300
			} catch {
				if (attempt < HEALTH_PROBE_ATTEMPTS) {
					await new Promise((resolve) => {
						setTimeout(resolve, HEALTH_RETRY_DELAY * attempt)
					})
				}
			}
		}
		// eslint-disable-next-line no-console
		console.info(`[CnAiCompanion] chat backend "${appId}" health probe did not return 2xx `
			+ `after ${HEALTH_PROBE_ATTEMPTS} attempts — widget hidden`)
		return false
	})()
	if (scope) {
		scope[HEALTH_PROBES_KEY] = scope[HEALTH_PROBES_KEY] || {}
		scope[HEALTH_PROBES_KEY][appId] = probe
	}
	return probe
}

export default {
	name: 'CnAiCompanion',

	components: {
		CnAiFloatingButton,
		CnAiChatPanel,
	},

	inject: {
		cnAiContext: { default: null },
		hostTranslate: { from: 'cnTranslate', default: null },
	},

	/**
	 * The companion's buttons and panel ask `cnTranslate` for their labels.
	 * Mounted on another app's page (Hermiq's companion on every page) no
	 * host provides one, so a label the host leaves untranslated is read from
	 * the library's own catalogue.
	 *
	 * @return {object} The provided values.
	 * @spec openspec/changes/ai-companion-library-labels/specs/ai-chat-companion/spec.md#requirement-the-companion-reads-in-the-users-language-on-any-page
	 */
	provide() {
		ensureTranslations()
		const host = typeof this.hostTranslate === 'function' ? this.hostTranslate : null
		return {
			cnTranslate: (text, vars) => {
				const hosted = host ? host(text, vars) : text
				return hosted !== text ? hosted : t('nextcloud-vue', text, vars)
			},
		}
	},

	props: {
		/**
		 * Default position for the FAB.
		 *
		 * @type {'bottom-right'|'bottom-left'|'top-right'|'top-left'}
		 */
		position: {
			type: String,
			default: 'bottom-right',
		},

		/**
		 * Backend app id that answers the chat/health/conversation HTTP calls
		 * (`/index.php/apps/{chatAppId}/api/...`). Single configuration point for
		 * the AI Chat Companion's backend — see composables/aiChatConfig.js.
		 * Defaults to `hermiq` (the agent engine's home per hydra ADR-034
		 * "Amendment 2026-07-05"); `CnAppRoot` forwards its own `chatAppId`
		 * prop here so a consuming app can point the widget at another backend
		 * (e.g. `openregister` during its compat window) in one place.
		 *
		 * @type {string}
		 */
		chatAppId: {
			type: String,
			default: DEFAULT_CHAT_APP_ID,
		},

		/**
		 * What the user is looking at, stated by whoever mounted the companion.
		 *
		 * Inside a Conduction app, CnAppRoot provides this and the prop is
		 * unnecessary. Mounted standalone on a page belonging to another app —
		 * an office editor, the Files list — there is no provider, and the
		 * injected fallback reports `appId: 'unknown'`. The agent then has no
		 * idea what "this document" refers to and says so.
		 *
		 * Shape mirrors the injected context: `{ appId, pageKind, fileId,
		 * objectUuid, registerSlug, schemaSlug, route }`. All optional; whatever
		 * the host knows is better than 'unknown'.
		 *
		 * @type {object|null}
		 */
		context: {
			type: Object,
			default: null,
		},

		/**
		 * Render the chat as a panel of the page (a tab, a card) instead of the
		 * launcher hex and its floating window. An embedded chat is always
		 * open, has no launcher, and does not take the page's single companion
		 * slot, so the floating companion keeps working beside it.
		 *
		 * @type {boolean}
		 */
		embedded: {
			type: Boolean,
			default: false,
		},

		/**
		 * The agent to start on, by uuid or name; see CnAiChatPanel `defaultAgent`.
		 *
		 * @type {string}
		 */
		defaultAgent: {
			type: String,
			default: '',
		},

		/** An embedded chat in a card that draws its title; see CnAiChatPanel `titled`. */
		titled: {
			type: Boolean,
			default: false,
		},

		/** A line above the input, already translated. */
		note: {
			type: String,
			default: '',
		},

		/** The input's placeholder, already translated. */
		inputPlaceholder: {
			type: String,
			default: '',
		},

		/** A label on the send button, already translated. */
		sendLabel: {
			type: String,
			default: '',
		},

		/** The approval cards' wording, already translated: `titlePrefix`, `allow`, `deny`. */
		approvalWording: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Open the user's latest session about the page's record (the context's
		 * `objectUuid`) instead of an empty thread, with its pending approvals.
		 * No such session, or one about another record, leaves the thread empty.
		 */
		openSubjectSession: {
			type: Boolean,
			default: false,
		},
	},

	emits: ['menu'],

	data() {
		return {
			probeSucceeded: false,
			isPanelOpen: false,
			/** Whether the window has been opened once (it mounts then, and stays). */
			panelMounted: false,
			isPrimaryCompanion: false,
			// Cleared on unmount so a torn-down companion cannot stand itself
			// down after the fact.
			legacySiblingTimer: null,
			// The record whose session was last asked for, so it is asked once.
			openedSubjectUuid: '',
			stream: useAiChatStream(this, { chatAppId: this.chatAppId, context: this.context }),
		}
	},

	computed: {
		isChatPage() {
			const ctx = this.cnAiContext
			return ctx && ctx.pageKind === 'chat'
		},

		/**
		 * The page context the panel reasons with: the prop when a standalone
		 * mount passed one, otherwise the context CnAppRoot provides.
		 *
		 * WHY THIS EXISTS
		 * ---------------
		 * `CnAppRoot` renders `<CnAiCompanion :chatAppId="chatAppId" />` and
		 * passes NO `:context`, because it already provides `cnAiContext` for
		 * descendants to inject. This component injected it for `isChatPage`
		 * but handed the panel the raw `context` PROP, which is `null` in that
		 * arrangement — so inside every app shell the panel ran with no
		 * context at all.
		 *
		 * The panel's `relevantAgentOptions` treats an empty context as "no
		 * page to be relevant to" and returns EVERY agent, so it selected
		 * whichever agent the API happened to list first. Measured on the
		 * demo instance 2026-09-20: on `/apps/buildiq/` the companion opened
		 * as "Hydra Triage", which holds only `hydra.*` tools, and its first
		 * answer was "This agent's tool grants resolve to no tools" — while
		 * "Buildiq builder", holding all eight `buildiq_*` tools, sat unused
		 * at the bottom of the same list.
		 *
		 * A standalone mount that passes `context` explicitly still wins, so
		 * Hermiq's cross-app companion is unaffected.
		 *
		 * @return {object|null} The context to reason with.
		 */
		effectiveContext() {
			return this.context || this.cnAiContext || null
		},

		/**
		 * The record whose session to open: the context's `objectUuid` once the
		 * backend answered, when the companion opts in; '' otherwise.
		 *
		 * @return {string} The record's uuid or ''.
		 * @spec openspec/changes/ai-chat-opens-the-subject-session/specs/ai-companion/spec.md#requirement-an-embedded-chat-may-open-the-users-session-about-the-pages-record
		 */
		subjectUuid() {
			const uuid = this.effectiveContext && this.effectiveContext.objectUuid
			return (this.openSubjectSession && this.probeSucceeded && typeof uuid === 'string') ? uuid : ''
		},
	},

	watch: {
		/**
		 * Open the session about the record once it is known, once per record.
		 *
		 * @param {string} uuid The record's uuid or ''.
		 * @spec openspec/changes/ai-chat-opens-the-subject-session/specs/ai-companion/spec.md#requirement-an-embedded-chat-may-open-the-users-session-about-the-pages-record
		 */
		subjectUuid(uuid) {
			if (uuid !== '' && uuid !== this.openedSubjectUuid) {
				this.openedSubjectUuid = uuid
				this.stream.loadSubjectSession(uuid)
			}
		},
	},

	created() {
		this.runHealthProbe()
	},

	beforeUnmount() {
		if (this.legacySiblingTimer !== null) {
			clearTimeout(this.legacySiblingTimer)
			this.legacySiblingTimer = null
		}

		this.releaseSingleton()
	},

	methods: {
		/**
		 * Stand down if another companion is on the page that cannot stand down.
		 *
		 * 🔴 THE WINDOW FLAG ONLY BINDS INSTANCES THAT CHECK IT. Measured on a
		 * live instance after shipping the flag: still TWO hexes, stacked at the
		 * same coordinates — one from `#openregister` (the host app's own bundle,
		 * built against an older version of this library) and one from
		 * `#hermiq-companion-root` (the standalone mount, built against the new
		 * one). The old bundle never reads the flag, so it renders regardless,
		 * and the guarded instance had already claimed the slot and rendered too.
		 *
		 * The library fix alone therefore does not reach a page until EVERY app
		 * on it has rebuilt — which is not something a user with a double hex
		 * can wait for. So the instance that CAN yield does.
		 *
		 * Deferred rather than checked at mount, because order is against us: a
		 * standalone companion mounts at DOMContentLoaded and the host app's Vue
		 * tree boots after it, so at mount time there is nothing to see.
		 *
		 * When both companions carry this guard the flag has already stopped the
		 * second one, so this never fires — it is strictly a bridge for mixed
		 * versions, and it costs one timeout.
		 */
		yieldToACompanionThatCannotYield() {
			if (typeof document === 'undefined' || this.isPrimaryCompanion !== true || this.embedded) {
				return
			}

			this.legacySiblingTimer = setTimeout(() => {
				this.legacySiblingTimer = null

				const rendered = document.querySelectorAll('[data-testid="cn-ai-companion"]')
				if (rendered.length <= 1) {
					return
				}

				for (const el of rendered) {
					if (el !== this.$el) {
						// Yield to it: the host app's own companion sits inside
						// that app's tree and carries its page context, which a
						// standalone mount can only approximate.
						this.releaseSingleton()
						this.isPrimaryCompanion = false
						return
					}
				}
			}, LEGACY_SIBLING_DELAY)
		},

		/**
		 * Claim the page's single companion slot, or stand down.
		 *
		 * 🔴 TWO COMPANIONS ON ONE PAGE IS A REACHABLE STATE, and it was reached:
		 * `CnAppRoot` renders a companion for any app that sets `aiCompanion`,
		 * while a host app can also mount one standalone on every page of the
		 * instance (Hermiq does exactly this, so the assistant reaches
		 * third-party office editors that have no CnAppRoot of ours). On any
		 * page that has both, the user saw TWO hexes stacked a few pixels apart
		 * — the two mounts pick up different bundled stylesheets, so they do not
		 * even land in the same place.
		 *
		 * The guard lives HERE, in the component, rather than in each host's
		 * mount script, because only the component knows how many of itself
		 * exist. A host-side check cannot see a sibling that mounts later: the
		 * standalone script runs at DOMContentLoaded and the app's own Vue tree
		 * boots after it, so whichever check runs first sees nothing and both
		 * render.
		 *
		 * First to claim wins and the rest render nothing, except that the
		 * app's own companion (with an injected `cnAiContext`) always takes the
		 * slot from a standalone one: the health probes race, so "first" is
		 * not stable, and the app's own carries the page context.
		 *
		 * @return {void}
		 */
		claimSingleton() {
			// 🔴 CLAIMED ONLY WHEN THIS INSTANCE WOULD ACTUALLY RENDER.
			//
			// An earlier version claimed in `created()`, before the health probe
			// had answered — so a companion whose probe FAILED still took the
			// slot and stood the other one down, turning "one companion" into
			// NONE. Measured on a slow instance, where the probe's 3×5s budget
			// is genuinely marginal: the slot was claimed and nothing rendered.
			//
			// Claiming late is also why the claim is not in a `watch` on the
			// window key: the slot is contended exactly once per page, at the
			// moment each candidate learns it can render.
			if (this.probeSucceeded !== true || this.isChatPage === true || this.embedded) {
				return
			}

			const scope = typeof window !== 'undefined' ? window : null
			if (scope === null) {
				// No window (SSR, a bare unit test): nothing else can be
				// rendering, so this instance is the only one by definition.
				this.isPrimaryCompanion = true
				return
			}

			if (scope[COMPANION_SINGLETON_KEY] === null || scope[COMPANION_SINGLETON_KEY] === undefined) {
				scope[COMPANION_SINGLETON_KEY] = this
				this.isPrimaryCompanion = true
				return
			}

			const holder = scope[COMPANION_SINGLETON_KEY]
			if (holder !== this && this.cnAiContext && !holder.cnAiContext) {
				// The app's own companion (inside a CnAppRoot, with the page's
				// context) outranks a standalone mount, whichever probe answered
				// first; the holder's flag is set directly so a standalone built
				// on an older copy of this library stands down too.
				holder.isPrimaryCompanion = false
				scope[COMPANION_SINGLETON_KEY] = this
				this.isPrimaryCompanion = true
				return
			}

			this.isPrimaryCompanion = holder === this
		},

		/**
		 * Give the slot back, but only if this instance is holding it.
		 *
		 * Checked rather than cleared unconditionally: a second, standing-down
		 * instance unmounting must not release the slot the FIRST one is still
		 * using, which would let a third mount render alongside it.
		 *
		 * @return {void}
		 */
		releaseSingleton() {
			const scope = typeof window !== 'undefined' ? window : null
			if (scope !== null && scope[COMPANION_SINGLETON_KEY] === this) {
				scope[COMPANION_SINGLETON_KEY] = null
			}
		},

		/**
		 * Ask the chat backend whether it can answer, and render only if so.
		 *
		 * Skipped without a request when the backend app is not installed for
		 * this user.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/changes/no-calls-to-missing-apps-and-presence-beacon/specs/ai-companion/spec.md#requirement-the-companion-does-not-probe-a-backend-that-is-not-installed
		 */
		async runHealthProbe() {
			// RETRY before hiding. A single probe makes the whole companion
			// disappear on one slow response, and "slow" is normal: measured on a
			// busy instance (load 48) the health endpoint answered in well under a
			// second, but the request still lost its 5s budget to contention. The
			// failure mode is the worst kind — the widget is simply absent, with
			// nothing on screen saying why, and a reload usually "fixes" it, which
			// is what makes it read as flakiness rather than as a probe result.
			//
			// A backend that is genuinely down fails all attempts and is still
			// reported; this only stops one unlucky request from deciding.
			//
			// 🔴 NO PROBE AT AN APP THAT IS NOT THERE. Nextcloud already tells
			// the page which apps the user has (`OC.appswebroots`), so asking a
			// missing backend for its health is a guaranteed 404, three times
			// per page, in every console. Measured on cloud.conduction.nl
			// (round-5 check): hermiq not installed, three
			// `/apps/hermiq/api/chat/health` 404s on every pipelinq and dossiq
			// page. Hidden either way; now hidden without the requests.
			if (!isAppInstalled(this.chatAppId || DEFAULT_CHAT_APP_ID)) {
				this.probeSucceeded = false
				return
			}

			this.probeSucceeded = await sharedHealthProbe(this.chatAppId)
			if (this.probeSucceeded) {
				// Contend for the page's single slot only now, with a
				// backend that answered. See claimSingleton().
				this.claimSingleton()
				// A companion built against an older version of this library
				// cannot read the flag above, so look for one shortly.
				this.yieldToACompanionThatCannotYield()
			}
		},

		/**
		 * The hex's own handler: open when closed, close when open.
		 *
		 * The launcher stays visible while the window is open (see the template),
		 * so it has to answer for both directions rather than only opening.
		 *
		 * @return {void}
		 */
		togglePanel() {
			if (this.isPanelOpen) {
				this.closePanel()
				return
			}

			this.openPanel()
		},

		openPanel() {
			this.panelMounted = true
			this.isPanelOpen = true
			// The window loads on the first open; focus its input once it is there.
			Promise.resolve(CnAiChatPanel.__cnLazy.load()).then(() => {
				this.$nextTick(() => {
					if (this.$refs.panel && this.$refs.panel.$refs && this.$refs.panel.$refs.input) {
						this.$refs.panel.$refs.input.focus()
					}
				})
			})
		},

		closePanel() {
			this.isPanelOpen = false
		},

		onSend(text, agentUuid, attachments, scope = null) {
			this.stream.send(text, { agentUuid, attachments, scope }).catch((err) => {
				// Stream errors are tracked in stream.state.error — no extra handling needed
				// eslint-disable-next-line no-console
				console.info('[CnAiCompanion] send error:', err?.message)
			})
		},

		onNewThread() {
			this.stream.startNewThread()
		},

		onLoadConversation(uuid) {
			this.stream.loadConversation(uuid)
		},

		/**
		 * Passes a titled panel's session controls on to the host card.
		 *
		 * @param {Array} actions The panel's controls as menu actions
		 */
		onMenu(actions) {
			/**
			 * @event menu The session controls of a titled panel, for its card's menu.
			 */
			this.$emit('menu', actions)
		},
	},
}
</script>

<style>
.cn-ai-companion {
	/*
	 * display: contents removes this wrapper from the layout tree so the
	 * embedded NcAppSidebar inherits NcContent as its flex parent — required
	 * for the sidebar to slide in from the RIGHT edge. The FAB is itself
	 * position:fixed so it positions independently of the wrapper's box.
	 *
	 * !important is intentional: webpack pulls in BOTH the old (position:
	 * fixed) and new (display: contents) rules from the package's CJS and
	 * ESM builds; without !important the old rule wins the cascade and the
	 * sidebar renders at the left.
	 */
	display: contents !important;
	position: static !important;
}
</style>
