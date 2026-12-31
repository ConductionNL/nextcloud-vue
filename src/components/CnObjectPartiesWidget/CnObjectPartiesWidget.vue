<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-object-parties" :class="{ 'cn-object-parties--board': isBoard }" data-testid="cn-object-parties">
		<div v-if="canAdd && !addInTitle" class="cn-object-parties__manage">
			<NcButton data-testid="cn-object-parties-add" @click="adding = true">
				<template #icon>
					<Plus :size="20" />
				</template>
				{{ manageWord('add', 'label', t('nextcloud-vue', 'Add a party')) }}
			</NcButton>
		</div>

		<NcNoteCard
			v-if="manageError"
			type="error"
			role="alert"
			data-testid="cn-object-parties-manage-error">
			{{ manageError }}
		</NcNoteCard>

		<div v-if="loading" class="cn-widget-loading" data-testid="cn-object-parties-loading">
			<CnWidgetPlaceholder shape="rows" :count="3" />
			<span class="hidden-visually">{{ t('nextcloud-vue', 'Loading…') }}</span>
		</div>

		<NcEmptyContent
			v-else-if="failed"
			:name="label('failed')"
			:description="label('failedDetail')"
			data-testid="cn-object-parties-failed" />

		<div
			v-else-if="isPrimaryPresentation"
			class="cn-object-parties__main-card"
			data-testid="cn-object-parties-main-card">
			<div
				v-if="mainParty"
				class="cn-object-parties__main"
				:data-party="mainParty.partyUuid"
				data-testid="cn-object-parties-main">
				<span class="cn-object-parties__main-initials" aria-hidden="true" data-testid="cn-object-parties-main-initials">{{ initialsOf(nameOf(mainParty)) }}</span>
				<span class="cn-object-parties__main-text">
					<strong class="cn-object-parties__main-name" data-testid="cn-object-parties-main-name">{{ nameOf(mainParty) }}</strong>
					<span v-if="mainRole" class="cn-object-parties__muted cn-object-parties__main-role" data-testid="cn-object-parties-main-role">{{ mainRole }}</span>
				</span>
			</div>
			<span v-else class="cn-object-parties__muted" data-testid="cn-object-parties-main-none">{{ label('noPrimary') }}</span>
			<a
				v-if="mainParty && mainParty.email"
				class="cn-object-parties__main-email"
				:href="`mailto:${mainParty.email}`"
				data-testid="cn-object-parties-main-email">
				<EmailOutline :size="16" aria-hidden="true" />{{ mainParty.email }}</a>
			<a
				v-if="footLink"
				class="cn-object-parties__main-link"
				:href="footLink.href"
				data-testid="cn-object-parties-main-link">{{ footLink.label }}</a>
		</div>

		<NcEmptyContent
			v-else-if="groups.length === 0"
			:name="label('empty')"
			:description="label('emptyDetail')"
			data-testid="cn-object-parties-empty" />

		<template v-else>
			<div
				v-if="kinds"
				class="cn-object-parties__accepted"
				:data-source="kinds.source"
				data-testid="cn-object-parties-accepted">
				<span class="cn-object-parties__accepted-label">{{ label('accepted') }}</span>
				<span
					v-for="(kind, index) in kinds.kinds"
					:key="kindCode(kind)"
					class="cn-status-badge cn-status-badge--default cn-object-parties__accepted-kind"
					data-testid="cn-object-parties-accepted-kind">{{ index + 1 }}. {{ kind.label || kindCode(kind) }}</span>
				<span v-if="kindsSourceText" class="cn-object-parties__muted">{{ kindsSourceText }}</span>
			</div>

			<div
				v-if="verdicts.length > 0"
				class="cn-object-parties__verdicts"
				data-testid="cn-object-parties-verdicts">
				<NcNoteCard
					v-for="verdict in verdicts"
					:key="`${verdict.party}-${verdict.key}`"
					:type="verdict.severity"
					:data-effect="verdict.effect"
					data-testid="cn-object-parties-verdict">
					<strong>{{ verdict.label }}</strong>
					<span>{{ verdict.sentence }}</span>
				</NcNoteCard>
			</div>

			<section
				v-for="group in groups"
				:key="group.key"
				class="cn-object-parties__role"
				:data-role="group.key"
				:aria-labelledby="`${idPrefix}-${group.key}`"
				data-testid="cn-object-parties-role">
				<component :is="innerHeadingTag" :id="`${idPrefix}-${group.key}`" class="cn-object-parties__role-label cn-inner-heading">
					{{ group.label }}
				</component>
				<ul class="cn-object-parties__list">
					<li
						v-for="party in group.parties"
						:key="`${group.key}-${party.partyUuid || party.contactUid}`"
						class="cn-object-parties__party"
						:data-party="party.partyUuid || party.contactUid"
						data-testid="cn-object-parties-party">
						<!-- The board look draws a party as one ruled row (DqZaakBetrokkenen
						     "Rollen"): an initials tile, the name over one meta line that
						     names the role, the pills at the end. -->
						<template v-if="isBoard">
							<span class="cn-object-parties__tile" aria-hidden="true">{{ initialsOf(nameOf(party)) }}</span>
							<span class="cn-object-parties__text">
								<span class="cn-object-parties__name">{{ nameOf(party) }}</span>
								<span class="cn-object-parties__meta" data-testid="cn-object-parties-meta">{{ boardMetaOf(party, group) }}</span>
							</span>
							<span class="cn-object-parties__end">
								<span
									v-if="notAccepted(party)"
									class="cn-status-badge cn-status-badge--warning"
									data-testid="cn-object-parties-not-accepted">{{ label('notAccepted') }}</span>
								<span
									v-if="noSecrecy(party)"
									class="cn-status-badge cn-status-badge--default"
									data-testid="cn-object-parties-no-secrecy">{{ label('noSecrecy') }}</span>
								<span
									v-for="indicator in indicatorsFor(party)"
									:key="`${party.partyUuid}-${indicator.key}`"
									class="cn-status-badge"
									:class="[`cn-object-parties__indicator--${indicator.severity}`, indicator.severity === 'error' ? 'cn-status-badge--error' : 'cn-status-badge--info']"
									:data-effect="indicator.effect"
									:title="indicator.verdict"
									data-testid="cn-object-parties-indicator">{{ label('indicatorPill').replaceAll('{label}', indicator.label) }}</span>
								<span
									v-if="untilPillFor(party)"
									class="cn-status-badge cn-status-badge--warning"
									data-testid="cn-object-parties-until">{{ untilPillFor(party) }}</span>
								<span
									v-if="primaryAsPill && isPrimary(party)"
									class="cn-status-badge cn-status-badge--primary"
									data-testid="cn-object-parties-primary">{{ label('primary') }}</span>
								<NcButton
									v-if="canMakePrimary && party.partyUuid && !isPrimary(party)"
									class="cn-object-parties__make-primary"
									variant="tertiary"
									:disabled="savingPrimary"
									data-testid="cn-object-parties-make-primary"
									@click="makePrimary(party, group)">
									{{ manageWord('makePrimary', 'label', t('nextcloud-vue', 'Make primary party')) }}
								</NcButton>
								<NcButton
									v-if="canRemove && party.partyUuid"
									class="cn-object-parties__remove"
									variant="tertiary"
									:aria-label="removeLabel(party, group)"
									:title="removeLabel(party, group)"
									data-testid="cn-object-parties-remove"
									@click="removing = { party, group }">
									<template #icon>
										<TrashCanOutline :size="20" />
									</template>
								</NcButton>
							</span>
						</template>
						<template v-else>
							<span class="cn-object-parties__name">{{ nameOf(party) }}</span>
							<span
								v-if="primary && party.partyUuid === primary"
								class="cn-status-badge cn-status-badge--primary"
								data-testid="cn-object-parties-primary">{{ label('primary') }}</span>
							<span v-if="kindOf(party)" class="cn-object-parties__muted">{{ kindOf(party) }}</span>
							<span
								v-if="notAccepted(party)"
								class="cn-status-badge cn-status-badge--warning"
								data-testid="cn-object-parties-not-accepted">{{ label('notAccepted') }}</span>
							<span
								v-for="(line, index) in extraLinesOf(party)"
								:key="`line-${index}`"
								class="cn-object-parties__muted"
								data-testid="cn-object-parties-extra-line">{{ line }}</span>
							<span v-if="party.email" class="cn-object-parties__muted">{{ party.email }}</span>
							<span
								v-if="representedBy(party)"
								class="cn-object-parties__muted"
								data-testid="cn-object-parties-represented">{{ label('representedBy') }}: {{ representedBy(party) }}</span>
							<span
								v-if="correspondenceOf(party)"
								class="cn-object-parties__muted"
								:data-party-documents="party.partyUuid || party.contactUid"
								data-testid="cn-object-parties-documents">{{ correspondenceOf(party) }}</span>
							<span
								v-for="indicator in indicatorsFor(party)"
								:key="`${party.partyUuid}-${indicator.key}`"
								class="cn-status-badge cn-status-badge--default"
								:class="`cn-object-parties__indicator--${indicator.severity}`"
								:data-effect="indicator.effect"
								:title="indicator.verdict"
								data-testid="cn-object-parties-indicator">{{ indicator.label }} · {{ indicator.verdict }}</span>
							<span
								v-if="untilPillFor(party)"
								class="cn-status-badge cn-status-badge--warning"
								data-testid="cn-object-parties-until">{{ untilPillFor(party) }}</span>
							<NcButton
								v-if="canRemove && party.partyUuid"
								class="cn-object-parties__remove"
								variant="tertiary"
								:aria-label="removeLabel(party, group)"
								:title="removeLabel(party, group)"
								data-testid="cn-object-parties-remove"
								@click="removing = { party, group }">
								<template #icon>
									<TrashCanOutline :size="20" />
								</template>
							</NcButton>
						</template>
					</li>
				</ul>
			</section>
		</template>

		<CnPartyAddDialog
			v-if="adding"
			ref="addDialog"
			:dialogTitle="manageWord('add', 'dialogTitle', t('nextcloud-vue', 'Add a party'))"
			:roles="addRoles"
			:sources="addSources"
			:createFields="createFields"
			:createLabel="manageWord('add', 'createLabel', t('nextcloud-vue', 'Someone new'))"
			:allowPrimary="content.manage.add.primary === true"
			:primaryLabel="label('primary')"
			:confirmLabel="manageWord('add', 'confirmLabel', t('nextcloud-vue', 'Add'))"
			@close="adding = false"
			@confirm="addParty" />

		<CnConfirmDialog
			v-if="removing"
			ref="removeDialog"
			:dialogTitle="manageWord('remove', 'title', t('nextcloud-vue', 'Remove party'))"
			:message="removeMessage"
			:confirmLabel="manageWord('remove', 'confirmLabel', t('nextcloud-vue', 'Remove'))"
			variant="error"
			@close="removing = null"
			@confirm="removeParty" />
	</div>
