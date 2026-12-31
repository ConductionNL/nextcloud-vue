<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<CnDialog
		:name="dialogTitle"
		:subtitle="subtitle"
		size="normal"
		defaultWidth="form"
		class="cn-issue-report-dialog"
		data-testid="cn-issue-report-dialog"
		@closing="onClose">
		<div class="cn-issue-report-dialog__body">
			<NcTextArea
				v-model="description"
				:label="descriptionLabel"
				:maxlength="maxDescriptionLength"
				resize="vertical"
				data-testid="cn-issue-report-description" />
			<NcTextArea
				v-if="isFeature"
				v-model="why"
				:label="t('nextcloud-vue', 'Why, or who benefits?')"
				:maxlength="maxWhyLength"
				resize="vertical"
				data-testid="cn-issue-report-why" />

			<fieldset class="cn-issue-report-dialog__data">
				<legend class="cn-issue-report-dialog__legend">
					{{ t('nextcloud-vue', 'Choose what to include') }}
				</legend>
				<NcCheckboxRadioSwitch
					v-for="group in groups"
					:key="group.id"
					:modelValue="included[group.id]"
					:description="group.description"
					:data-testid="`cn-issue-report-include-${group.id}`"
					@update:modelValue="setIncluded(group.id, $event)">
					{{ group.label }}
				</NcCheckboxRadioSwitch>
				<p v-if="loadingData" class="cn-issue-report-dialog__hint" data-testid="cn-issue-report-loading">
					{{ t('nextcloud-vue', 'Collecting app data …') }}
				</p>
				<p v-else-if="appListUnavailable" class="cn-issue-report-dialog__hint" data-testid="cn-issue-report-apps-absent">
					{{ t('nextcloud-vue', 'This server does not share its app list. Only this app is included.') }}
				</p>
			</fieldset>

			<section
				class="cn-issue-report-dialog__preview"
				:aria-labelledby="previewHeadingId"
				tabindex="0"
				data-testid="cn-issue-report-preview">
				<h3 :id="previewHeadingId" class="cn-issue-report-dialog__preview-heading">
					{{ t('nextcloud-vue', 'Preview of what you send') }}
				</h3>
				<p class="cn-issue-report-dialog__hint">
					{{ t('nextcloud-vue', 'We hide email addresses, your name, IP addresses, IDs and tokens.') }}
				</p>
				<dl v-if="previewFields.length" class="cn-issue-report-dialog__fields">
					<template v-for="field in previewFields" :key="field.id">
						<dt class="cn-issue-report-dialog__field-label">
							{{ field.label }}
						</dt>
						<dd class="cn-issue-report-dialog__field-value" :data-testid="`cn-issue-report-field-${field.id}`">
							{{ field.value }}
						</dd>
					</template>
				</dl>
				<p v-else class="cn-issue-report-dialog__hint">
					{{ t('nextcloud-vue', 'Nothing to send yet. Write a description first.') }}
				</p>
				<p v-if="report.truncated.length" class="cn-issue-report-dialog__hint" data-testid="cn-issue-report-truncated">
					{{ t('nextcloud-vue', 'Some data was shortened so the link fits.') }}
				</p>
			</section>

			<NcNoteCard type="info" data-testid="cn-issue-report-screenshot-hint">
				<p>{{ screenshotHint }}</p>
			</NcNoteCard>
			<NcNoteCard type="warning" data-testid="cn-issue-report-warning">
				<p v-for="(line, index) in warningLines" :key="index">
					{{ line }}
				</p>
			</NcNoteCard>
			<p class="cn-issue-report-dialog__sr-only"
				role="status"
				aria-live="polite"
				data-testid="cn-issue-report-announcement">
				{{ announcement }}
			</p>
		</div>

		<template #footer>
			<NcButton data-testid="cn-issue-report-cancel" @click="onClose">
				{{ t('nextcloud-vue', 'Cancel') }}
			</NcButton>
			<NcButton
				variant="primary"
				:disabled="!canContinue"
				data-testid="cn-issue-report-continue"
				@click="onContinue">
				<template #icon>
					<OpenInNew :size="20" />
				</template>
				{{ continueLabel }}
				<span class="cn-issue-report-dialog__sr-only">{{ t('nextcloud-vue', '(opens in a new tab)') }}</span>
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import { getCurrentUser } from '@nextcloud/auth'
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcCheckboxRadioSwitch, NcNoteCard, NcTextArea } from '@nextcloud/vue'
import OpenInNew from 'vue-material-design-icons/OpenInNew.vue'
import CnDialog from '../components/CnDialog/CnDialog.vue'
import { forgeDisplayName, resolveForge } from '../utils/forge.js'
import {
	buildIssueReport,
	composeIssueFields,
	defaultIncluded,
	ISSUE_DATA_GROUPS,
	MAX_DESCRIPTION_LENGTH,
	MAX_WHY_LENGTH,
} from '../utils/issueReport.js'
import { collectEnvironment, fetchSupportDiagnostics, fetchSupportLog } from '../utils/issueReportContext.js'
import { libraryVersion } from '../utils/libraryVersion.js'
import { getRecentBrowserErrors, getRecentFailedRequests } from '../utils/recentErrors.js'

