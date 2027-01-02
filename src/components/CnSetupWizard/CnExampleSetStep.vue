<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
  - SPDX-License-Identifier: EUPL-1.2
  -->

<template>
	<div class="cn-example-sets" data-testid="cn-example-sets">
		<div v-if="loading" class="cn-example-sets__running">
			<NcLoadingIcon :size="20" />
			<span>{{ t('nextcloud-vue', 'Reading the example sets…') }}</span>
		</div>
		<NcNoteCard v-else-if="listError" type="error">
			{{ listError }}
		</NcNoteCard>
		<p v-else-if="sets.length === 0" class="cn-example-sets__empty" data-testid="cn-example-sets-empty">
			{{ t('nextcloud-vue', 'This app has no example sets.') }}
		</p>
		<ul v-else class="cn-example-sets__list">
			<li v-for="set in sets"
				:key="set.id"
				class="cn-example-sets__row"
				data-testid="cn-example-set">
				<NcCheckboxRadioSwitch
					:modelValue="selected.includes(set.id)"
					:disabled="busy"
					@update:modelValue="(on) => toggle(set.id, on)">
					{{ set.name || set.id }}
				</NcCheckboxRadioSwitch>
				<p v-if="set.description" class="cn-example-sets__description">
					{{ set.description }}
				</p>
				<p class="cn-example-sets__meta">
					<span v-if="countText(set.counts)">{{ countText(set.counts) }}</span>
					<span v-if="set.createsUsers" data-testid="cn-example-set-users">{{ t('nextcloud-vue', 'Creates users') }}</span>
					<span v-if="set.loaded" class="cn-example-sets__loaded" data-testid="cn-example-set-loaded">{{ t('nextcloud-vue', 'Loaded') }}</span>
				</p>
				<NcButton v-if="set.loaded && removeAction"
					variant="tertiary"
					:disabled="busy"
					data-testid="cn-example-set-remove"
					@click="remove(set)">
					{{ t('nextcloud-vue', 'Remove') }}
				</NcButton>
			</li>
		</ul>

		<fieldset v-if="sets.length > 0 && step.runOptions" class="cn-example-sets__options" data-testid="cn-example-sets-options">
			<legend>{{ t('nextcloud-vue', 'How to load') }}</legend>
			<NcPasswordField :modelValue="runPassword"
				:label="t('nextcloud-vue', 'One password for every account the set creates (optional)')"
				:disabled="busy"
				autocomplete="new-password"
				data-testid="cn-example-sets-password"
				@update:modelValue="(value) => runPassword = value" />
			<NcCheckboxRadioSwitch :modelValue="runDaily"
				:disabled="busy"
				data-testid="cn-example-sets-daily"
				@update:modelValue="(on) => runDaily = on">
				{{ t('nextcloud-vue', 'Refresh the set every day') }}
			</NcCheckboxRadioSwitch>
			<NcCheckboxRadioSwitch :modelValue="runHardening"
				:disabled="busy"
				data-testid="cn-example-sets-hardening"
				@update:modelValue="(on) => runHardening = on">
				{{ t('nextcloud-vue', 'Keep only the current administrators as administrators') }}
			</NcCheckboxRadioSwitch>
		</fieldset>

		<div v-if="sets.length > 0" class="cn-example-sets__nav">
			<NcButton variant="secondary"
				:disabled="busy || selected.length === 0"
				data-testid="cn-example-sets-check"
				@click="check">
				{{ t('nextcloud-vue', 'Check what would be loaded') }}
			</NcButton>
			<NcButton variant="primary"
				:disabled="busy || selected.length === 0"
				data-testid="cn-example-sets-load"
				@click="load">
				{{ anySelectedLoaded ? t('nextcloud-vue', 'Load again') : t('nextcloud-vue', 'Load') }}
			</NcButton>
		</div>

		<div v-if="busy" class="cn-example-sets__running">
			<NcLoadingIcon :size="20" />
			<span>{{ t('nextcloud-vue', 'Working…') }}</span>
		</div>

		<div v-if="preview" class="cn-example-sets__preview" data-testid="cn-example-sets-preview">
			<p>{{ t('nextcloud-vue', 'Nothing is written yet. Loading would add:') }}</p>
			<ul>
				<li v-for="line in previewLines" :key="line">
					{{ line }}
				</li>
			</ul>
		</div>

		<template v-if="result">
			<NcNoteCard :type="result.success ? 'success' : 'error'" data-testid="cn-example-sets-result">
				{{ result.message }}
			</NcNoteCard>
			<div v-if="result.notWritten.length > 0" data-testid="cn-example-sets-not-written">
				<p>{{ t('nextcloud-vue', 'Not written:') }}</p>
				<ul>
					<li v-for="(line, index) in result.notWritten" :key="index">
						{{ line }}
					</li>
				</ul>
			</div>
			<div v-if="result.users.length > 0" class="cn-example-sets__users" data-testid="cn-example-sets-users">
				<NcNoteCard type="warning">
					{{ t('nextcloud-vue', 'These passwords are shown once. Write them down now.') }}
				</NcNoteCard>
				<ul>
					<li v-for="user in result.users" :key="user.username">
						<code>{{ user.username }}</code> <code>{{ user.password }}</code>
					</li>
				</ul>
			</div>
		</template>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcCheckboxRadioSwitch, NcLoadingIcon, NcNoteCard, NcPasswordField } from '@nextcloud/vue'

