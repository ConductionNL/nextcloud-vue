<template>
	<CnCodeFrame
		class="cn-code-frame-widget"
		:pageId="pageId"
		:widgetId="widgetId"
		:title="title"
		:inputs="declaredInputs"
		:inputValues="inputValues"
		:object="objectData"
		:schema="schema"
		:saveObject="objectData && store && objectType ? saveRecord : null" />
</template>

<script>
import { getCurrentUser } from '@nextcloud/auth'
import CnCodeFrame from '../CnCodeFrame/CnCodeFrame.vue'

/**
 * CnCodeFrameWidget: a manifest code page or a `code-frame` widget
 * (sandboxed-code-frame task 5).
 *
 * It reads the manifest's `code` block (`{ html, css, js, inputs }`) and
 * mounts CnCodeFrame with the declared inputs: `object` (the detail page's
 * record), `route` (the route's parameters) and `user` (uid and display
 * name). `rows` is not available on these surfaces and is never posted. The
 * document itself is served by the host through CnAppRoot `codeFrameUrl`.
 *
 * Usage (manifest): `{ "id": "plattegrond", "widgetKey": "code-frame", "code": { "inputs": ["object"], ... } }`
 */
export default {
	name: 'CnCodeFrameWidget',

	components: { CnCodeFrame },

	props: {
		/**
		 * The manifest's code block: `{ html, css, js, inputs }`.
		 */
		code: { type: Object, default: () => ({}) },
		/**
		 * The manifest page id the code belongs to.
		 */
		pageId: { type: String, default: '' },
		/**
		 * The widget id (a `code-frame` widget); empty on a code page.
		 */
		widgetId: { type: String, default: '' },
		/**
		 * The frame's accessible title.
		 */
		title: { type: String, default: '' },
		/**
		 * The detail page's record (detail-context merge), posted as the `object` input.
		 */
		objectData: { type: Object, default: null },
		/**
		 * That record's schema, for `setField`.
		 */
		schema: { type: Object, default: null },
		/**
		 * The object type the store saves under (detail-context merge).
		 */
		objectType: { type: String, default: '' },
		/**
		 * The object store (detail-context merge); its `saveObject` writes a `setField`.
		 */
		store: { type: Object, default: null },
	},

	computed: {
		declaredInputs() {
			const inputs = this.code && Array.isArray(this.code.inputs) ? this.code.inputs : []
			return inputs.filter((name) => name !== 'rows')
		},

		inputValues() {
			const user = getCurrentUser()
			return {
				object: this.objectData,
				route: { ...((this.$route && this.$route.params) || {}) },
				user: user ? { uid: user.uid, displayName: user.displayName } : null,
			}
		},
	},

	methods: {
		/**
		 * Write the shown record through the object store, under the person's session.
		 *
		 * @param {object} record The record with the changed field.
		 * @return {Promise<unknown>} The store's answer; a refusal rejects.
		 */
		async saveRecord(record) {
			const saved = await this.store.saveObject(this.objectType, record)
			if (!saved) {
				throw new Error('refused')
			}
			return saved
		},
	},
}
</script>