let previewIdCounter = 0

/**
 * The current user's names and admin flag, empty when there is no session.
 *
 * @return {{uid: string, displayName: string, isAdmin: boolean}}
 */
function currentUser() {
	try {
		const user = getCurrentUser()
		return {
			uid: (user && user.uid) || '',
			displayName: (user && user.displayName) || '',
			isAdmin: Boolean(user && user.isAdmin),
		}
	} catch {
		return { uid: '', displayName: '', isAdmin: false }
	}
}

/**
 * CnIssueReportDialog - the step between "Report a bug" or "Request a
 * feature" and the forge's issue form.
 *
 * The user describes the problem or wish, ticks which data to include, reads
 * a preview of exactly what will be sent (redacted), and is told the report
 * becomes public on the forge and needs an account there. "Continue" opens the
 * prefilled issue form in a new tab and closes the dialog.
 *
 * Installed apps come from OpenRegister's `GET /api/support/diagnostics`, and
 * an admin's server log lines from `GET /api/support/log`; both are asked
 * only when their box is ticked, and the dialog works without them.
 *
 * ```vue
 * <CnIssueReportDialog
 *   kind="bug"
 *   repo="ConductionNL/pipelinq"
 *   headline="Open leads"
 *   :page="{ appId: 'pipelinq', route: '/clients/:id', widgetTitle: 'Open leads' }"
 *   @close="open = false" />
 * ```
 *
 * @spec openspec/specs/issue-report-dialog/spec.md
 */
