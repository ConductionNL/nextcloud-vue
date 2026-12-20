<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-field-list-source" data-testid="cn-field-list-source">
		<ul
			v-if="isScheme && value"
			class="cn-field-list-source__concepts"
			data-testid="cn-field-list-source-concepts">
			<li
				v-for="concept in concepts"
				:key="concept.value"
				class="cn-field-list-source__concept"
				:data-testid="`cn-field-list-source-concept-${concept.value}`">
				<span class="cn-field-list-source__label">{{ concept.label }}</span>
				<span v-if="concept.code" class="cn-field-list-source__code">{{ concept.code }}</span>
			</li>
		</ul>
		<p
			v-if="isScheme && value && conceptsState !== 'loading' && concepts.length === 0"
			class="cn-field-list-source__empty"
			data-testid="cn-field-list-source-concepts-empty">
			{{ conceptsState === 'failed' ? tr('The concepts of this scheme could not be read.') : tr('This scheme has no concepts yet.') }}
		</p>
		<NcNoteCard
			v-if="isScheme && value && ownCount > 0"
			type="warning"
			data-testid="cn-field-list-source-wins">
			{{ tr(source.winsText || 'The concept scheme wins over the own list.') }}
		</NcNoteCard>

		<div class="cn-field-list-source__switch">
			<span :id="labelId" class="cn-field-list-source__heading">{{ tr(source.label || 'Source of the options') }}</span>
			<CnSegmentedControl
				mode="toggle"
				size="compact"
				:aria-labelledby="labelId"
				:modelValue="mode"
				:options="modeOptions"
				data-testid="cn-field-list-source-switch"
				@update:modelValue="$emit('mode', $event)" />
			<NcSelect
				v-if="isScheme"
				:modelValue="chosenScheme"
				:inputLabel="tr(source.schemeLabel || 'Concept scheme')"
				:options="schemes"
				:loading="schemesState === 'loading'"
				:disabled="disabled"
				:clearable="false"
				label="label"
				data-testid="cn-field-list-source-scheme"
				@update:modelValue="choose" />
			<span v-if="source.hint" class="cn-field-list-source__hint">{{ tr(source.hint) }}</span>
		</div>
	</div>
</template>

<script>
import { NcNoteCard, NcSelect } from '@nextcloud/vue'
import CnSegmentedControl from '../CnSegmentedControl/CnSegmentedControl.vue'
import { prefixUrl } from '../../utils/headers.js'
import { readPath } from '../../utils/readPath.js'

let uid = 0

/**
 * The text of a label that may be a per-language map (`{ nl: 'Wijken', en: 'Districts' }`).
 *
 * @param {unknown} value The label.
 * @return {string} The text.
 */
function labelText(value) {
	if (value && typeof value === 'object') {
		const lang = (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) || 'en'
		const text = value[lang] ?? value[lang.split(/[-_]/)[0]] ?? value.en ?? Object.values(value)[0]
		return text === undefined || text === null ? '' : String(text)
	}
	return value === undefined || value === null ? '' : String(value)
}

/**
 * CnFieldListOptionSource — where a choice list's options come from: its own
 * list or an OpenRegister concept scheme (`content.source` on a field list
 * with `variant: 'options'`). The switch reports the chosen mode; with the
 * scheme chosen it offers the schemes and lists the chosen scheme's concepts,
 * read-only. The host field list saves the choice.
 *
 * @spec openspec/specs/field-list/spec.md#requirement-a-choice-list-can-take-its-options-from-a-concept-scheme
 */
