<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
  SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<NcAppSettingsSection :id="sectionId" :name="t('nextcloud-vue', 'Configuration store')">
		<div class="cn-config-store" data-testid="config-store">
			<p class="cn-config-store__intro">
				{{ t('nextcloud-vue', 'Share configuration with other organisations through GitHub, and find what they shared.') }}
			</p>

			<!-- 1. Which of your GitHub credentials the store uses. -->
			<component :is="innerHeadingTag" class="cn-config-store__heading cn-inner-heading">
				{{ t('nextcloud-vue', 'GitHub credential') }}
			</component>
			<NcLoadingIcon v-if="loadingCredentials" :size="20" />
			<p v-else-if="credentialsError" class="cn-config-store__error" data-testid="config-store-credentials-error">
				{{ t('nextcloud-vue', 'Your credentials could not be loaded.') }}
			</p>
			<template v-else>
				<NcSelect
					v-model="selectedCredential"
					class="cn-config-store__select"
					:options="credentialOptions"
					label="label"
					:clearable="false"
					:disabled="savingCredential"
					:inputLabel="t('nextcloud-vue', 'Credential used to publish and search')"
					data-testid="config-store-credential"
					@update:modelValue="saveCredential" />
				<p class="cn-config-store__hint">
					{{ credentialHint }}
				</p>
				<p v-if="credentialSaved"
					class="cn-config-store__saved"
					role="status"
					data-testid="config-store-credential-saved">
					{{ t('nextcloud-vue', 'Saved') }}
				</p>
				<p v-if="credentialSaveError" class="cn-config-store__error" role="alert">
					{{ t('nextcloud-vue', 'The credential could not be saved. Try again.') }}
				</p>
			</template>

			<!-- 2. This instance's signing key, for other organisations to trust. -->
			<component :is="innerHeadingTag" class="cn-config-store__heading cn-inner-heading">
				{{ t('nextcloud-vue', 'Signing key of this instance') }}
			</component>
			<p class="cn-config-store__hint">
				{{ t('nextcloud-vue', 'Everything this instance publishes is signed with this key. Give it to an organisation that wants to trust what you share.') }}
			</p>
			<p v-if="publicKeyError" class="cn-config-store__error" data-testid="config-store-key-error">
				{{ t('nextcloud-vue', 'The signing key could not be loaded.') }}
			</p>
			<div v-else-if="publicKey" class="cn-config-store__key">
				<code class="cn-config-store__key-value" data-testid="config-store-key">{{ publicKey }}</code>
				<NcButton variant="secondary" data-testid="config-store-key-copy" @click="copyKey">
					{{ copied ? t('nextcloud-vue', 'Copied') : t('nextcloud-vue', 'Copy') }}
				</NcButton>
			</div>
			<p v-if="copyFailed" class="cn-config-store__error" role="alert">
				{{ t('nextcloud-vue', 'Copying is not possible here. Select the key and copy it yourself.') }}
			</p>

			<!-- 3. Browse what other organisations published, by type. -->
			<component :is="innerHeadingTag" class="cn-config-store__heading cn-inner-heading">
				{{ t('nextcloud-vue', 'Find shared configuration') }}
			</component>
			<p v-if="typesError" class="cn-config-store__error" data-testid="config-store-types-error">
				{{ t('nextcloud-vue', 'The kinds of configuration could not be loaded.') }}
			</p>
			<p v-else-if="!loadingTypes && types.length === 0" class="cn-config-store__hint" data-testid="config-store-no-types">
				{{ t('nextcloud-vue', 'No installed app offers configuration to share.') }}
			</p>
			<template v-else-if="!loadingTypes">
				<NcSelect
					v-model="selectedType"
					class="cn-config-store__select"
					:options="types"
					label="name"
					:inputLabel="t('nextcloud-vue', 'Kind of configuration')"
					:placeholder="t('nextcloud-vue', 'Choose a kind')"
					data-testid="config-store-type"
					@update:modelValue="discover" />
				<NcLoadingIcon v-if="discovering" :size="20" />
				<p v-else-if="discoverError" class="cn-config-store__error" role="alert">
					{{ t('nextcloud-vue', 'Searching failed. Try again later.') }}
				</p>
				<p v-else-if="selectedType && results.length === 0" class="cn-config-store__hint" data-testid="config-store-no-results">
					{{ t('nextcloud-vue', 'Nobody has shared this kind of configuration yet.') }}
				</p>
				<ul v-else-if="results.length > 0" class="cn-config-store__results" data-testid="config-store-results">
					<li v-for="item in results" :key="item.repo" class="cn-config-store__result">
						<a :href="item.url"
							class="cn-config-store__result-name"
							target="_blank"
							rel="noopener noreferrer">{{ item.name || item.repo }}</a>
						<span class="cn-config-store__result-repo">{{ item.repo }}</span>
						<span v-if="item.description" class="cn-config-store__result-description">{{ item.description }}</span>
					</li>
				</ul>
			</template>

			<!-- 4. Publish one kind of this instance's configuration to a repository. -->
			<component :is="innerHeadingTag" class="cn-config-store__heading cn-inner-heading">
				{{ t('nextcloud-vue', 'Publish configuration') }}
			</component>
			<p v-if="!canPublish" class="cn-config-store__hint" data-testid="config-store-publish-unavailable">
				{{ t('nextcloud-vue', 'Choose a GitHub credential above to publish configuration.') }}
			</p>
			<form v-else
				class="cn-config-store__publish"
				data-testid="config-store-publish"
				@submit.prevent="publish">
				<p class="cn-config-store__hint">
					{{ t('nextcloud-vue', 'Publishing signs the configuration with the key of this instance and writes it to the repository. The repository is created when it does not exist.') }}
				</p>
				<NcSelect
					v-model="publishType"
					class="cn-config-store__select"
					:options="types"
					label="name"
					:inputLabel="t('nextcloud-vue', 'Kind of configuration to publish')"
					:placeholder="t('nextcloud-vue', 'Choose a kind')"
					data-testid="config-store-publish-type"
					@update:modelValue="suggestPath" />
				<NcTextField
					v-model="publishRepo"
					class="cn-config-store__field"
					:label="t('nextcloud-vue', 'Repository (owner/name)')"
					placeholder="organisation/configuration"
					data-testid="config-store-publish-repo" />
				<NcTextField
					v-model="publishPath"
					class="cn-config-store__field"
					:label="t('nextcloud-vue', 'File in the repository')"
					data-testid="config-store-publish-path" />
				<NcCheckboxRadioSwitch v-model="publishPrivate" data-testid="config-store-publish-private">
					{{ t('nextcloud-vue', 'Create the repository as private') }}
				</NcCheckboxRadioSwitch>
				<NcButton variant="primary"
					:disabled="!publishReady || publishing"
					data-testid="config-store-publish-submit"
					@click="publish">
					{{ publishing ? t('nextcloud-vue', 'Publishing') : t('nextcloud-vue', 'Publish') }}
				</NcButton>
				<p v-if="publishedUrl"
					class="cn-config-store__saved"
					role="status"
					data-testid="config-store-published">
					{{ t('nextcloud-vue', 'Published.') }}
					<a :href="publishedUrl" target="_blank" rel="noopener noreferrer">{{ publishedUrl }}</a>
				</p>
				<p v-if="publishError"
					class="cn-config-store__error"
					role="alert"
					data-testid="config-store-publish-error">
					{{ publishError }}
				</p>
			</form>
		</div>
	</NcAppSettingsSection>