export default {
	name: 'CnIssueReportDialog',

	components: { CnDialog, NcButton, NcCheckboxRadioSwitch, NcNoteCard, NcTextArea, OpenInNew },

	props: {
		/** `bug` (Report a bug) or `feature` (Request a feature). */
		kind: {
			type: String,
			default: 'bug',
			validator: (value) => ['bug', 'feature'].includes(value),
		},

		/** Forge config `{type, baseUrl}`; the fleet default when empty. */
		forge: { type: Object, default: null },
		/** `<owner>/<repo>` the issue is filed in. */
		repo: { type: String, required: true },
		/** English headline for the issue title (authored widget title or surface slug). */
		headline: { type: String, default: '' },
		/**
		 * Where the menu was opened: `{appId, appVersion, route, widgetType,
		 * widgetTitle, surface}`. `route` must already be free of ids and query
		 * values; it is redacted again before sending.
		 */
		page: { type: Object, default: () => ({}) },
	},

	emits: ['close'],

	data() {
		const user = currentUser()
		return {
			description: '',
			why: '',
			included: defaultIncluded(this.kind),
			user,
			environment: collectEnvironment(),
			/** OpenRegister's diagnostics answer; null until asked or when absent. */
			diagnostics: null,
			/** `idle`, `loading`, `ready` or `absent`. */
			diagnosticsState: 'idle',
			/** Server log lines; null until asked or when absent. */
			serverLines: null,
			logState: 'idle',
			announcement: '',
			previewHeadingId: `cn-issue-report-preview-${++previewIdCounter}`,
			maxDescriptionLength: MAX_DESCRIPTION_LENGTH,
			maxWhyLength: MAX_WHY_LENGTH,
		}
	},

	computed: {
		isFeature() {
			return this.kind === 'feature'
		},

		/** @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-dialog-warns-before-it-forwards */
		forgeName() {
			return forgeDisplayName(resolveForge(this.forge).type)
		},

		/** @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-dialog-warns-before-it-forwards */
		dialogTitle() {
			return this.isFeature ? t('nextcloud-vue', 'Request a feature') : t('nextcloud-vue', 'Report a bug')
		},

		/** @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-dialog-warns-before-it-forwards */
		subtitle() {
			return this.isFeature
				? t('nextcloud-vue', 'Tell us what you need. You see everything before you send it.')
				: t('nextcloud-vue', 'Tell us what went wrong. You see everything before you send it.')
		},

		/** @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-dialog-warns-before-it-forwards */
		descriptionLabel() {
			return this.isFeature ? t('nextcloud-vue', 'What do you need?') : t('nextcloud-vue', 'What went wrong?')
		},

		/** Whether the user is an admin, by OpenRegister's answer or the session. */
		isAdmin() {
			return this.diagnostics ? this.diagnostics.isAdmin : this.user.isAdmin
		},

		/**
		 * The checkboxes this kind offers, with their labels.
		 *
		 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-offers-page-environment-and-app-data
		 */
		groups() {
			const labels = {
				page: [t('nextcloud-vue', 'Page and widget'), t('nextcloud-vue', 'The app and its version, the page path and the widget you came from.')],
				environment: [t('nextcloud-vue', 'Environment'), t('nextcloud-vue', 'Nextcloud version, browser, screen size, language and theme.')],
				apps: this.isAdmin
					? [t('nextcloud-vue', 'Installed apps and versions'), t('nextcloud-vue', 'All enabled apps and their versions.')]
					: [t('nextcloud-vue', 'Installed apps and versions'), t('nextcloud-vue', 'Conduction apps and their versions.')],

				logs: this.isAdmin
					? [t('nextcloud-vue', 'Errors and logs'), t('nextcloud-vue', 'Recent errors, failed requests and their server log lines.')]
					: [t('nextcloud-vue', 'Errors and logs'), t('nextcloud-vue', 'Recent errors and failed requests on this page.')],

				appVersion: [t('nextcloud-vue', 'App version'), t('nextcloud-vue', 'The app and its version.')],
			}
			return (ISSUE_DATA_GROUPS[this.kind] || []).map(({ id }) => ({ id, label: labels[id][0], description: labels[id][1] }))
		},

		/**
		 * Whether a ticked box needs OpenRegister's diagnostics.
		 *
		 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-offers-page-environment-and-app-data
		 */
		needsDiagnostics() {
			return Boolean(this.included.page || this.included.apps || this.included.appVersion)
		},

		/** @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-offers-page-environment-and-app-data */
		loadingData() {
			return this.diagnosticsState === 'loading' || this.logState === 'loading'
		},

		/** @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-offers-page-environment-and-app-data */
		appListUnavailable() {
			return this.kind === 'bug' && this.included.apps && this.diagnosticsState === 'absent'
		},

		/**
		 * The app's version: OpenRegister's answer, else what the host passed.
		 *
		 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-offers-page-environment-and-app-data
		 */
		appVersion() {
			const appId = this.page && this.page.appId
			const listed = this.diagnostics && appId ? this.diagnostics.apps.find((app) => app.id === appId) : null
			return (listed && listed.version) || (this.page && this.page.appVersion) || ''
		},

		/** @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-can-carry-recent-errors-and-logs */
		failedRequests() {
			return getRecentFailedRequests().filter((request) => !request.path.includes('/api/support/'))
		},

		/** @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-offers-page-environment-and-app-data */
		reportData() {
			const appId = (this.page && this.page.appId) || ''
			const environment = { ...this.environment }
			if (!environment.nextcloud && this.diagnostics && this.diagnostics.nextcloud.version) {
				environment.nextcloud = String(this.diagnostics.nextcloud.version)
			}
			const apps = this.diagnostics
				? { list: this.diagnostics.apps, complete: this.diagnostics.isAdmin }
				: { list: appId ? [{ id: appId, version: this.appVersion }] : [], complete: false }
			return {
				description: this.description,
				why: this.why,
				page: { ...this.page, appVersion: this.appVersion },
				environment,
				apps: { ...apps, library: libraryVersion() },
				logs: {
					browserErrors: getRecentBrowserErrors(),
					failedRequests: this.failedRequests,
					serverLines: this.serverLines || [],
				},
			}
		},

		/**
		 * The link and the fields it carries.
		 *
		 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-prefilled-link-maps-the-report-onto-the-issue-form
		 */
		report() {
			const fields = composeIssueFields(this.kind, this.reportData, this.included, this.user)
			return buildIssueReport(this.forge, this.repo, { kind: this.kind, headline: this.headline, fields })
		},

		/** @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-report-is-redacted-before-it-leaves-the-browser */
		previewFields() {
			const labels = {
				description: t('nextcloud-vue', 'Description'),
				environment: t('nextcloud-vue', 'Environment'),
				logs: t('nextcloud-vue', 'Logs'),
				problem: t('nextcloud-vue', 'What you need'),
				'who-benefits': t('nextcloud-vue', 'Who benefits'),
				app: t('nextcloud-vue', 'App'),
				page: t('nextcloud-vue', 'Page'),
				surface: t('nextcloud-vue', 'Widget'),
			}
			return Object.entries(this.report.fields).map(([id, value]) => ({ id, label: labels[id] || id, value }))
		},

		/** @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-dialog-warns-before-it-forwards */
		canContinue() {
			return this.description.trim() !== '' && !this.loadingData
		},

		/** @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-dialog-warns-before-it-forwards */
		screenshotHint() {
			return t('nextcloud-vue', 'Want to add a screenshot? Paste or drag it into the {forge} form after you continue.', { forge: this.forgeName })
		},

		/** @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-dialog-warns-before-it-forwards */
		warningLines() {
			return [
				t('nextcloud-vue', 'You continue on {forge}, in a new tab.', { forge: this.forgeName }),
				t('nextcloud-vue', 'You need a {forge} account and must be signed in.', { forge: this.forgeName }),
				t('nextcloud-vue', 'What you send is public. Anyone can read it.'),
			]
		},

		/** @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-dialog-warns-before-it-forwards */
		continueLabel() {
			return t('nextcloud-vue', 'Continue to {forge}', { forge: this.forgeName })
		},
	},

	watch: {
		needsDiagnostics: {
			immediate: true,
			/** @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-offers-page-environment-and-app-data */
			handler(needed) {
				if (needed) {
					this.loadDiagnostics()
				}
			},
		},

		'included.logs': function(ticked) {
			if (ticked) {
				this.loadServerLog()
			}
		},
	},

	/** @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-dialog-warns-before-it-forwards */
	mounted() {
		// Set after mount so screen readers announce it: a live region only
		// speaks a change, not the text it was created with.
		this.$nextTick(() => {
			this.announcement = this.warningLines.join(' ')
		})
	},

	methods: {
		t,

		/**
		 * Tick or untick a data group.
		 *
		 * @param {string} id The group id.
		 * @param {boolean} value Ticked.
		 */
		setIncluded(id, value) {
			this.included = { ...this.included, [id]: Boolean(value) }
		},

		/**
		 * Ask OpenRegister for the app list once.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-offers-page-environment-and-app-data
		 */
		async loadDiagnostics() {
			if (this.diagnosticsState !== 'idle') {
				return
			}
			this.diagnosticsState = 'loading'
			const answer = await fetchSupportDiagnostics()
			this.diagnostics = answer
			this.diagnosticsState = answer ? 'ready' : 'absent'
			if (this.included.logs) {
				this.loadServerLog()
			}
		},

		/**
		 * Ask OpenRegister for the server log lines of the failed requests, once,
		 * for an admin only.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-can-carry-recent-errors-and-logs
		 */
		async loadServerLog() {
			if (this.logState !== 'idle' || this.diagnosticsState === 'loading' || !this.isAdmin) {
				return
			}
			const ids = this.failedRequests.map((request) => request.requestId).filter(Boolean)
			if (ids.length === 0) {
				return
			}
			this.logState = 'loading'
			this.serverLines = await fetchSupportLog(ids)
			this.logState = this.serverLines ? 'ready' : 'absent'
		},

		/**
		 * Open the prefilled issue form in a new tab and close.
		 *
		 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-dialog-warns-before-it-forwards
		 */
		onContinue() {
			if (!this.canContinue) {
				return
			}
			window.open(this.report.url, '_blank', 'noopener,noreferrer')
			this.onClose()
		},

		/** @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-dialog-warns-before-it-forwards */
		onClose() {
			/**
			 * @event close The dialog is done: continued or dismissed.
			 */
			this.$emit('close')
		},
	},
}
</script>

