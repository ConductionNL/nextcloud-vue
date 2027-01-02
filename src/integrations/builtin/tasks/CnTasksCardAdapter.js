/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

import { h } from 'vue'
import { lazyComponent } from '../../../utils/lazyComponent.js'

const CnTasksCard = lazyComponent(() => import('../../../components/CnTasksCard/CnTasksCard.vue'), 'CnTasksCard')

/**
 * Adapter component: forwards `register` → `registerId`,
 * `schema` → `schemaId` so `CnTasksCard` slots into the registry, and reads
 * the flow tasks of the object.
 */
export default {
	name: 'CnTasksCardAdapter',
	components: { CnTasksCard },
	props: {
		register: { type: String, default: '' },
		schema: { type: String, default: '' },
		objectId: { type: [String, Number], default: '' },
		apiBase: { type: String, default: '/apps/openregister/api' },
		surface: { type: String, default: 'detail-page' },
		objectType: { type: String, default: '' },
	},
	render() {
		return h(CnTasksCard, {
			source: 'flow-tasks',
			registerId: this.register,
			schemaId: this.schema,
			objectId: this.objectId ? String(this.objectId) : '',
			apiBase: this.apiBase,
		})
	},
}
