<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div class="cn-mail-tab" data-testid="cn-mail-tab">
		<CnEmptyContent
			v-if="unavailable"
			:name="t('nextcloud-vue', 'Mail is not available')"
			:description="t('nextcloud-vue', 'Install Nextcloud Mail to draft and link mail here.')">
			<template #icon>
				<EmailOffOutline :size="48" />
			</template>
		</CnEmptyContent>

		<template v-else>
			<div v-if="heading || description || hasHeaderActions" class="cn-mail-tab__header" data-testid="cn-mail-tab-header">
				<div class="cn-mail-tab__heading">
					<h3 v-if="heading" class="cn-mail-tab__title">
						{{ heading }}
					</h3>
					<!-- Divs, not <p>: a theme that sizes every paragraph with !important
					     would override the card's 14px description. -->
					<div v-if="description" class="cn-mail-tab__subtitle">
						{{ description }}
					</div>
				</div>
				<div v-if="hasHeaderActions" class="cn-mail-tab__header-actions">
					<NcButton
						v-if="showLinkAction"
						variant="secondary"
						data-testid="cn-mail-tab-header-link"
						@click="openLinkPicker">
						<template #icon>
							<LinkVariant :size="18" />
						</template>
						{{ t('nextcloud-vue', 'Link mail') }}
					</NcButton>
					<NcButton
						v-if="showComposeAction"
						variant="primary"
						:disabled="draftEnabled && (closed || drafting)"
						:href="draftEnabled ? undefined : composeUrl"
						:target="draftEnabled ? undefined : '_blank'"
						data-testid="cn-mail-tab-header-compose"
						@click="onCompose">
						<template #icon>
							<EmailEditOutline :size="18" />
						</template>
						{{ t('nextcloud-vue', 'Write mail') }}
					</NcButton>
				</div>
			</div>

			<div v-if="draftEnabled" class="cn-mail-tab__template-row" data-testid="cn-mail-tab-template-row">
				<NcSelect
					v-if="templatesEnabled"
					v-model="selectedTemplate"
					class="cn-mail-tab__template-select"
					:options="templates"
					:disabled="templates.length === 0"
					:inputLabel="t('nextcloud-vue', 'Email template')"
					:label="templateLabelField"
					:trackBy="templateIdField"
					:placeholder="templatePlaceholder"
					:clearable="true" />
				<!-- The draft buttons stand together, 8px apart, beside the field. -->
				<div class="cn-mail-tab__template-actions">
					<NcButton
						v-if="templatesEnabled"
						:disabled="closed || drafting || !selectedTemplate"
						data-testid="cn-mail-tab-draft-template"
						@click="draftFromTemplate">
						<template #icon>
							<OpenInNew :size="16" />
						</template>
						{{ t('nextcloud-vue', 'Open draft from template') }}
					</NcButton>
					<NcButton
						v-if="!showComposeAction || draftSource.blankButton === true"
						:disabled="closed || drafting"
						data-testid="cn-mail-tab-draft-blank"
						@click="draftBlank">
						{{ t('nextcloud-vue', 'Blank draft') }}
					</NcButton>
				</div>
			</div>
			<!-- The record's documents to put on the draft: picked here, posted as `attachments`. -->
			<NcSelect
				v-if="draftEnabled && attachmentsEnabled"
				v-model="selectedAttachments"
				class="cn-mail-tab__attachments"
				data-testid="cn-mail-tab-attachments"
				:options="attachmentOptions"
				:multiple="true"
				:disabled="closed || drafting || attachmentOptions.length === 0"
				:inputLabel="t('nextcloud-vue', 'Attach documents')"
				:label="attachmentLabelField"
				:trackBy="attachmentIdField"
				:placeholder="attachmentPlaceholder" />
			<div v-if="hint" class="cn-mail-tab__hint">
				{{ hint }}
			</div>

			<NcNoteCard
				v-if="error"
				type="error"
				:heading="t('nextcloud-vue', 'Could not open draft')"
				role="alert">
				{{ error }}
			</NcNoteCard>
			<NcNoteCard
				v-if="unresolved.length > 0"
				type="warning"
				role="status"
				data-testid="cn-mail-tab-unresolved">
				<p>{{ t('nextcloud-vue', 'Some template fields could not be filled. Fill these in the draft yourself:') }}</p>
				<ul class="cn-mail-tab__unresolved">
					<li v-for="name in unresolved" :key="name">
						<code>{{ placeholderOf(name) }}</code>
					</li>
				</ul>
			</NcNoteCard>

			<CnEmailTab
				v-if="linkedMail && objectKey"
				ref="linkedMail"
				class="cn-mail-tab__linked"
				:showActions="!hasHeaderActions"
				:objectId="objectKey"
				:register="registerKey"
				:schema="schemaKey" />
		</template>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcNoteCard, NcSelect } from '@nextcloud/vue'
