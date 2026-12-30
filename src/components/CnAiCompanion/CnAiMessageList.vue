<!--
  CnAiMessageList — renders a list of conversation messages.

  Roles: 'user' (right-aligned, plain text), 'assistant' (left-aligned, NcRichText),
  'system' (centered, subdued). Tool-calls / tool-results rendered inline, collapsed
  by default and expandable on click.

  The assistant message container has aria-live="polite" for screen-reader streaming.
-->
<template>
	<div class="cn-ai-message-list" data-testid="cn-ai-message-list">
		<!-- Empty state -->
		<div v-if="messages.length === 0" class="cn-ai-message-list__empty">
			<slot name="empty" />
		</div>

		<div
			v-for="(message, index) in messages"
			:key="index"
			class="cn-ai-message-list__item"
			:class="[`cn-ai-message-list__item--${message.role}`]">
			<!-- System message -->
			<div v-if="message.role === 'system'" class="cn-ai-message-list__system-text">
				{{ message.content }}
			</div>

			<!-- User message — plain text, no markdown -->
			<div v-else-if="message.role === 'user'" class="cn-ai-message-list__bubble cn-ai-message-list__bubble--user">
				<span class="cn-ai-message-list__user-text">{{ message.content }}</span>
				<ul
					v-if="hasAttachments(message)"
					class="cn-ai-message-list__attachments"
					data-testid="cn-ai-message-attachments">
					<li v-for="(file, fIdx) in message.attachments" :key="fIdx" class="cn-ai-message-list__attachment-item">
						<a
							v-if="fileHref(file)"
							class="cn-ai-message-list__chip"
							:href="fileHref(file)"
							target="_blank"
							rel="noopener noreferrer">{{ file.name }}</a>
						<span v-else class="cn-ai-message-list__chip">{{ file.name }}</span>
					</li>
				</ul>
			</div>

			<!-- Assistant message — markdown via NcRichText + tool calls -->
			<div
				v-else
				class="cn-ai-message-list__bubble cn-ai-message-list__bubble--assistant"
				aria-live="polite">
				<!--
				  `use-markdown` alone renders INLINE syntax only — bold, italic,
				  links — which is why a model's answer showed bold headings while
				  its tables arrived as raw pipes and dashes. `use-extended-markdown`
				  is the prop that turns on the block syntax (tables, headings,
				  lists, code blocks), and an agent answering with data reaches for
				  a table constantly.
				-->
				<p
					v-for="(notice, nIdx) in (message.attachmentNotices || [])"
					:key="'notice-' + nIdx"
					class="cn-ai-message-list__notice"
					data-testid="cn-ai-message-notice">
					{{ notice }}
				</p>

				<NcRichText
					v-if="message.content"
					:text="message.content"
					:useMarkdown="true"
					:useExtendedMarkdown="true" />

				<!-- Files the answer brought back: images as previews, the rest as chips. -->
				<ul
					v-if="hasAttachments(message)"
					class="cn-ai-message-list__attachments"
					data-testid="cn-ai-message-attachments">
					<li v-for="(file, fIdx) in message.attachments" :key="fIdx" class="cn-ai-message-list__attachment-item">
						<a
							v-if="isImage(file)"
							class="cn-ai-message-list__thumb"
							:href="fileHref(file)"
							target="_blank"
							rel="noopener noreferrer">
							<img
								:src="previewSrc(file)"
								:alt="file.name"
								loading="lazy">
						</a>
						<a
							v-else-if="fileHref(file)"
							class="cn-ai-message-list__chip"
							:href="fileHref(file)"
							target="_blank"
							rel="noopener noreferrer">{{ fileLabel(file) }}</a>
						<span v-else class="cn-ai-message-list__chip">{{ file.name }}</span>
					</li>
				</ul>

				<!--
				  The sources the answer cites, in citation order: marker [n] is
				  the n-th entry. A file source opens the file; any other source
				  shows its name only.
				-->
				<div
					v-if="hasSources(message)"
					class="cn-ai-message-list__sources"
					data-testid="cn-ai-message-sources">
					<span class="cn-ai-message-list__sources-head">{{ cnTranslate('Sources') }}</span>
					<ol class="cn-ai-message-list__source-list">
						<li
							v-for="(source, sIdx) in message.sources"
							:key="'source-' + sIdx"
							class="cn-ai-message-list__source">
							<span class="cn-ai-message-list__source-number">[{{ sIdx + 1 }}]</span>
							<a
								v-if="sourceHref(source)"
								class="cn-ai-message-list__source-name"
								:href="sourceHref(source)"
								target="_blank"
								rel="noopener noreferrer">{{ sourceName(source) }}</a>
							<span v-else class="cn-ai-message-list__source-name">{{ sourceName(source) }}</span>
							<span
								v-if="sourcePage(source)"
								class="cn-ai-message-list__source-page">{{ cnTranslate('page {page}').replace('{page}', sourcePage(source)) }}</span>
						</li>
					</ol>
				</div>

				<!-- Tool calls / results -->
				<div
					v-for="(tool, tIdx) in (message.toolCalls || [])"
					:key="tIdx"
					class="cn-ai-message-list__tool"
					:class="[{ 'cn-ai-message-list__tool--error': tool.isError }]">
					<button
						type="button"
						class="cn-ai-message-list__tool-summary"
						:aria-expanded="isToolExpanded(index, tIdx) ? 'true' : 'false'"
						@click="toggleTool(index, tIdx)">
						<ChevronDown
							:size="16"
							class="cn-ai-message-list__tool-chevron"
							:class="[{ 'cn-ai-message-list__tool-chevron--open': isToolExpanded(index, tIdx) }]" />
						{{ cnTranslate('Tool: {toolId}').replace('{toolId}', tool.toolId) }}
					</button>
					<div v-if="isToolExpanded(index, tIdx)" class="cn-ai-message-list__tool-detail">
						<pre class="cn-ai-message-list__tool-json">{{ formatToolPayload(tool) }}</pre>
					</div>
				</div>
			</div>
		</div>

		<!-- Streaming in-progress indicator (partial tokens) -->
		<div v-if="currentText" class="cn-ai-message-list__item cn-ai-message-list__item--assistant">
			<div class="cn-ai-message-list__bubble cn-ai-message-list__bubble--assistant" aria-live="polite">
				<!-- Same treatment as a finalised message, or a table would render
				     as pipes while streaming and reflow into a table at the end. -->
				<NcRichText
					:text="currentText"
					:useMarkdown="true"
					:useExtendedMarkdown="true" />
			</div>
		</div>

		<!--
		  Thinking placeholder bubble — shown while the request is in flight
		  but no streamed token has arrived yet. Local LLMs (Ollama et al.)
		  can take 10–30s before the first response so we need a visible
		  signal that something is happening; otherwise users assume the
		  chat is broken.
		-->
		<div
			v-if="isThinking"
			class="cn-ai-message-list__item cn-ai-message-list__item--assistant"
			data-testid="cn-ai-thinking">
			<div class="cn-ai-message-list__bubble cn-ai-message-list__bubble--assistant cn-ai-message-list__bubble--thinking"
				:aria-label="cnTranslate('AI is thinking')"
				role="status"
				aria-live="polite">
				<span class="cn-ai-message-list__thinking-text">{{ cnTranslate('Thinking') }}</span><span class="cn-ai-message-list__thinking-dots" aria-hidden="true"><span class="cn-ai-message-list__thinking-dot" /><span class="cn-ai-message-list__thinking-dot" /><span class="cn-ai-message-list__thinking-dot" /></span>
			</div>
		</div>
	</div>
