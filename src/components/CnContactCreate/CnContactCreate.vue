<!--
  - SPDX-License-Identifier: EUPL-1.2
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  -
  - CnContactCreate — modal dialog for creating a brand-new CardDAV
  - contact + linking it in a single step (Tier-2 of the contacts
  - integration leaf).
  -
  - The dialog itself does NOT perform the create — it emits a `create`
  - event with the form payload. The parent (typically `CnContactsTab`)
  - POSTs `/api/objects/{r}/{s}/{id}/contacts/new` and on success closes
  - the dialog + refreshes the linked-contacts list.
  -
  - Lives in its own .vue file under `components/` to satisfy
  - hydra-gate-modal-isolation (ADR-004 hard rule).
  -
  - @spec openspec/changes/integration-contacts-tier2/specs/integrations/contacts/spec.md
  -->
<template>
	<CnDialog
		:name="title"
		size="normal"
		:noClose="loading"
		data-testid="cn-modal"
		data-testid-modal="cn-contact-create"
		@closing="onClose">
		<div class="cn-contact-create">
			<NcTextField
				v-model="form.displayName"
				:label="displayNameLabel"
				:inputLabel="displayNameLabel"
				:error="displayNameError !== ''"
				:helperText="displayNameError || displayNameHelper"
				:maxlength="255"
				required />

			<NcTextField
				v-model="form.email"
				:label="emailLabel"
				:inputLabel="emailLabel"
				type="email"
				:error="emailError !== ''"
				:helperText="emailError || emailHelper"
				:maxlength="255" />

			<NcTextField
				v-model="form.phone"
				:label="phoneLabel"
				:inputLabel="phoneLabel"
				:maxlength="64" />

			<NcTextField
				v-model="form.org"
				:label="orgLabel"
				:inputLabel="orgLabel"
				:maxlength="255" />

			<div class="cn-contact-create__role">
				<label for="cn-contact-create-role">{{ roleLabel }}</label>
				<NcSelect
					inputId="cn-contact-create-role"
					:options="roleOptions"
					:modelValue="form.role"
					:clearable="true"
					:taggable="true"
					:inputLabel="roleLabel"
					@update:modelValue="form.role = $event" />
			</div>
		</div>

		<template #actions>
			<NcButton @click="onClose">
				{{ cancelLabel }}
			</NcButton>
			<NcButton
				variant="primary"
				:disabled="!canSubmit || loading"
				@click="submit">
				<template #icon>
					<NcLoadingIcon v-if="loading" :size="20" :name="t('nextcloud-vue', 'Loading …')" />
					<AccountPlus v-else :size="20" />
				</template>
				{{ confirmLabel }}
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcLoadingIcon, NcSelect, NcTextField } from '@nextcloud/vue'
import AccountPlus from 'vue-material-design-icons/AccountPlus.vue'
import CnDialog from '../CnDialog/CnDialog.vue'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * CnContactCreate — form dialog for new contact + link in a single step.
 *
 * ```vue
 * <CnContactCreate
 *   v-if="showCreate"
 *   @create="onCreate"
 *   @close="showCreate = false" />
 * ```
 *
 * Emits:
 * - `create` — on submit with `{displayName, email, phone, org, role}`.
 * - `close`  — on cancel / close.
 */
