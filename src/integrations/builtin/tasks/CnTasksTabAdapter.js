/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

import { h } from 'vue'
import { lazyComponent } from '../../../utils/lazyComponent.js'

const CnTasksTab = lazyComponent(() => import('../../../components/CnObjectSidebar/CnTasksTab.vue'), 'CnTasksTab')

/**
 * Adapter component: forwards `register` → `registerId`,
 * `schema` → `schemaId` so `CnTasksCard` slots into the registry.
 */
export default {
	name: 'CnTasksTabAdapter',
	components: { CnTasksTab },
	props: {
		register: { type: String, default: '' },
		schema: { type: String, default: '' },
		objectId: { type: [String, Number], default: '' },
		apiBase: { type: String, default: '/apps/openregister/api' },
		objectType: { type: String, default: '' },
	},
	emits: ['count'],
	render() {
		return h(CnTasksTab, {
			source: 'flow-tasks',
			register: this.register,
			schema: this.schema,
			objectId: this.objectId ? String(this.objectId) : '',
			apiBase: this.apiBase,
			onCount: (n) => this.$emit('count', n),
		})
	},
}