</template>

<script>
import { generateUrl } from '@nextcloud/router'
import { NcRichText } from '@nextcloud/vue'
import ChevronDown from 'vue-material-design-icons/ChevronDown.vue'
import { sourceFileId, sourceName, sourcePage } from '../../utils/aiChatScope.js'
import { libraryTranslate } from '../../utils/libraryTranslate.js'

export default {
	name: 'CnAiMessageList',

	components: {
		NcRichText,
		ChevronDown,
	},

	inject: {
		cnTranslate: { default: () => libraryTranslate },
	},

	props: {
		/**
		 * Array of message objects: { role, content, toolCalls?, attachments?, attachmentNotices?, sources? }. `attachments` are `{ name, fileId?, mimeType?, size? }`; `attachmentNotices` are strings shown above an answer; `sources` are the answer's citations in order, `{ type, name, id?, file_id?, page? }`.
		 */
		messages: {
			type: Array,
			default: () => [],
		},

		/**
		 * Partial streaming text from the current token stream.
		 */
		currentText: {
			type: String,
			default: '',
		},

		/**
		 * Streaming/request-in-flight flag. When true AND `currentText` is
		 * empty, the component renders a "Thinking..." placeholder bubble
		 * with animated dots so users get a visible signal that a slow
		 * local LLM is still working. Computed property `isThinking` below
		 * combines the two conditions.
		 *
		 * @type {boolean}
		 */
		isStreaming: {
			type: Boolean,
			default: false,
		},
	},

	data() {
		return {
			// Which tool calls are open, keyed `message:tool` by position.
			//
			// 🔴 LOCAL, NEVER WRITTEN ONTO THE PROP. This used to set
			// `_expanded` on the tool entry inside `messages`, under a
			// comment claiming it kept a local copy. It did not: it mutated
			// the caller's array in place. Vue 3 props are shallow reactive,
			// so a write that deep is not something a re-render can rely on,
			// and the entry it wrote to belongs to whoever owns the
			// conversation. The symptom was a test that passed alone and
			// failed under load, which is what an update riding on some
			// other render looks like.
			expandedTools: {},
		}
	},

	computed: {
		/**
		 * Show the thinking placeholder only when we are actively waiting
		 * AND no token has arrived yet. Once the first token streams in,
		 * `currentText` carries the partial response and the placeholder
		 * is hidden so we don't double up.
		 *
		 * @returns {boolean}
		 */
		isThinking() {
			return this.isStreaming && (!this.currentText || this.currentText.length === 0)
		},
	},

	methods: {
		sourceName,
		sourcePage,

		/**
		 * Whether a message carries a non-empty source list.
		 *
		 * @param {object} message The message.
		 * @return {boolean} True when it has sources to show.
		 */
		hasSources(message) {
			return Array.isArray(message.sources) && message.sources.length > 0
		},

		/**
		 * The link that opens a file source in Files, or '' for any other source.
		 *
		 * @param {object} source One source of an answer.
		 * @return {string} The URL.
		 */
		sourceHref(source) {
			const fileId = sourceFileId(source)
			return fileId === null ? '' : generateUrl('/f/{id}', { id: fileId })
		},

		/**
		 * Whether a message carries a non-empty attachment list.
		 *
		 * @param {object} message The message.
		 * @return {boolean} True when it has attachments to show.
		 */
		hasAttachments(message) {
			return Array.isArray(message.attachments) && message.attachments.length > 0
		},

		/**
		 * Whether an attachment is an image Nextcloud can preview (needs a file id).
		 *
		 * @param {object} file The attachment.
		 * @return {boolean} True for an `image/*` attachment with a file id.
		 */
		isImage(file) {
			return !!file && (file.fileId !== null && file.fileId !== undefined) && typeof file.mimeType === 'string' && file.mimeType.startsWith('image/')
		},

		/**
		 * The link that opens an attachment in Files, or '' without a file id.
		 *
		 * @param {object} file The attachment.
		 * @return {string} The URL.
		 */
		fileHref(file) {
			return file && (file.fileId !== null && file.fileId !== undefined) ? generateUrl('/f/{id}', { id: file.fileId }) : ''
		},

		/**
		 * The Nextcloud preview thumbnail URL for an image attachment.
		 *
		 * @param {object} file The attachment.
		 * @return {string} The URL.
		 */
		previewSrc(file) {
			return generateUrl('/core/preview') + `?fileId=${encodeURIComponent(file.fileId)}&x=256&y=256&a=1`
		},

		/**
		 * Chip text for a non-image attachment: name, then type and size when known.
		 *
		 * @param {object} file The attachment.
		 * @return {string} The label.
		 */
		fileLabel(file) {
			const extra = []
			if (file.mimeType) {
				extra.push(file.mimeType)
			}
			if (typeof file.size === 'number' && file.size >= 0) {
				extra.push(file.size < 1024 ? `${file.size} B` : file.size < 1048576 ? `${Math.round(file.size / 1024)} KB` : `${(file.size / 1048576).toFixed(1)} MB`)
			}
			return extra.length ? `${file.name} (${extra.join(', ')})` : file.name
		},

		/**
		 * Whether one tool call's detail is open.
		 *
		 * @param {number} messageIndex Position of the message.
		 * @param {number} toolIndex Position of the tool call in it.
		 * @return {boolean} True when expanded.
		 */
		isToolExpanded(messageIndex, toolIndex) {
			return this.expandedTools[`${messageIndex}:${toolIndex}`] === true
		},

		/**
		 * Open or close one tool call's detail.
		 *
		 * Replaces the map rather than writing a key into it, so the change
		 * is a plain reactive assignment whatever the Vue version.
		 *
		 * @param {number} messageIndex Position of the message.
		 * @param {number} toolIndex Position of the tool call in it.
		 * @return {void}
		 */
		toggleTool(messageIndex, toolIndex) {
			const key = `${messageIndex}:${toolIndex}`
			this.expandedTools = { ...this.expandedTools, [key]: !this.expandedTools[key] }
		},

		formatToolPayload(tool) {
			const payload = {}
			if (tool.arguments !== undefined) {
				payload.arguments = tool.arguments
			}
			if (tool.result !== undefined) {
				payload.result = tool.result
			}
			const json = JSON.stringify(payload, null, 2)
			// Truncate at 10KB
			if (json.length > 10240) {
				return json.substring(0, 10240) + '\n... (truncated)'
			}
			return json
		},
	},
}
</script>