/**
 * The body of CnSetupWizard's `example-sets` step: lists the app's example
 * sets from `GET /apps/{appId}/api/setup/status` (`exampleSets[]`), lets the
 * admin pick several, shows a dry run before anything is written, loads them
 * through the step's `loadAction`, and shows the result: what was not written
 * and, once, the passwords of users a set created. A loaded set can be loaded
 * again, or removed when the step declares a `removeAction`.
 *
 * Contract (all optional on the server; an app without `exampleSets` in its
 * status shows "no example sets"):
 * - status: `exampleSets: [{ id, name, description?, counts?: {label: n}, createsUsers?, loaded? }]`
 * - `POST /api/setup/action/{loadAction}` with `{ sets: string[], dryRun?: true }`; a step with
 *   `runOptions: true` shows a password field and two switches and adds `password?`, `daily`
 *   and `hardening` to the load (never to the dry run): one password for every account the set
 *   creates, a daily refresh, and only the current administrators stay administrators,
 *   answering `{ success, message?, preview?: string[], notWritten?: string[], users?: [{username, password}] }`
 * - `POST /api/setup/action/{removeAction}` with `{ sets: [id] }`
 * - a step with `runAction` follows a load that answers `runs: { setId: run }` (a run queued in
 *   the background): it posts `{ set }` to `/api/setup/action/{runAction}` until the run's `state`
 *   is no longer `queued` or `running`, answered `{ success, run: { state }, users?: [{username, password}] }`,
 *   and shows the users of the first report that carries them
 */