export default {
	name: 'CnContactCreate',

	components: {
		NcButton,
		CnDialog,
		NcLoadingIcon,
		NcSelect,
		NcTextField,
		AccountPlus,
	},

	props: {
		/**
		 * Whether the parent is currently performing the network call.
		 * When true the dialog locks the submit button and prevents
		 * close, so the user can't accidentally double-submit.
		 */
		loading: { type: Boolean, default: false },

		// --- Pre-translated labels (consumer-overridable) ---
		/** Pre-translated dialog title. */
		title: { type: String, default: () => t('nextcloud-vue', 'Add new contact') },
		/** Pre-translated label for the display-name field. */
		displayNameLabel: { type: String, default: () => t('nextcloud-vue', 'Display name') },
		/** Pre-translated helper text under the display-name field. */
		displayNameHelper: { type: String, default: () => t('nextcloud-vue', 'Required — shown in the contact list.') },
		/** Pre-translated label for the email field. */
		emailLabel: { type: String, default: () => t('nextcloud-vue', 'Email') },
		/** Pre-translated helper text under the email field. */
		emailHelper: { type: String, default: () => t('nextcloud-vue', 'Optional. Used for outgoing mail and reverse lookup.') },
		/** Pre-translated label for the phone field. */
		phoneLabel: { type: String, default: () => t('nextcloud-vue', 'Phone') },
		/** Pre-translated label for the organisation field. */
		orgLabel: { type: String, default: () => t('nextcloud-vue', 'Organisation') },
		/** Pre-translated label for the role dropdown. */
		roleLabel: { type: String, default: () => t('nextcloud-vue', 'Role') },
		/** Pre-translated label for the Cancel button. */
		cancelLabel: { type: String, default: () => t('nextcloud-vue', 'Cancel') },
		/** Pre-translated label for the confirm (Create) button. */
		confirmLabel: { type: String, default: () => t('nextcloud-vue', 'Create contact') },
		/** Pre-translated validation message when display name is empty. */
		displayNameRequiredMsg: { type: String, default: () => t('nextcloud-vue', 'Display name is required.') },
		/** Pre-translated validation message when the email is malformed. */
		emailInvalidMsg: { type: String, default: () => t('nextcloud-vue', 'Email is not a valid address.') },
		/**
		 * Role options for the role dropdown.
		 *
		 * @type {Array<{ label: string, value: string }>}
		 */
		roleOptions: {
			type: Array,
			default: () => [
				{ label: t('nextcloud-vue', 'Applicant'), value: 'applicant' },
				{ label: t('nextcloud-vue', 'Handler'), value: 'handler' },
				{ label: t('nextcloud-vue', 'Advisor'), value: 'advisor' },
				{ label: t('nextcloud-vue', 'Other'), value: 'other' },
			],
		},
	},

	emits: ['create', 'close'],

	data() {
		return {
			form: {
				displayName: '',
				email: '',
				phone: '',
				org: '',
				role: null,
			},
		}
	},

	computed: {
		displayNameError() {
			if (this.form.displayName.trim() === '') {
				return this.displayNameRequiredMsg
			}
			return ''
		},

		emailError() {
			const value = this.form.email.trim()
			if (value === '') {
				return ''
			}
			if (!EMAIL_REGEX.test(value)) {
				return this.emailInvalidMsg
			}
			return ''
		},

		canSubmit() {
			return this.displayNameError === '' && this.emailError === ''
		},
	},

	methods: {
		/**
		 * Dismiss the dialog.
		 *
		 * @return {void}
		 */
		onClose() {
			/**
			 * @event close Emitted when the user cancels or closes the dialog.
			 */
			this.$emit('close')
		},

		submit() {
			if (!this.canSubmit) {
				return
			}
			/**
			 * @event create Emitted on submit. Payload: `{ displayName, email, phone, org, role }`.
			 */
			this.$emit('create', {
				displayName: this.form.displayName.trim(),
				email: this.form.email.trim() || null,
				phone: this.form.phone.trim() || null,
				org: this.form.org.trim() || null,
				// NcSelect emits the chosen option object; the API
				// expects the bare role string (or the taggable
				// free-text value).
				role: this.form.role?.value || this.form.role || null,
			})
		},
	},
}
</script>

<style scoped>
.cn-contact-create {
	display: flex;
	flex-direction: column;
	gap: 12px;
	min-height: 260px;
}

.cn-contact-create__role {
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.cn-contact-create__role label {
	font-weight: 500;
}
</style>