<style>
.cn-ai-message-list {
	display: flex;
	flex: 1;
	flex-direction: column;
	gap: 8px;
	padding: 12px;
	overflow-y: auto;
}

.cn-ai-message-list__empty {
	display: flex;
	flex: 1;
	align-items: center;
	justify-content: center;
}

/* Message item layout */
.cn-ai-message-list__item {
	display: flex;
}

.cn-ai-message-list__item--user {
	justify-content: flex-end;
}

.cn-ai-message-list__item--assistant {
	justify-content: flex-start;
}

.cn-ai-message-list__item--system {
	justify-content: center;
}

/* Bubbles */
.cn-ai-message-list__bubble {
	max-width: 80%;
	padding: 8px 12px;
	border-radius: var(--border-radius-large, 12px);
	overflow-wrap: anywhere;
}

.cn-ai-message-list__bubble--user {
	background: var(--color-primary-element);
	color: var(--color-primary-element-text);
}

.cn-ai-message-list__bubble--assistant {
	background: var(--color-background-hover);
	color: var(--color-main-text);
}

.cn-ai-message-list__user-text {
	white-space: pre-wrap;
}

/* Attachments: chips under a question, previews and chips in an answer. */
.cn-ai-message-list__attachments {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
	margin: 6px 0 0;
	padding: 0;
	list-style: none;
}

