<template>
	<div class="cn-language-switch" :data-testid="`${testIdPrefix}-languages`">
		<span :id="labelId" class="cn-language-switch__label">{{ label || t('nextcloud-vue', 'Language of the texts') }}</span>
		<div
			role="group"
			class="cn-language-switch__buttons"
			:aria-labelledby="labelId"
			@keydown="onKeydown">
			<button
				v-for="option in options"
				:key="option.code"
				ref="buttons"
				type="button"
				class="cn-language-switch__language"
				:class="{ 'cn-language-switch__language--active': option.code === modelValue }"
				:aria-pressed="option.code === modelValue ? 'true' : 'false'"
				:tabindex="option.code === modelValue ? 0 : -1"
				:data-testid="`${testIdPrefix}-language-${option.code}`"
				@click="select(option.code)">
				<span class="cn-language-switch__name">{{ option.name }}</span>
				<span class="cn-language-switch__meta">{{ option.meta }}</span>
			</button>
		</div>
		<NcActions
			v-if="showLanguageMenu"
			:aria-label="t('nextcloud-vue', 'Actions for {language}', { language: activeName })"
			:data-testid="`${testIdPrefix}-language-menu`">
			<NcActionButton :closeAfterClick="true" :data-testid="`${testIdPrefix}-make-primary`" @click="emitManage('make-primary')">
				{{ t('nextcloud-vue', 'Make primary') }}
			</NcActionButton>
			<NcActionButton :closeAfterClick="true" :data-testid="`${testIdPrefix}-remove-language`" @click="emitManage('remove')">
				{{ t('nextcloud-vue', 'Remove language') }}
			</NcActionButton>
		</NcActions>
		<NcActions
			v-if="addableLanguages.length > 0"
			:menuName="t('nextcloud-vue', 'Add language')"
			:data-testid="`${testIdPrefix}-add-language`">
			<NcActionButton
				v-for="language in addableLanguages"
				:key="language.code"
				:closeAfterClick="true"
				:data-testid="`${testIdPrefix}-add-${language.code}`"
				@click="emitAdd(language.code)">
				{{ language.name }}
			</NcActionButton>
		</NcActions>
		<span v-if="help" class="cn-language-switch__help">{{ help }}</span>
	</div>
</template>

<script>
import { t } from '@nextcloud/l10n'
import { NcActionButton, NcActions } from '@nextcloud/vue'

let switchCounter = 0

/**
 * CnLanguageSwitch picks which language a set of translatable text fields
 * edits: one pressed button per language, the primary marked, each other
 * language with how complete it is. It is the switch the widget window
 * (`CnAddWidgetModal`, board LpConfigureWidget) shows above its fields, made
 * reusable for every form whose texts are per language, such as Launchpad's
 * announcement form (board LpEditAnnouncement).
 *
 * The arrow keys, Home and End move between the languages. Optionally it
 * offers "Add language" from a list the consumer gives, and, for the active
 * language when it is not the primary, a menu with "Make primary" and
 * "Remove language". The switch only emits: the consumer owns the languages,
 * the values and any confirmation.
 *
 * Provide the active language to the fields with `WIDGET_TEXT_LANGUAGE` so
 * every `CnTranslatableTextField` edits it.
 *
 * Usage:
 *
 * ```vue
 * <CnLanguageSwitch
 *     v-model="active"
 *     :options="[{ code: 'nl', name: 'Nederlands', meta: 'primary language' }, { code: 'en', name: 'English', meta: '1 of 2' }]"
 *     primary="nl"
 *     manageable
 *     :addable-languages="[{ code: 'de', name: 'Deutsch' }]"
 *     :help="'An empty field shows the Dutch text.'"
 *     @add="addLanguage"
 *     @make-primary="makePrimary"
 *     @remove="removeLanguage" />
 * ```
 */
