/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

import { h } from 'vue'
import { lazyComponent } from '../../../utils/lazyComponent.js'

const CnNotesCard = lazyComponent(() => import('../../../components/CnNotesCard/CnNotesCard.vue'), 'CnNotesCard')
const CnNotesTab = lazyComponent(() => import('../../../components/CnObjectSidebar/CnNotesTab.vue'), 'CnNotesTab')

/**
 * Adapter component: forwards `register` → `registerId`,
 * `schema` → `schemaId` so `CnNotesCard` slots into the registry.
 */
export default {
	name: 'CnNotesCardAdapter',
	components: { CnNotesCard },
	props: {
		register: { type: String, default: '' },
		schema: { type: String, default: '' },
		objectId: { type: [String, Number], default: '' },
		apiBase: { type: String, default: '/apps/openregister/api' },
		// Notes of something that is not an object (`{ kind: 'flow-task', id }`), or a URL of their own.
		source: { type: Object, default: null },
		endpoint: { type: String, default: '' },
		// `button` puts the add form behind an "Add note" button (card header, or above the notes tab).
		composer: { type: String, default: 'inline' },
		// `authored` draws a note led by its author's initials (the notes tab only).
		noteRows: { type: String, default: 'list' },
		// Accepted-and-ignored: forwarded by the surface components.
		surface: { type: String, default: 'detail-page' },
		objectType: { type: String, default: '' },
		// A manifest that wires mentions or per-note actions gets the full
		// notes tab, which carries both; the card carries neither.
		mentionUrl: { type: String, default: '' },
		noteActions: { type: Array, default: () => [] },
		// Where note templates come from (`{ url, params?, label? }`), for the composer.
		templateSource: { type: Object, default: null },
	},
	render() {
		if (this.mentionUrl !== '' || this.noteActions.length > 0) {
			return h(CnNotesTab, {
				register: this.register,
				schema: this.schema,
				objectId: this.objectId ? String(this.objectId) : '',
				apiBase: this.apiBase,
				mentionUrl: this.mentionUrl,
				noteActions: this.noteActions,
				composer: this.composer,
				noteRows: this.noteRows,
				templateSource: this.templateSource,
			})
		}
		return h(CnNotesCard, {
			registerId: this.register,
			schemaId: this.schema,
			objectId: this.objectId ? String(this.objectId) : '',
			apiBase: this.apiBase,
			source: this.source,
			endpoint: this.endpoint,
			composer: this.composer,
			templateSource: this.templateSource,
		})
	},
}