.cn-ai-message-list__chip {
	display: inline-block;
	max-width: 100%;
	padding: 2px 8px;
	border-radius: var(--border-radius-pill, 16px);
	background: var(--color-main-background);
	color: var(--color-main-text);
	font-size: 0.85em;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	text-decoration: none;
}

.cn-ai-message-list__thumb img {
	display: block;
	max-width: 100%;
	max-height: 160px;
	border-radius: var(--border-radius);
}

.cn-ai-message-list__sources {
	margin-top: 8px;
	padding-top: 8px;
	border-top: 1px solid var(--color-border, #dbdbdb);
	font-size: 13px;
}

.cn-ai-message-list__sources-head {
	display: block;
	margin-bottom: 4px;
	color: var(--color-text-maxcontrast, #6b6b6b);
	font-weight: 600;
}

.cn-ai-message-list__source-list {
	display: flex;
	flex-direction: column;
	gap: 2px;
	margin: 0;
	padding: 0;
	list-style: none;
}

.cn-ai-message-list__source {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
	align-items: baseline;
}

.cn-ai-message-list__source-number,
.cn-ai-message-list__source-page {
	color: var(--color-text-maxcontrast, #6b6b6b);
}

.cn-ai-message-list__source-name {
	overflow-wrap: anywhere;
}

a.cn-ai-message-list__source-name {
	color: var(--color-primary-element, #00679e);
	text-decoration: underline;
}

.cn-ai-message-list__notice {
	margin: 0 0 6px;
	color: var(--color-text-maxcontrast);
	font-size: 0.9em;
}

.cn-ai-message-list__system-text {
	padding: 4px 8px;
	border-radius: var(--border-radius);
	background: var(--color-background-dark);
	color: var(--color-text-maxcontrast);
	font-size: 0.85em;
}

/* Tool call entries */
.cn-ai-message-list__tool {
	margin-top: 8px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius);
	overflow: hidden;
}

.cn-ai-message-list__tool--error {
	border-color: var(--color-element-error, var(--color-error));
}

.cn-ai-message-list__tool-summary {
	display: flex;
	align-items: center;
	gap: 4px;
	width: 100%;
	padding: 4px 8px;
	border: none;
	background: var(--color-background-hover);
	color: var(--color-main-text);
	font-size: 0.85em;
	text-align: left;
	cursor: pointer;
}

.cn-ai-message-list__tool--error .cn-ai-message-list__tool-summary {
	background: var(--color-error-rgb, rgba(220, 53, 69, 0.1));
	color: var(--color-error-text, var(--color-error));
}

.cn-ai-message-list__tool-chevron {
	transition: transform 0.15s ease;
}

.cn-ai-message-list__tool-chevron--open {
	transform: rotate(180deg);
}

@media (prefers-reduced-motion: reduce) {
	.cn-ai-message-list__tool-chevron {
		transition: none;
	}
}

.cn-ai-message-list__tool-detail {
	padding: 8px;
	background: var(--color-main-background);
}

.cn-ai-message-list__tool-json {
	margin: 0;
	font-size: 0.8em;
	white-space: pre-wrap;
	word-break: break-all;
}

/* Thinking placeholder — animated dots */
.cn-ai-message-list__bubble--thinking {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	color: var(--color-text-maxcontrast);
	font-style: italic;
}

.cn-ai-message-list__thinking-text {
	user-select: none;
}

.cn-ai-message-list__thinking-dots {
	display: inline-flex;
	gap: 2px;
	margin-left: 2px;
}

.cn-ai-message-list__thinking-dot {
	display: inline-block;
	width: 5px;
	height: 5px;
	border-radius: 50%;
	background: currentColor;
	opacity: 0.3;
	animation: cn-ai-thinking-bounce 1.2s ease-in-out infinite;
}

.cn-ai-message-list__thinking-dot:nth-child(2) {
	animation-delay: 0.15s;
}

.cn-ai-message-list__thinking-dot:nth-child(3) {
	animation-delay: 0.30s;
}

@keyframes cn-ai-thinking-bounce {
	0%, 80%, 100% {
		opacity: 0.3;
		transform: translateY(0);
	}
	40% {
		opacity: 1;
		transform: translateY(-3px);
	}
}

@media (prefers-reduced-motion: reduce) {
	.cn-ai-message-list__thinking-dot {
		animation: cn-ai-thinking-fade 1.4s ease-in-out infinite;
		transform: none;
	}
	@keyframes cn-ai-thinking-fade {
		0%, 100% { opacity: 0.3; }
		50%      { opacity: 1; }
	}
}
</style>