import EmailEditOutline from 'vue-material-design-icons/EmailEditOutline.vue'
import EmailOffOutline from 'vue-material-design-icons/EmailOffOutline.vue'
import LinkVariant from 'vue-material-design-icons/LinkVariant.vue'
import OpenInNew from 'vue-material-design-icons/OpenInNew.vue'
import CnEmailTab from '../../integrations/builtin/email/CnEmailTab.vue'
import CnEmptyContent from '../CnEmptyContent/CnEmptyContent.vue'
import { fetchEndpointSource, interpolateUrlTokens } from '../../composables/useEndpointSource.js'
import { evaluateVisibleWhenLocal } from '../../utils/visibleWhen.js'

/** The actions `content.headerActions` can put in the tab's header. */
const HEADER_ACTIONS = ['compose', 'link']

/**
 * Read a reference that may be a slug, an id or an object carrying either.
 *
 * @param {string|number|object} value The reference.
 * @return {string} The slug or id, or ''.
 */
function keyOf(value) {
	if (value === null || value === undefined) {
		return ''
	}
	if (typeof value === 'object') {
		return String(value.slug || value.id || value.uuid || '')
	}
	return String(value)
}

/**
 * The template a `templates.preselect` rule picks: `"first"` the first one,
 * `"only"` the one when the list holds exactly one, `{ field, value }` the
 * first whose field holds the value.
 *
 * @param {object[]} list The templates.
 * @param {string|object} rule The rule.
 * @return {object|null} The template, or null.
 */
function preselectedTemplate(list, rule) {
	if (rule === 'first') {
		return list[0] || null
	}
	if (rule === 'only') {
		return list.length === 1 ? list[0] : null
	}
	if (rule && typeof rule === 'object' && typeof rule.field === 'string') {
		return list.find((item) => item && item[rule.field] === rule.value) || null
	}
	return null
}

/**
 * CnMailTab — the mail of one record: drafts in Nextcloud Mail, from a
 * template or empty, above the mail linked to the record.
 *
 * Registered as the `mail` widget type. The app owns the endpoints and the
 * texts; the tab never sends mail. A draft is a POST to `draft.url`, whose
 * response may carry `draftUrl` (opened in a new tab) and `unresolved` (the
 * template fields the server could not fill). A 404 there means the app has
 * no Mail to draft into, and the tab says so instead of the controls.
 *
 * ```json
 * {
 *   "type": "mail",
 *   "content": {
 *     "heading": "Email",
 *     "description": "Mail linked to this case",
 *     "hint": "The draft opens in Nextcloud Mail.",
 *     "templates": { "url": "/apps/app/api/types/@object.type/templates", "responsePath": "results", "labelField": "name", "idField": "id", "preselect": "first" },
 *     "noTemplatesText": "No templates for this type yet",
 *     "draft": { "url": "/apps/app/api/records/@objectId/templates/{templateId}/draft", "blankTemplateId": "blank",
 *                "attachments": { "url": "/apps/app/api/records/@objectId/documents", "responsePath": "results", "labelField": "title", "idField": "fileId" } },
 *     "closedWhen": { "field": "endDate", "op": "notEmpty" },
 *     "linkedMail": true,
 *     "headerActions": ["link", "compose"]
 *   }
 * }
 * ```
 *
 * URLs take the `@objectId` / `@object.<field>` tokens of `endpointSource`;
 * `{templateId}` in the draft URL is the chosen template's id, or
 * `blankTemplateId` for an empty draft. `draft.attachments` lists the
 * record's documents in a multi-select under the row; the picked ids are
 * posted as `{ attachments: [id, ...] }` with the draft, and the app puts
 * those documents on it (and refuses one that is not the record's).
 * Without `templates` the row offers
 * the empty draft only; without `draft` there is no row. `templates.preselect`
 * picks a template when the list is read (`"first"`, `"only"` or
 * `{ field, value }`), so the template draft button is ready without a pick;
 * a pick still in the list is kept. `closedWhen` is a
 * local visibleWhen condition on the record that disables drafting.
 * `linkedMail: false` leaves the linked mail to a separate `email`
 * integration card. `headerActions` puts buttons beside the heading:
 * `compose` opens the empty draft (or Nextcloud Mail's composer when there
 * is no `draft`) and replaces the row's empty-draft button, unless
 * `draft.blankButton` is true (DqZaakEmail draws both); `link` opens the
 * linked mail's picker and needs the linked mail. The linked mail then drops
 * its own buttons. Texts go through the host's translate.
 */
