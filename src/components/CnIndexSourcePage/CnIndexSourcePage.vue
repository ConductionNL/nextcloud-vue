<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-index-source-page" :class="{ 'cn-index-source-page--picking': sourcePicker }">
		<CnRegisterSchemaSelect
			class="cn-index-source-page__picker"
			:register="pickedRegister"
			:schema="pickedSchema"
			@update:register="onRegister"
			@update:schema="onSchema" />
		<CnIndexPage
			v-if="picked"
			:key="pickedRegister + '/' + pickedSchema"
			v-bind="$attrs"
			:register="pickedRegister"
			:schema="pickedSchema"
			:bulkModalProps="{ register: pickedRegister, schema: pickedSchema }"
			:title="pickedTitle">
			<!-- @slot Every slot is passed on to the CnIndexPage it mounts. -->
			<template v-for="(_, name) in $slots" :key="name" #[name]="scope">
				<slot :name="name" v-bind="scope || {}" />
			</template>
		</CnIndexPage>
		<NcEmptyContent
			v-else
			class="cn-index-source-page__empty"
			:name="t('nextcloud-vue', 'Pick a register and a schema')"
			:description="t('nextcloud-vue', 'The list shows the objects of the register and schema you pick above.')" />
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcEmptyContent } from '@nextcloud/vue'
import CnIndexPage from '../CnIndexPage/CnIndexPage.vue'
import CnRegisterSchemaSelect from '../CnRegisterSchemaSelect/CnRegisterSchemaSelect.vue'
import { readSessionSourcePick, writeSessionSourcePick } from '../../composables/useSessionSourcePick.js'

/**
 * CnIndexSourcePage — an index page whose register and schema the reader picks.
 *
 * CnPageRenderer mounts it for a manifest `type: "index"` page with
 * `config.sourcePicker: true`. It draws a register and a schema picker
 * (CnRegisterSchemaSelect, the schema list narrowed to the picked register)
 * above a CnIndexPage that lists the objects of the pick. Until both are
 * picked the page shows a hint instead of the list. The pick lives in the
 * address as `?register=<slug>&schema=<slug>`, so a reload or a shared link
 * opens the same list. When the address (and the `register` / `schema` props)
 * name none, the page starts from the pick made earlier in this browser session
 * and writes it into its address; every pick is remembered for the next picker
 * page (see `useSessionSourcePick`). Every other attribute and slot goes to CnIndexPage.
 *
 * ```json
 * { "id": "tables", "route": "/tables", "type": "index", "title": "Tables",
 *   "config": { "sourcePicker": true } }
 * ```
 */