export default {
	name: 'CnExampleSetStep',

	components: { NcButton, NcCheckboxRadioSwitch, NcLoadingIcon, NcNoteCard, NcPasswordField },

	props: {
		/** The Nextcloud app id; used to build the `/apps/{appId}/api/setup/*` URLs. */
		appId: {
			type: String,
			required: true,
		},

		/**
		 * The manifest step: `{ id, type: 'example-sets', loadAction?, removeAction?, runAction?, runOptions? }`.
		 * `loadAction` defaults to `load-example-set`; `runOptions: true` offers the password, daily and hardening options;
		 * `runAction` names the action that reports a queued run, which the step polls after a load.
		 *
		 * @type {object}
		 */
		step: {
			type: Object,
			required: true,
		},
	},

	data() {
		return {
			sets: [],
			selected: [],
			loading: true,
			listError: '',
			busy: false,
			preview: null,
			result: null,
			runPassword: '',
			runDaily: false,
			runHardening: false,
			pollInterval: 2000,
			pollLimit: 150,
		}
	},

	computed: {
		loadAction() {
			return this.step.loadAction || 'load-example-set'
		},

		removeAction() {
			return this.step.removeAction || ''
		},

		runAction() {
			return this.step.runAction || ''
		},

		anySelectedLoaded() {
			return this.sets.some((set) => set.loaded && this.selected.includes(set.id))
		},

		previewLines() {
			const preview = this.preview || {}
			if (Array.isArray(preview.preview) && preview.preview.length > 0) {
				return preview.preview.map(String)
			}
			return this.sets
				.filter((set) => this.selected.includes(set.id))
				.map((set) => [set.name || set.id, this.countText(set.counts)].filter(Boolean).join(': '))
		},
	},

	mounted() {
		this.refresh()
	},

	methods: {
		t,

		async http() {
			const [{ default: axios }, { generateUrl }] = await Promise.all([
				import('@nextcloud/axios'),
				import('@nextcloud/router'),
			])
			return { axios, generateUrl }
		},

		async refresh() {
			this.loading = true
			this.listError = ''
			try {
				const { axios, generateUrl } = await this.http()
				const { data } = await axios.get(generateUrl(`/apps/${this.appId}/api/setup/status`))
				const sets = (data && Array.isArray(data.exampleSets)) ? data.exampleSets : []
				this.sets = sets.filter((set) => set && set.id)
			} catch {
				this.listError = t('nextcloud-vue', 'The example sets could not be read.')
			} finally {
				this.loading = false
			}
		},

		toggle(id, on) {
			const rest = this.selected.filter((value) => value !== id)
			this.selected = on ? [...rest, id] : rest
			this.preview = null
		},

		countText(counts) {
			if (!counts || typeof counts !== 'object') {
				return ''
			}
			return Object.entries(counts).map(([label, n]) => `${n} ${label}`).join(', ')
		},

		async post(action, payload) {
			const { axios, generateUrl } = await this.http()
			const { data } = await axios.post(generateUrl(`/apps/${this.appId}/api/setup/action/${action}`), payload)
			return data || {}
		},

		runOptions() {
			if (!this.step.runOptions) {
				return {}
			}
			const options = { daily: this.runDaily, hardening: this.runHardening }
			if (this.runPassword !== '') {
				options.password = this.runPassword
			}
			return options
		},

		async check() {
			this.busy = true
			this.result = null
			try {
				this.preview = await this.post(this.loadAction, { sets: this.selected, dryRun: true })
			} catch {
				this.preview = null
				this.result = this.toResult({ success: false, message: t('nextcloud-vue', 'The check failed.') })
			} finally {
				this.busy = false
			}
		},

		async load() {
			this.busy = true
			this.preview = null
			let data
			try {
				data = await this.post(this.loadAction, { sets: this.selected, ...this.runOptions() })
				data = await this.followRuns(data)
			} catch {
				data = { success: false, message: t('nextcloud-vue', 'Loading failed.') }
			} finally {
				this.busy = false
			}
			this.result = this.toResult(data)
			/**
			 * @event loaded Emitted after a load, with the server's answer (passwords left out).
			 * @type {{ sets: string[], success: boolean, message: string, notWritten: string[] }}
			 */
			this.$emit('loaded', { sets: [...this.selected], success: this.result.success, message: this.result.message, notWritten: this.result.notWritten })
			if (this.result.success) {
				this.markLoaded(this.selected, true)
			}
		},

		async remove(set) {
			this.busy = true
			let data
			try {
				data = await this.post(this.removeAction, { sets: [set.id] })
			} catch {
				data = { success: false, message: t('nextcloud-vue', 'Removing failed.') }
			} finally {
				this.busy = false
			}
			this.result = this.toResult({ ...data, users: [] })
			if (this.result.success) {
				this.markLoaded([set.id], false)
			}
		},

		/**
		 * Wait for the runs a load queued in the background, and take their new users.
		 *
		 * @param {object} data The load's answer.
		 * @return {Promise<object>} The answer, with the users and outcome of the finished runs.
		 */
		async followRuns(data) {
			const runs = data && data.runs && typeof data.runs === 'object' ? Object.keys(data.runs) : []
			if (this.runAction === '' || data.success === false || runs.length === 0) {
				return data
			}
			const users = []
			const failed = []
			for (const set of runs) {
				const report = await this.pollRun(set)
				users.push(...(Array.isArray(report.users) ? report.users : []))
				if (report.success === false || (report.run && report.run.state === 'failed')) {
					failed.push(set)
				}
			}
			if (failed.length > 0) {
				return { ...data, success: false, users, message: t('nextcloud-vue', 'Loading failed for: {sets}', { sets: failed.join(', ') }) }
			}
			return { ...data, users }
		},

		/**
		 * Poll one set's run report until the run has ended.
		 *
		 * @param {string} set The set id.
		 * @return {Promise<object>} The last report.
		 */
		async pollRun(set) {
			let report
			for (let attempt = 0; attempt < this.pollLimit; attempt++) {
				report = await this.post(this.runAction, { set })
				const state = report.run && report.run.state
				if (state !== 'queued' && state !== 'running') {
					return report
				}
				await new Promise((resolve) => setTimeout(resolve, this.pollInterval))
			}
			return { success: false }
		},

		markLoaded(ids, loaded) {
			this.sets = this.sets.map((set) => ids.includes(set.id) ? { ...set, loaded } : set)
		},

		toResult(data) {
			const success = data.success !== false
			return {
				success,
				message: data.message || (success ? t('nextcloud-vue', 'Done.') : t('nextcloud-vue', 'Something went wrong.')),
				notWritten: Array.isArray(data.notWritten) ? data.notWritten.map(String) : [],
				users: Array.isArray(data.users) ? data.users.filter((u) => u && u.username) : [],
			}
		},
	},
}
</script>

<style scoped>
.cn-example-sets__list {
	list-style: none;
	padding: 0;
	margin: 0;
}

.cn-example-sets__row {
	padding: 8px 0;
	border-bottom: 1px solid var(--color-border);
}

.cn-example-sets__description,
.cn-example-sets__meta {
	margin: 0 0 0 36px;
	color: var(--color-text-maxcontrast);
}

.cn-example-sets__meta span + span::before {
	content: ' · ';
}

.cn-example-sets__loaded {
	color: var(--color-success-text);
}

.cn-example-sets__options {
	margin: 12px 0 0;
	padding: 0;
	border: none;
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.cn-example-sets__options legend {
	font-weight: bold;
}

.cn-example-sets__nav,
.cn-example-sets__running {
	display: flex;
	gap: 8px;
	align-items: center;
	margin-top: 12px;
}
</style>