<style scoped>
.cn-issue-report-dialog__body {
	display: flex;
	flex-direction: column;
	gap: calc(var(--default-grid-baseline, 4px) * 3);
	padding-block-end: calc(var(--default-grid-baseline, 4px) * 2);
}

.cn-issue-report-dialog__data {
	display: flex;
	flex-direction: column;
	gap: var(--default-grid-baseline, 4px);
	margin: 0;
	padding: 0;
	border: 0;
}

.cn-issue-report-dialog__legend {
	font-weight: bold;
	margin-block-end: var(--default-grid-baseline, 4px);
}

.cn-issue-report-dialog__hint {
	margin: 0;
	color: var(--color-text-maxcontrast);
}

.cn-issue-report-dialog__preview {
	box-sizing: border-box;
	width: 100%;
	padding: calc(var(--default-grid-baseline, 4px) * 3);
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large, 8px);
	background: var(--color-background-hover);
	max-height: 280px;
	overflow: auto;
}

.cn-issue-report-dialog__preview:focus-visible {
	outline: 2px solid var(--color-primary-element);
	outline-offset: 2px;
}

.cn-issue-report-dialog__preview-heading {
	margin: 0 0 var(--default-grid-baseline, 4px);
	font-size: var(--default-font-size, 15px);
	font-weight: bold;
}

.cn-issue-report-dialog__fields {
	margin: calc(var(--default-grid-baseline, 4px) * 2) 0 0;
}

.cn-issue-report-dialog__field-label {
	font-weight: bold;
	margin-block-start: calc(var(--default-grid-baseline, 4px) * 2);
}

.cn-issue-report-dialog__field-value {
	margin: 0;
	white-space: pre-wrap;
	overflow-wrap: anywhere;
	font-family: var(--font-face-monospace, monospace);
	font-size: 13px;
}

.cn-issue-report-dialog__sr-only {
	position: absolute;
	width: 1px;
	height: 1px;
	overflow: hidden;
	clip-path: inset(50%);
	white-space: nowrap;
}
</style>