export default {
	name: 'CnIndexSourcePage',

	components: { CnIndexPage, CnRegisterSchemaSelect, NcEmptyContent },

	inheritAttrs: false,

	props: {
		/**
		 * The manifest flag that selects this page. Declared so it is not passed on to CnIndexPage.
		 */
		sourcePicker: {
			type: Boolean,
			default: true,
		},

		/**
		 * Register slug to start from when the address names none.
		 */
		register: {
			type: String,
			default: '',
		},

		/**
		 * Schema slug to start from when the address names none.
		 */
		schema: {
			type: String,
			default: '',
		},

		/**
		 * Page title. When set it is shown as is; otherwise the title is `<register> / <schema>`.
		 */
		title: {
			type: String,
			default: '',
		},
	},

	data() {
		return {
			/** The pick made earlier in this session, kept in step with every pick seen here. */
			remembered: readSessionSourcePick(),
		}
	},

	computed: {
		/**
		 * The query string of the current route, or an empty object outside a router.
		 *
		 * @return {object}
		 */
		query() {
			return this.$route?.query ?? {}
		},

		/**
		 * The picked register slug: the address first, then the prop, then the pick made earlier in the session.
		 *
		 * @return {string}
		 *
		 * @spec openspec/changes/index-source-picker-session-pick/specs/index-source-page/spec.md#requirement-a-picker-page-starts-from-the-pick-made-earlier-in-the-session
		 */
		pickedRegister() {
			return firstString(this.query.register) || this.register || this.remembered.register
		},

		/**
		 * The picked schema slug, only while a register is picked.
		 *
		 * @return {string}
		 *
		 * @spec openspec/changes/index-source-picker-session-pick/specs/index-source-page/spec.md#requirement-a-picker-page-starts-from-the-pick-made-earlier-in-the-session
		 */
		pickedSchema() {
			if (!this.pickedRegister) {
				return ''
			}
			const fromAddress = firstString(this.query.schema) || this.schema
			if (fromAddress) {
				return fromAddress
			}
			return this.pickedRegister === this.remembered.register ? this.remembered.schema : ''
		},

		/**
		 * Whether both a register and a schema are picked.
		 *
		 * @return {boolean}
		 */
		picked() {
			return Boolean(this.pickedRegister && this.pickedSchema)
		},

		/**
		 * The list's title.
		 *
		 * @return {string}
		 */
		pickedTitle() {
			return this.title || `${this.pickedRegister} / ${this.pickedSchema}`
		},
	},

	created() {
		this.startFromPick()
	},

	methods: {
		t,

		/**
		 * Remember a pick the address or the props name; when they name none, put the session's pick in the address.
		 *
		 * @spec openspec/changes/index-source-picker-session-pick/specs/index-source-page/spec.md#requirement-a-picker-page-starts-from-the-pick-made-earlier-in-the-session
		 */
		startFromPick() {
			const named = firstString(this.query.register) || this.register
			if (named) {
				this.remember({ register: named, schema: firstString(this.query.schema) || this.schema })
				return
			}
			if (this.remembered.register) {
				this.writeQuery({
					register: this.remembered.register,
					schema: this.remembered.schema || undefined,
				})
			}
		},

		/**
		 * Keep a pick for the rest of the session, here and for other picker pages.
		 *
		 * @param {{register: string, schema: string}} pick The register and schema slugs.
		 *
		 * @spec openspec/changes/index-source-picker-session-pick/specs/index-source-page/spec.md#requirement-a-picker-page-starts-from-the-pick-made-earlier-in-the-session
		 */
		remember(pick) {
			writeSessionSourcePick(pick)
			this.remembered = readSessionSourcePick()
		},

		/**
		 * A new register was picked: keep it in the address and drop the schema.
		 *
		 * @param {string} register The register slug.
		 *
		 * @spec openspec/changes/index-source-picker-session-pick/specs/index-source-page/spec.md#requirement-a-picker-page-starts-from-the-pick-made-earlier-in-the-session
		 */
		onRegister(register) {
			this.remember({ register, schema: '' })
			this.writeQuery({ register: register || undefined, schema: undefined })
		},

		/**
		 * A new schema was picked: keep it in the address.
		 *
		 * @param {string} schema The schema slug.
		 *
		 * @spec openspec/changes/index-source-picker-session-pick/specs/index-source-page/spec.md#requirement-a-picker-page-starts-from-the-pick-made-earlier-in-the-session
		 */
		onSchema(schema) {
			this.remember({ register: this.pickedRegister, schema })
			this.writeQuery({ register: this.pickedRegister || undefined, schema: schema || undefined })
		},

		/**
		 * Replace the pick in the address, keeping the other query parameters.
		 *
		 * @param {{register: string|undefined, schema: string|undefined}} pick The new pick.
		 */
		writeQuery(pick) {
			if (!this.$router) {
				return
			}
			const query = { ...this.query, ...pick }
			for (const key of Object.keys(pick)) {
				if (query[key] === undefined) {
					delete query[key]
				}
			}
			const navigation = this.$router.replace({ query })
			if (navigation && typeof navigation.catch === 'function') {
				navigation.catch(() => {})
			}
		},
	},
}

/**
 * The first string of a query value, which vue-router gives as a string or an array.
 *
 * @param {string|Array<string>|undefined} value The query value.
 * @return {string}
 */
function firstString(value) {
	const first = Array.isArray(value) ? value[0] : value
	return typeof first === 'string' ? first : ''
}
</script>

<style scoped>
.cn-index-source-page__picker {
	display: flex;
	gap: var(--default-grid-baseline, 4px);
	padding: calc(var(--default-grid-baseline, 4px) * 2);
}
</style>