export default {
	name: 'CnFieldListOptionSource',

	components: { CnSegmentedControl, NcNoteCard, NcSelect },

	inject: {
		cnTranslate: { default: () => (key) => key },
	},

	props: {
		/** The `content.source` configuration. */
		source: { type: Object, required: true },
		/** `own` or `scheme`. */
		mode: { type: String, default: 'own' },
		/** The stored scheme reference, '' for none. */
		value: { type: String, default: '' },
		/** How many options the own list holds. */
		ownCount: { type: Number, default: 0 },
		/** Whether choosing is off (read-only list, or a save running). */
		disabled: { type: Boolean, default: false },
	},

	emits: ['mode', 'choose'],

	data() {
		uid += 1
		return {
			labelId: `cn-field-list-source-${uid}`,
			schemes: [],
			schemesState: '',
			concepts: [],
			conceptsState: '',
		}
	},

	computed: {
		isScheme() {
			return this.mode === 'scheme'
		},

		modeOptions() {
			return [
				{ value: 'own', label: this.tr(this.source.ownLabel || 'Own list'), disabled: this.disabled },
				{ value: 'scheme', label: this.tr(this.source.schemeOptionLabel || 'Concept scheme'), disabled: this.disabled },
			]
		},

		/** The chosen scheme as a select option; a reference the list lacks still shows. */
		chosenScheme() {
			if (!this.value) {
				return null
			}
			return this.schemes.find((scheme) => scheme.value === this.value) || { value: this.value, label: this.value }
		},
	},

	watch: {
		mode: {
			immediate: true,
			handler() {
				this.loadSchemes()
			},
		},

		value: {
			immediate: true,
			handler() {
				this.loadConcepts()
			},
		},
	},

	methods: {
		tr(text) {
			return typeof this.cnTranslate === 'function' ? this.cnTranslate(text) : text
		},

		choose(option) {
			const value = option && typeof option === 'object' ? option.value : option
			if (value && value !== this.value) {
				this.$emit('choose', String(value))
			}
		},

		async get(url) {
			const { default: axios } = await import('@nextcloud/axios')
			const { data } = await axios.get(prefixUrl(url))
			return data
		},

		/** Read the schemes once, when the scheme mode is first shown. */
		async loadSchemes() {
			const spec = this.source.schemes
			if (!this.isScheme || !spec || !spec.url || this.schemesState !== '') {
				return
			}
			this.schemesState = 'loading'
			try {
				const data = await this.get(spec.url)
				const list = spec.path ? readPath(data, spec.path) : data
				this.schemes = (Array.isArray(list) ? list : [])
					.map((item) => ({ value: String(readPath(item, spec.valuePath || 'uri') ?? ''), label: labelText(readPath(item, spec.labelPath || 'title')) }))
					.filter((scheme) => scheme.value !== '')
					.map((scheme) => ({ ...scheme, label: scheme.label || scheme.value }))
				this.schemesState = 'done'
			} catch {
				this.schemesState = 'failed'
			}
		},

		/** Read the chosen scheme's concepts, read-only. */
		async loadConcepts() {
			const spec = this.source.concepts
			this.concepts = []
			if (!this.value || !spec || !spec.url) {
				this.conceptsState = ''
				return
			}
			const asked = this.value
			this.conceptsState = 'loading'
			try {
				const data = await this.get(spec.url.replace('{value}', encodeURIComponent(asked)))
				if (asked !== this.value) {
					return
				}
				const list = spec.path ? readPath(data, spec.path) : data
				this.concepts = (Array.isArray(list) ? list : []).map((item) => ({
					value: String(readPath(item, spec.valuePath || 'value') ?? ''),
					label: labelText(readPath(item, spec.labelPath || 'label')),
					code: spec.codePath ? labelText(readPath(item, spec.codePath)) : '',
				}))
				this.conceptsState = 'done'
			} catch {
				if (asked === this.value) {
					this.conceptsState = 'failed'
				}
			}
		},
	},
}
</script>

<style scoped>
.cn-field-list-source {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.cn-field-list-source__concepts {
	display: flex;
	flex-direction: column;
	gap: 6px;
	margin: 0;
	padding: 0;
	list-style: none;
}

.cn-field-list-source__concept {
	display: flex;
	align-items: center;
	gap: 12px;
	min-height: 40px;
	padding: 6px 12px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large, 8px);
	font-size: 14px;
}

.cn-field-list-source__label {
	flex: 1 1 auto;
	min-width: 0;
}

.cn-field-list-source__code {
	flex: none;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-field-list-source__switch {
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.cn-field-list-source__heading {
	font-size: 13px;
	font-weight: 600;
	color: var(--color-text-maxcontrast);
}

.cn-field-list-source__hint,
.cn-field-list-source__empty {
	margin: 0;
	font-size: 13px;
	color: var(--color-text-maxcontrast);
}
</style>