export default {
	name: 'CnMailTab',

	components: {
		CnEmailTab,
		CnEmptyContent,
		EmailEditOutline,
		EmailOffOutline,
		LinkVariant,
		NcButton,
		NcNoteCard,
		NcSelect,
		OpenInNew,
	},

	inject: {
		/** The detail page's object context (`{ objectId, object }`), for tokens. */
		cnObjectContext: { default: null },
		/** The host's translate, for the manifest texts. */
		cnTranslate: { default: () => (key) => key },
	},

	props: {
		/**
		 * The widget config: `{ heading?, description?, hint?, templates?,
		 * noTemplatesText?, draft?, closedWhen?, linkedMail?, headerActions? }`, as in the
		 * component description and docs/components/cn-mail-tab.md.
		 *
		 * @type {object}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},

		/** The bound record's id, for `@objectId` and the linked mail. */
		objectId: {
			type: [String, Number],
			default: '',
		},

		/** The bound record, for `@object.<field>` and `closedWhen`. */
		objectData: {
			type: Object,
			default: null,
		},

		/** The bound record's register, for the linked mail. */
		register: {
			type: [String, Object],
			default: '',
		},

		/** The bound record's schema, for the linked mail. */
		schema: {
			type: [String, Object],
			default: '',
		},
	},

	emits: ['drafted'],

	data() {
		return {
			templates: [],
			selectedTemplate: null,
			attachmentOptions: [],
			selectedAttachments: [],
			drafting: false,
			error: '',
			unresolved: [],
			unavailable: false,
		}
	},

	computed: {
		/** @return {object} The record, from the prop or the page context. */
		record() {
			if (this.objectData) {
				return this.objectData
			}
			const ctx = this.cnObjectContext
			const value = ctx && typeof ctx === 'object' && 'value' in ctx ? ctx.value : ctx
			return (value && value.object) || {}
		},

		/** @return {string} The record id. */
		objectKey() {
			return keyOf(this.objectId) || keyOf(this.record.id) || keyOf(this.record['@self'] && this.record['@self'].id)
		},

		/** @return {string} The register slug or id, from the prop or else the record's own `@self`. */
		registerKey() {
			return keyOf(this.register) || keyOf(this.record['@self'] && this.record['@self'].register)
		},

		/** @return {string} The schema slug or id, from the prop or else the record's own `@self`. */
		schemaKey() {
			return keyOf(this.schema) || keyOf(this.record['@self'] && this.record['@self'].schema)
		},

		/** @return {object} The token context for the URLs. */
		tokenContext() {
			return { objectId: this.objectKey, object: this.record }
		},

		/** @return {string} The heading, translated, or ''. */
		heading() {
			return this.tr(this.content.heading)
		},

		/** @return {string} The line under the heading, translated, or ''. */
		description() {
			return this.tr(this.content.description)
		},

		/** @return {string} The line under the template row, translated, or ''. */
		hint() {
			return this.tr(this.content.hint)
		},

		/** @return {object|null} The templates endpoint, or null. */
		templatesSource() {
			const source = this.content.templates
			return source && typeof source === 'object' && source.url ? source : null
		},

		/** @return {object|null} The draft endpoint, or null. */
		draftSource() {
			const source = this.content.draft
			return source && typeof source === 'object' && source.url ? source : null
		},

		/**
		 * The documents endpoint under `draft.attachments`, or null.
		 *
		 * @return {object|null}
		 * @spec openspec/changes/mail-tab-attachments/specs/mail-tab-attachments/spec.md#requirement-the-mail-tab-puts-picked-documents-on-the-draft
		 */
		attachmentsSource() {
			const source = this.draftSource && this.draftSource.attachments
			return source && typeof source === 'object' && source.url ? source : null
		},

		/** @return {boolean} Whether the document picker shows. */
		attachmentsEnabled() {
			return this.attachmentsSource !== null
		},

		/** @return {string} The document field shown in the picker. */
		attachmentLabelField() {
			return (this.attachmentsSource && this.attachmentsSource.labelField) || 'name'
		},

		/** @return {string} The document field posted as its id. */
		attachmentIdField() {
			return (this.attachmentsSource && this.attachmentsSource.idField) || 'id'
		},

		/** @return {string} The picker's placeholder. */
		attachmentPlaceholder() {
			if (this.attachmentOptions.length === 0) {
				return t('nextcloud-vue', 'No documents to attach')
			}
			return t('nextcloud-vue', 'Select documents (optional)…')
		},

		/** @return {string} The documents URL after tokens, to refetch on change. */
		attachmentsUrl() {
			return this.attachmentsSource ? interpolateUrlTokens(this.attachmentsSource.url, this.tokenContext) : ''
		},

		/** @return {boolean} Whether the template select and its button show. */
		templatesEnabled() {
			return this.templatesSource !== null
		},

		/** @return {boolean} Whether the template row shows. */
		draftEnabled() {
			return this.draftSource !== null
		},

		/** @return {string} The template field shown in the select. */
		templateLabelField() {
			return (this.templatesSource && this.templatesSource.labelField) || 'name'
		},

		/** @return {string} The template field that identifies it. */
		templateIdField() {
			return (this.templatesSource && this.templatesSource.idField) || 'id'
		},

		/** @return {string} The select's placeholder. */
		templatePlaceholder() {
			if (this.templates.length === 0) {
				return this.tr(this.content.noTemplatesText) || t('nextcloud-vue', 'No templates yet')
			}
			return t('nextcloud-vue', 'Select a template (optional)…')
		},

		/** @return {boolean} Whether `closedWhen` holds for the record. */
		closed() {
			const cond = this.content.closedWhen
			if (!cond) {
				return false
			}
			return evaluateVisibleWhenLocal(cond, this.record)
		},

		/** @return {string} The templates URL after tokens, to refetch on change. */
		templatesUrl() {
			return this.templatesSource ? interpolateUrlTokens(this.templatesSource.url, this.tokenContext) : ''
		},

		/** @return {boolean} Whether the linked mail list shows. */
		linkedMail() {
			return this.content.linkedMail !== false
		},

		/**
		 * The known header actions the config asks for.
		 *
		 * @return {string[]} `compose` and or `link`.
		 * @spec openspec/changes/mail-tab-compose-and-link/specs/mail-tab-compose-and-link/spec.md#requirement-the-mail-tab-can-carry-compose-mail-and-link-mail-in-its-header
		 */
		headerActions() {
			const list = Array.isArray(this.content.headerActions) ? this.content.headerActions : []
			return list.filter((key) => HEADER_ACTIONS.includes(key))
		},

		/** @return {boolean} Whether the header shows "Write mail". */
		showComposeAction() {
			return this.headerActions.includes('compose')
		},

		/** @return {boolean} Whether the header shows "Link mail": it opens the linked mail's picker. */
		showLinkAction() {
			return this.headerActions.includes('link') && this.linkedMail && this.objectKey !== ''
		},

		/** @return {boolean} Whether the header holds any button. */
		hasHeaderActions() {
			return this.showComposeAction || this.showLinkAction
		},

		/** @return {string} Nextcloud Mail's composer, for an app without a draft endpoint. */
		composeUrl() {
			return (typeof OC !== 'undefined' && typeof OC.generateUrl === 'function')
				? OC.generateUrl('/apps/mail/box/draft')
				: '/index.php/apps/mail/box/draft'
		},
	},

	watch: {
		templatesUrl: {
			immediate: true,
			handler() {
				this.loadTemplates()
			},
		},

		attachmentsUrl: {
			immediate: true,
			handler() {
				this.loadAttachments()
			},
		},
	},

	methods: {
		t,

		/**
		 * Translate a manifest text through the host.
		 *
		 * @param {string} text The text.
		 * @return {string} The translation, or '' for no text.
		 */
		tr(text) {
			if (typeof text !== 'string' || text === '') {
				return ''
			}
			return this.cnTranslate(text)
		},

		/**
		 * Read the templates. A failed read leaves the empty draft usable.
		 *
		 * @return {Promise<void>}
		 */
		async loadTemplates() {
			if (!this.templatesSource) {
				this.templates = []
				return
			}
			try {
				const payload = await fetchEndpointSource(this.templatesSource, this.tokenContext)
				const list = Array.isArray(payload) ? payload : (payload && Array.isArray(payload.results) ? payload.results : [])
				this.templates = list
				this.applyPreselect()
			} catch (err) {
				// eslint-disable-next-line no-console
				console.warn('[CnMailTab] could not read the templates', err)
				this.templates = []
			}
		},

		/**
		 * Read the record's documents for the picker. A failed read leaves
		 * the picker empty and the draft usable; picks no longer listed go.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/changes/mail-tab-attachments/specs/mail-tab-attachments/spec.md#requirement-the-mail-tab-puts-picked-documents-on-the-draft
		 */
		async loadAttachments() {
			if (!this.attachmentsSource) {
				this.attachmentOptions = []
				this.selectedAttachments = []
				return
			}
			try {
				const payload = await fetchEndpointSource(this.attachmentsSource, this.tokenContext)
				this.attachmentOptions = Array.isArray(payload) ? payload : (payload && Array.isArray(payload.results) ? payload.results : [])
			} catch (err) {
				// eslint-disable-next-line no-console
				console.warn('[CnMailTab] could not read the documents', err)
				this.attachmentOptions = []
			}
			const idField = this.attachmentIdField
			this.selectedAttachments = this.selectedAttachments
				.filter((picked) => this.attachmentOptions.some((item) => item && picked && item[idField] === picked[idField]))
		},

		/**
		 * The body posted with a draft: the picked documents' ids, if any.
		 *
		 * @return {object} `{}` or `{ attachments: [id, ...] }`.
		 * @spec openspec/changes/mail-tab-attachments/specs/mail-tab-attachments/spec.md#requirement-the-mail-tab-puts-picked-documents-on-the-draft
		 */
		draftBody() {
			if (!this.attachmentsEnabled || this.selectedAttachments.length === 0) {
				return {}
			}
			const idField = this.attachmentIdField
			return { attachments: this.selectedAttachments.map((item) => item[idField]) }
		},

		/**
		 * Keep a pick that is still in the list; otherwise select what `templates.preselect` picks.
		 *
		 * @return {void}
		 * @spec openspec/changes/mail-tab-template-preselect/specs/mail-tab-template-preselect/spec.md#requirement-the-mail-tab-can-preselect-a-template
		 */
		applyPreselect() {
			const idField = this.templateIdField
			const picked = this.selectedTemplate
			if (picked && this.templates.some((item) => item && item[idField] === picked[idField])) {
				return
			}
			this.selectedTemplate = preselectedTemplate(this.templates, this.templatesSource && this.templatesSource.preselect)
		},

		/** @return {Promise<void>} */
		draftFromTemplate() {
			return this.openDraft(this.selectedTemplate)
		},

		/**
		 * "Write mail": the empty draft through the app's endpoint. Without
		 * one the button is a link to Mail's composer and needs no handler.
		 *
		 * @return {Promise<void>|undefined}
		 */
		onCompose() {
			return this.draftEnabled ? this.draftBlank() : undefined
		},

		/**
		 * "Link mail": the linked mail's picker, which links the chosen
		 * message to the record through its own endpoint.
		 *
		 * @return {void}
		 */
		openLinkPicker() {
			const linked = this.$refs.linkedMail
			if (linked && typeof linked.openPicker === 'function') {
				linked.openPicker()
			}
		},

		/** @return {Promise<void>} */
		draftBlank() {
			this.selectedTemplate = null
			return this.openDraft(null)
		},

		/**
		 * Ask the app to create a Nextcloud Mail draft and open it.
		 *
		 * @param {object|null} template The chosen template, or null for an empty draft.
		 * @return {Promise<void>}
		 */
		async openDraft(template) {
			if (this.closed || !this.draftSource) {
				return
			}
			this.drafting = true
			this.error = ''
			this.unresolved = []
			try {
				const id = template ? template[this.templateIdField] : (this.draftSource.blankTemplateId || 'blank')
				const path = interpolateUrlTokens(this.draftSource.url, this.tokenContext)
					.replace('{templateId}', encodeURIComponent(String(id)))
				const [{ default: axios }, { generateUrl }] = await Promise.all([
					import('@nextcloud/axios'),
					import('@nextcloud/router'),
				])
				const { data } = await axios.post(generateUrl(path), this.draftBody())
				this.unresolved = Array.isArray(data && data.unresolved) ? data.unresolved : []
				if (data && data.draftUrl) {
					window.open(data.draftUrl, '_blank', 'noopener')
				}
				/**
				 * @event drafted A draft was made from a template. Carries the
				 *   draft endpoint's response, including `draftUrl`,
				 *   `unresolved` and `attachments` when the endpoint returns them.
				 * @type {object}
				 */
				this.$emit('drafted', data)
			} catch (err) {
				const response = err && err.response
				if (response && response.status === 404) {
					this.unavailable = true
				}
				this.error = (response && response.data && response.data.message)
					|| (err && err.message)
					|| t('nextcloud-vue', 'The draft could not be opened.')
			} finally {
				this.drafting = false
			}
		},

		/**
		 * Write a template field the way the template spells it.
		 *
		 * @param {string} name The field name.
		 * @return {string} `{{name}}`.
		 */
		placeholderOf(name) {
			return `{{${name}}}`
		},
	},
}
</script>

