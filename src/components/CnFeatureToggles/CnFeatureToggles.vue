<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<CnSettingsSection
		v-if="declarations.length > 0"
		class="cn-feature-toggles"
		data-testid="cn-feature-toggles"
		:name="resolvedTitle"
		:description="resolvedDescription">
		<p v-if="errorText !== ''"
			class="cn-feature-toggles__error"
			role="alert"
			data-testid="cn-feature-toggles-error">
			{{ errorText }}
		</p>
		<ul class="cn-feature-toggles__list">
			<li
				v-for="feature in declarations"
				:key="feature.key"
				class="cn-feature-toggles__item"
				:data-testid="'cn-feature-toggle-' + feature.key">
				<div class="cn-feature-toggles__text">
					<span class="cn-feature-toggles__label">{{ feature.label || feature.key }}</span>
					<span v-if="feature.description" class="cn-feature-toggles__description">{{ feature.description }}</span>
				</div>
				<NcCheckboxRadioSwitch
					type="switch"
					:modelValue="draft[feature.key] === true"
					:disabled="saving"
					:aria-label="feature.label || feature.key"
					@update:modelValue="(on) => setDraft(feature.key, on)" />
			</li>
		</ul>
		<template #footer>
			<NcButton
				variant="primary"
				:disabled="saving || !dirty"
				data-testid="cn-feature-toggles-save"
				@click="save">
				{{ saving ? t('nextcloud-vue', 'Saving…') : t('nextcloud-vue', 'Save') }}
			</NcButton>
		</template>
	</CnSettingsSection>
</template>

<script>
import axios from '@nextcloud/axios'
import { translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { NcButton, NcCheckboxRadioSwitch } from '@nextcloud/vue'
import CnSettingsSection from '../CnSettingsSection/CnSettingsSection.vue'
import { setFeatureFlags } from '../../utils/featureFlags.js'

/**
 * CnFeatureToggles — the Features section of an app's admin page: one switch
 * per feature toggle the app declares, saved together.
 *
 * It reads `featureDeclarations` (`key`, `label`, `description`, `default`)
 * and `features` (the merged map) from the app's settings endpoint
 * (`GET /apps/<appId>/api/settings`) and saves with `PUT` on the same URL as
 * `{ features: { key: boolean } }`. The server refuses an undeclared key with
 * 422 and writes nothing. After a save the page's own feature flags are
 * updated, so `visibleIf: { feature }` follows at once. An app that declares no
 * toggles renders nothing.
 *
 * `CnAdminSettingsShell` renders it below the app's own sections; use it
 * directly on a page that does not use the shell.
 *
 * Example:
 * ```vue
 * <CnFeatureToggles app-id="myapp" />
 * ```
 */
export default {
	name: 'CnFeatureToggles',

	components: { CnSettingsSection, NcButton, NcCheckboxRadioSwitch },

	props: {
		/** The app whose toggles are shown; its settings endpoint is `/apps/<appId>/api/settings`. */
		appId: {
			type: String,
			required: true,
		},

		/** Another settings URL than `/apps/<appId>/api/settings`, already generated. */
		settingsUrl: {
			type: String,
			default: '',
		},

		/** Section title. Defaults to "Features". */
		title: {
			type: String,
			default: '',
		},

		/** Section description. Defaults to "Turn parts of the app on or off for this installation". */
		description: {
			type: String,
			default: '',
		},
	},

	emits: ['saved'],

	data() {
		return {
			declarations: [],
			saved: {},
			draft: {},
			saving: false,
			errorText: '',
		}
	},

	computed: {
		url() {
			return this.settingsUrl || generateUrl('/apps/{appId}/api/settings', { appId: this.appId })
		},

		resolvedTitle() {
			return this.title || t('nextcloud-vue', 'Features')
		},

		resolvedDescription() {
			return this.description || t('nextcloud-vue', 'Turn parts of the app on or off for this installation')
		},

		dirty() {
			return this.declarations.some((feature) => this.draft[feature.key] !== this.saved[feature.key])
		},
	},

	mounted() {
		this.load()
	},

	methods: {
		t,

		/**
		 * Read the declarations and the merged map from the settings endpoint.
		 *
		 * @return {Promise<void>}
		 */
		async load() {
			try {
				const { data } = await axios.get(this.url)
				this.apply(data)
			} catch {
				// An app without the settings plane has no toggles to offer: the section stays away.
				this.declarations = []
			}
		},

		/**
		 * Take a settings answer as the saved state.
		 *
		 * @param {object} data The settings answer, with `featureDeclarations` and `features`.
		 */
		apply(data) {
			const declared = Array.isArray(data?.featureDeclarations) ? data.featureDeclarations : []
			this.declarations = declared.filter((feature) => feature && typeof feature.key === 'string' && feature.key !== '')
			const merged = data?.features && typeof data.features === 'object' ? data.features : {}
			const saved = {}
			for (const feature of this.declarations) {
				saved[feature.key] = typeof merged[feature.key] === 'boolean' ? merged[feature.key] : feature.default === true
			}
			this.saved = saved
			this.draft = { ...saved }
		},

		/**
		 * Change one switch in the draft.
		 *
		 * @param {string} key The toggle.
		 * @param {boolean} on Whether it is on.
		 */
		setDraft(key, on) {
			this.draft = { ...this.draft, [key]: on === true }
		},

		/**
		 * Save the draft; on success the page's feature flags follow.
		 *
		 * @return {Promise<void>}
		 */
		async save() {
			this.saving = true
			this.errorText = ''
			try {
				const { data } = await axios.put(this.url, { features: this.draft })
				const answer = data?.config ?? data
				this.apply({ featureDeclarations: answer?.featureDeclarations ?? this.declarations, features: answer?.features ?? this.draft })
				setFeatureFlags({ declarations: this.declarations, values: this.saved })
				/**
				 * @event saved Emitted after the toggles were saved.
				 * @type {Object<string, boolean>}
				 */
				this.$emit('saved', { ...this.saved })
			} catch (error) {
				this.errorText = error?.response?.data?.message || t('nextcloud-vue', 'Could not save the features')
			} finally {
				this.saving = false
			}
		},
	},
}
</script>

<style scoped>
.cn-feature-toggles__list {
	margin: 0;
	padding: 0;
	list-style: none;
}

.cn-feature-toggles__item {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 16px;
	padding: 8px 0;
	border-bottom: 1px solid var(--color-border);
}

.cn-feature-toggles__item:last-child {
	border-bottom: none;
}

.cn-feature-toggles__text {
	display: flex;
	flex-direction: column;
	min-width: 0;
}

.cn-feature-toggles__label {
	font-weight: 600;
}

.cn-feature-toggles__description {
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-feature-toggles__error {
	color: var(--color-error-text);
}
</style>