</template>

<script>
import axios from '@nextcloud/axios'
import { translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { NcAppSettingsSection, NcButton, NcCheckboxRadioSwitch, NcLoadingIcon, NcSelect, NcTextField } from '@nextcloud/vue'
import innerHeading from '../../mixins/innerHeading.js'

/** The user preference the engine reads the store credential from (FederatedConfigController). */
const CREDENTIAL_PREFERENCE = 'federated-config-credential'

/**
 * CnConfigurationStore: the person's own settings for OpenRegister's
 * federated configuration store, as one section of a user settings dialog.
 *
 * Four parts, each over an existing OpenRegister endpoint:
 *
 * 1. **GitHub credential**: which of the person's GitHub credentials the store
 *    publishes and searches with. It is stored as the user preference
 *    `federated-config-credential`; the engine never takes a credential from a
 *    request, so publishing without a choice is refused server-side.
 * 2. **Signing key of this instance**: the public key every published bundle is
 *    signed with, with a copy button, for another organisation's trust list.
 * 3. **Find shared configuration**: pick a shareable type (the ones installed
 *    apps registered) and list the GitHub repositories published under its
 *    topic. Browsing only: installing stays on the app's own surface, because a
 *    discovered repository does not say which file in it is the bundle.
 * 4. **Publish configuration**: once a credential is chosen, publish one
 *    shareable type of this instance (signed) to a GitHub repository and file
 *    (`POST /api/federated-config/publish`). The engine uses the stored
 *    credential, never one from the request.
 *
 * ```vue
 * <NcAppSettingsDialog :open.sync="open" :name="t('openregister', 'Settings')">
 *   <CnConfigurationStore />
 * </NcAppSettingsDialog>
 * ```
 */
export default {
	name: 'CnConfigurationStore',

	components: { NcAppSettingsSection, NcButton, NcCheckboxRadioSwitch, NcLoadingIcon, NcSelect, NcTextField },

	mixins: [innerHeading],

	props: {
		/**
		 * Base path of the OpenRegister API, before `generateUrl`. Only a test
		 * or an app that proxies OpenRegister needs another value.
		 */
		apiBase: {
			type: String,
			default: '/apps/openregister/api',
		},

		/**
		 * The `id` of the settings section, for the dialog's navigation.
		 */
		sectionId: {
			type: String,
			default: 'configuration-store',
		},
	},

	emits: ['credential-change', 'published'],

	data() {
		return {
			credentials: [],
			loadingCredentials: true,
			credentialsError: false,
			selectedCredential: null,
			savingCredential: false,
			credentialSaved: false,
			credentialSaveError: false,
			publicKey: '',
			publicKeyError: false,
			copied: false,
			copyFailed: false,
			types: [],
			loadingTypes: true,
			typesError: false,
			selectedType: null,
			results: [],
			discovering: false,
			discoverError: false,
			publishType: null,
			publishRepo: '',
			publishPath: '',
			publishPrivate: false,
			publishing: false,
			publishedUrl: '',
			publishError: '',
		}
	},

	computed: {
		/**
		 * The choice "none" first, then the person's GitHub credentials.
		 *
		 * @return {Array<{id: string, label: string}>} Select options.
		 */
		credentialOptions() {
			return [this.noneOption, ...this.credentials.map((c) => ({ id: String(c.id), label: c.name || String(c.id) }))]
		},

		/**
		 * The option that clears the preference.
		 *
		 * @return {{id: string, label: string}} The option.
		 */
		noneOption() {
			return { id: '', label: t('nextcloud-vue', 'No credential (search only, without publishing)') }
		},

		/**
		 * What the current choice means.
		 *
		 * @return {string} The hint.
		 */
		credentialHint() {
			if (this.credentials.length === 0) {
				return t('nextcloud-vue', 'You have no GitHub credential yet. Add one under Credentials to publish configuration.')
			}
			if (!this.selectedCredential || this.selectedCredential.id === '') {
				return t('nextcloud-vue', 'Without a credential you can search, but not publish.')
			}
			return t('nextcloud-vue', 'Publishing creates the repository with this credential.')
		},

		/**
		 * Whether a credential is chosen and there is a kind to publish.
		 *
		 * @return {boolean} True when the publish form can be used.
		 */
		canPublish() {
			return !!this.selectedCredential && this.selectedCredential.id !== '' && this.types.length > 0
		},

		/**
		 * Whether the form names a kind, an owner/name repository and a file.
		 *
		 * @return {boolean} True when publishing can start.
		 */
		publishReady() {
			return !!this.publishType
				&& /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(this.publishRepo.trim())
				&& this.publishPath.trim() !== ''
		},
	},

	mounted() {
		this.loadCredentials()
		this.loadPublicKey()
		this.loadTypes()
	},

	methods: {
		t,

		/**
		 * An OpenRegister API URL.
		 *
		 * @param {string} path The path after the API base.
		 * @return {string} The URL.
		 */
		url(path) {
			return generateUrl(this.apiBase + path)
		},

		/**
		 * The person's GitHub credentials and the one they chose before.
		 *
		 * @return {Promise<void>}
		 */
		async loadCredentials() {
			this.loadingCredentials = true
			this.credentialsError = false
			try {
				const [creds, pref] = await Promise.all([
					axios.get(this.url('/credentials'), { params: { scope: 'personal' } }),
					axios.get(this.url('/preferences/' + CREDENTIAL_PREFERENCE)),
				])
				const all = Array.isArray(creds?.data?.results) ? creds.data.results : []
				this.credentials = all.filter((c) => /github/i.test(String(c.provider || '')))
				const chosen = typeof pref?.data?.value === 'string' ? pref.data.value : ''
				this.selectedCredential = this.credentialOptions.find((o) => o.id === chosen)
					|| (chosen ? { id: chosen, label: t('nextcloud-vue', 'A credential that is no longer available') } : this.noneOption)
			} catch {
				this.credentialsError = true
			} finally {
				this.loadingCredentials = false
			}
		},

		/**
		 * Store the chosen credential as the store preference.
		 *
		 * @param {{id: string}|null} option The chosen option.
		 * @return {Promise<void>}
		 */
		async saveCredential(option) {
			this.savingCredential = true
			this.credentialSaved = false
			this.credentialSaveError = false
			try {
				await axios.put(this.url('/preferences/' + CREDENTIAL_PREFERENCE), { value: option ? option.id : '' })
				this.credentialSaved = true
				/**
				 * @event credential-change Emitted after the store credential was saved.
				 * @type {string} The credential id, '' for none.
				 */
				this.$emit('credential-change', option ? option.id : '')
			} catch {
				this.credentialSaveError = true
			} finally {
				this.savingCredential = false
			}
		},

		/**
		 * This instance's signing public key.
		 *
		 * @return {Promise<void>}
		 */
		async loadPublicKey() {
			try {
				const res = await axios.get(this.url('/federated-config/public-key'))
				this.publicKey = typeof res?.data?.publicKey === 'string' ? res.data.publicKey : ''
			} catch {
				this.publicKeyError = true
			}
		},

		/**
		 * Copy the key; say so only when the clipboard took it.
		 *
		 * @return {Promise<void>}
		 */
		async copyKey() {
			this.copyFailed = false
			try {
				await navigator.clipboard.writeText(this.publicKey)
				this.copied = true
			} catch {
				this.copied = false
				this.copyFailed = true
			}
		},

		/**
		 * The shareable types installed apps registered.
		 *
		 * @return {Promise<void>}
		 */
		async loadTypes() {
			this.loadingTypes = true
			try {
				const res = await axios.get(this.url('/federated-config/types'))
				this.types = Array.isArray(res?.data?.types) ? res.data.types.filter((type) => type && type.topic) : []
			} catch {
				this.typesError = true
			} finally {
				this.loadingTypes = false
			}
		},

		/**
		 * Search the published repositories of the chosen type.
		 *
		 * @param {{topic: string}|null} type The chosen type.
		 * @return {Promise<void>}
		 */
		async discover(type) {
			this.results = []
			this.discoverError = false
			if (!type || !type.topic) {
				return
			}
			this.discovering = true
			try {
				const res = await axios.get(this.url('/federated-config/discover'), { params: { topic: type.topic } })
				this.results = Array.isArray(res?.data?.results) ? res.data.results.filter((item) => item && item.repo) : []
			} catch {
				this.discoverError = true
			} finally {
				this.discovering = false
			}
		},

		/**
		 * Suggest a file name after the chosen kind, unless one was typed.
		 *
		 * @param {{topic: string}|null} type The chosen type.
		 * @return {void}
		 */
		suggestPath(type) {
			if (type && type.topic && this.publishPath.trim() === '') {
				this.publishPath = type.topic + '.json'
			}
		},

		/**
		 * Publish the chosen kind to the repository and file.
		 *
		 * @return {Promise<void>}
		 */
		async publish() {
			if (!this.publishReady || this.publishing) {
				return
			}
			this.publishing = true
			this.publishedUrl = ''
			this.publishError = ''
			const repo = this.publishRepo.trim()
			const filePath = this.publishPath.trim()
			try {
				const res = await axios.post(this.url('/federated-config/publish'), {
					type: this.publishType.id,
					repo,
					path: filePath,
					visibility: this.publishPrivate ? 'private' : 'public',
				})
				const written = typeof res?.data?.path === 'string' && res.data.path !== '' ? res.data.path : filePath
				this.publishedUrl = 'https://github.com/' + repo + '/blob/main/' + written
				/**
				 * @event published Emitted after a configuration was published.
				 * @type {{type: string, repo: string, path: string}}
				 */
				this.$emit('published', { type: this.publishType.id, repo, path: written })
			} catch (error) {
				this.publishError = this.publishFailure(error)
			} finally {
				this.publishing = false
			}
		},

		/**
		 * What went wrong with a publish, in words.
		 *
		 * @param {object} error The axios error.
		 * @return {string} The message.
		 */
		publishFailure(error) {
			const status = error?.response?.status
			if (status === 403) {
				return t('nextcloud-vue', 'You are not allowed to publish configuration.')
			}
			const message = error?.response?.data?.error
			if (typeof message === 'string' && message !== '') {
				return t('nextcloud-vue', 'Publishing failed: {message}', { message })
			}
			return t('nextcloud-vue', 'Publishing failed. Try again later.')
		},
	},
}
</script>

<style scoped>
.cn-config-store__intro,
.cn-config-store__hint {
	color: var(--color-text-maxcontrast);
	margin-bottom: calc(var(--default-grid-baseline) * 2);
}

.cn-config-store__heading {
	margin-top: calc(var(--default-grid-baseline) * 4);
	margin-bottom: calc(var(--default-grid-baseline) * 2);
}

.cn-config-store__select {
	width: 100%;
	max-width: 420px;
}

.cn-config-store__publish {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: calc(var(--default-grid-baseline) * 2);
}

.cn-config-store__field {
	width: 100%;
	max-width: 420px;
}

.cn-config-store__saved {
	color: var(--color-success-text);
}

.cn-config-store__error {
	color: var(--color-error-text);
}

.cn-config-store__key {
	display: flex;
	align-items: flex-start;
	gap: calc(var(--default-grid-baseline) * 2);
}

.cn-config-store__key-value {
	flex: 1 1 auto;
	min-width: 0;
	overflow-wrap: anywhere;
	padding: calc(var(--default-grid-baseline) * 2);
	background: var(--color-background-dark);
	border-radius: var(--border-radius);
}

.cn-config-store__results {
	list-style: none;
	padding: 0;
	margin: calc(var(--default-grid-baseline) * 2) 0 0;
}

.cn-config-store__result {
	display: flex;
	flex-direction: column;
	padding: calc(var(--default-grid-baseline) * 2) 0;
	border-bottom: 1px solid var(--color-border);
}

.cn-config-store__result-name {
	font-weight: bold;
	color: var(--color-main-text);
}

.cn-config-store__result-repo,
.cn-config-store__result-description {
	color: var(--color-text-maxcontrast);
}
</style>