</template>

<script>
import axios from '@nextcloud/axios'
import { emit, subscribe, unsubscribe } from '@nextcloud/event-bus'
import { translatePlural as n, translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { NcButton, NcEmptyContent, NcNoteCard } from '@nextcloud/vue'
import EmailOutline from 'vue-material-design-icons/EmailOutline.vue'
import Plus from 'vue-material-design-icons/Plus.vue'
import TrashCanOutline from 'vue-material-design-icons/TrashCanOutline.vue'
import CnConfirmDialog from '../../dialogs/CnConfirmDialog.vue'
import CnPartyAddDialog from '../../dialogs/CnPartyAddDialog.vue'
import CnWidgetPlaceholder from '../CnWidgetPlaceholder/CnWidgetPlaceholder.vue'
import { interpolateUrlTokens } from '../../composables/useEndpointSource.js'
import { normalizeLook } from '../../composables/useLook.js'
import innerHeading from '../../mixins/innerHeading.js'
import { widgetLoaded } from '../../mixins/widgetLoaded.js'
import { conditionalLine } from '../../utils/conditionalLine.js'
import { fillCountLabel } from '../../utils/fillCountLabel.js'
import { initialsOf } from '../../utils/initials.js'
import {
	boardMetaLine,
	documentsOfParty,
	indicatorsOf,
	indicatorVerdict,
	kindCode,
	newPartyRecord,
	partyKindAccepted,
	partyNoteOf,
	representedByMap,
	roleLabel,
	roleRowsByParticipant,
	rolesInOrder,
	savedUuid,
	showsNoSecrecy,
	untilPillOf,
} from '../../utils/objectParties.js'
import { fetchCallerScope } from '../../utils/objectPermissions.js'
import { readPath } from '../../utils/readPath.js'
import { translateUnescaped } from '../../utils/translateUnescaped.js'

let uid = 0

/**
 * The default words, keyed as `content.labels` overrides them.
 *
 * @return {object} The labels.
 */
function defaultLabels() {
	return {
		failed: t('nextcloud-vue', 'The parties could not be read'),
		failedDetail: t('nextcloud-vue', 'OpenRegister did not answer. Nothing has been removed.'),
		empty: t('nextcloud-vue', 'No parties yet'),
		emptyDetail: t('nextcloud-vue', 'Add a party to record who this is for and who acts on it.'),
		accepted: t('nextcloud-vue', 'Accepted kinds'),
		primary: t('nextcloud-vue', 'Primary party'),
		notAccepted: t('nextcloud-vue', 'Kind not accepted here'),
		representedBy: t('nextcloud-vue', 'Represented by'),
		noPrimary: t('nextcloud-vue', 'No main contact yet'),
		noSecrecy: t('nextcloud-vue', 'No secrecy'),
		indicatorPill: '{label}',
	}
}

/**
 * CnObjectPartiesWidget — the `parties` widget: a record's parties as
 * OpenRegister's party model answers them, grouped by role with the primary
 * party first. Each party shows its kind, its representative and the
 * indicators on it, each with its verdict. A blocking verdict is also a note
 * above the list, so nobody publishes or sends past it.
 *
 * ```json
 * {
 *   "type": "parties",
 *   "content": {
 *     "rolesObjects": { "register": "myapp", "schema": "role", "field": "item" },
 *     "roleLabels": { "applicant": "Applicant" },
 *     "kindsSource": { "url": "/apps/myapp/api/items/@objectId/party-kinds", "enforce": "crm" },
 *     "extraLines": [{ "endpoint": "/apps/myapp/api/items/@objectId/parties/{party}/language", "lines": ["Language: {language}"] }],
 *     "correspondence": { "endpoint": "/apps/myapp/api/items/@objectId/documents", "path": "documents" }
 *   }
 * }
 * ```
 *
 * `manage` lets a reader change the parties through OpenRegister's party
 * API, which asks the record's update right on every write: `add` (`{ label?,
 * dialogTitle?, kind?, sources, create?, primary?, confirmLabel?, placement? }`) opens a
 * dialog to pick somebody known or describe somebody new (`create: {
 * register, schema, label?, fields, compose? }`, see `newPartyRecord`), choose
 * a role and optionally make them the primary party; `remove` (`{ title?,
 * message?, confirmLabel? }`, `{name}` and `{role}` in the message) takes a
 * party off in one role; `makePrimary` (`{ label? }`) gives every other party a
 * text button that makes it the primary party in its role (the primary route).
 * All three are hidden when OpenRegister says the reader
 * may not update the schema; a refusal is shown, never swallowed. With
 * `add.placement: "title"` the add button is reported to the card's title
 * row (the `header` event) instead of drawn above the parties.
 *
 * `primaryPill: true` (board look) draws the primary mark as a pill at the end
 * of the primary party's row instead of leading its meta line, as a contact
 * persons list does (DqOrganisation Contactpersonen).
 *
 * `presentation: "primary"` draws only the primary party, as a side card
 * does: initials, name and role label, its correspondence e-mail, and
 * `link` (`{ label, href? | tab? }`, `{total}` = the number of parties) at
 * the foot; `tab` opens that tab of the page through the route hash. It
 * reads the listing only.
 *
 * `representationUntil` (words with `{date}`) draws a warning pill on a
 * party that represents another, naming when its link ends (`validUntil`):
 * "Machtiging tot 31 dec".
 *
 * A failed read says so and is never shown as "no parties".
 *
 * @spec openspec/specs/record-widgets/spec.md#requirement-a-record-shows-its-parties-by-role
 */
/**
 * OpenRegister's built-in party kinds, named in the reader's language.
 *
 * @param {string} code The party kind code.
 * @return {string} The name, or '' for a kind the library does not know.
 */
function builtinKindLabel(code) {
	switch (code) {
		case 'person': return t('nextcloud-vue', 'Person')
		case 'organisation': return t('nextcloud-vue', 'Organisation')
		case 'colleague': return t('nextcloud-vue', 'Colleague')
		case 'address': return t('nextcloud-vue', 'Address')
		default: return ''
	}
}

export default {
	name: 'CnObjectPartiesWidget',

	components: { CnWidgetPlaceholder, CnConfirmDialog, CnPartyAddDialog, EmailOutline, NcButton, NcEmptyContent, NcNoteCard, Plus, TrashCanOutline },

	mixins: [widgetLoaded, innerHeading],

	inject: {
		cnTranslate: { default: () => (key) => key },
		cnLook: { default: 'nextcloud' },
	},

	props: {
		/**
		 * The configuration: `rolesSource` (the listing URL, default
		 * OpenRegister's `/parties` of this record), `partySource` (one
		 * party, `{uuid}` filled in), `rolesObjects` (`{ register, schema,
		 * field }`, the role rows that say who represents whom), `note`
		 * (`{ from: "roles", field }`: a board row prints that field of the
		 * party's role row instead of the link's note), `roleLabels`,
		 * `kindsSource` (`{ url, enforce?, sourceText? }`), `extraLines`
		 * (`[{ endpoint, path?, valueLabels?, lines }]`, one request per
		 * party, `{party}` filled in), `correspondence` (`{ endpoint, path?,
		 * senderField?, recipientsField? }`), `labels`, `presentation`
		 * (`"primary"`: only the primary party) and `link` (`{ label,
		 * href? | tab? }`, the primary presentation's foot link) and
		 * `manage` (`{ add?, remove? }`, adding and removing parties).
		 */
		content: {
			type: Object,
			default: () => ({}),
		},

		/** The record's id, bound by the detail host. */
		objectId: {
			type: [String, Number],
			default: '',
		},

		/** The record's register slug. */
		register: {
			type: [String, Object],
			default: '',
		},

		/** The record's schema slug. */
		schema: {
			type: [String, Object],
			default: '',
		},
	},

	emits: ['header'],

	data() {
		uid += 1
		return {
			idPrefix: `cn-object-parties-${uid}`,
			loading: true,
			failed: false,
			listing: null,
			partyRecords: {},
			roleRows: {},
			represented: {},
			kinds: null,
			extra: {},
			documents: [],
			mayUpdate: true,
			adding: false,
			removing: null,
			manageError: '',
			savingPrimary: false,
		}
	},

	computed: {
		/** @return {boolean} The board look draws one ruled row per party. */
		isBoard() {
			return normalizeLook(this.cnLook) === 'board'
		},

		/** @return {Array<object>} The role groups, primary first. */
		groups() {
			return rolesInOrder(this.listing, this.translatedMap(this.content?.roleLabels))
		},

		/** @return {object} The `manage` declaration, or an empty one. */
		manage() {
			const manage = this.content?.manage
			return manage && typeof manage === 'object' ? manage : {}
		},

		/** @return {boolean} Whether the add button shows. */
		canAdd() {
			return Boolean(this.manage.add) && this.mayUpdate && !this.isPrimaryPresentation && !this.loading && !this.failed
		},

		/** @return {boolean} Whether the add button goes to the card's title row. */
		addInTitle() {
			return this.manage.add?.placement === 'title'
		},

		/**
		 * The title-row actions: the add button when it is placed there.
		 *
		 * @spec openspec/specs/record-widgets/spec.md#requirement-a-parties-card-can-put-its-add-button-in-the-title-row
		 * @return {Array<object>} The actions.
		 */
		titleActions() {
			if (!(this.addInTitle && this.canAdd)) {
				return []
			}
			const run = () => {
				this.adding = true
			}
			return [{ key: 'add', label: this.manageWord('add', 'label', t('nextcloud-vue', 'Add a party')), icon: 'Plus', variant: 'secondary', run }]
		},

		/** @return {boolean} Whether the primary mark is a pill at the row's end instead of the meta line's lead (board look). */
		primaryAsPill() {
			return this.content?.primaryPill === true
		},

		/** @return {boolean} Whether a party that is not the primary one offers to become it (board look). */
		canMakePrimary() {
			return Boolean(this.manage.makePrimary) && this.mayUpdate && !this.isPrimaryPresentation
		},

		/** @return {boolean} Whether each party offers its remove button. */
		canRemove() {
			return Boolean(this.manage.remove) && this.mayUpdate && !this.isPrimaryPresentation
		},

		/** @return {Array<{key: string, label: string}>} The roles a new party may hold, in the reader's words. */
		addRoles() {
			const declared = Array.isArray(this.listing?.roles) ? this.listing.roles : []
			const kind = this.manage.add?.kind
			const accepted = kind ? (this.listing?.kinds || []).find((entry) => kindCode(entry) === kind)?.roles : null
			const keys = Array.isArray(accepted) && accepted.length > 0 ? accepted : declared.map((role) => role?.key).filter(Boolean)
			const own = this.translatedMap(this.content?.roleLabels)
			return keys.map((key) => ({ key, label: own[key] || this.cnTranslate(roleLabel(key, declared, {})) }))
		},

		/** @return {Array<object>} The picker sources, their words translated by the picker. */
		addSources() {
			return Array.isArray(this.manage.add?.sources) ? this.manage.add.sources : []
		},

		/** @return {Array<object>} The new-person fields, labels translated. */
		createFields() {
			const fields = this.manage.add?.create?.fields
			return (Array.isArray(fields) ? fields : [])
				.filter((field) => field && field.key)
				.map((field) => ({ ...field, label: this.cnTranslate(field.label || field.key) }))
		},

		/** @return {string} The question the remove dialog asks. */
		removeMessage() {
			if (!this.removing) {
				return ''
			}
			const name = this.nameOf(this.removing.party)
			const role = this.removing.group.label
			const own = this.manage.remove?.message
			return own
				? this.cnTranslate(own).replaceAll('{name}', name).replaceAll('{role}', role)
				: translateUnescaped('nextcloud-vue', 'Remove {name} as {role}?', { name, role })
		},

		/** @return {boolean} Whether only the primary party is drawn. */
		isPrimaryPresentation() {
			return this.content?.presentation === 'primary'
		},

		/** @return {object|null} The primary party's listing row. */
		mainParty() {
			if (!this.primary) {
				return null
			}
			return (this.listing?.results || []).find((row) => row && row.partyUuid === this.primary) || null
		},

		/** @return {string} The primary party's role, in the app's words. */
		mainRole() {
			const key = this.mainParty?.role
			if (!key) {
				return ''
			}
			const own = this.translatedMap(this.content?.roleLabels)
			if (typeof own[key] === 'string' && own[key] !== '') {
				return own[key]
			}
			return this.cnTranslate(roleLabel(key, this.listing?.roles, {}))
		},

		/**
		 * The primary presentation's foot link; none without parties. `{total}`
		 * takes the word forms of a list header (`{total|contact person|contact persons}`).
		 *
		 * @spec openspec/specs/list-header-word-forms/spec.md#requirement-a-list-header-count-can-pick-its-word-form
		 * @return {{label: string, href: string}|null} The link.
		 */
		footLink() {
			const link = this.content?.link
			const total = Number(this.listing?.total ?? (this.listing?.results || []).length)
			if (!link || typeof link !== 'object' || !link.label || !(total > 0)) {
				return null
			}
			const href = link.tab ? `#${encodeURIComponent(link.tab)}` : (link.href || '')
			if (href === '') {
				return null
			}
			return { label: fillCountLabel(this.cnTranslate(link.label), total, []), href }
		},

		/** @return {string|null} The primary party's uuid. */
		primary() {
			return this.listing?.primary || null
		},

		/** @return {object} The verdict words, translated. */
		verdictLabels() {
			const own = this.content?.labels || {}
			const out = {}
			for (const key of ['verdictPublication', 'verdictSend', 'verdictWarn']) {
				if (typeof own[key] === 'string' && own[key] !== '') {
					out[key] = this.cnTranslate(own[key])
				}
			}
			return out
		},

		/** @return {Array<object>} The blocking verdicts, as notes above the list. */
		verdicts() {
			return indicatorsOf(Object.values(this.partyRecords))
				.map((indicator) => ({
					...indicatorVerdict(indicator, this.verdictLabels),
					party: indicator.party,
					key: indicator.key,
					sentence: this.sentenceFor(indicator),
				}))
				.filter((verdict) => verdict.severity === 'error')
		},

		/** @return {string} Where the accepted kinds come from. */
		kindsSourceText() {
			const texts = this.content?.kindsSource?.sourceText
			if (!this.kinds || !texts || typeof texts !== 'object') {
				return ''
			}
			const text = texts[this.kinds.source] || texts.default || ''
			return text ? this.cnTranslate(text) : ''
		},

		/** @return {Record<string, string>} The kind labels the listing declares. */
		kindLabels() {
			const labels = {}
			for (const kind of this.listing?.kinds || []) {
				if (kind && kind.key) {
					labels[kind.key] = kind.label || kind.key
				}
			}
			return labels
		},

		/** @return {string} A key that changes when the record does. */
		recordKey() {
			return `${this.register}|${this.schema}|${this.objectId}`
		},
	},

	watch: {
		titleActions: {
			immediate: true,
			handler(actions) {
				if (this.addInTitle) {
					/**
					 * @event header The card's title-row actions, `{ actions }`, for the host to draw.
					 */
					this.$emit('header', { actions })
				}
			},
		},

		recordKey: {
			immediate: true,
			handler() {
				this.load()
			},
		},
	},

	mounted() {
		this.onPageRefresh = (payload) => {
			if (payload?.source !== this.idPrefix) {
				this.load()
			}
		}
		subscribe('cn:page:refresh', this.onPageRefresh)
	},

	beforeUnmount() {
		unsubscribe('cn:page:refresh', this.onPageRefresh)
	},

	methods: {
		t,
		initialsOf,
		kindCode,

		/**
		 * A label: the content's own (translated), else the default.
		 *
		 * @param {string} key The label key.
		 * @return {string}
		 */
		label(key) {
			const own = this.content?.labels && typeof this.content.labels[key] === 'string' ? this.content.labels[key] : ''
			return own !== '' ? this.cnTranslate(own) : defaultLabels()[key]
		},

		/**
		 * A word of the `manage` declaration, translated, else the default.
		 *
		 * @param {string} part `add` or `remove`.
		 * @param {string} key The word's key.
		 * @param {string} fallback The default.
		 * @return {string}
		 */
		manageWord(part, key, fallback) {
			const own = this.manage[part]?.[key]
			return typeof own === 'string' && own !== '' ? this.cnTranslate(own) : fallback
		},

		/**
		 * The remove button's accessible name.
		 *
		 * @param {object} party The listing row.
		 * @param {object} group The role group.
		 * @return {string}
		 */
		removeLabel(party, group) {
			return translateUnescaped('nextcloud-vue', 'Remove {name} as {role}', { name: this.nameOf(party), role: group.label })
		},

		/**
		 * Why a write failed, in the reader's words.
		 *
		 * @param {unknown} error The axios error.
		 * @return {string}
		 */
		refusalOf(error) {
			if (error?.response?.status === 403) {
				return t('nextcloud-vue', 'You may not change who is on this record.')
			}
			const said = error?.response?.data?.error
			return typeof said === 'string' && said !== '' ? said : t('nextcloud-vue', 'The change could not be saved. Nothing was changed.')
		},

		/** @return {string} The record's parties URL. */
		partiesUrl() {
			return this.urlOf(this.content?.rolesSource || '/apps/openregister/api/objects/@register/@schema/@objectId/parties')
		},

		/** @return {Promise<void>} Whether OpenRegister lets the reader update this schema; unknown counts as yes, the server decides. */
		async loadMayUpdate() {
			if (!this.manage.add && !this.manage.remove) {
				return
			}
			const slug = (value) => (value && typeof value === 'object' ? String(value.slug || value.id || '') : String(value || ''))
			const scope = await fetchCallerScope({ register: slug(this.register), schema: slug(this.schema) })
			this.mayUpdate = !scope || !Array.isArray(scope.actions) || scope.actions.includes('update')
		},

		/**
		 * Create the person when they are new, then give them the role; a
		 * primary party is set through the primary route, which records the
		 * replacement.
		 *
		 * @param {{mode: string, partyUuid: string|null, values: object, role: string, primary: boolean}} choice The dialog's choice.
		 * @return {Promise<void>}
		 */
		async addParty(choice) {
			try {
				let partyUuid = choice.partyUuid
				if (choice.mode === 'new') {
					const create = this.manage.add?.create || {}
					const { data } = await axios.post(
						generateUrl(`/apps/openregister/api/objects/${encodeURIComponent(create.register || '')}/${encodeURIComponent(create.schema || '')}`),
						newPartyRecord(create, choice.values),
					)
					partyUuid = savedUuid(data)
					if (partyUuid === '') {
						throw new Error(t('nextcloud-vue', 'The new person was not saved.'))
					}
				}
				if (choice.primary) {
					await axios.put(generateUrl(`${this.partiesUrl()}/primary`), { partyUuid, role: choice.role })
				} else {
					await axios.post(generateUrl(this.partiesUrl()), { partyUuid, role: choice.role })
				}
				this.adding = false
				this.changed()
			} catch (error) {
				this.$refs.addDialog?.fail(error?.response ? this.refusalOf(error) : (error?.message || this.refusalOf(error)))
			}
		},

		/**
		 * Whether the row is the record's primary party.
		 *
		 * @param {object} party The listing row.
		 * @return {boolean}
		 */
		isPrimary(party) {
			return Boolean(this.primary) && party?.partyUuid === this.primary
		},

		/**
		 * Make a party the primary one in the role it holds, through the
		 * primary route, which records the replacement.
		 *
		 * @param {object} party The listing row.
		 * @param {object} group The role group the row is in.
		 * @return {Promise<void>}
		 */
		async makePrimary(party, group) {
			this.savingPrimary = true
			try {
				await axios.put(generateUrl(`${this.partiesUrl()}/primary`), { partyUuid: party.partyUuid, role: group.key })
				this.changed()
			} catch (error) {
				this.manageError = this.refusalOf(error)
			} finally {
				this.savingPrimary = false
			}
		},

		/** @return {Promise<void>} Take the chosen party off in the chosen role. */
		async removeParty() {
			const { party, group } = this.removing || {}
			if (!party) {
				return
			}
			try {
				await axios.delete(generateUrl(`${this.partiesUrl()}/${encodeURIComponent(party.partyUuid)}`), { params: { role: group.key } })
				this.removing = null
				this.changed()
			} catch (error) {
				this.$refs.removeDialog?.setResult({ error: this.refusalOf(error) })
			}
		},

		/** @return {void} Read the parties again and tell the page (tab counts, the side card). */
		changed() {
			this.manageError = ''
			this.load()
			emit('cn:page:refresh', { source: this.idPrefix })
		},

		/**
		 * A map of manifest words, translated.
		 *
		 * @param {object} map The map.
		 * @return {Record<string, string>}
		 */
		translatedMap(map) {
			const out = {}
			for (const [key, value] of Object.entries(map && typeof map === 'object' ? map : {})) {
				out[key] = typeof value === 'string' ? this.cnTranslate(value) : value
			}
			return out
		},

		/**
		 * An app path with the record's tokens and `{party}` filled in.
		 *
		 * @param {string} template The path.
		 * @param {string} [party] A party uuid.
		 * @return {string}
		 */
		urlOf(template, party = '') {
			const withSlugs = String(template)
				.replaceAll('@register', String(this.register || ''))
				.replaceAll('@schema', String(this.schema || ''))
			return interpolateUrlTokens(withSlugs, { objectId: this.objectId }).replaceAll('{party}', encodeURIComponent(party)).replaceAll('{uuid}', encodeURIComponent(party))
		},

		/**
		 * GET an app path; null when it fails.
		 *
		 * @param {string} path The app path.
		 * @param {object} [params] Query parameters.
		 * @return {Promise<unknown>}
		 */
		async read(path, params) {
			try {
				const { data } = await axios.get(generateUrl(path), params ? { params } : undefined)
				return data ?? null
			} catch {
				return null
			}
		},

		/**
		 * Read the listing, then each party, the representation, the kinds,
		 * the extra lines and the correspondence.
		 *
		 * @return {Promise<void>}
		 */
		async load() {
			if (!this.objectId) {
				this.loading = false
				return
			}
			this.loading = true
			this.failed = false
			this.partyRecords = {}
			this.represented = {}
			this.roleRows = {}
			this.extra = {}
			this.documents = []
			const listing = await this.read(this.urlOf(this.content?.rolesSource || '/apps/openregister/api/objects/@register/@schema/@objectId/parties'))
			if (!listing || typeof listing !== 'object') {
				this.failed = true
				this.listing = null
				this.loading = false
				return
			}
			this.listing = listing
			await this.loadMayUpdate()
			if (this.isPrimaryPresentation) {
				this.loading = false
				return
			}
			const uuids = [...new Set((listing.results || []).map((row) => row && row.partyUuid).filter(Boolean))]
			const partyUrl = this.content?.partySource || '/apps/openregister/api/parties/{uuid}'
			const records = await Promise.all(uuids.map((uuid) => this.read(this.urlOf(partyUrl, uuid))))
			const byUuid = {}
			uuids.forEach((uuid, index) => {
				if (records[index] && typeof records[index] === 'object') {
					byUuid[uuid] = records[index]
				}
			})
			this.partyRecords = byUuid
			await Promise.all([this.loadRepresentation(), this.loadKinds(), this.loadExtraLines(uuids), this.loadCorrespondence()])
			this.loading = false
		},

		/** @return {Promise<void>} Who represents whom, from the role rows. */
		async loadRepresentation() {
			const source = this.content?.rolesObjects
			if (!source || !source.register || !source.schema) {
				return
			}
			const data = await this.read(`/apps/openregister/api/objects/${encodeURIComponent(source.register)}/${encodeURIComponent(source.schema)}`, { [source.field || 'object']: String(this.objectId), _limit: 200 })
			const rows = Array.isArray(data?.results) ? data.results : (Array.isArray(data) ? data : [])
			this.represented = representedByMap(rows)
			this.roleRows = roleRowsByParticipant(rows)
		},

		/** @return {Promise<void>} The kinds this record accepts. */
		async loadKinds() {
			const source = this.content?.kindsSource
			this.kinds = null
			if (!source || !source.url) {
				return
			}
			const data = await this.read(this.urlOf(source.url))
			this.kinds = data && Array.isArray(data.kinds) ? data : null
		},

		/**
		 * One answer per party per extra line.
		 *
		 * @param {Array<string>} uuids The parties.
		 * @return {Promise<void>}
		 */
		async loadExtraLines(uuids) {
			const lines = Array.isArray(this.content?.extraLines) ? this.content.extraLines : []
			const extra = {}
			await Promise.all(lines.map(async (spec, index) => {
				if (!spec || !spec.endpoint) {
					return
				}
				const answers = await Promise.all(uuids.map((uuid) => this.read(this.urlOf(spec.endpoint, uuid))))
				uuids.forEach((uuid, i) => {
					const answer = spec.path ? readPath(answers[i], spec.path) : answers[i]
					if (answer && typeof answer === 'object') {
						extra[`${index}|${uuid}`] = answer
					}
				})
			}))
			this.extra = extra
		},

		/** @return {Promise<void>} The documents the correspondence counts read. */
		async loadCorrespondence() {
			const spec = this.content?.correspondence
			if (!spec || !spec.endpoint) {
				return
			}
			const data = await this.read(this.urlOf(spec.endpoint))
			const list = spec.path ? readPath(data, spec.path) : data
			this.documents = Array.isArray(list) ? list : []
		},

		/**
		 * The extra lines for a party, each the first of its `lines` that applies.
		 *
		 * @param {object} party The listing row.
		 * @return {Array<string>}
		 */
		extraLinesOf(party) {
			const specs = Array.isArray(this.content?.extraLines) ? this.content.extraLines : []
			return specs.map((spec, index) => {
				const answer = this.extra[`${index}|${party.partyUuid}`]
				if (!answer) {
					return ''
				}
				return conditionalLine(spec.lines || [], this.labelled(answer, spec.valueLabels), (text) => this.cnTranslate(text))
			}).filter((line) => line !== '')
		},

		/**
		 * An answer with its coded values replaced by their labels
		 * (`valueLabels: { language: { nl: "Dutch" } }`; `nl-NL` reads as `nl`).
		 *
		 * @param {object} answer The answer.
		 * @param {object} valueLabels The labels by field and value.
		 * @return {object}
		 */
		labelled(answer, valueLabels) {
			if (!valueLabels || typeof valueLabels !== 'object') {
				return answer
			}
			const out = { ...answer }
			for (const [field, map] of Object.entries(valueLabels)) {
				const raw = answer[field]
				if (typeof raw !== 'string' || !map) {
					continue
				}
				const hit = map[raw] ?? map[raw.toLowerCase().split('-')[0]]
				if (typeof hit === 'string') {
					out[field] = this.cnTranslate(hit)
				}
			}
			return out
		},

		/**
		 * Whether a party's kind is one this record does not accept. Only when
		 * the kinds come from the source named by `kindsSource.enforce`.
		 *
		 * @param {object} party The listing row.
		 * @return {boolean}
		 */
		notAccepted(party) {
			const enforce = this.content?.kindsSource?.enforce
			if (!party?.partyKind || !this.kinds || (enforce && this.kinds.source !== enforce)) {
				return false
			}
			return !partyKindAccepted(party.partyKind, this.kinds.kinds, this.listing?.kinds)
		},

		/**
		 * A party's kind: the accepted kind's label, else the library's name for
		 * OpenRegister's built-in kinds (the listing labels those in English),
		 * else the listing's, else the code.
		 *
		 * @param {object} party The listing row.
		 * @return {string}
		 */
		kindOf(party) {
			if (!party.partyKind) {
				return ''
			}
			const offered = (this.kinds?.kinds || []).find((kind) => kindCode(kind) === party.partyKind)
			return offered?.label || builtinKindLabel(party.partyKind) || this.kindLabels[party.partyKind] || party.partyKind
		},

		/**
		 * Who represents this party, by name.
		 *
		 * @param {object} party The listing row.
		 * @return {string}
		 */
		representedBy(party) {
			const uuid = this.represented[party.partyUuid || party.contactUid || ''] || ''
			if (uuid === '') {
				return ''
			}
			const row = (this.listing?.results || []).find((candidate) => candidate?.partyUuid === uuid)
			return row ? this.nameOf(row) : (this.partyRecords[uuid]?.name || uuid)
		},

		/**
		 * A party's name: the listing's, else the party record's, else its id.
		 *
		 * @param {object} party The listing row.
		 * @return {string}
		 */
		nameOf(party) {
			return party.displayName || this.partyRecords[party.partyUuid]?.name || party.contactUid || party.partyUuid || ''
		},

		/**
		 * How many documents a party sent and received.
		 *
		 * @param {object} party The listing row.
		 * @return {string}
		 */
		correspondenceOf(party) {
			const spec = this.content?.correspondence || {}
			const { sent, received } = documentsOfParty(this.documents, party.partyUuid || party.contactUid || '', spec)
			if (sent.length === 0 && received.length === 0) {
				return ''
			}
			if (received.length === 0) {
				return n('nextcloud-vue', '%n document sent', '%n documents sent', sent.length)
			}
			if (sent.length === 0) {
				return n('nextcloud-vue', '%n document received', '%n documents received', received.length)
			}
			return t('nextcloud-vue', '{sent} sent, {received} received', { sent: sent.length, received: received.length })
		},

		/**
		 * The indicators on a party, each with its verdict.
		 *
		 * @param {object} party The listing row.
		 * @return {Array<object>}
		 */
		/**
		 * The board row's meta line (design-system #811): the primary mark,
		 * the role, the note (the link's, or the role row's field named by
		 * `content.note`), whom the party represents when no note says it,
		 * its extra lines, e-mail and documents.
		 *
		 * @param {object} party The party.
		 * @param {object} group Its role group.
		 * @return {string}
		 * @spec openspec/specs/record-widgets/spec.md#requirement-a-board-party-row-reads-as-design-system-811-draws-it
		 */
		boardMetaOf(party, group) {
			const extras = []
			const note = partyNoteOf(party, this.roleRows, this.content?.note)
			const represented = this.representedBy(party)
			if (represented && !note) {
				extras.push(`${this.label('representedBy')}: ${represented}`)
			}
			extras.push(...this.extraLinesOf(party), party.email, this.correspondenceOf(party))
			return boardMetaLine({
				primary: !this.primaryAsPill && this.isPrimary(party) ? this.label('primary') : '',
				role: group.label,
				note,
				extras,
			})
		},

		/**
		 * Whether the party's row says it has no secrecy (`content.secrecy`).
		 *
		 * @param {object} party The listing row.
		 * @return {boolean}
		 * @spec openspec/specs/record-widgets/spec.md#requirement-a-party-of-a-listed-kind-says-it-has-no-secrecy
		 */
		noSecrecy(party) {
			return showsNoSecrecy(party, this.partyRecords[party.partyUuid], this.content?.secrecy, this.primary)
		},

		/**
		 * When a representative's representation ends: the link's `validUntil`
		 * in `content.representationUntil`, only for a party that represents another.
		 *
		 * @param {object} party The link row.
		 * @return {string} The pill text, or ''.
		 * @spec openspec/specs/record-widgets/spec.md#requirement-a-representatives-row-names-when-the-representation-ends
		 */
		untilPillFor(party) {
			const words = this.content?.representationUntil
			if (!words || !this.representedBy(party)) {
				return ''
			}
			return untilPillOf(party, this.cnTranslate(words))
		},

		indicatorsFor(party) {
			const record = this.partyRecords[party.partyUuid]
			if (!record) {
				return []
			}
			return (record.indicators || []).filter(Boolean).map((indicator) => ({ ...indicatorVerdict(indicator, this.verdictLabels), key: indicator.key }))
		},

		/**
		 * The sentence of a blocking verdict, naming the party.
		 *
		 * @param {object} indicator The indicator with `partyName`.
		 * @return {string}
		 */
		sentenceFor(indicator) {
			const name = indicator.partyName || indicator.party
			const own = this.content?.labels || {}
			if (indicatorVerdict(indicator).effect === 'refuse-publication') {
				return own.sentencePublication
					? this.cnTranslate(own.sentencePublication).replaceAll('{party}', name)
					: translateUnescaped('nextcloud-vue', 'Publishing a file on this record is refused, because of {party}.', { party: name })
			}
			return own.sentenceSend
				? this.cnTranslate(own.sentenceSend).replaceAll('{party}', name)
				: translateUnescaped('nextcloud-vue', 'A message to {party} is refused.', { party: name })
		},
	},
}
</script>

<style scoped>
.cn-object-parties {
	display: flex;
	flex-direction: column;
	gap: calc(var(--default-grid-baseline, 4px) * 3);
}

.cn-object-parties__verdicts {
	display: flex;
	flex-direction: column;
	gap: var(--default-grid-baseline, 4px);
}

.cn-object-parties__role-label {
	margin: 0 0 var(--default-grid-baseline, 4px) 0;
	color: var(--color-text-maxcontrast);
	font-size: 0.9em;
}

.cn-object-parties__list {
	display: flex;
	flex-direction: column;
	gap: var(--default-grid-baseline, 4px);
	margin: 0;
	padding: 0;
	list-style: none;
}

.cn-object-parties__party {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: calc(var(--default-grid-baseline, 4px) * 2);
	padding: var(--default-grid-baseline, 4px);
	border-radius: var(--border-radius, 4px);
}

.cn-object-parties__party:hover {
	background-color: var(--color-background-hover);
}

.cn-object-parties__name {
	font-weight: bold;
}

.cn-object-parties__muted {
	color: var(--color-text-maxcontrast);
}

.cn-object-parties__manage {
	display: flex;
	justify-content: flex-end;
}

.cn-object-parties__remove {
	margin-inline-start: auto;
}

.cn-object-parties__main-card {
	display: flex;
	flex-direction: column;
	gap: calc(var(--default-grid-baseline, 4px) * 3);
}

.cn-object-parties__main {
	display: flex;
	align-items: center;
	gap: calc(var(--default-grid-baseline, 4px) * 3);
}

.cn-object-parties__main-initials {
	display: flex;
	flex: none;
	align-items: center;
	justify-content: center;
	width: 40px;
	height: 40px;
	border-radius: 50%;
	background-color: var(--color-background-dark);
	color: var(--color-main-text);
	font-weight: 700;
}

.cn-object-parties__main-text {
	display: flex;
	flex-direction: column;
}

.cn-object-parties__main-name {
	font-size: 15px;
}

.cn-object-parties__main-role {
	font-size: 13px;
}

.cn-object-parties__main-email {
	display: flex;
	align-items: center;
	gap: calc(var(--default-grid-baseline, 4px) * 2.5);
	color: var(--color-main-text);
	overflow-wrap: anywhere;
}

.cn-object-parties__main-link {
	color: var(--color-primary-element);
	font-weight: 600;
}

.cn-object-parties__accepted {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: calc(var(--default-grid-baseline, 4px) * 2);
	padding: calc(var(--default-grid-baseline, 4px) * 2) calc(var(--default-grid-baseline, 4px) * 3);
	border-radius: var(--border-radius-large, 10px);
	background-color: var(--color-background-hover);
}

.cn-object-parties__accepted-label {
	font-weight: 600;
}

.cn-object-parties__accepted-kind {
	border: 1px solid var(--color-border-dark);
}
</style>