<style scoped>
.cn-mail-tab {
	display: flex;
	flex-direction: column;
	gap: 16px;
	padding: 12px;
}

.cn-mail-tab__header {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-start;
	justify-content: space-between;
	gap: 10px 16px;
}

.cn-mail-tab__heading {
	display: flex;
	flex: 1 1 260px;
	flex-direction: column;
	gap: 3px;
	min-width: 0;
}

.cn-mail-tab__header-actions {
	display: flex;
	flex: none;
	flex-wrap: wrap;
	gap: 8px;
}

.cn-mail-tab__title {
	margin: 0;
	font-size: 16px;
	font-weight: bold;
}

.cn-mail-tab__subtitle,
.cn-mail-tab__hint {
	margin: 0;
	color: var(--color-text-maxcontrast);
}

.cn-mail-tab__template-row {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-end;
	gap: 8px;
}

.cn-mail-tab__template-actions {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

.cn-mail-tab__template-select {
	flex: 1 1 260px;
}

.cn-mail-tab__unresolved {
	margin: 4px 0 0;
	padding-inline-start: 20px;
}

.cn-mail-tab__unresolved code {
	background: var(--color-background-dark);
	padding: 2px 6px;
	border-radius: var(--border-radius);
	font-family: var(--font-face-mono, monospace);
}
</style>