export default {
	name: 'CnLanguageSwitch',

	components: { NcActionButton, NcActions },

	props: {
		/**
		 * The languages, in order: `code` (base language code), `name` and `meta`
		 * (a short line beside the name, such as "primary language" or "1 of 2").
		 *
		 * @type {Array<{code: string, name: string, meta: string}>}
		 */
		options: {
			type: Array,
			required: true,
		},

		/**
		 * The active language's code (v-model).
		 */
		modelValue: {
			type: String,
			default: '',
		},

		/**
		 * The primary language's code; its button gets no menu.
		 */
		primary: {
			type: String,
			default: '',
		},

		/**
		 * The label before the buttons; "Language of the texts" when empty.
		 */
		label: {
			type: String,
			default: '',
		},

		/**
		 * A hint after the switch, such as which language an empty field shows.
		 */
		help: {
			type: String,
			default: '',
		},

		/**
		 * Whether the active non-primary language gets a menu with Make primary and Remove language.
		 */
		manageable: {
			type: Boolean,
			default: false,
		},

		/**
		 * Languages "Add language" offers; the button is hidden when empty.
		 *
		 * @type {Array<{code: string, name: string}>}
		 */
		addableLanguages: {
			type: Array,
			default: () => [],
		},

		/**
		 * Prefix of the `data-testid` values: `<prefix>-languages`, `<prefix>-language-<code>`, ...
		 */
		testIdPrefix: {
			type: String,
			default: 'cn-language-switch',
		},
	},

	emits: ['update:modelValue', 'add', 'make-primary', 'remove'],

	data() {
		switchCounter += 1
		return { labelId: `cn-language-switch-label-${switchCounter}` }
	},

	computed: {
		/**
		 * Whether the active language's menu shows: manageable and not the primary.
		 *
		 * @return {boolean}
		 */
		showLanguageMenu() {
			return this.manageable && this.modelValue !== '' && this.modelValue !== this.primary
				&& this.options.some((option) => option.code === this.modelValue)
		},

		/**
		 * The active language's name, for the menu's label.
		 *
		 * @return {string}
		 */
		activeName() {
			return this.options.find((option) => option.code === this.modelValue)?.name || this.modelValue
		},
	},

	methods: {
		t,

		/**
		 * Make a language the active one.
		 *
		 * @param {string} code The language.
		 * @return {void}
		 */
		select(code) {
			/**
			 * @event update:modelValue Emitted when a language button is chosen.
			 * @type {string}
			 */
			this.$emit('update:modelValue', code)
		},

		/**
		 * Ask to add a language.
		 *
		 * @param {string} code The language.
		 * @return {void}
		 */
		emitAdd(code) {
			/**
			 * @event add Emitted when a language is picked under Add language.
			 * @type {string}
			 */
			this.$emit('add', code)
		},

		/**
		 * Ask to make the active language primary, or to remove it.
		 *
		 * @param {string} action `make-primary` or `remove`.
		 * @return {void}
		 */
		emitManage(action) {
			if (action === 'make-primary') {
				/**
				 * @event make-primary Emitted by Make primary in the active language's menu.
				 * @type {string}
				 */
				this.$emit('make-primary', this.modelValue)
				return
			}
			/**
			 * @event remove Emitted by Remove language in the active language's menu; confirm before removing.
			 * @type {string}
			 */
			this.$emit('remove', this.modelValue)
		},

		/**
		 * Move between the language buttons with the arrow keys, Home and End.
		 *
		 * @param {KeyboardEvent} event The keydown event.
		 * @return {void}
		 */
		onKeydown(event) {
			const codes = this.options.map((option) => option.code)
			const index = codes.indexOf(this.modelValue)
			const moves = {
				ArrowRight: index + 1,
				ArrowDown: index + 1,
				ArrowLeft: index - 1,
				ArrowUp: index - 1,
				Home: 0,
				End: codes.length - 1,
			}
			if (!(event.key in moves) || codes.length === 0) {
				return
			}
			event.preventDefault()
			const next = (moves[event.key] + codes.length) % codes.length
			this.select(codes[next])
			this.$nextTick(() => {
				const buttons = this.$refs.buttons || []
				buttons[next]?.focus?.()
			})
		},
	},
}
</script>

<style scoped>
.cn-language-switch {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 10px 14px;
	padding: 12px 14px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large);
	background: var(--color-background-hover);
}

.cn-language-switch__label {
	font-size: 14px;
	font-weight: 600;
}

.cn-language-switch__buttons {
	display: inline-flex;
	overflow: hidden;
	border: 1px solid var(--color-border-maxcontrast);
	border-radius: var(--border-radius-element, 8px);
}

/* Two classes: core's button:not(...):not(...) rule (0,2,1) adds a 3px margin and outranks one class. */
.cn-language-switch__buttons .cn-language-switch__language {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	min-height: 36px;
	margin: 0;
	padding: 0 14px;
	border: 0;
	border-radius: 0;
	background: var(--color-main-background);
	color: var(--color-main-text);
	font-size: 14px;
	font-weight: 600;
	white-space: nowrap;
	cursor: pointer;
}

.cn-language-switch__language + .cn-language-switch__language {
	border-inline-start: 1px solid var(--color-border-maxcontrast);
}

.cn-language-switch__language--active {
	background: var(--color-primary-element);
	color: var(--color-primary-element-text);
}

.cn-language-switch__language:focus-visible {
	outline: 2px solid var(--color-main-text);
	outline-offset: -4px;
}

.cn-language-switch__meta {
	font-size: 12px;
	font-weight: 500;
}

.cn-language-switch__help {
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}
</style>
